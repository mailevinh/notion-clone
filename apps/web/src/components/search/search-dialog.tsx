"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { FileTextIcon, SearchIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

// search_pages wraps matches in ⟪…⟫ (see the migration: ts_headline does not
// escape HTML, so the server never emits tags and we render nodes here).
function renderSnippet(snippet: string) {
  return snippet.split(/⟪|⟫/).map((part, i) =>
    i % 2 === 1 ? (
      <b key={i} className="text-foreground font-semibold">
        {part}
      </b>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function SearchDialog({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query.trim(), 250);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { data: results, isFetching } = useQuery({
    queryKey: ["search", workspaceId, debouncedQuery],
    enabled: open && debouncedQuery.length > 0,
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("search_pages", {
        p_workspace_id: workspaceId,
        p_query: debouncedQuery,
      });
      if (error) throw error;
      return data;
    },
  });

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="justify-start gap-2 font-normal"
        onClick={() => setOpen(true)}
      >
        <SearchIcon className="text-muted-foreground" />
        Search
        <kbd className="text-muted-foreground ml-auto text-xs">⌘K</kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setQuery("");
        }}
        title="Search pages"
        description="Search every page in this workspace"
        shouldFilter={false}
      >
        <CommandInput
          placeholder="Search pages…"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>
            {debouncedQuery
              ? isFetching
                ? "Searching…"
                : "No results found."
              : "Type to search titles and page text."}
          </CommandEmpty>
          {!!results?.length && (
            <CommandGroup heading="Pages">
              {results.map((r) => (
                <CommandItem
                  key={r.id}
                  value={r.id}
                  onSelect={() => {
                    setOpen(false);
                    setQuery("");
                    router.push(`/w/${workspaceId}/p/${r.id}`);
                  }}
                >
                  <span className="flex size-4 shrink-0 items-center justify-center">
                    {r.icon ?? <FileTextIcon className="text-muted-foreground size-4" />}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate">{r.title || "Untitled"}</span>
                    {r.snippet && (
                      <span className="text-muted-foreground truncate text-xs">
                        {renderSnippet(r.snippet)}
                      </span>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
