import Link from "next/link";
import { waitlistGate } from "@/lib/planGate";

/** Pre-launch only: what someone needs to know before they pay. Keep in step with /terms section 5 and /refund-policy section 1. */
export function PreLaunchNote({ className = "" }: { className?: string }) {
  if (!waitlistGate) return null;
  return (
    <p className={`text-center text-sm leading-relaxed text-[#d0d0d0] ${className}`}>
      <strong className="font-medium text-white">Nimbus isn&apos;t open yet.</strong> Paying reserves your place on the waitlist, and we&apos;ll email you when your access opens. Payments are{" "}
      <Link href="/refund-policy" className="underline underline-offset-2 hover:text-white">
        non-refundable
      </Link>
      , and your year starts on the day you pay.
    </p>
  );
}
