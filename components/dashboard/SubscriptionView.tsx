"use client";

import Image from "next/image";
import { useState } from "react";
import { dashIcon } from "@/lib/dashboard";
import { scenes } from "@/lib/media";
import { Reveal } from "../Reveal";
import { Icon } from "../ui";

const durations = [
  { months: 1, label: "1 Month", discount: 0 },
  { months: 3, label: "3 Months", discount: 0.05 },
  { months: 6, label: "6 Months", discount: 0.1 },
  { months: 12, label: "12 Months", discount: 0.2 },
];

const plans = [
  {
    name: "Basic",
    icon: "famicons_game-controller-outline",
    blurb: "Jump into cloud gaming with no hardware.",
    price: 799,
    features: ["1080p at 60 FPS", "3-hour session length", "Standard queue priority", "10 GB cloud saves"],
    gpu: "RTX 3060 / 8 GB VRAM",
  },
  {
    name: "Pro",
    icon: "ep_monitor",
    blurb: "High frame rates and no queue wait.",
    price: 1499,
    features: ["1440p at 120 FPS", "Ray tracing enabled", "No queue priority", "50 GB cloud saves", "5.1 surround sound"],
    gpu: "RTX 4070 Ti / 16 GB VRAM",
    recommended: true,
  },
  {
    name: "Premium",
    icon: "famicons_hardware-chip-outline",
    blurb: "4K at 120 FPS with full path tracing.",
    price: 2499,
    features: ["4K at 120 FPS", "Full path tracing and DLSS 3.5", "VIP fast-track access", "250 GB personal NVMe", "Priority support"],
    gpu: "RTX 4090 / 24 GB VRAM",
  },
  {
    name: "Ultimate",
    icon: "ion_trophy",
    blurb: "4K at 120 FPS with full path tracing.",
    price: 2999,
    features: ["4K at 240 FPS, 8K preview", "Dedicated bare-metal node", "500 GB personal NVMe", "Dolby Atmos spatial audio", "24/7 dedicated support"],
    gpu: "RTX 4090 / 24 GB VRAM",
  },
];

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const pill = "relative overflow-hidden rounded-3xl px-5 py-2 text-sm transition-colors duration-300 sm:text-base";
const activePill =
  "bg-[rgba(0,12,29,0.8)] font-medium text-white outline outline-2 -outline-offset-2 outline-white/40 before:absolute before:-inset-6 before:-z-10 before:bg-[linear-gradient(135deg,rgba(22,163,74,0.8)_25%,rgba(17,78,53,0.8)_93%)] before:blur-xl";

