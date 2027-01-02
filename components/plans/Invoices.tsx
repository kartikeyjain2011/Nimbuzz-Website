"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type InvoiceRow = { id: string; number: string; total: number; issuedAt: string };

/**
 * "Download invoice" links for the user's GST invoices (the same PDF that was emailed), the newest first. Nothing when there are none.
 * `all`: the page with every one of them, for when there are more than `most`.
 */
export function Invoices({ most, all, title, className = "" }: { most?: number; all?: string; title?: string; className?: string }) {
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  useEffect(() => {
    let live = true;
    fetch("/api/invoices", { cache: "no-store" })
      .then(async (r) => {
        const list: unknown = r.ok ? await r.json() : [];
        if (live && Array.isArray(list)) setRows(list as InvoiceRow[]);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!rows.length) return null;
  return (
    <div className={`flex gap-1 ${className}`}>
      {title && <h2 className="mr-2 text-sm text-[#888]">{title}</h2>}
      {rows.slice(0, most).map((inv) => (
        <a key={inv.id} href={`/api/invoices/${inv.id}`} className="flex h-8 items-center gap-2 rounded-md px-3 text-xs font-bold text-white outline outline-1 -outline-offset-1 outline-white/25 transition-colors hover:outline-brand">
          ⬇ Invoice {inv.number} · ₹{(inv.total / 100).toLocaleString("en-IN")}
        </a>
      ))}
      {all && !!most && rows.length > most && (
        <Link href={all} className="px-2 text-xs text-[#888] hover:text-white">
          All {rows.length}
        </Link>
      )}
    </div>
  );
}
