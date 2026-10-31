"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { dashIcon } from "@/lib/dashboard";
import { planById, type PlanId } from "@/lib/plans";
import { Icon } from "../ui";

type Props = { title: string; image?: string; required: PlanId; current: PlanId | null; onClose: () => void };

export function UpgradePrompt({ title, image, required, current, onClose }: Props) {
  const need = planById(required);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal aria-labelledby="upgrade-title" className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 animate-[fade-in_250ms_both] bg-black/75 backdrop-blur-sm" />
      <div className="relative w-full max-w-[420px] animate-[preview-in_350ms_cubic-bezier(0.16,1,0.3,1)_both] overflow-hidden rounded-3xl bg-[#0E0E0E] outline outline-1 -outline-offset-1 outline-white/10">
        <div className="relative h-36">
          {image && <Image src={image} alt="" fill sizes="420px" className="object-cover opacity-70" />}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,14,14,0)_0%,#0E0E0E_100%)]" />
          <span className="absolute bottom-0 left-6 flex size-14 translate-y-1/2 items-center justify-center rounded-2xl bg-brand shadow-glow">
            <Icon name={dashIcon(need.icon)} className="size-7 text-white" />
          </span>
        </div>
        <div className="flex flex-col gap-4 p-6 pt-10">
          <div>
            <h2 id="upgrade-title" className="text-xl font-medium text-white">
              {current ? `Upgrade to ${need.name} to play` : "Subscribe to start playing"}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#D0D0D0]">
              {current
                ? `${title} needs the ${need.name} plan. You're on ${planById(current).name} — upgrade to unlock it and everything else in ${need.name}.`
                : `${title} streams on the ${need.name} plan or higher. Pick a plan and you'll be in the queue in seconds.`}
            </p>
          </div>
          <ul className="flex flex-col gap-1.5">
            {need.features.slice(0, 3).map((f) => (
              <li key={f} className="flex items-center gap-2 text-sm text-[#BFBFBF]">
                <span className="flex size-4 items-center justify-center rounded-full bg-brand text-[9px] text-white">✓</span>
                {f}
              </li>
            ))}
          </ul>
          <div className="flex gap-2.5">
            <Link
              href={`/dashboard/subscription?plan=${required}&game=${encodeURIComponent(title)}`}
              onClick={onClose}
              className="flex h-10 flex-1 items-center justify-center rounded-md bg-brand text-sm font-bold text-white shadow-glow transition-all hover:-translate-y-0.5 hover:brightness-110"
            >
              {current ? `Upgrade to ${need.name}` : "See plans"}
            </Link>
            <button type="button" onClick={onClose} className="h-10 rounded-md px-4 text-sm text-[#D0D0D0] outline outline-1 -outline-offset-1 outline-white/15 hover:text-white">
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
