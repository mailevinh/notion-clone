import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileTextIcon, UsersIcon, ZapIcon } from "lucide-react";

export default function LandingPage() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2 font-semibold">
          <FileTextIcon className="size-5" />
          Notion Clone
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" asChild>
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild>
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto flex max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Your ideas, docs &amp; projects. Together.
        </h1>
        <p className="text-muted-foreground max-w-xl text-lg">
          A collaborative workspace for you and your friends — write, plan, and organize in
          connected pages that sync in real time on every device.
        </p>
        <div className="flex gap-3">
          <Button size="lg" asChild>
            <Link href="/signup">Get started — it&apos;s free</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/login">Log in</Link>
          </Button>
        </div>
        <div className="text-muted-foreground mt-12 grid grid-cols-1 gap-6 text-sm sm:grid-cols-3">
          <div className="flex flex-col items-center gap-2">
            <FileTextIcon className="size-6" />
            <span>Nested pages with a block-based editor</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <UsersIcon className="size-6" />
            <span>Invite friends into shared workspaces</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ZapIcon className="size-6" />
            <span>Real-time sync with live cursors</span>
          </div>
        </div>
      </section>
    </main>
  );
}
