import type { Metadata } from "next";
import { COMPANY, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Cancellation & Refund Policy — Nimbus",
  description: "Nimbus plans are one-time, non-refundable purchases. Here's what that means.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      current="/refund-policy"
      title="Cancellation & Refund Policy"
      updated="11 December 2026"
      intro={<>This policy applies to all Nimbus plans purchased on {COMPANY.site} and paid through Razorpay. Please read it before you buy.</>}
    >
      <section>
        <h2>1. All sales are final — no refunds</h2>
        <p>
          Nimbus plans are a <strong>one-time payment for one year of access</strong>. Once a payment is successful, <strong>it is non-refundable</strong> — including if you stop
          using the service, use fewer gaming hours than included, change your mind, or are still waiting for your waitlist spot to open. Please make sure the plan is right for you
          before paying.
        </p>
      </section>

      <section>
        <h2>2. Nothing to cancel</h2>
        <p>
          Plans are not subscriptions: no mandate is set up and nothing renews. Your access simply ends 365 days after your payment and you will never be charged again
          automatically, so there is nothing to cancel.
        </p>
      </section>

      <section>
        <h2>3. Upgrades</h2>
        <p>Upgrading from Standard to Performance is charged as the price difference and is also non-refundable. Your end date stays the same.</p>
      </section>

      <section>
        <h2>4. Unused hours</h2>
        <p>Gaming hours are included per calendar month and reset on the 1st. Unused hours do not carry over and cannot be exchanged for money.</p>
      </section>

      <section>
        <h2>5. Failed or duplicate payments</h2>
        <p>These are not refunds of a purchase — they are payments that should never have been completed:</p>
        <ul>
          <li>
            <strong>Payment failed but money was debited:</strong> no plan is activated and the amount is reversed automatically by Razorpay / your bank, usually within 5–7 working
            days. If it hasn&apos;t arrived, email us with the payment ID from your bank statement.
          </li>
          <li>
            <strong>Charged twice for the same plan:</strong> the duplicate charge is returned to the original payment method.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Account suspension</h2>
        <p>Accounts suspended for breaking our Terms of Service (for example cheating, account sharing or misuse of our machines) lose access without any refund.</p>
      </section>

      <section>
        <h2>7. Contact</h2>
        <p>
          For a failed or duplicate payment, email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> from your registered email with the payment ID (it&apos;s in your email or
          bank statement). We reply within 2 working days.
        </p>
      </section>

      <section>
        <h2>8. Delivery</h2>
        <p>Nimbus is a digital service — nothing is shipped. Your plan (or waitlist spot) is activated online immediately after a successful payment, and confirmed by email.</p>
      </section>
    </LegalPage>
  );
}