function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center rounded-[30px] bg-black/5 p-1 outline outline-1 -outline-offset-1 outline-white/80">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`${pill} isolate whitespace-nowrap ${active ? activePill : "text-[#D0D0D0] hover:text-white"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SubscriptionView() {
  const [months, setMonths] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const duration = durations.find((d) => d.months === months)!;
  const billing = months === 12 ? "annual" : "monthly";

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 -top-[60px] h-[480px] overflow-hidden">
        <Image src={scenes.lineup} alt="" fill priority sizes="100vw" className="animate-[ken-burns_20s_ease-out_both] object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.2)_0%,rgba(0,0,0,0.8)_60%,#000_100%)]" />
      </div>

      <div className="relative mx-auto flex max-w-[1060px] flex-col gap-8 px-4 pt-28 pb-16 sm:px-[34px] sm:pt-[120px]">
        <Reveal step="first" className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-2xl font-medium text-white sm:text-[30px]">Your gaming, your plan.</h1>
            <Segmented
              label="Billing"
              value={billing}
              onChange={(v) => setMonths(v === "annual" ? 12 : 1)}
              options={[
                { value: "monthly", label: "Monthly" },
                { value: "annual", label: "Annually" },
              ]}
            />
          </div>
          <p className="text-base text-[#D0D0D0]">Flexible plans built for every kind of player.</p>
        </Reveal>

        <Reveal step="second" className="flex flex-col items-center gap-2">
          <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
            <Segmented label="Plan duration" value={months} onChange={setMonths} options={durations.map((d) => ({ value: d.months, label: d.label }))} />
          </div>
          <p className={`text-xs text-brand transition-opacity duration-300 ${duration.discount ? "opacity-100" : "opacity-0"}`}>
            You save {duration.discount * 100}% with the {duration.label.toLowerCase()} plan
          </p>
        </Reveal>

        <Reveal step="third">
          <div className="relative">
            <div className="-mx-4 flex snap-x snap-mandatory items-end gap-5 overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
              {plans.map((p, i) => {
                const monthly = p.price * (1 - duration.discount);
                const isSelected = selected === p.name;
                const card = (
                  <div
                    className={`group relative flex h-full flex-col gap-[30px] overflow-hidden rounded-t-3xl rounded-b-[30px] bg-card p-6 shadow-card outline outline-1 -outline-offset-1 transition-all duration-500 ease-snap ${
                      isSelected ? "outline-brand" : "outline-[#262626] hover:outline-white/30"
                    }`}
                  >
                    <div className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-brand/30 opacity-40 blur-[80px] transition-opacity duration-500 group-hover:opacity-80" />
                    <div className="pointer-events-none absolute -right-10 -bottom-10 size-40 rounded-full bg-[#5CE4F9]/20 blur-[60px]" />

                    <div className="relative flex flex-col gap-4">
                      <span className="flex size-[60px] items-center justify-center rounded-[8.6px] bg-black/5 outline outline-[1.43px] -outline-offset-[1.43px] outline-white/80">
                        <Icon name={dashIcon(p.icon)} className="size-9 text-white" />
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <h2 className="text-[22px] leading-tight text-white">{p.name}</h2>
                        <p className="text-[17px] leading-relaxed text-[#999]">{p.blurb}</p>
                      </div>
                      <p className="text-white">
                        <span key={`${p.name}-${months}`} className="inline-block animate-[fade-in_400ms_cubic-bezier(0.16,1,0.3,1)_both] text-[40px] leading-tight font-medium sm:text-5xl">
                          {inr(monthly)}
                        </span>
                        <span className="text-[34px] font-light sm:text-[42px]">/mo</span>
                      </p>
                      <p className="-mt-3 h-4 text-xs text-[#808080]">{months > 1 && `Billed ${inr(monthly * months)} every ${duration.label.toLowerCase()}`}</p>
                    </div>

                    <hr className="relative border-[#262626]" />

                    <ul className="relative flex flex-1 flex-col gap-3">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-[17px] leading-relaxed text-[#BFBFBF]">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand shadow-[0_0_12px_rgba(22,163,74,0.28)]">
                            <svg viewBox="0 0 10 8" className="size-2.5" fill="none" stroke="white" strokeWidth="1.6">
                              <path d="M1 4l2.5 2.5L9 1" />
                            </svg>
                          </span>
                          {f}
                        </li>
                      ))}
                    </ul>

                    <div className="relative flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelected(p.name)}
                        aria-pressed={isSelected}
                        className="flex h-[46px] items-center justify-center rounded-md bg-brand text-base font-bold text-white shadow-glow transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110"
                      >
                        {isSelected ? `✓ ${p.name} selected` : `Select ${p.name}`}
                      </button>
                      <p className="text-center text-[15px] text-[#808080]">{p.gpu}</p>
                    </div>
                  </div>
                );

                return (
                  <div
                    key={p.name}
                    style={{ animationDelay: `${i * 90}ms` }}
                    className="w-[300px] shrink-0 animate-[fade-in_700ms_cubic-bezier(0.16,1,0.3,1)_both] snap-start sm:w-[340px] lg:w-[394px]"
                  >
                    {p.recommended ? (
                      <div className="overflow-hidden rounded-t-3xl rounded-b-[30px] outline outline-2 outline-brand">
                        <div className="relative flex items-center justify-center gap-1.5 overflow-hidden bg-brand pt-1.5 pb-10 font-inter-tight text-[15px] font-medium text-white">
                          <span className="pointer-events-none absolute inset-0 animate-[shimmer_3s_linear_infinite] bg-[repeating-linear-gradient(115deg,rgba(255,255,255,0.15)_0_40px,transparent_40px_80px)] bg-[length:200%_100%]" />
                          <span className="relative">Our Recommendation</span>
                          <span className="relative">★</span>
                        </div>
                        <div className="-mt-8">{card}</div>
                      </div>
                    ) : (
                      card
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-14 bg-[linear-gradient(270deg,#0A0A0A_0%,rgba(10,10,10,0)_100%)] sm:block" />
          </div>
        </Reveal>

        <p className="text-center text-sm leading-snug text-[#D0D0D0] sm:text-xl">
          All prices in INR and inclusive of GST. Cancel any time. Refunds are issued as Nimbus gift card credit, as set out in our refund policy
        </p>
      </div>
    </div>
  );
}
