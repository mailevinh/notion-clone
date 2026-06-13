// A fixed palette of readable cursor/avatar colors. We pick deterministically
// from a user id so the same person always gets the same color across sessions
// and devices without storing it.
const PALETTE = [
  "#e03e3e",
  "#d9730d",
  "#dfab01",
  "#0f7b6c",
  "#0b6e99",
  "#6940a5",
  "#ad1a72",
  "#e255a1",
  "#337ea9",
  "#9065b0",
];

export function colorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}
