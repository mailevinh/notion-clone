import * as Y from "yjs";
import { Observable } from "lib0/observable";
import { fromBase64, toBase64 } from "lib0/buffer";
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { loadPageState, PERSISTENCE_ORIGIN, savePageState } from "./persistence";

// Supabase Realtime caps a broadcast message at 256 KB. base64 inflates bytes by
// ~33% and there's a JSON envelope on top, so we split raw Yjs updates into
// 100 KB chunks and reassemble on the other side.
const MAX_CHUNK_BYTES = 100_000;
const AWARENESS_THROTTLE_MS = 100;
const PERSIST_DEBOUNCE_MS = 2_500;
const PERSIST_MAX_WAIT_MS = 10_000;
const MAX_CONFLICT_RETRIES = 5;

export type Identity = {
  userId: string;
  name: string;
  color: string;
  avatarUrl: string | null;
};

export type PresenceUser = {
  userId: string;
  name: string;
  color: string;
  avatarUrl: string | null;
};

type ChunkMsg = { s: string; mid: string; i: number; n: number; d: string };
type SyncRequestMsg = { s: string; sv: string };
type SyncReplyMsg = ChunkMsg & { to: string; sv: string };
type AwarenessMsg = { s: string; d: string };
type CursorOffMsg = { s: string; client: number };

type ProviderEvent = "synced" | "presence" | "status";

type ChunkBuffer = { parts: Array<Uint8Array | undefined>; received: number };

// A Yjs provider that syncs a single page's document over a Supabase Realtime
// private channel. It broadcasts incremental updates + awareness, runs a Yjs
// state-vector handshake on (re)connect so late joiners and reconnecting peers
// converge, and persists the encoded doc back to Postgres (debounced, with a
// compare-and-swap on ydoc_version to avoid clobbering concurrent writers).
//
// BlockNote only needs `.awareness`; everything else here is the transport.
export class SupabaseYjsProvider extends Observable<ProviderEvent> {
  readonly doc: Y.Doc;
  readonly awareness: Awareness;
  synced = false;
  cursorsEnabled = true;

  private readonly supabase: SupabaseClient<Database>;
  private readonly pageId: string;
  private readonly identity: Identity;
  private readonly connId = crypto.randomUUID();

  private channel: RealtimeChannel | null = null;
  private subscribed = false;
  private destroyed = false;
  private version = 0;

  private readonly chunkBuffers = new Map<string, ChunkBuffer>();

  private dirty = false;
  private persisting = false;
  private conflictRetries = 0;
  private persistDebounce: ReturnType<typeof setTimeout> | null = null;
  private persistMaxWait: ReturnType<typeof setTimeout> | null = null;

  private awarenessThrottle: ReturnType<typeof setTimeout> | null = null;
  private pendingAwareness = new Set<number>();

  constructor(opts: {
    supabase: SupabaseClient<Database>;
    pageId: string;
    doc: Y.Doc;
    awareness: Awareness;
    identity: Identity;
    cursorsEnabled?: boolean;
  }) {
    super();
    this.supabase = opts.supabase;
    this.pageId = opts.pageId;
    this.doc = opts.doc;
    this.awareness = opts.awareness;
    this.identity = opts.identity;
    this.cursorsEnabled = opts.cursorsEnabled ?? true;
  }

  async connect(): Promise<void> {
    if (this.destroyed || this.channel) return;

    // Load the persisted snapshot first so the editor renders real content
    // before any network sync. Applied with a tagged origin so our own update
    // handler doesn't treat it as a local edit.
    try {
      const { version } = await loadPageState(this.supabase, this.pageId, this.doc);
      this.version = version;
    } catch (err) {
      console.error("[yjs] failed to load page state", err);
    }
    if (this.destroyed) return;

    // Private channels authorize against realtime.messages RLS using the user's
    // JWT — Realtime needs it set on the socket before we join.
    try {
      await this.supabase.realtime.setAuth();
    } catch (err) {
      console.error("[yjs] realtime.setAuth failed", err);
    }

    this.synced = true;
    this.emit("synced", [true]);

    this.doc.on("update", this.handleDocUpdate);
    this.awareness.on("update", this.handleAwarenessUpdate);
    if (typeof window !== "undefined") {
      window.addEventListener("online", this.handleResume);
      window.addEventListener("focus", this.handleResume);
      window.addEventListener("pagehide", this.handleFlush);
      document.addEventListener("visibilitychange", this.handleVisibility);
    }

    this.channel = this.supabase
      .channel(`page:${this.pageId}`, {
        config: {
          private: true,
          broadcast: { self: false },
          presence: { key: this.connId },
        },
      })
      .on("broadcast", { event: "update" }, ({ payload }) =>
        this.handleRemoteUpdate(payload as ChunkMsg)
      )
      .on("broadcast", { event: "awareness" }, ({ payload }) =>
        this.handleRemoteAwareness(payload as AwarenessMsg)
      )
      .on("broadcast", { event: "cursor-off" }, ({ payload }) =>
        this.handleCursorOff(payload as CursorOffMsg)
      )
      .on("broadcast", { event: "sync-request" }, ({ payload }) =>
        this.handleSyncRequest(payload as SyncRequestMsg)
      )
      .on("broadcast", { event: "sync-reply" }, ({ payload }) =>
        this.handleSyncReply(payload as SyncReplyMsg)
      )
      .on("presence", { event: "sync" }, () => this.emitPresence())
      .subscribe((status) => this.handleStatus(status));
  }

