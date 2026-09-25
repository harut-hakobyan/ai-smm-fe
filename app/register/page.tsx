"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ensureCsrfCookie, errorMessage } from "@/lib/api";

const languageOptions = [
  ["en", "English"],
  ["ru", "Russian"],
  ["hy", "Armenian"],
  ["fa", "Persian"],
];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    business_name: "",
    industry: "",
    website: "",
    timezone: "Asia/Yerevan",
  });
  const [languages, setLanguages] = useState<string[]>(["en"]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function setField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleLanguage(value: string) {
    setLanguages((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await ensureCsrfCookie();
      const { data } = await api.post<{
        data: { tenant: { slug: string } };
      }>("/api/v1/auth/register", {
        ...form,
        industry: form.industry || null,
        website: form.website || null,
        languages,
      });
      router.replace(`/onboarding?workspace=${encodeURIComponent(data.data.tenant.slug)}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card wide">
        <Link href="/" className="wordmark">AI SMM</Link>
        <p className="eyebrow">CREATE YOUR FIRST WORKSPACE</p>
        <h1>Tell us about the business.</h1>
        <p className="muted">
          A website is optional. Instagram-only businesses are fully supported.
        </p>

        <form onSubmit={submit} className="form-grid">
          <label>
            Your name
            <input
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
              required
            />
          </label>

          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setField("email", event.target.value)}
              required
            />
          </label>

          <label>
            Business name
            <input
              value={form.business_name}
              onChange={(event) => setField("business_name", event.target.value)}
              placeholder="Flowers Yerevan"
              required
            />
          </label>

          <label>
            Industry
            <input
              value={form.industry}
              onChange={(event) => setField("industry", event.target.value)}
              placeholder="Flowers / Gifts"
            />
          </label>

          <label className="span-2">
            Website <span className="optional">optional</span>
            <input
              type="url"
              value={form.website}
              onChange={(event) => setField("website", event.target.value)}
              placeholder="https://example.com"
            />
          </label>

          <fieldset className="language-field span-2">
            <legend>Languages</legend>
            <div className="language-row">
              {languageOptions.map(([value, label]) => (
                <label className="check-chip" key={value}>
                  <input
                    type="checkbox"
                    checked={languages.includes(value)}
                    onChange={() => toggleLanguage(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <label>
            Password
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              value={form.password}
              onChange={(event) => setField("password", event.target.value)}
              required
            />
          </label>

          <label>
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              value={form.password_confirmation}
              onChange={(event) => setField("password_confirmation", event.target.value)}
              required
            />
          </label>

          {error ? <p className="form-error span-2">{error}</p> : null}

          <button className="button primary span-2" disabled={busy || languages.length === 0}>
            {busy ? "Creating workspace…" : "Create workspace"}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
