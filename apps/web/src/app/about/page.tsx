import { BookOpen, Briefcase, GraduationCap, Mail, MapPin } from "lucide-react";

function InfoRow({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 text-sm">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}

export default function AboutPage() {
  return (
    <div className="space-y-10">
      <section aria-labelledby="founder-heading">
        <h1 id="founder-heading" className="text-3xl font-bold sm:text-4xl">
          <span className="gradient-text">Meet the Founder</span>
        </h1>

        <div className="mt-6 glass rounded-2xl p-6 sm:p-8">
          <div className="grid gap-8 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
            <div className="mx-auto md:mx-0">
              <div className="relative h-48 w-48 overflow-hidden rounded-2xl border border-white/10 shadow-xl sm:h-56 sm:w-56">
                <img
                  src="/fahim.jpeg"
                  alt="Portrait of Abdullah Fahim, Founder and Developer of Merit Quest"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="min-w-0 space-y-4">
              <div>
                <h2 className="text-2xl font-bold">Abdullah Fahim</h2>
                <p className="text-sm text-muted-foreground">
                  Founder and Developer of Merit Quest
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <InfoRow icon={Briefcase}>Founder &amp; Developer, Merit Quest</InfoRow>
                <InfoRow icon={GraduationCap}>Gopalganj Science and Technology University</InfoRow>
                <InfoRow icon={BookOpen}>Computer Science and Engineering</InfoRow>
                <InfoRow icon={MapPin}>Narsingdi, Bangladesh</InfoRow>
                <InfoRow icon={Mail}>
                  <a
                    href="mailto:meritquest002@gmail.com"
                    className="underline-offset-4 hover:text-foreground hover:underline"
                  >
                    meritquest002@gmail.com
                  </a>
                </InfoRow>
              </div>

              <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                <p>
                  Hello, I am <span className="font-medium text-foreground">Abdullah Fahim</span>,
                  the founder and developer of Merit Quest. I created Merit Quest to make learning
                  and examination preparation easier, smarter, and more accessible for students.
                </p>
                <p>
                  Merit Quest combines subject-based MCQ practice, live and random examinations,
                  performance analysis, study materials, bookmarks, wrong-answer practice,
                  leaderboards, and AI-powered educational assistance in one platform.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
