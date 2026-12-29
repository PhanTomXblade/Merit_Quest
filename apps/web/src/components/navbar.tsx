"use client";

import { ThemeToggle } from "@/components/theme-toggle";
import { signOut, useSession } from "@/lib/auth-client";
import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const PUBLIC_LINKS = [
  { href: "/", label: "Home" },
  { href: "/subjects", label: "Subjects" },
  { href: "/random-exam", label: "Random Exam" },
  { href: "/study", label: "Study Notes" },
  { href: "/live", label: "Live Exams" },
  { href: "/ai-teacher", label: "AI Tutor" },
  { href: "/leaderboard", label: "Leaderboard" },
];

export function Navbar() {
  const { data: session } = useSession();
  const user = session?.user;
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void pathname;
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const links = user
    ? [{ href: "/dashboard", label: "Dashboard" }, ...PUBLIC_LINKS.slice(1)]
    : PUBLIC_LINKS;

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 w-full px-4 sm:px-6">
      <div className="glass mx-auto mt-3 flex max-w-7xl items-center justify-between rounded-2xl px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center cursor-pointer"
          aria-label="MeritQuest home"
        >
          <img src="/logo.png" alt="MeritQuest" className="h-9 w-auto sm:h-11 lg:h-12" />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1">
          {links.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-all duration-150 xl:px-3 ${
                  active
                    ? "bg-white/10 text-foreground"
                    : "text-muted-foreground hover:bg-white/10 hover:text-foreground"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          {user ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/5"
              >
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="grid h-8 w-8 place-items-center rounded-full btn-gradient text-sm font-semibold">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-sm font-medium">{user.name.split(" ")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg p-2 text-muted-foreground transition-all hover:bg-white/10 hover:text-foreground cursor-pointer"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm transition-all hover:bg-white/10 hover:-translate-y-0.5"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg px-4 py-1.5 text-sm btn-gradient btn-gradient-hover"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-lg transition-all hover:bg-white/10 cursor-pointer"
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="mobile-nav-menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-nav-menu"
          className="lg:hidden glass mx-auto mt-2 max-w-7xl rounded-2xl p-3"
        >
          <div className="flex flex-col gap-1">
            {links.map((l) => {
              const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-11 items-center rounded-lg px-3 py-2.5 text-sm ${
                    active ? "bg-white/10 font-medium" : "hover:bg-white/5"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
            <div className="my-1 h-px bg-white/10" />
            {user ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-lg px-3 py-2.5 text-sm hover:bg-white/5"
                >
                  Profile ({user.name})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    void handleSignOut();
                  }}
                  className="flex min-h-11 items-center rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white/5"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-lg px-3 py-2.5 text-sm hover:bg-white/5"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center justify-center rounded-lg px-3 py-2.5 text-center text-sm btn-gradient btn-gradient-hover"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
