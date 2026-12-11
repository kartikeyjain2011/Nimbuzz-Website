import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "../sections/Footer";
import { Navbar } from "../sections/Navbar";

export const COMPANY = {
  legalName: "Lemonade Digital Media Technology Private Limited",
  brand: "Nimbus",
  address: "91 Spring Board, Jhandewalan, Delhi‑110055, India",
  email: "hi@playnimbuz.com",
  phone: "+91 85880 00993",
  cin: "U72900DL2021PTC388171",
  gstin: "07AAECL7835P1ZT",
  site: "playnimbuz.com",
};

export const legalLinks = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/refund-policy", label: "Cancellation & Refunds" },
  { href: "/contact", label: "Contact" },
];

/** Shared shell for policy pages: navbar, title, last-updated date, readable prose, links to the other policies. */
export function LegalPage({ title, updated, intro, children, current }: { title: string; updated: string; intro?: ReactNode; children: ReactNode; current: string }) {
  return (
    <div className="min-h-svh overflow-x-clip bg-black">
      <Navbar />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-24 px-4 pt-40 pb-10 md:px-[38px] md:pt-48">
        <article className="mx-auto w-full max-w-[820px]">
          <p className="text-sm tracking-[0.3em] text-brand uppercase">Legal</p>
          <h1 className="mt-3 text-4xl font-medium text-white md:text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-[#888]">Last updated: {updated}</p>
          {intro && <div className="mt-6 text-lg leading-relaxed text-[#d0d0d0]">{intro}</div>}

          <nav aria-label="Policies" className="mt-8 flex flex-wrap gap-2">
            {legalLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={l.href === current ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-xs outline outline-1 -outline-offset-1 transition-colors ${l.href === current ? "bg-brand text-white outline-brand" : "text-[#d0d0d0] outline-white/20 hover:outline-white/50"}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="mt-10 flex flex-col gap-10 text-[15px] leading-7 text-[#c8c8c8] [&_a]:text-brand [&_a]:underline-offset-2 hover:[&_a]:underline [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-medium [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_p+p]:mt-3 [&_strong]:text-white [&_ul]:mt-3 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
            {children}
          </div>

          <section className="mt-12 rounded-md bg-white/[0.03] p-5 text-sm text-[#bdbdbd] outline outline-1 -outline-offset-1 outline-white/10">
            <p className="text-white">{COMPANY.legalName}</p>
            <p className="mt-1">{COMPANY.address}</p>
            <p className="mt-1">
              <a href={`mailto:${COMPANY.email}`} className="text-brand">
                {COMPANY.email}
              </a>{" "}
              · <a href={`tel:${COMPANY.phone.replace(/\s/g, "")}`}>{COMPANY.phone}</a>
            </p>
            <p className="mt-1 text-[#888]">
              CIN {COMPANY.cin} · GSTIN {COMPANY.gstin}
            </p>
          </section>
        </article>
        <Footer />
      </main>
    </div>
  );
}
