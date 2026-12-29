import { BookOpen, Home } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4">
      <div className="glass w-full max-w-md space-y-5 rounded-3xl p-6 text-center sm:p-8">
        <div className="text-5xl font-bold gradient-text">404</div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold">Page not found</h1>
          <p className="text-sm text-muted-foreground">
            The page you&apos;re looking for doesn&apos;t exist or may have been moved.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium btn-gradient btn-gradient-hover"
          >
            <Home className="h-4 w-4" /> Go home
          </Link>
          <Link
            href="/subjects"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/10"
          >
            <BookOpen className="h-4 w-4" /> Browse subjects
          </Link>
        </div>
      </div>
    </div>
  );
}
