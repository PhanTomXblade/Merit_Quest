"use client";

import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function LatestResultRedirectPage() {
  const router = useRouter();
  const { data, isError } = useQuery({
    queryKey: ["latest-result"],
    queryFn: () => apiFetch<{ result: { id: string } }>("/api/exams/results/latest"),
    retry: false,
  });

  useEffect(() => {
    if (data?.result?.id) {
      router.replace(`/result/${data.result.id}`);
    } else if (isError) {
      router.replace("/dashboard");
    }
  }, [data, isError, router]);

  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
    </div>
  );
}
