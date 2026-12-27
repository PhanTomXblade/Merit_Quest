export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">
        <span className="gradient-text">Privacy Policy</span>
      </h1>
      <div className="glass rounded-3xl p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          MeritQuest respects your privacy and collects only the information needed to provide
          personalized exam preparation, leaderboards, wrong-answer revision, bookmarks, and AI
          Tutor explanations.
        </p>
        <p>
          Account credentials are securely hashed, sessions are managed via HTTP-only cookies, and
          exam history is stored in our PostgreSQL database solely for your analytics and ranking.
        </p>
        <p>
          For any privacy questions or data deletion requests, contact{" "}
          <a
            href="mailto:meritquest002@gmail.com"
            className="text-[var(--brand-cyan)] hover:underline"
          >
            meritquest002@gmail.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}
