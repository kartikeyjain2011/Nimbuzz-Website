import type { Metadata } from "next";
import { COMPANY, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — Nimbus",
  description: "How Nimbus collects, uses and protects your personal data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy Policy"
      updated="23 December 2026"
      intro={
        <>
          This policy explains how {COMPANY.legalName} (&ldquo;Nimbus&rdquo;, &ldquo;we&rdquo;) collects, uses and protects your personal data when you use {COMPANY.site} and the
          Nimbus cloud gaming service. It is published in line with the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023.
        </>
      }
    >
      <section>
        <h2>1. Data we collect</h2>
        <ul>
          <li>
            <strong>Account details</strong> — name, email address, phone number, username and profile photo you provide when you sign up (directly or through Google or other sign-in
            providers).
          </li>
          <li>
            <strong>Subscription and payment details</strong> — your plan, billing status, waitlist spot, invoices and payment IDs. Card, UPI and bank details are entered on Razorpay&apos;s
            secure checkout; <strong>we never see or store your full card number, CVV or UPI PIN</strong>.
          </li>
          <li>
            <strong>Gameplay and usage data</strong> — games you launch, session start and end times, gaming hours used each month, chosen server region, stream quality settings and
            device type, so we can run your sessions and enforce plan limits.
          </li>
          <li>
            <strong>Technical data</strong> — IP address, browser and device information, network quality (latency, packet loss) and error logs needed to deliver and secure the stream.
          </li>
          <li>
            <strong>Advertising and analytics data</strong> — pages you view, actions such as signing up, starting a checkout or paying, and identifiers from cookies and similar
            technologies, collected through the tools listed in section 3.
          </li>
          <li>
            <strong>Communications</strong> — messages you send to our support team.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. How we use your data</h2>
        <ul>
          <li>To create and secure your account and sign you in.</li>
          <li>To process payments, GST receipts and any failed or duplicate payment reversals.</li>
          <li>To reserve and manage your waitlist spot and give you access when it opens.</li>
          <li>To start cloud gaming sessions, stream games to your device and track the gaming hours included in your plan.</li>
          <li>To send transactional emails — receipts, payment failures, waitlist confirmations and important service notices.</li>
          <li>To prevent fraud, bots and abuse (for example through security checks) and to keep the service reliable.</li>
          <li>To understand how people use our website and to improve Nimbus.</li>
          <li>To measure our advertising and show our ads to people who may be interested in Nimbus.</li>
        </ul>
        <p>We do not sell your personal data.</p>
      </section>

      <section>
        <h2>3. Who we share it with</h2>
        <p>We share only what is needed with service providers who process data on our behalf:</p>
        <ul>
          <li>
            <strong>Razorpay</strong> — payment processing and subscriptions.
          </li>
          <li>
            <strong>Clerk</strong> — account sign-in and authentication.
          </li>
          <li>
            <strong>Oracle Cloud Infrastructure</strong> — the servers that run your games, our databases and transactional email delivery.
          </li>
          <li>
            <strong>Cloudflare</strong> — network security and bot protection.
          </li>
          <li>
            <strong>Game launchers</strong> (Steam, Epic Games, GOG) — when you sign in to your own launcher account inside a session; their own privacy policies apply.
          </li>
        </ul>
        <p>We also use advertising and analytics services, which receive the advertising and analytics data described in section 1:</p>
        <ul>
          <li>
            <strong>Google</strong> (Tag Manager, Analytics and Ads), <strong>Meta</strong> (Facebook and Instagram) and <strong>X</strong> — to measure visits, sign-ups and purchases,
            including those that come from our ads. When you are signed in, we may also share your email address, phone number and name with them in hashed (scrambled) form so they can
            match an action on our site to an account on theirs.
          </li>
          <li>
            <strong>Microsoft Clarity</strong> — recordings of how visitors move through our pages, such as clicks and scrolling, so we can find and fix problems.
          </li>
        </ul>
        <p>We may also disclose data when required by law, a court order or a government authority.</p>
      </section>

      <section>
        <h2>4. Storage, security and retention</h2>
        <p>
          Your data is stored on secure servers, protected with encryption in transit (TLS) and access controls. Payment records and invoices are kept for as long as Indian tax and
          accounting laws require (generally 8 years). Other account data is kept while your account is active and deleted or anonymised within 90 days of you closing it, unless we
          must keep it longer by law.
        </p>
        <p>Game saves and settings on our machines are kept while you are subscribed and may be deleted 90 days after your subscription ends.</p>
      </section>

      <section>
        <h2>5. Cookies</h2>
        <p>
          We use essential cookies to keep you signed in and secure your session, and to remember preferences. We also use analytics and advertising cookies from Google, Meta, X and
          Microsoft. You can block or delete cookies in your browser settings. Blocking essential cookies will stop sign-in from working.
        </p>
      </section>

      <section>
        <h2>6. Your rights</h2>
        <p>You can ask us to:</p>
        <ul>
          <li>access a copy of the personal data we hold about you;</li>
          <li>correct or update inaccurate data (most details can be edited in your account settings);</li>
          <li>delete your account and personal data, subject to legal retention requirements;</li>
          <li>withdraw consent for optional communications at any time.</li>
        </ul>
        <p>
          Email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> from your registered email address. We respond within 30 days.
        </p>
      </section>

      <section>
        <h2>7. Children</h2>
        <p>Nimbus is not intended for children under 18 without the consent and supervision of a parent or guardian, who is responsible for the account and for game age ratings.</p>
      </section>

      <section>
        <h2>8. Grievance Officer</h2>
        <p>
          For any privacy concern or grievance, contact our Grievance Officer at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> or write to {COMPANY.address}. We acknowledge
          complaints within 48 hours and resolve them within 30 days.
        </p>
      </section>

      <section>
        <h2>9. Changes to this policy</h2>
        <p>We may update this policy. We will post the new version here with a new date, and email you about significant changes.</p>
      </section>
    </LegalPage>
  );
}
