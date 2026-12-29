"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { resendVerificationEmail, signOut, useSession } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { type UpdateProfileInput, updateProfileSchema } from "@meritquest/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Camera, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

interface ProfileResponse {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified?: boolean;
    image: string | null;
    createdAt: string;
  };
  stats: {
    totalExams: number;
    avgScore: number;
    bestScore: number;
  };
}

export default function ProfilePage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!isPending && !session?.user) router.push("/login");
  }, [isPending, session, router]);

  const { data, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: () => apiFetch<ProfileResponse>("/api/profile"),
    enabled: !!session?.user,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: "" },
  });

  useEffect(() => {
    if (data?.user?.name) {
      reset({ name: data.user.name });
    }
  }, [data?.user?.name, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: UpdateProfileInput) =>
      apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile updated!");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not update profile");
    },
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return apiFetch<{ provider: string }>("/api/profile/avatar", {
        method: "POST",
        body: fd,
      });
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success(`Avatar updated (${res.provider})`);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Avatar upload failed");
    },
  });

  if (isPending || isLoading || !data?.user) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  const { user, stats } = data;

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      avatarMutation.mutate(file);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="glass-strong rounded-3xl p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative shrink-0">
            {user.image ? (
              <img
                src={user.image}
                alt={user.name}
                className="h-20 w-20 rounded-2xl object-cover"
              />
            ) : (
              <div className="grid h-20 w-20 place-items-center rounded-2xl btn-gradient text-3xl font-bold">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <label
              className="absolute -right-2 -bottom-2 grid h-9 w-9 place-items-center rounded-full btn-gradient cursor-pointer shadow-lg sm:h-8 sm:w-8"
              title="Upload avatar"
            >
              <Camera className="h-4 w-4" />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </label>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-bold">{user.name}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <p className="break-all text-sm text-muted-foreground">{user.email}</p>
              {user.emailVerified ? (
                <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                    Unverified
                  </span>
                  <button
                    type="button"
                    disabled={resending}
                    onClick={async () => {
                      setResending(true);
                      try {
                        await resendVerificationEmail(user.email);
                        toast.success("Verification email sent! Please check your inbox.");
                      } catch (err) {
                        toast.error(
                          err instanceof Error ? err.message : "Could not send verification email",
                        );
                      } finally {
                        setResending(false);
                      }
                    }}
                    className="text-xs text-[var(--brand-cyan)] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {resending ? "Sending..." : "Resend verification"}
                  </button>
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Joined {format(new Date(user.createdAt), "MMM d, yyyy")}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass rounded-2xl p-5 text-center">
          <div className="text-xs text-muted-foreground">Exams</div>
          <div className="mt-1 text-2xl font-bold gradient-text">{stats.totalExams}</div>
        </div>
        <div className="glass rounded-2xl p-5 text-center">
          <div className="text-xs text-muted-foreground">Best score</div>
          <div className="mt-1 text-2xl font-bold gradient-text">{stats.bestScore}%</div>
        </div>
        <div className="glass rounded-2xl p-5 text-center">
          <div className="text-xs text-muted-foreground">Average</div>
          <div className="mt-1 text-2xl font-bold gradient-text">{stats.avgScore}%</div>
        </div>
      </div>

      <div className="glass rounded-2xl p-6">
        <h2 className="text-lg font-semibold">Edit profile</h2>
        <form
          onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
          className="mt-4 space-y-3"
        >
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">Display name</Label>
            <Input id="profile-name" {...register("name")} />
            {errors.name && <p className="text-xs text-rose-400">{errors.name.message}</p>}
          </div>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Save changes"
            )}
          </Button>
        </form>
      </div>

      <Button
        variant="destructive"
        className="w-full"
        onClick={async () => {
          await signOut();
          router.push("/");
          router.refresh();
        }}
      >
        Sign out
      </Button>
    </div>
  );
}
