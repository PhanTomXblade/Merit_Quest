"use client";

import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";

const PUBLIC_OR_AUTH_PATHS = [
  "/about",
  "/contact",
  "/privacy-policy",
  "/login",
  "/register",
  "/verify-email",
] as const;

function isPublicOrAuthPath(pathname: string | null): boolean {
  if (!pathname || pathname === "/") return true;
  return PUBLIC_OR_AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function EmailVerificationGate({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  const isPublic = isPublicOrAuthPath(pathname);
  const isUnverifiedInSession = Boolean(!isPublic && session?.user && !session.user.emailVerified);

  const { data: freshSession, isLoading: isCheckingFresh } = useQuery({
    queryKey: ["email-verified-check", session?.user?.id],
    queryFn: () => apiFetch<{ user?: { emailVerified?: boolean } | null }>("/api/auth/session"),
    enabled: isUnverifiedInSession,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const isVerified = Boolean(session?.user?.emailVerified || freshSession?.user?.emailVerified);
  const isBlocked = Boolean(
    !isPublic && session?.user && !isPending && !isCheckingFresh && !isVerified,
  );

  useEffect(() => {
    if (isBlocked) {
      router.replace("/verify-email");
    }
  }, [isBlocked, router]);

  if (isPublic) {
    return <>{children}</>;
  }

  if (isUnverifiedInSession && (isCheckingFresh || !isVerified)) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  return <>{children}</>;
}
