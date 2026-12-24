"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { TRIAL } from "@/lib/plans";
import { loadCheckout, post, type CheckoutOrder, type RazorpayResponse } from "../useSubscription";

export type TrialPass = { id: string; status: "unused" | "active" | "used" | "expired"; minutes: number; expiresAt: string; sessionId: string | null };
type Status = { pass: TrialPass | null; canStart: boolean; minutes: number };

/** ₹99 trial: load the pass, and buy one through Razorpay (one-time order, verified by the API). */
export function useTrial() {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/trial", { cache: "no-store" }).catch(() => null);
    const json = res?.ok ? ((await res.json()) as Status) : null;
    setStatus(json);
    return json;
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    let live = true;
    fetch("/api/trial", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: Status | null) => live && setStatus(json))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isSignedIn]);

  const buy = async () => {
    setBusy(true);
    setError(null);
    let lastFailure: string | undefined;
    try {
      await loadCheckout();
      const order = await post<CheckoutOrder>("/api/trial/checkout");
      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: order.key,
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency ?? "INR",
          name: "Nimbus",
          description: `${TRIAL.minutes}-minute trial · one-time ₹${TRIAL.price} (incl. GST)`,
          prefill: order.prefill,
          theme: { color: "#16A34A", backdrop_color: "#000000" },
          handler: (r: RazorpayResponse) => post("/api/subscription/verify", r).then(() => resolve(), reject),
          modal: { ondismiss: () => reject(new Error(lastFailure ?? "Payment cancelled")) },
        });
        rzp.on("payment.failed", (r) => {
          lastFailure = r.error?.description ?? "Payment failed";
        });
        rzp.open();
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await user?.reload().catch(() => {});
      await load();
      setBusy(false);
    }
  };

  return { isLoaded, isSignedIn: !!isSignedIn, status, busy, error, buy, reload: load };
}
