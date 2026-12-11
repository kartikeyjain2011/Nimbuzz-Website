import type { Metadata } from "next";
import { COMPANY, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Cancellation & Refund Policy — Nimbus",
  description: "How to cancel your Nimbus subscription and when you can get a refund.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      current="/refund-policy"
      title="Cancellation & Refund Policy"
      updated="11 December 2026"
      intro={<>This policy applies to all Nimbus plans purchased on {COMPANY.site} and paid through Razorpay.</>}
    >
      <section>
        <h2>1. One-time payment — nothing to cancel</h2>
        <p>
          Nimbus plans are a <strong>one-time payment for one year of access</strong>. They do not renew and no mandate is set up, so there is nothing to cancel: your access simply ends
          365 days after your payment and you will not be charged again. If you want your money back, see the refund rules below.
        </p>
      </section>

      <section>
        <h2>2. 7-day refund window</h2>
        <p>
          If you are not happy, you can request a <strong>full refund within 7 days</strong> of your first payment, provided you have used fewer than 5 gaming hours. Waitlist members
          who have not yet been given access can request a full refund at any time before their access opens.
        </p>
      </section>

      <section>
        <h2>3. After 7 days</h2>
        <p>
          Yearly plans are not refundable after the 7-day window, except where required by law or where we were unable to provide the service (see below). Unused gaming hours in a
          month do not carry over and are not refundable.
        </p>
      </section>

      <section>
        <h2>4. Upgrades</h2>
        <p>
          If you upgrade from Standard to Performance you pay only the price difference. An upgrade can be refunded within 7 days of the upgrade payment if you have not used
          Performance-only features since; you then return to Standard until your original end date.
        </p>
      </section>

      <section>
        <h2>5. Service problems and failed payments</h2>
        <ul>
          <li>
            If we cannot provide the service to you for an extended period because of a problem on our side, contact us and we will offer extra time or a prorated refund for the
            affected period.
          </li>
          <li>
            If money was debited but the payment failed or no plan was activated, the amount is refunded automatically by Razorpay / your bank, usually within 5–7 working days. If it
            hasn&apos;t arrived, email us with the payment ID from your email or bank statement.
          </li>
          <li>If you were charged twice for the same plan, the duplicate charge is refunded in full.</li>
        </ul>
      </section>

      <section>
        <h2>6. How refunds are paid</h2>
        <p>
          Approved refunds are sent to the original payment method (card, UPI, net banking or wallet) through Razorpay within <strong>5–7 working days</strong> of approval; your bank may
          take a few more days to show it. GST charged on a refunded amount is reversed with the refund.
        </p>
      </section>

      <section>
        <h2>7. When refunds don&apos;t apply</h2>
        <p>Accounts suspended for breaking our Terms of Service (for example cheating, account sharing or misuse of our machines) are not eligible for a refund.</p>
      </section>

      <section>
        <h2>8. How to request a refund</h2>
        <p>
          Email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> from your registered email with your payment ID (it&apos;s in your receipt email) and the reason. We reply within 2
          working days.
        </p>
      </section>

      <section>
        <h2>9. Delivery</h2>
        <p>Nimbus is a digital service — nothing is shipped. Your plan (or waitlist spot) is activated online immediately after a successful payment, and confirmed by email.</p>
      </section>
    </LegalPage>
  );
}
