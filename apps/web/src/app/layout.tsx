import { EmailVerificationGate } from "@/components/email-verification-gate";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { Providers } from "@/components/providers";
import { VerificationBanner } from "@/components/verification-banner";
import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  weight: ["500", "600", "700"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-noto-bengali",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MeritQuest — Exam Preparation & Learning Platform",
  description:
    "Practice MCQs, take live exams, ask AI Tutor, revise study notes, and climb the leaderboard.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${inter.variable} ${notoBengali.variable}`}
    >
      <body className="antialiased">
        <Providers>
          <Navbar />
          <VerificationBanner />
          <main className="page-enter mx-auto min-h-[75vh] max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
            <EmailVerificationGate>{children}</EmailVerificationGate>
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