  private handleStatus = (status: string) => {
    this.emit("status", [status]);
    if (status === "SUBSCRIBED") {
      this.subscribed = true;
      void this.channel?.track({
        userId: this.identity.userId,
        name: this.identity.name,
        color: this.identity.color,
        avatarUrl: this.identity.avatarUrl,
      });
      this.sendSyncRequest();
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
      this.subscribed = false;
    }
  };

  // --- Document sync -------------------------------------------------------

  private handleDocUpdate = (update: Uint8Array, origin: unknown) => {
    // Ignore updates we applied ourselves (remote/sync) and the initial load.
    if (origin === this || origin === PERSISTENCE_ORIGIN) return;
    this.broadcastUpdate("update", update, {});
    this.markDirty();
    this.schedulePersist();
  };

  private handleRemoteUpdate(payload: ChunkMsg) {
    const bytes = this.reassemble(payload);
    if (bytes) Y.applyUpdate(this.doc, bytes, this);
  }

  private sendSyncRequest() {
    if (!this.channel || !this.subscribed) return;
    const sv = toBase64(Y.encodeStateVector(this.doc));
    void this.channel.send({
      type: "broadcast",
      event: "sync-request",
      payload: { s: this.connId, sv } satisfies SyncRequestMsg,
    });
  }

  // Step 2 of the Yjs sync: send the requester what they're missing from us,
  // plus our own state vector so they can complete the exchange (step 3).
  private handleSyncRequest(payload: SyncRequestMsg) {
    if (payload.s === this.connId || !this.channel) return;
    const diff = Y.encodeStateAsUpdate(this.doc, fromBase64(payload.sv));
    if (diff.length <= 2) return; // nothing new for them
    const sv = toBase64(Y.encodeStateVector(this.doc));
    this.broadcastUpdate("sync-reply", diff, { to: payload.s, sv });
  }

  // Step 3: apply what the responder sent, then push back anything they're
  // missing from us (covers edits made while we were disconnected).
  private handleSyncReply(payload: SyncReplyMsg) {
    if (payload.to !== this.connId) return;
    const bytes = this.reassemble(payload);
    if (!bytes) return;
    Y.applyUpdate(this.doc, bytes, this);
    const back = Y.encodeStateAsUpdate(this.doc, fromBase64(payload.sv));
    if (back.length > 2) this.broadcastUpdate("update", back, {});
  }

  // --- Awareness / presence ------------------------------------------------

  private handleAwarenessUpdate = (
    changes: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown
  ) => {
    if (origin === this || !this.cursorsEnabled) return;
    for (const id of [...changes.added, ...changes.updated, ...changes.removed]) {
      this.pendingAwareness.add(id);
    }
    if (this.awarenessThrottle) return;
    this.awarenessThrottle = setTimeout(() => {
      this.awarenessThrottle = null;
      this.flushAwareness();
    }, AWARENESS_THROTTLE_MS);
  };

  private flushAwareness() {
    if (!this.channel || !this.subscribed || this.pendingAwareness.size === 0) return;
    const ids = [...this.pendingAwareness];
    this.pendingAwareness.clear();
    const update = encodeAwarenessUpdate(this.awareness, ids);
    void this.channel.send({
      type: "broadcast",
      event: "awareness",
      payload: { s: this.connId, d: toBase64(update) } satisfies AwarenessMsg,
    });
  }

  private handleRemoteAwareness(payload: AwarenessMsg) {
    if (payload.s === this.connId || !this.cursorsEnabled) return;
    applyAwarenessUpdate(this.awareness, fromBase64(payload.d), this);
  }

  private handleCursorOff(payload: CursorOffMsg) {
    if (payload.s === this.connId) return;
    removeAwarenessStates(this.awareness, [payload.client], this);
  }

  // Toggle live cursors without touching the always-on document sync. Off:
  // drop everyone else's cursor locally and tell peers to drop ours.
  setCursorsEnabled(enabled: boolean) {
    if (enabled === this.cursorsEnabled) return;
    this.cursorsEnabled = enabled;
    if (!enabled) {
      const others = [...this.awareness.getStates().keys()].filter(
        (id) => id !== this.doc.clientID
      );
      removeAwarenessStates(this.awareness, others, this);
      void this.channel?.send({
        type: "broadcast",
        event: "cursor-off",
        payload: { s: this.connId, client: this.doc.clientID } satisfies CursorOffMsg,
      });
    } else {
      // Re-announce ourselves and re-pull peers' cursors on next change.
      this.pendingAwareness.add(this.doc.clientID);
      this.flushAwareness();
      this.sendSyncRequest();
    }
  }

