"use client";

import { useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { orderParams, trackConversion } from "@/lib/conversions";
import { activePlan, ADMIN_SUBSCRIPTION, BILLING_MONTHS, planById, tier, type PlanId, type Subscription } from "@/lib/plans";
import { useAdminAccess } from "./dashboard/AdminAccess";

/** Razorpay checkout success: one-time purchases carry razorpay_order_id. */
export type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id?: string; razorpay_subscription_id?: string; razorpay_signature: string };

/** POST /api/subscription/checkout → a one-time Razorpay Order for one year of access. */
export type CheckoutOrder = {
  orderId: string;
  amount: number; // paise
  currency?: string;
  key: string;
  prefill: Record<string, string | undefined>;
  founding?: boolean;
  upgradeFrom?: string | null;
};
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
  const admin = useAdminAccess();
  const bought = (user?.publicMetadata.subscription as Subscription | undefined) ?? null;
  const boughtPlan = activePlan(bought);
  const subscription = admin && !(boughtPlan && tier(boughtPlan) >= tier("performance")) ? ADMIN_SUBSCRIPTION : bought;
  const plan = activePlan(subscription);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    await fetch("/api/subscription").catch(() => {});
    await user?.reload();
  }, [user]);

  useEffect(() => {
    if (bought) void refresh();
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
      const order = await post<CheckoutOrder>("/api/subscription/checkout", { plan: target, months });
      // Razorpay keeps checkout open after a failed attempt and offers "Try again", so only the modal closing ends this
      let lastFailure: string | undefined;
      let paymentInfoSent = false;
      const paymentInfoAdded = () => {
        if (paymentInfoSent) return;
        paymentInfoSent = true;
        void trackConversion("add_payment_info", orderParams(target, order), user);
      };
      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: order.key,
          // one-time payment (Razorpay Order) — no mandate, nothing renews
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency ?? "INR",
          name: "Nimbus",
          description: order.upgradeFrom
            ? `Upgrade to ${planById(target).name} (price difference, incl. 18% GST)`
            : `${planById(target).name} plan · 1 year, one-time payment${order.founding ? " · founding price" : ""} (incl. 18% GST)`,
          prefill: order.prefill,
          theme: { color: "#16A34A", backdrop_color: "#000000" },
          handler: (r: RazorpayResponse) => {
            paymentInfoAdded();
            return post("/api/subscription/verify", r).then(() => {
              void trackConversion("purchase", { ...orderParams(target, order), transaction_id: order.orderId }, user);
              resolve();
            }, reject);
          },
          modal: { ondismiss: () => reject(new Error(lastFailure ?? "Payment cancelled")) },
        });
        rzp.on("payment.failed", (r) => {
          paymentInfoAdded();
          lastFailure = r.error?.description ?? "Payment failed";
          void post("/api/subscription/failed", { reason: lastFailure, plan: target, months, orderId: order.orderId, paymentId: r.error?.metadata?.payment_id }).catch(() => {});
        });
        void trackConversion("begin_checkout", orderParams(target, order), user);
        rzp.open();
      });
    });

  const downgrade = (target: PlanId) => run(target, () => post("/api/subscription/change", { plan: target }).then(() => {}));
  const cancel = () => run("cancel", () => post("/api/subscription/cancel").then(() => {}));

  return { isLoaded, subscription, plan, busy, error, setError, subscribe, downgrade, cancel, refresh };
}
