import type { Metadata } from "next";
import { COMPANY, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Contact — Nimbus",
  description: "Get help with your Nimbus account, payments or cloud gaming sessions.",
};

export default function ContactPage() {
  return (
    <LegalPage current="/contact" title="Contact us" updated="11 December 2026" intro={<>We&apos;re here to help with your account, payments, waitlist spot or gaming sessions.</>}>
      <section id="help">
        <h2>Support</h2>
        <ul>
          <li>
            Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> — we reply within 1 working day.
          </li>
          <li>
            Phone: <a href={`tel:${COMPANY.phone.replace(/\s/g, "")}`}>{COMPANY.phone}</a> — Monday to Saturday, 10:00–19:00 IST.
          </li>
        </ul>
        <p>For payment questions, include the payment ID from your receipt email so we can find it quickly.</p>
      </section>

      <section>
        <h2>Registered office</h2>
        <p>
          {COMPANY.legalName}
          <br />
          {COMPANY.address}
        </p>
      </section>

      <section>
        <h2>Grievance Officer</h2>
        <p>
          Complaints about privacy, billing or content can be sent to our Grievance Officer at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. We acknowledge within 48 hours and
          resolve within 30 days.
        </p>
      </section>
    </LegalPage>
  );
}
