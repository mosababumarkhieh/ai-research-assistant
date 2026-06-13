import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-rule bg-paper/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="font-display text-lg font-semibold">
            Margins
          </Link>
          <Link href="/dashboard" className="text-sm text-ink-soft hover:text-ink">
            Library
          </Link>
          <Link href="/chat" className="text-sm text-ink-soft hover:text-ink">
            Ask
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden font-mono text-xs text-ink-soft sm:inline">
              {session.user.email}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button className="rounded-md border border-rule bg-sheet px-3 py-1.5 text-xs font-medium hover:border-ink-soft">
                Sign out
              </button>
            </form>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