  private emitPresence() {
    if (!this.channel) return;
    const state = this.channel.presenceState<PresenceUser>();
    const byUser = new Map<string, PresenceUser>();
    for (const entries of Object.values(state)) {
      for (const entry of entries) {
        byUser.set(entry.userId, {
          userId: entry.userId,
          name: entry.name,
          color: entry.color,
          avatarUrl: entry.avatarUrl,
        });
      }
    }
    this.emit("presence", [[...byUser.values()]]);
  }

  // --- Persistence ---------------------------------------------------------

  private markDirty() {
    this.dirty = true;
    this.conflictRetries = 0;
  }

  private schedulePersist() {
    if (this.persistDebounce) clearTimeout(this.persistDebounce);
    this.persistDebounce = setTimeout(() => void this.flushPersist(), PERSIST_DEBOUNCE_MS);
    if (!this.persistMaxWait) {
      this.persistMaxWait = setTimeout(() => void this.flushPersist(), PERSIST_MAX_WAIT_MS);
    }
  }

  private async flushPersist() {
    if (this.persistDebounce) clearTimeout(this.persistDebounce);
    if (this.persistMaxWait) clearTimeout(this.persistMaxWait);
    this.persistDebounce = null;
    this.persistMaxWait = null;
    if (!this.dirty || this.persisting || this.destroyed) return;

    this.persisting = true;
    this.dirty = false;
    try {
      const res = await savePageState(this.supabase, this.pageId, this.doc, this.version);
      if (res.ok) {
        this.version = res.version;
        this.conflictRetries = 0;
      } else if (this.conflictRetries < MAX_CONFLICT_RETRIES) {
        // Another client bumped the row first. Refetch the version and retry;
        // our snapshot already includes their changes via the live broadcast.
        this.conflictRetries++;
        const { data } = await this.supabase
          .from("pages")
          .select("ydoc_version")
          .eq("id", this.pageId)
          .maybeSingle();
        this.version = data?.ydoc_version ?? this.version;
        this.dirty = true;
        this.schedulePersist();
      }
    } catch (err) {
      console.error("[yjs] failed to persist page state", err);
      this.dirty = true;
    } finally {
      this.persisting = false;
    }
  }

  // --- Lifecycle helpers ---------------------------------------------------

  private handleResume = () => {
    if (this.subscribed) this.sendSyncRequest();
  };

  private handleVisibility = () => {
    if (document.visibilityState === "hidden") this.handleFlush();
  };

  private handleFlush = () => {
    if (this.dirty) void this.flushPersist();
  };

  // --- Chunking ------------------------------------------------------------

  private broadcastUpdate(
    event: "update" | "sync-reply",
    bytes: Uint8Array,
    extra: Record<string, unknown>
  ) {
    if (!this.channel) return;
    const mid = crypto.randomUUID();
    const n = Math.max(1, Math.ceil(bytes.length / MAX_CHUNK_BYTES));
    for (let i = 0; i < n; i++) {
      const slice = bytes.subarray(i * MAX_CHUNK_BYTES, (i + 1) * MAX_CHUNK_BYTES);
      void this.channel.send({
        type: "broadcast",
        event,
        payload: { s: this.connId, mid, i, n, d: toBase64(slice), ...extra },
      });
    }
  }

  private reassemble(payload: ChunkMsg): Uint8Array | null {
    if (payload.n === 1) return fromBase64(payload.d);
    let buf = this.chunkBuffers.get(payload.mid);
    if (!buf) {
      buf = { parts: new Array(payload.n), received: 0 };
      this.chunkBuffers.set(payload.mid, buf);
    }
    if (!buf.parts[payload.i]) {
      buf.parts[payload.i] = fromBase64(payload.d);
      buf.received++;
    }
    if (buf.received < payload.n) return null;
    this.chunkBuffers.delete(payload.mid);
    const total = buf.parts.reduce((sum, part) => sum + (part?.length ?? 0), 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const part of buf.parts) {
      if (part) {
        out.set(part, offset);
        offset += part.length;
      }
    }
    return out;
  }

  destroy() {
    this.destroyed = true;
    if (this.persistDebounce) clearTimeout(this.persistDebounce);
    if (this.persistMaxWait) clearTimeout(this.persistMaxWait);
    if (this.awarenessThrottle) clearTimeout(this.awarenessThrottle);
    this.doc.off("update", this.handleDocUpdate);
    this.awareness.off("update", this.handleAwarenessUpdate);
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.handleResume);
      window.removeEventListener("focus", this.handleResume);
      window.removeEventListener("pagehide", this.handleFlush);
      document.removeEventListener("visibilitychange", this.handleVisibility);
    }
    // Best-effort final save of any unsynced local edits.
    if (this.dirty) void this.flushPersist();
    if (this.channel) {
      void this.supabase.removeChannel(this.channel);
      this.channel = null;
    }
    super.destroy();
  }
}
