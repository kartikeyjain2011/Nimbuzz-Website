import { ClerkFailed, ClerkLoading } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { scenes } from "@/lib/media";
import { NimbusMark } from "./ui";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-16">
      <Image src={scenes.hero} alt="" fill priority sizes="100vw" className="animate-[ken-burns_20s_ease-out_both] object-cover opacity-50" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.35)_0%,#000_75%)]" />
      <span aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[320px] w-[700px] -translate-x-1/2 animate-[glow-drift_10s_ease-in-out_infinite] rounded-full bg-brand/25 blur-[120px]" />

      <div className="relative flex w-full max-w-[420px] animate-[fade-in_700ms_cubic-bezier(0.16,1,0.3,1)_both] flex-col items-center gap-6">
        <Link href="/" aria-label="Nimbus home" className="flex items-center gap-3">
          <NimbusMark className="h-9 w-[54px]" />
          <span className="text-xl font-bold tracking-[0.35em] text-white">NIMBUS</span>
        </Link>
        <div className="text-center">
          <h1 className="text-2xl font-medium text-white sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-[#D0D0D0]">{subtitle}</p>
        </div>
        <ClerkLoading>
          <span className="size-8 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-label="Loading" />
        </ClerkLoading>
        <ClerkFailed>
          <p className="max-w-sm rounded-xl bg-[#ED0C0C]/10 px-4 py-3 text-center text-sm text-[#ff8a8a] outline outline-1 -outline-offset-1 outline-[#ED0C0C]/40">
            Sign-in couldn&apos;t load. Please refresh the page or try again in a moment.
          </p>
        </ClerkFailed>
        {children}
      </div>
    </main>
  );
}
