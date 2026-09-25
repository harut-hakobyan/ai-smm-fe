"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import type {
  BusinessKnowledgeState,
  MeResponse,
  SocialConnection,
  Tenant,
} from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse["data"] | null>(null);
  const [slug, setSlug] = useState("");
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [knowledge, setKnowledge] = useState<BusinessKnowledgeState | null>(null);
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [error, setError] = useState("");

  const [profile, setProfile] = useState({
    business_name: "",
    industry: "",
    description: "",
    website: "",
    phone: "",
    city: "",
    brand_tone: "",
    ai_instructions: "",
  });

  const [knowledgeForm, setKnowledgeForm] = useState({
    kind: "fact",
    title: "",
    content: "",
    language: "",
  });

  const instagram = useMemo(
    () =>
      connections.find(
        (connection) =>
          connection.platform === "instagram" && connection.status === "active",
      ) ?? null,
    [connections],
  );

  useEffect(() => {
    api.get<MeResponse>("/api/v1/me")
      .then(({ data }) => {
        const params = new URLSearchParams(window.location.search);
        const requested = params.get("workspace");
        const selected =
          data.data.tenants.find((item) => item.slug === requested) ??
          data.data.tenants[0] ??
          null;

        if (!selected) {
          router.replace("/register");
          return;
        }

        setMe(data.data);
        setSlug(selected.slug);

        if (params.get("instagram") === "connected") {
          setStep(3);
        }
      })
      .catch((caught) => {
        if ((caught as { response?: { status?: number } }).response?.status === 401) {
          router.replace("/login");
          return;
        }
        setError(errorMessage(caught));
      });
  }, [router]);

  useEffect(() => {
    if (!slug) return;

    Promise.all([
      api.get<{ data: Tenant }>(`/api/v1/tenants/${slug}`),
      api.get<{ data: BusinessKnowledgeState }>(
        `/api/v1/tenants/${slug}/business-knowledge`,
      ),
      api.get<{ data: SocialConnection[] }>(
        `/api/v1/tenants/${slug}/social-connections`,
      ),
    ])
      .then(([tenantResponse, knowledgeResponse, connectionsResponse]) => {
        const nextTenant = tenantResponse.data.data;
        const business =
          nextTenant.businessProfile ?? nextTenant.business_profile ?? null;

        setTenant(nextTenant);
        setKnowledge(knowledgeResponse.data.data);
        setConnections(connectionsResponse.data.data);
        setProfile({
          business_name: business?.business_name ?? nextTenant.name ?? "",
          industry: business?.industry ?? "",
          description: business?.description ?? "",
          website: business?.website ?? "",
          phone: business?.phone ?? "",
          city: business?.city ?? "",
          brand_tone: business?.brand_tone ?? "",
          ai_instructions: business?.ai_instructions ?? "",
        });
      })
      .catch((caught) => setError(errorMessage(caught)));
  }, [slug]);

  function profileField(field: keyof typeof profile, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function saveBusiness() {
    if (!slug || !profile.business_name.trim()) return;

    setBusy("profile");
    setError("");

    try {
      await api.put(`/api/v1/tenants/${slug}/business-profile`, {
        business_name: profile.business_name.trim(),
        industry: profile.industry.trim() || null,
        description: profile.description.trim() || null,
        website: profile.website.trim() || null,
        phone: profile.phone.trim() || null,
        city: profile.city.trim() || null,
        brand_tone: profile.brand_tone.trim() || null,
        ai_instructions: profile.ai_instructions.trim() || null,
      });
      await reloadKnowledge();
      setStep(2);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy("");
    }
  }

  async function reloadKnowledge() {
    if (!slug) return;
    const { data } = await api.get<{ data: BusinessKnowledgeState }>(
      `/api/v1/tenants/${slug}/business-knowledge`,
    );
    setKnowledge(data.data);
  }

  async function importWebsiteKnowledge() {
    if (!slug || !knowledge?.website) return;

    setBusy("import");
    setImportMessage("");
    setError("");

    try {
      const { data } = await api.post<{
        data: {
          pages_scanned: number;
          candidates_created: number;
          candidates_updated: number;
          verified_preserved: number;
        };
      }>(`/api/v1/tenants/${slug}/business-knowledge/import-website`);

      await reloadKnowledge();
      setImportMessage(
        `Scanned ${data.data.pages_scanned} page(s) · ` +
        `${data.data.candidates_created} new candidate(s) · ` +
        `${data.data.candidates_updated} refreshed · ` +
        `${data.data.verified_preserved} verified preserved.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy("");
    }
  }

  async function verifyKnowledge(itemId: number) {
    if (!slug) return;

    setBusy(`verify-${itemId}`);
    setError("");

    try {
      await api.put(
        `/api/v1/tenants/${slug}/business-knowledge/${itemId}`,
        { active: true },
      );
      await reloadKnowledge();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy("");
    }
  }

  async function addKnowledge() {
    if (!slug || !knowledgeForm.title.trim() || !knowledgeForm.content.trim()) return;

    setBusy("knowledge");
    setError("");

    try {
      await api.post(`/api/v1/tenants/${slug}/business-knowledge`, {
        kind: knowledgeForm.kind,
        title: knowledgeForm.title.trim(),
        content: knowledgeForm.content.trim(),
        language: knowledgeForm.language.trim() || null,
        active: true,
      });
      setKnowledgeForm({
        kind: knowledgeForm.kind,
        title: "",
        content: "",
        language: "",
      });
      await reloadKnowledge();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy("");
    }
  }

  async function removeKnowledge(itemId: number) {
    if (!slug) return;

    setBusy(`delete-${itemId}`);
    setError("");

    try {
      await api.delete(`/api/v1/tenants/${slug}/business-knowledge/${itemId}`);
      await reloadKnowledge();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy("");
    }
  }

  async function connectInstagram() {
    if (!slug) return;

    setBusy("instagram");
    setError("");

    try {
      const { data } = await api.post<{
        data: { authorization_url: string };
      }>(`/api/v1/tenants/${slug}/social-connections/instagram/connect`, {
        return_to: "/onboarding",
      });

      window.location.assign(data.data.authorization_url);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy("");
    }
  }

  function finish() {
    if (!slug) return;
    router.replace(`/dashboard?workspace=${encodeURIComponent(slug)}`);
  }

  if (!me || !tenant) {
    return (
      <main className="onboarding-shell">
        <div className="loading-card">{error || "Loading onboarding…"}</div>
      </main>
    );
  }

  return (
    <main className="onboarding-shell">
      <section className="onboarding-card">
        <div className="onboarding-top">
          <Link href="/" className="wordmark">AI SMM</Link>
          <span>{tenant.name}</span>
        </div>

        <div className="onboarding-progress">
          {[1, 2, 3].map((value) => (
            <button
              key={value}
              onClick={() => setStep(value)}
              className={step === value ? "active" : ""}
            >
              <span>{value}</span>
              {value === 1 ? "Business" : value === 2 ? "Knowledge" : "Instagram"}
            </button>
          ))}
        </div>

        {error ? <div className="inline-error">{error}</div> : null}

        {step === 1 ? (
          <div className="onboarding-step">
            <p className="eyebrow">STEP 1 · BUSINESS</p>
            <h1>Give the AI reliable business context.</h1>
            <p className="muted">
              Website is optional. Instagram-only businesses are fully supported.
            </p>

            <div className="onboarding-form-grid">
              <label>
                Business name
                <input
                  value={profile.business_name}
                  onChange={(event) => profileField("business_name", event.target.value)}
                />
              </label>
              <label>
                Industry
                <input
                  value={profile.industry}
                  onChange={(event) => profileField("industry", event.target.value)}
                  placeholder="Flowers / Gifts"
                />
              </label>
              <label>
                City
                <input
                  value={profile.city}
                  onChange={(event) => profileField("city", event.target.value)}
                  placeholder="Yerevan"
                />
              </label>
              <label>
                Phone
                <input
                  value={profile.phone}
                  onChange={(event) => profileField("phone", event.target.value)}
                  placeholder="+374..."
                />
              </label>
              <label className="span-2">
                Website <span className="optional">optional</span>
                <input
                  type="url"
                  value={profile.website}
                  onChange={(event) => profileField("website", event.target.value)}
                  placeholder="https://example.com"
                />
              </label>
              <label className="span-2">
                Business description
                <textarea
                  rows={5}
                  value={profile.description}
                  onChange={(event) => profileField("description", event.target.value)}
                  placeholder="What the business does, who it serves, and what makes it different."
                  maxLength={15000}
                />
                <small>{profile.description.length.toLocaleString()} / 15,000 characters</small>
              </label>
              <label className="span-2">
                Brand tone
                <textarea
                  rows={3}
                  value={profile.brand_tone}
                  onChange={(event) => profileField("brand_tone", event.target.value)}
                  placeholder="Friendly, concise, premium, practical..."
                  maxLength={15000}
                />
                <small>{profile.brand_tone.length.toLocaleString()} / 15,000 characters</small>
              </label>
              <label className="span-2">
                AI SMM instructions <span className="optional">optional</span>
                <textarea
                  rows={8}
                  value={profile.ai_instructions}
                  onChange={(event) => profileField("ai_instructions", event.target.value)}
                  placeholder="Example: Act as a senior SMM strategist and performance marketer. Prioritize qualified reach, engagement, inquiries and sales. Analyze performance before choosing content. Avoid generic AI language and repetitive ideas..."
                  maxLength={15000}
                />
                <small>
                  Owner instructions for the AI marketing team · {profile.ai_instructions.length.toLocaleString()} / 15,000 characters
                </small>
              </label>
            </div>

            <div className="onboarding-actions">
              <button
                className="button primary"
                onClick={saveBusiness}
                disabled={busy === "profile" || !profile.business_name.trim()}
              >
                {busy === "profile" ? "Saving…" : "Save & continue"}
              </button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="onboarding-step">
            <p className="eyebrow">STEP 2 · KNOWLEDGE</p>
            <h1>Add verified facts the AI may use.</h1>
            <p className="muted">
              Add products, services, prices, FAQs, offers and policies. The AI is instructed
              not to invent business claims outside these verified facts.
            </p>

            {knowledge?.website ? (
              <div className="onboarding-website-import">
                <div>
                  <span>Website source</span>
                  <strong>{knowledge.website}</strong>
                  <p>Imported pages remain unverified until you review and approve each candidate.</p>
                </div>
                <button
                  className="button ghost"
                  onClick={importWebsiteKnowledge}
                  disabled={busy === "import"}
                >
                  {busy === "import" ? "Importing…" : "Import website candidates"}
                </button>
                {importMessage ? <small>{importMessage}</small> : null}
              </div>
            ) : (
              <div className="onboarding-website-import">
                <div>
                  <span>Instagram-first workspace</span>
                  <p>No website is required. Add owner-confirmed facts manually below.</p>
                </div>
              </div>
            )}

            <div className="onboarding-knowledge-form">
              <select
                value={knowledgeForm.kind}
                onChange={(event) =>
                  setKnowledgeForm((current) => ({ ...current, kind: event.target.value }))
                }
              >
                {(knowledge?.kinds ?? ["fact", "service", "product", "faq", "offer", "policy"]).map(
                  (kind) => <option value={kind} key={kind}>{kind}</option>,
                )}
              </select>
              <input
                value={knowledgeForm.title}
                onChange={(event) =>
                  setKnowledgeForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="Title"
              />
              <input
                value={knowledgeForm.language}
                onChange={(event) =>
                  setKnowledgeForm((current) => ({ ...current, language: event.target.value }))
                }
                placeholder="Language, optional"
              />
              <textarea
                rows={4}
                value={knowledgeForm.content}
                onChange={(event) =>
                  setKnowledgeForm((current) => ({ ...current, content: event.target.value }))
                }
                placeholder="Verified business information"
              />
              <button
                className="knowledge-add"
                onClick={addKnowledge}
                disabled={
                  busy === "knowledge" ||
                  !knowledgeForm.title.trim() ||
                  !knowledgeForm.content.trim()
                }
              >
                {busy === "knowledge" ? "Saving…" : "Add verified fact"}
              </button>
            </div>

            <div className="onboarding-knowledge-list">
              {(knowledge?.items ?? []).map((item) => (
                <article
                  key={item.id}
                  className={!item.verified_at ? "onboarding-knowledge-unverified" : ""}
                >
                  <div className="onboarding-knowledge-head">
                    <span>{item.kind}{item.language ? ` · ${item.language.toUpperCase()}` : ""}</span>
                    <em>
                      {item.active
                        ? "VERIFIED · ACTIVE"
                        : item.verified_at
                          ? "VERIFIED · INACTIVE"
                          : "NEEDS REVIEW"}
                    </em>
                  </div>
                  <strong>{item.title}</strong>
                  <p>{item.content}</p>
                  {item.source_url ? (
                    <a href={item.source_url} target="_blank" rel="noreferrer">
                      Review source
                    </a>
                  ) : null}
                  <div className="onboarding-knowledge-actions">
                    {!item.verified_at ? (
                      <button
                        className="verify"
                        onClick={() => verifyKnowledge(item.id)}
                        disabled={busy === `verify-${item.id}`}
                      >
                        {busy === `verify-${item.id}` ? "Verifying…" : "Verify & use"}
                      </button>
                    ) : null}
                    <button
                      onClick={() => removeKnowledge(item.id)}
                      disabled={busy === `delete-${item.id}`}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="onboarding-actions split">
              <button className="button ghost" onClick={() => setStep(3)}>
                Skip for now
              </button>
              <button className="button primary" onClick={() => setStep(3)}>
                Continue to Instagram
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="onboarding-step">
            <p className="eyebrow">STEP 3 · INSTAGRAM</p>
            <h1>{instagram ? "Instagram connected." : "Connect Instagram Professional."}</h1>
            <p className="muted">
              Connect a Business or Creator account. Each tenant keeps its own encrypted
              credentials, media, learning, comments, DMs and publishing state.
            </p>

            <div className="onboarding-instagram-card">
              <div>
                <strong>{instagram ? `@${instagram.username || instagram.account_id}` : "Instagram"}</strong>
                <p>
                  {instagram
                    ? "Connection is active for this workspace."
                    : "OAuth opens on Meta. No Instagram password is entered into AI SMM."}
                </p>
              </div>
              {!instagram ? (
                <button
                  className="button primary"
                  onClick={connectInstagram}
                  disabled={busy === "instagram"}
                >
                  {busy === "instagram" ? "Opening Meta…" : "Connect Instagram"}
                </button>
              ) : (
                <span className="onboarding-connected">CONNECTED</span>
              )}
            </div>

            <div className="onboarding-actions split">
              {!instagram ? (
                <button className="button ghost" onClick={finish}>
                  Skip for now
                </button>
              ) : <span />}
              <button className="button primary" onClick={finish}>
                Open control center
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </main>
  );
}
