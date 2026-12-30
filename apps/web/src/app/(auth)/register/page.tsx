"use client";

import { GoogleAuthButton } from "@/components/google-auth-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { resendVerificationEmail, signUp } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { type RegisterInput, registerSchema } from "@meritquest/shared";
import { Loader2, MailCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

export default function RegisterPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [checkingVerification, setCheckingVerification] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const res = await signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
    });

    if (res.error) {
      setServerError(res.error.message ?? "Could not create account");
      return;
    }

    setRegisteredEmail(values.email);
    setResendCooldown(30);
    toast.success("Account created! A verification message has been sent to your email.");
  };

  const handleResend = async () => {
    if (!registeredEmail || resending || resendCooldown > 0) return;
    setResending(true);
    try {
      await resendVerificationEmail(registeredEmail);
      setResendCooldown(30);
      toast.success("Verification email sent! Please check your inbox.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resend verification email");
    } finally {
      setResending(false);
    }
  };

  const handleCheckVerified = async () => {
    if (checkingVerification) return;
    setCheckingVerification(true);
    try {
      const res = await apiFetch<{ user?: { emailVerified?: boolean } | null }>(
        "/api/auth/session",
      );
      if (res?.user?.emailVerified) {
        toast.success("Email verified! Redirecting to dashboard...");
        window.location.href = "/dashboard";
      } else {
        toast.info("Please verify your email via the link in your inbox first.");
      }
    } catch {
      toast.error("Could not check verification status. Please try again.");
    } finally {
      setCheckingVerification(false);
    }
  };

  if (registeredEmail) {
    return (
      <div className="mx-auto max-w-md py-8">
        <div className="glass-strong rounded-3xl p-6 sm:p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl btn-gradient">
            <MailCheck className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold">Verify your email</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Email verification is required before accessing exams and other features. We&apos;ve
            sent a verification link to{" "}
            <span className="font-medium text-foreground">{registeredEmail}</span>. Open the link in
            that email to verify your account.
          </p>

          <div className="mt-6 space-y-3">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={resending || resendCooldown > 0}
              onClick={handleResend}
            >
              {resending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : resendCooldown > 0 ? (
                `Resend verification email (${resendCooldown}s)`
              ) : (
                "Resend verification email"
              )}
            </Button>

            <Button
              type="button"
              className="w-full"
              size="lg"
              disabled={checkingVerification}
              onClick={handleCheckVerified}
            >
              {checkingVerification ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "I've verified my email — Continue"
              )}
            </Button>
          </div>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            <Link href="/login" className="text-[var(--brand-cyan)] hover:underline">
              Back to Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl btn-gradient">
            <UserPlus className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Start practicing MCQs and tracking your progress
          </p>
        </div>

        <GoogleAuthButton onError={setServerError} disabled={isSubmitting} />

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-white/10" />
          <span>or continue with email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Full Name</Label>
            <Input id="name" placeholder="Abdullah Fahim" {...register("name")} />
            {errors.name && <p className="text-xs text-rose-400">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="you@example.com" {...register("email")} />
            {errors.email && <p className="text-xs text-rose-400">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="At least 6 characters"
              {...register("password")}
            />
            {errors.password && <p className="text-xs text-rose-400">{errors.password.message}</p>}
          </div>

          {serverError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {serverError}
            </div>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Get Started"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="text-[var(--brand-cyan)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
