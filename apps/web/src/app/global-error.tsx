"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0c1313] text-slate-100 antialiased">
        <div className="grid min-h-screen place-items-center px-4">
          <div className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-xl sm:p-8">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold">Application Error</h1>
              <p className="text-sm text-slate-400">
                A critical error occurred. Reload the page to recover.
              </p>
            </div>
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" /> Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
