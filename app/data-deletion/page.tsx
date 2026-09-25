"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api, errorMessage } from "@/lib/api";

export default function DataDeletionPage() {
  const [email, setEmail] = useState("");
  const [instagramUsername, setInstagramUsername] = useState("");
  const [details, setDetails] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const { data } = await api.post<{
        data: { reference_id: string; status: string; submitted_at: string };
      }>("/api/v1/data-deletion-requests", {
        email: email.trim() || null,
        instagram_username: instagramUsername.trim().replace(/^@/, "") || null,
        details: details.trim() || null,
      });

      setReference(data.data.reference_id);
      setEmail("");
      setInstagramUsername("");
      setDetails("");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="policy-shell">
      <article className="policy-card">
        <Link className="policy-brand" href="/">AI SMM Platform</Link>
        <p className="eyebrow">DATA DELETION</p>
        <h1>Data Deletion &amp; Privacy Request</h1>
        <p>
          Use this page to request deletion of information associated with your AI SMM Platform
          account or an Instagram Professional account connected to the service.
        </p>

        <h2>What happens after a request</h2>
        <ol>
          <li>We record the request and issue a unique reference number.</li>
          <li>We verify the account or Instagram connection associated with the request.</li>
          <li>We remove applicable account, workspace, social connection, conversation, analytics, and generated-content data, subject to legal and security retention requirements.</li>
          <li>Where applicable, social access credentials are revoked or removed from active use.</li>
        </ol>

        <p>
          If you can still access the dashboard, you may also disconnect Instagram immediately
          from the workspace. A deletion request is still required if you want stored historical
          data removed.
        </p>

        {reference ? (
          <div className="deletion-success">
            <strong>Request received</strong>
            <p>Your reference number is:</p>
            <code>{reference}</code>
            <p>Keep this reference for your records.</p>
          </div>
        ) : (
          <form className="deletion-form" onSubmit={submit}>
            <label>
              Account email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label>
              Instagram username
              <input
                value={instagramUsername}
                onChange={(event) => setInstagramUsername(event.target.value)}
                placeholder="@your_business"
                maxLength={80}
              />
            </label>

            <p className="deletion-hint">
              Enter at least one: the email used with AI SMM Platform or the Instagram username
              connected to the service.
            </p>

            <label>
              Additional details
              <textarea
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="Optional information that will help us identify the data to delete."
                maxLength={1200}
                rows={5}
              />
            </label>

            {error ? <p className="form-error">{error}</p> : null}

            <button className="button primary deletion-submit" disabled={busy}>
              {busy ? "Submitting…" : "Submit deletion request"}
            </button>
          </form>
        )}

        <h2>Privacy questions</h2>
        <p>
          This form may also be used for privacy-related requests. Do not include passwords,
          access tokens, payment-card information, or other secrets.
        </p>

        <div className="policy-footer">
          <Link href="/">Home</Link>
          <Link href="/privacy">Privacy Policy</Link>
        </div>
      </article>
    </main>
  );
}
