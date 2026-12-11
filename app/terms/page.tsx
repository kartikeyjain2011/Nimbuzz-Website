import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service — Nimbus",
  description: "The terms that apply when you use the Nimbus cloud gaming service.",
};

export default function TermsPage() {
  return (
    <LegalPage
      current="/terms"
      title="Terms of Service"
      updated="11 December 2026"
      intro={
        <>
          These terms are an agreement between you and {COMPANY.legalName} (&ldquo;Nimbus&rdquo;, &ldquo;we&rdquo;) for the use of {COMPANY.site} and the Nimbus cloud gaming service. By
          creating an account or buying a plan you agree to them.
        </>
      }
    >
      <section>
        <h2>1. The service</h2>
        <p>
          Nimbus streams PC games from our cloud machines to your device. You play games that you own (or that are free) on supported launchers such as Steam, Epic Games and GOG,
          signing in with your own launcher account. Nimbus does not sell or license the games themselves, and game availability depends on their publishers.
        </p>
      </section>

      <section>
        <h2>2. Your account</h2>
        <ul>
          <li>You must be 18 or older, or have the consent of a parent or guardian who accepts these terms for you.</li>
          <li>Keep your login details secure. You are responsible for all activity on your account.</li>
          <li>One account is for one person — accounts may not be shared or resold.</li>
        </ul>
      </section>

      <section>
        <h2>3. Plans, pricing and billing</h2>
        <ul>
          <li>
            Plans are a <strong>one-time payment for one year of access</strong> (365 days from the date of payment). They are <strong>not subscriptions</strong>: nothing renews,
            and you will never be charged again automatically.
          </li>
          <li>
            Prices are shown in Indian Rupees and <strong>include 18% GST</strong>, which is listed separately on your receipt.
          </li>
          <li>
            <strong>Founding membership</strong>: the first 2,000 paying customers pay the founding price. After that, the regular price shown on the website applies.
          </li>
          <li>Upgrading from Standard to Performance during your year costs only the difference between the two plan prices; your end date stays the same.</li>
          <li>When your year ends, access stops. These plans are a limited offer and may not be available to buy again; any future plans will be offered separately.</li>
        </ul>
      </section>

      <section>
        <h2>4. Gaming hours</h2>
        <p>
          Each plan includes a number of gaming hours per calendar month (currently 100 hours), counted while your cloud machine is running a session. Hours reset at midnight IST on
          the 1st of each month; <strong>unused hours do not carry over</strong>. When your hours run out, your session ends and you can play again after the reset. Plan features (GPU,
          resolution, frame rate, queue priority) are described on the pricing page.
        </p>
      </section>

      <section>
        <h2>5. Waitlist and early access</h2>
        <p>
          Before full launch, buying a plan reserves a numbered spot on the Nimbus waitlist. Access opens in order of approval, and we will email you when your spot is approved. Your
          paid year begins on the date of payment. Waiting for your spot to open does not make a payment refundable — see our{" "}
          <Link href="/refund-policy">Cancellation &amp; Refund Policy</Link>.
        </p>
      </section>

      <section>
        <h2>6. Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>use cheats, exploits or software that breaks a game&apos;s or launcher&apos;s rules;</li>
          <li>mine cryptocurrency, run non-gaming workloads, or use our machines to attack, scan or spam other systems;</li>
          <li>try to access other users&apos; sessions, our infrastructure, or bypass plan limits and security checks;</li>
          <li>upload or stream illegal content, or infringe anyone&apos;s intellectual property;</li>
          <li>resell, share or sub-license access to the service.</li>
        </ul>
        <p>We may suspend or close accounts that break these rules. For serious breaches no refund is due.</p>
      </section>

      <section>
        <h2>7. Availability</h2>
        <p>
          We work hard to keep Nimbus fast and available, but cloud gaming depends on your internet connection and on third parties (launchers, game publishers, networks). We do not
          guarantee uninterrupted service. We may carry out maintenance, preferably at low-traffic times and with notice where possible.
        </p>
      </section>

      <section>
        <h2>8. Intellectual property</h2>
        <p>
          The Nimbus name, logo, website and software belong to us. Games, trademarks and artwork shown on Nimbus belong to their respective owners and are shown for identification
          only.
        </p>
      </section>

      <section>
        <h2>9. Limitation of liability</h2>
        <p>
          To the extent permitted by law, Nimbus is not liable for indirect or consequential losses, lost game progress caused by a game or launcher, or problems caused by your device or
          internet connection. Our total liability for any claim is limited to the amount you paid us in the 12 months before the claim.
        </p>
      </section>

      <section>
        <h2>10. Ending your account</h2>
        <p>
          You can ask us to delete your account at any time. We may end or suspend the service with notice, or immediately for breaches of these terms. All payments are
          non-refundable, as set out in our <Link href="/refund-policy">Cancellation &amp; Refund Policy</Link>.
        </p>
      </section>

      <section>
        <h2>11. Governing law and disputes</h2>
        <p>
          These terms are governed by the laws of India. Please contact us first at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> — most issues are resolved quickly. Any
          unresolved dispute will be subject to the exclusive jurisdiction of the courts in New Delhi.
        </p>
      </section>

      <section>
        <h2>12. Changes</h2>
        <p>We may update these terms. We will post the new version here and email you about material changes; continuing to use Nimbus after that means you accept them.</p>
      </section>
    </LegalPage>
  );
}
