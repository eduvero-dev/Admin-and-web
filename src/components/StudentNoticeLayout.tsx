import Link from "next/link";
import type { ReactNode } from "react";

interface StudentNoticeLayoutProps {
  eyebrow: string;
  title: string;
  introduction: string;
  children: ReactNode;
}

export function StudentNoticeLayout({
  eyebrow,
  title,
  introduction,
  children,
}: StudentNoticeLayoutProps) {
  return (
    <main className="min-h-screen bg-[#050a0f] px-4 py-10 text-white selection:bg-cyan-500/30">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-cyan-400 hover:text-cyan-300"
        >
          <span aria-hidden="true">←</span> Back to Eduvero Student
        </Link>

        <article className="glass-card overflow-hidden rounded-[2rem]">
          <header className="border-b border-white/10 bg-white/[0.03] px-6 py-8 sm:px-10">
            <p className="mb-3 text-[10px] font-black uppercase tracking-[0.25em] text-cyan-400">
              {eyebrow}
            </p>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60">{introduction}</p>
          </header>

          <div className="space-y-8 px-6 py-8 text-sm leading-7 text-white/70 sm:px-10">
            {children}
          </div>
        </article>

        <nav
          aria-label="Student policy links"
          className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-3 text-[10px] font-bold uppercase tracking-widest text-white/40"
        >
          <Link href="/student-acceptable-use" className="hover:text-cyan-400">
            Acceptable Use
          </Link>
          <Link href="/student-privacy" className="hover:text-cyan-400">
            Privacy & Monitoring
          </Link>
          <Link href="/student-support" className="hover:text-cyan-400">
            Student Support
          </Link>
        </nav>
      </div>
    </main>
  );
}

export function NoticeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-black text-white">{title}</h2>
      {children}
    </section>
  );
}
