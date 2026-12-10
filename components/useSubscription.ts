"use client";

import { useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { activePlan, BILLING_MONTHS, planById, type PlanId, type Subscription } from "@/lib/plans";

export type RazorpayResponse = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string; metadata?: { payment_id?: string } } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

export const loadCheckout = () =>
  new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Razorpay. Check your connection."));
    document.body.appendChild(s);
  });

export async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Something went wrong");
  return json as T;
}

export function useSubscription() {
  const { user, isLoaded } = useUser();
  const subscription = (user?.publicMetadata.subscription as Subscription | undefined) ?? null;
  const plan = activePlan(subscription);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    await fetch("/api/subscription").catch(() => {});
    await user?.reload();
  }, [user]);

  useEffect(() => {
    if (subscription) void refresh();
    // sync once per mount so renewals/expiry from Razorpay show up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const run = useCallback(
    async (key: string, fn: () => Promise<void>) => {
      setBusy(key);
      setError(null);
      try {
        await fn();
      } catch (e) {
        setError((e as Error).message);
      } finally {
        // even on error: a retry inside checkout (or the webhook) may have activated the plan meanwhile
        await user?.reload().catch(() => {});
        setBusy(null);
      }
    },
    [user],
  );

  const subscribe = (target: PlanId) =>
    run(target, async () => {
      const months = BILLING_MONTHS;
      await loadCheckout();
      const order = await post<{ subscriptionId: string; key: string; prefill: Record<string, string | undefined>; founding?: boolean }>("/api/subscription/checkout", { plan: target, months });
      // Razorpay keeps checkout open after a failed attempt and offers "Try again", so only the modal closing ends this
      let lastFailure: string | undefined;
      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: order.key,
          subscription_id: order.subscriptionId,
          name: "Nimbus",
          description: `${planById(target).name} plan · yearly${order.founding ? " · founding price" : ""} (incl. 18% GST)`,
          prefill: order.prefill,
          theme: { color: "#16A34A", backdrop_color: "#000000" },
          handler: (r: RazorpayResponse) => post("/api/subscription/verify", r).then(() => resolve(), reject),
          modal: { ondismiss: () => reject(new Error(lastFailure ?? "Payment cancelled")) },
        });
        rzp.on("payment.failed", (r) => {
          lastFailure = r.error?.description ?? "Payment failed";
          void post("/api/subscription/failed", { reason: lastFailure, plan: target, months, subscriptionId: order.subscriptionId, paymentId: r.error?.metadata?.payment_id }).catch(() => {});
        });
        rzp.open();
      });
    });

  const downgrade = (target: PlanId) => run(target, () => post("/api/subscription/change", { plan: target }).then(() => {}));
  const cancel = () => run("cancel", () => post("/api/subscription/cancel").then(() => {}));

  return { isLoaded, subscription, plan, busy, error, setError, subscribe, downgrade, cancel, refresh };
}
