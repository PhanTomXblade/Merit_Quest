"use client";

import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { type ContactMessageInput, contactMessageSchema } from "@meritquest/shared";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Mail, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

export default function ContactPage() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactMessageInput>({
    resolver: zodResolver(contactMessageSchema),
    defaultValues: { name: "", email: "", subject: "", message: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ContactMessageInput) =>
      apiFetch("/api/contact", {
        method: "POST",
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      toast.success("Message sent! We will get back to you soon.");
      reset();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not send message");
    },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">
          <span className="gradient-text">Contact Us</span>
        </h1>
        <p className="mt-1 text-muted-foreground">
          Have feedback, a question, or a partnership inquiry? Reach out anytime.
        </p>
      </div>

      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <form onSubmit={handleSubmit((vals) => mutation.mutate(vals))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Your Name</Label>
              <Input id="c-name" placeholder="Student Name" {...register("name")} />
              {errors.name && <p className="text-xs text-rose-400">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-email">Email Address</Label>
              <Input
                id="c-email"
                type="email"
                placeholder="you@example.com"
                {...register("email")}
              />
              {errors.email && <p className="text-xs text-rose-400">{errors.email.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-subject">Subject</Label>
            <Input id="c-subject" placeholder="How can we help?" {...register("subject")} />
            {errors.subject && <p className="text-xs text-rose-400">{errors.subject.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-message">Message</Label>
            <Textarea
              id="c-message"
              rows={5}
              placeholder="Write your message..."
              {...register("message")}
            />
            {errors.message && <p className="text-xs text-rose-400">{errors.message.message}</p>}
          </div>

          <Button type="submit" disabled={mutation.isPending} className="w-full" size="lg">
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Send className="h-4 w-4" /> Send Message
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-xs text-muted-foreground">
          <Mail className="h-4 w-4 shrink-0" /> Direct email:{" "}
          <a
            href="mailto:meritquest002@gmail.com"
            className="break-all text-[var(--brand-cyan)] hover:underline"
          >
            meritquest002@gmail.com
          </a>
        </div>
      </div>
    </div>
  );
}
