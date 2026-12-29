"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resendVerificationEmail } from "@/lib/auth-client";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type VerifyStatus = "loading" | "success" | "error";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = searchParams.get("token");
  const hasAttempted = useRef(false);

  const [status, setStatus] = useState<VerifyStatus>(token ? "loading" : "error");
  const [errorMessage, setErrorMessage] = useState<string>(
    token ? "" : "Missing verification token",
  );
  const [resendEmail, setResendEmail] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token || hasAttempted.current) return;
    hasAttempted.current = true;

    const verify = async () => {
      try {
        const res = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
          method: "GET",
          credentials: "include",
        });

        if (!res.ok) {
          setStatus("error");
          setErrorMessage("Invalid or expired verification link");
          return;
        }

        const data = (await res.json().catch(() => null)) as { status?: boolean } | null;
        if (data?.status) {
          setStatus("success");
          void queryClient.invalidateQueries({ queryKey: ["email-verified-check"] });
          void queryClient.invalidateQueries({ queryKey: ["profile"] });
          router.refresh();
        } else {
          setStatus("error");
          setErrorMessage("Invalid or expired verification link");
        }
      } catch {
        setStatus("error");
        setErrorMessage("Invalid or expired verification link");
      }
    };

    void verify();
  }, [token, router, queryClient]);

  const handleResend = async (e: FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim() || resending) return;
    setResending(true);
    try {
      await resendVerificationEmail(resendEmail.trim());
      toast.success("Verification email sent! Please check your inbox.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send verification email");
    } finally {
      setResending(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-md py-8">
        <div className="glass-strong rounded-3xl p-6 sm:p-8 text-center">
          <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-[var(--brand-cyan)]" />
          <h1 className="text-2xl font-bold">Verifying your email...</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Please wait while we confirm your verification link.
          </p>
        </div>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="mx-auto max-w-md py-8">
        <div className="glass-strong rounded-3xl p-6 sm:p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/20 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold">Email verified!</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your MeritQuest account has been verified. You&apos;re all set to continue.
          </p>
          <div className="mt-6">
            <Button asChild className="w-full" size="lg">
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-rose-500/20 text-rose-400">
            <XCircle className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold">Verification failed</h1>
          <p className="mt-2 text-sm text-muted-foreground">{errorMessage}</p>
        </div>

        <form onSubmit={handleResend} className="mt-6 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="resend-email">Email address</Label>
            <Input
              id="resend-email"
              type="email"
              required
              placeholder="you@example.com"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={resending} className="w-full" size="lg">
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Resend verification email"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          <Link href="/login" className="text-[var(--brand-cyan)] hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md py-8">
          <div className="glass-strong rounded-3xl p-6 sm:p-8 text-center">
            <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-[var(--brand-cyan)]" />
            <h1 className="text-2xl font-bold">Verifying your email...</h1>
          </div>
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
