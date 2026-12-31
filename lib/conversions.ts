import { planById, plans, type PlanId } from "./plans";
import { zoneOf } from "./security";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

type Customer = {
  primaryEmailAddress?: { emailAddress: string } | null;
  primaryPhoneNumber?: { phoneNumber: string } | null;
  firstName?: string | null;
  lastName?: string | null;
};

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};

const hashed = async (value?: string | null) => (value ? sha256(value) : undefined);

/** Meta's customer-information schema, normalised and SHA-256 hashed so plain contact details never leave the browser. */
async function userData(customer: Customer) {
  const [email_address, phone_number, first_name, last_name] = await Promise.all([
    hashed(customer.primaryEmailAddress?.emailAddress.trim().toLowerCase()),
    hashed(customer.primaryPhoneNumber?.phoneNumber.replace(/\D/g, "")),
    hashed(customer.firstName?.trim().toLowerCase()),
    hashed(customer.lastName?.trim().toLowerCase()),
  ]);
  const address = { ...(first_name && { first_name }), ...(last_name && { last_name }) };
  return { ...(email_address && { email_address }), ...(phone_number && { phone_number }), ...(Object.keys(address).length > 0 && { address }) };
}

/**
 * GA4 names that GTM-KCTLKLVS maps to Meta standard events (view_item → ViewContent, search → Search,
 * add_to_cart → AddToCart, begin_checkout → InitiateCheckout, add_payment_info → AddPaymentInfo,
 * purchase → Purchase, sign_up → CompleteRegistration). Contact has no GA4 alias, so it keeps Meta's name.
 */
type ConversionEvent = "view_item" | "search" | "add_to_cart" | "begin_checkout" | "add_payment_info" | "purchase" | "sign_up" | "Contact";

/** The app part has no analytics (lib/security.ts). What the team has to know from there waits for the next page of the website. */
const WAITING = "nimbus:conversions";
const WAIT_MS = 7 * 86_400_000;
const worthWaiting: ConversionEvent[] = ["begin_checkout", "add_payment_info", "purchase", "sign_up"];
type Waiting = { event: ConversionEvent; params: Record<string, unknown>; at: number };

function waiting(): Waiting[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(WAITING) ?? "[]");
    return Array.isArray(list) ? list.filter((w: Waiting) => Date.now() - w.at < WAIT_MS) : [];
  } catch {
    return [];
  }
}

export function sendWaiting() {
  if (typeof window.gtag !== "function") return;
  const list = waiting();
  try {
    localStorage.removeItem(WAITING);
  } catch {
    return;
  }
  for (const { event, params } of list) window.gtag("event", event, params);
}

/**
 * Pushes a GA4-style event that GTM-KCTLKLVS sends to both the Meta Pixel and the server container,
 * which forwards it to the Conversions API with the same event ID for deduplication.
 */
export async function trackConversion(event: ConversionEvent, params: Record<string, unknown>, customer?: Customer | null) {
  if (typeof window === "undefined") return;
  const here = typeof window.gtag === "function";
  if (!here && !(zoneOf(window.location.pathname) === "app" && worthWaiting.includes(event))) return;
  const user_data = customer ? await userData(customer).catch(() => undefined) : undefined;
  const all = { ...params, ...(user_data && Object.keys(user_data).length > 0 && { user_data }) };
  if (here) return window.gtag?.("event", event, all);
  try {
    localStorage.setItem(WAITING, JSON.stringify([...waiting(), { event, params: all, at: Date.now() }].slice(-20)));
  } catch {
    // private windows may refuse: then it isn't counted
  }
}

const planItem = (plan: PlanId, price: number) => {
  const { id, name } = planById(plan);
  return { item_id: id, item_name: `${name} plan`, price, quantity: 1 };
};

/** Value, currency and plan line in GA4's ecommerce shape; `value` is the price in rupees, including GST. */
export const planParams = (plan: PlanId, value: number, currency = "INR") => ({ currency, value, items: [planItem(plan, value)] });

/** Every plan at its current price (rupees, including GST), for pages that show the plan picker. */
export const planListParams = (price: (plan: PlanId) => number) => ({ currency: "INR", items: plans.map((p) => planItem(p.id, price(p.id))) });

/** planParams for a Razorpay order, whose `amount` is in paise. */
export const orderParams = (plan: PlanId, order: { amount: number; currency?: string }) => planParams(plan, order.amount / 100, order.currency);
