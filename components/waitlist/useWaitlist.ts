"use client";

import { useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { orderParams, trackConversion } from "@/lib/conversions";
import { activePlan, BILLING_MONTHS, planById, type PlanId, type Subscription } from "@/lib/plans";
import { loadCheckout, post, type CheckoutOrder, type RazorpayResponse } from "../useSubscription";

export type WaitlistEntry = {
  position: number;
  plan: PlanId;
  months: number;
  status: "reserved" | "approved" | "failed";
  amount: number | null;
  paymentId: string | null;
  failReason: string | null;
  email: string | null;
  createdAt: string;
};

async function fetchWaitlist() {
  const res = await fetch("/api/waitlist", { cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as { entry: WaitlistEntry | null; reserved: number }) : null;
}

type Order = CheckoutOrder;

export type JoinState = { kind: "idle" } | { kind: "paying"; plan: PlanId } | { kind: "confirming" } | { kind: "failed"; message: string };

/**
 * Join the waitlist = buy a plan through Razorpay with `waitlist: true`.
 * The API reserves the spot only once the charge succeeds, and sends the receipt / confirmation / failure mails.
 */
export function useWaitlist() {
  const { user, isLoaded, isSignedIn } = useUser();
  const subscription = (user?.publicMetadata.subscription as Subscription | undefined) ?? null;
  const hasPlan = activePlan(subscription) !== null;
  const [entry, setEntry] = useState<WaitlistEntry | null>(null);
  const [reserved, setReserved] = useState<number | null>(null);
  const [state, setState] = useState<JoinState>({ kind: "idle" });

  const load = useCallback(async () => {
    const json = await fetchWaitlist();
    if (!json) return null;
    setEntry(json.entry);
    setReserved(json.reserved);
    return json.entry;
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    let live = true;
    fetchWaitlist().then((json) => {
      if (!live || !json) return;
      setEntry(json.entry);
      setReserved(json.reserved);
    });
    return () => {
      live = false;
    };
  }, [isSignedIn]);

  const reportFailure = (reason: string, plan: PlanId, months: number, subscriptionId?: string, paymentId?: string) =>
    post<WaitlistEntry>("/api/waitlist/failed", { reason, plan, months, orderId: subscriptionId, paymentId }).catch(() => null);

  /** Charge still settling after checkout → poll the reservation for a bit (the webhook finishes it). */
  const awaitReservation = async () => {
    for (let i = 0; i < 10; i++) {
      const e = await load();
      if (e?.status === "reserved") return e;
      await new Promise((r) => setTimeout(r, 3000));
    }
    return null;
  };

  const join = async (plan: PlanId, turnstileToken?: string | null) => {
    const months = BILLING_MONTHS;
    setState({ kind: "paying", plan });
    try {
      if (hasPlan) {
        setState({ kind: "confirming" });
        setEntry(await post<WaitlistEntry>("/api/waitlist/claim", { turnstileToken: turnstileToken ?? undefined }));
        await load();
        return setState({ kind: "idle" });
      }

      await loadCheckout();
      const order = await post<Order>("/api/subscription/checkout", { plan, months, waitlist: true, turnstileToken: turnstileToken ?? undefined });
      let lastPaymentId: string | undefined;
      let lastError: string | undefined;
      let paymentInfoSent = false;
      const paymentInfoAdded = () => {
        if (paymentInfoSent) return;
        paymentInfoSent = true;
        void trackConversion("add_payment_info", orderParams(plan, order), user);
      };

      const response = await new Promise<RazorpayResponse | null>((resolve) => {
        const rzp = new window.Razorpay!({
          key: order.key,
          order_id: order.orderId, // one-time payment, nothing renews
          amount: order.amount,
          currency: order.currency ?? "INR",
          name: "Nimbus",
          description: `Waitlist · ${planById(plan).name} plan · 1 year, one-time payment (incl. 18% GST)`,
          prefill: order.prefill,
          theme: { color: "#16A34A", backdrop_color: "#000000" },
          handler: (r: RazorpayResponse) => {
            paymentInfoAdded();
            resolve(r);
          },
          // closing checkout after a failed attempt = that attempt failed; closing without trying = just cancelled
          modal: { ondismiss: () => resolve(null) },
        });
        rzp.on("payment.failed", (r) => {
          paymentInfoAdded();
          lastPaymentId = r.error?.metadata?.payment_id;
          lastError = r.error?.description ?? "Payment failed";
          void reportFailure(lastError, plan, months, order.orderId, lastPaymentId);
        });
        void trackConversion("begin_checkout", orderParams(plan, order), user);
        rzp.open();
      });

      if (!response) {
        await load();
        return setState(lastError ? { kind: "failed", message: lastError } : { kind: "idle" });
      }

      setState({ kind: "confirming" });
      const verified = await post<{ waitlist: WaitlistEntry | null }>("/api/subscription/verify", response).catch(async (e: Error) => {
        await reportFailure(e.message, plan, months, response.razorpay_order_id, response.razorpay_payment_id);
        throw e;
      });
      void trackConversion("purchase", { ...orderParams(plan, order), transaction_id: order.orderId }, user);
      await user?.reload();
      const done = verified.waitlist ?? (await awaitReservation());
      if (done?.status === "reserved") {
        setEntry(done);
        await load();
        return setState({ kind: "idle" });
      }
      setState({ kind: "failed", message: "We're still waiting for your bank to confirm the charge. You'll get an email as soon as your spot is reserved." });
    } catch (e) {
      setState({ kind: "failed", message: (e as Error).message });
    }
  };

  return { isLoaded, isSignedIn: !!isSignedIn, hasPlan, plan: activePlan(subscription), entry, reserved, state, setState, join, reload: load };
}
