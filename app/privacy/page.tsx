import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="policy-shell">
      <article className="policy-card">
        <Link className="policy-brand" href="/">AI SMM Platform</Link>
        <p className="eyebrow">PRIVACY POLICY</p>
        <h1>Privacy Policy</h1>
        <p className="policy-updated">Effective September 25, 2026</p>

        <p>
          AI SMM Platform is a multi-tenant social media management and AI-assisted
          marketing service. This policy explains what data we process, why we process it,
          how it is protected, and how users can request deletion.
        </p>

        <h2>1. Data we process</h2>
        <p>Depending on how the service is used, we may process:</p>
        <ul>
          <li>Account information such as name and email address.</li>
          <li>Business workspace information such as business name, website, phone, city, languages, goals, and brand preferences.</li>
          <li>Instagram Professional account information such as account ID, username, granted permissions, connection status, public profile data, media metadata, and performance metrics.</li>
          <li>Instagram comments and direct-message text received through authorized Meta APIs when Conversation Intelligence is enabled.</li>
          <li>Generated content, content plans, reviews, approvals, and publication history created inside the service.</li>
          <li>Technical and security information such as request timestamps, hashed IP information for abuse prevention, and application logs.</li>
        </ul>

        <h2>2. How we use data</h2>
        <p>We use data only to operate and improve the service, including to:</p>
        <ul>
          <li>Authenticate users and isolate each customer workspace.</li>
          <li>Connect and operate authorized Instagram Professional accounts.</li>
          <li>Retrieve media, analytics, comments, and messages requested by the customer.</li>
          <li>Generate marketing strategy, content drafts, visual concepts, classifications, and human-review reply drafts.</li>
          <li>Schedule or publish approved content when publishing is explicitly enabled.</li>
          <li>Maintain security, prevent abuse, troubleshoot errors, and comply with legal obligations.</li>
        </ul>

        <h2>3. AI processing</h2>
        <p>
          Some business content and message text may be processed by our AI service providers
          to generate or classify marketing content. For Conversation Intelligence, sender IDs
          and usernames are not included in the AI classification prompt. AI-generated replies
          are human-review drafts unless a future customer-controlled automation setting
          explicitly enables another behavior.
        </p>

        <h2>4. Meta and Instagram data</h2>
        <p>
          Instagram data is accessed only after an authorized Instagram Professional account
          connects the service and grants the required Meta permissions. We do not ask users
          for their Instagram password. Access tokens are treated as confidential credentials.
          Disconnecting an Instagram connection revokes its use inside the service.
        </p>

        <h2>5. Service providers</h2>
        <p>
          We may use service providers necessary to operate the platform, including Meta for
          Instagram APIs, OpenAI for AI-assisted processing, and infrastructure/hosting
          providers. These providers process data only as required to provide their services
          and are subject to their own terms and privacy obligations.
        </p>

        <h2>6. Data security and tenant isolation</h2>
        <p>
          Customer workspaces are logically isolated by tenant. Sensitive social credentials
          are stored encrypted. Inbound Instagram message text and sender identifiers used by
          Conversation Intelligence are also stored encrypted at rest in the application
          database. We apply access controls, signed requests, and other technical safeguards.
        </p>

        <h2>7. Retention</h2>
        <p>
          We retain data for as long as necessary to provide the service, maintain security and
          audit history, or meet legal obligations. Data may be removed earlier after a valid
          deletion request. Some limited records may be retained where required for fraud,
          security, legal, or compliance purposes.
        </p>

        <h2>8. Data deletion and privacy requests</h2>
        <p>
          Users may request deletion of their data at any time through our public deletion and
          privacy request page. Requests receive a reference number and are reviewed against
          the relevant account or Instagram connection before deletion is completed.
        </p>
        <p>
          <Link className="policy-link" href="/data-deletion">Submit a data deletion or privacy request</Link>
        </p>

        <h2>9. Data sale and advertising</h2>
        <p>
          AI SMM Platform does not sell personal data. We do not use private Instagram direct
          messages to build advertising profiles for unrelated third parties.
        </p>

        <h2>10. Changes to this policy</h2>
        <p>
          We may update this policy as the service changes. The effective date shown above will
          be updated when material changes are published.
        </p>

        <h2>11. Contact</h2>
        <p>
          Privacy questions and deletion requests can be submitted through our
          <Link className="policy-link inline" href="/data-deletion"> Data Deletion &amp; Privacy Request page</Link>.
        </p>

        <div className="policy-footer">
          <Link href="/">Home</Link>
          <Link href="/data-deletion">Data deletion</Link>
        </div>
      </article>
    </main>
  );
}
