"use client";

import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { resendVerificationEmail, useSession } from "@/lib/auth-client";
import { useQuery } from "@tanstack/react-query";
import { Loader2, MailWarning } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function VerificationBanner() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const needsVerificationCheck = Boolean(
    session?.user && !session.user.emailVerified && !pathname?.startsWith("/verify-email"),
  );

  const { data: freshSession, isLoading } = useQuery({
    queryKey: ["email-verified-check", session?.user?.id],
    queryFn: () => apiFetch<{ user?: { emailVerified?: boolean } | null }>("/api/auth/session"),
    enabled: needsVerificationCheck,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!needsVerificationCheck || isLoading || !session?.user || freshSession?.user?.emailVerified) {
    return null;
  }

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    setResending(true);
    try {
      await resendVerificationEmail(session.user.email);
      setCooldown(30);
      toast.success("Verification email sent! Please check your inbox.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send verification email");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto mt-3 max-w-7xl px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm">
        <div className="flex min-w-0 flex-1 items-start gap-2.5 text-amber-200 sm:items-center">
          <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-400 sm:mt-0" />
          <span className="min-w-0 break-words">
            Your email (
            <span className="break-all font-medium text-foreground">{session.user.email}</span>) is
            not verified yet.
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={resending || cooldown > 0}
          onClick={handleResend}
          className="h-10 border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 sm:h-8"
        >
          {resending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : cooldown > 0 ? (
            `Resend email (${cooldown}s)`
          ) : (
            "Resend email"
          )}
        </Button>
      </div>
    </div>
  );
}
