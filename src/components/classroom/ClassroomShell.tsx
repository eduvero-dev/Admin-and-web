import Image from "next/image";
import type { ReactNode } from "react";

export function ClassroomShell({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#050a0f] px-4 py-6 text-white font-sans">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-6 flex items-center gap-3 border-b border-white/10 pb-5">
          <div className="relative h-11 w-11 overflow-hidden rounded-2xl">
            <Image src="/adaptive-icon.png" alt="Eduvero" fill className="object-contain" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">
              {eyebrow}
            </p>
            <h1 className="text-xl font-bold">{title}</h1>
          </div>
        </header>
        {children}
      </div>
    </main>
  );
}

export function ClassroomCard({ children }: { children: ReactNode }) {
  return <section className="glass-card rounded-3xl p-6 md:p-8">{children}</section>;
}

export function ClassroomStatus({
  title,
  message,
  tone = "neutral",
}: {
  title: string;
  message: string;
  tone?: "neutral" | "error" | "success";
}) {
  const toneClass =
    tone === "error"
      ? "border-red-500/20 bg-red-500/10 text-red-200"
      : tone === "success"
        ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-100"
        : "border-cyan-500/20 bg-cyan-500/10 text-white/70";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-2xl border p-5 ${toneClass}`}>
      <h2 className="mb-1 font-bold text-white">{title}</h2>
      <p className="text-sm leading-relaxed">{message}</p>
    </div>
  );
}
