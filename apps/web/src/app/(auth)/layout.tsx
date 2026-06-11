import Link from "next/link";
import { FileTextIcon } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="px-6 py-4">
        <Link href="/" className="flex w-fit items-center gap-2 font-semibold">
          <FileTextIcon className="size-5" />
          Notion Clone
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 pb-24">{children}</main>
    </div>
  );
}
