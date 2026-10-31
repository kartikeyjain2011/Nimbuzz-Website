import type { KinguinBuy } from "@/lib/kinguin";
import { dashIcon } from "@/lib/dashboard";
import { Icon } from "../ui";

const platformStyle: Record<string, { bg: string; icon?: string; mark?: string }> = {
  Steam: { bg: "bg-[#171A21]", icon: dashIcon("bi_steam") },
  "Epic Games": { bg: "bg-[#2A2A2A]", mark: "EPIC" },
  "GOG COM": { bg: "bg-[#5C2D91]", icon: dashIcon("streamline-logos_gog-com-logo-block") },
  "EA App": { bg: "bg-[#FF4747]", mark: "EA" },
  "Ubisoft Connect": { bg: "bg-[#0070FF]", mark: "U" },
  Xbox: { bg: "bg-[#107C10]", mark: "X" },
  PlayStation: { bg: "bg-[#003791]", mark: "PS" },
};

const External = () => (
  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

/** Buy a key for your own Steam / Epic / etc. account from Kinguin. */
export function BuyOnKinguin({ title, buy }: { title: string; buy: KinguinBuy }) {
  return (
    <div className="flex flex-col gap-3 md:max-w-[658px]">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">Own it on your account</h3>
          <p className="text-xs text-[#9AA29C]">Prefer to keep {title} forever? Buy a key and activate it on your own Steam or Epic account.</p>
        </div>
        <a href={buy.searchUrl} target="_blank" rel="noopener noreferrer sponsored" className="flex items-center gap-1 text-xs text-[#D0D0D0] hover:text-white">
          All offers <External />
        </a>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {buy.offers.map((o, i) => {
          const style = platformStyle[o.platform] ?? { bg: "bg-[#1E1E1E]", mark: o.platform.slice(0, 2).toUpperCase() };
          return (
            <a
              key={`${o.platform}-${o.url}`}
              href={o.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              style={{ animationDelay: `${i * 60}ms` }}
              className="group flex animate-[fade-in_500ms_cubic-bezier(0.16,1,0.3,1)_both] items-center gap-3 rounded-xl bg-[#0E0E0E] p-3 outline outline-1 -outline-offset-1 outline-[#201B1B] transition-all duration-300 hover:-translate-y-0.5 hover:outline-[#F8A23A]/60"
            >
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-white ${style.bg}`}>
                {style.icon ? <Icon name={style.icon} className="size-6" /> : <span className="text-[10px] font-bold tracking-wide">{style.mark}</span>}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-white">{o.platform} key</span>
                <span className="text-[11px] text-[#888]">{o.region}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {o.price && <span className="text-sm font-bold text-white">{o.price}</span>}
                <span className="flex items-center gap-1 rounded-md bg-[#F8A23A] px-2.5 py-1 text-[11px] font-bold text-black transition-transform group-hover:scale-105">
                  {o.price ? "Buy" : "View deals"} <External />
                </span>
              </span>
            </a>
          );
        })}
      </div>

      <p className="text-[10px] leading-relaxed text-[#666]">
        Sold and delivered by Kinguin, a third-party marketplace. Check the region and platform before buying — keys are activated on your own account, separate from your Nimbus
        subscription.
      </p>
    </div>
  );
}
