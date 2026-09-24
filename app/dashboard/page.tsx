"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import type { MeResponse, SocialConnection, Tenant } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse["data"] | null>(null);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [details, setDetails] = useState<Tenant | null>(null);
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [connectingInstagram, setConnectingInstagram] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<MeResponse>("/api/v1/me")
      .then(({ data }) => {
        setMe(data.data);
        setSelectedSlug(data.data.tenants[0]?.slug ?? "");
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
    if (!selectedSlug) return;

    setError("");

    Promise.all([
      api.get<{ data: Tenant }>(`/api/v1/tenants/${selectedSlug}`),
      api.get<{ data: SocialConnection[] }>(`/api/v1/tenants/${selectedSlug}/social-connections`),
    ])
      .then(([tenantResponse, connectionsResponse]) => {
        setDetails(tenantResponse.data.data);
        setConnections(connectionsResponse.data.data);
      })
      .catch((caught) => setError(errorMessage(caught)));
  }, [selectedSlug]);

  const selected = useMemo(
    () => me?.tenants.find((tenant) => tenant.slug === selectedSlug) ?? null,
    [me, selectedSlug],
  );

  const instagram = useMemo(
    () => connections.find(
      (connection) => connection.platform === "instagram" && connection.status === "active",
    ) ?? null,
    [connections],
  );

  async function connectInstagram() {
    if (!selectedSlug) return;

    setConnectingInstagram(true);
    setError("");

    try {
      const { data } = await api.post<{
        data: { authorization_url: string };
      }>(`/api/v1/tenants/${selectedSlug}/social-connections/instagram/connect`);

      window.location.assign(data.data.authorization_url);
    } catch (caught) {
      setError(errorMessage(caught));
      setConnectingInstagram(false);
    }
  }

  async function disconnectInstagram() {
    if (!selectedSlug || !instagram) return;

    setError("");

    try {
      await api.delete(
        `/api/v1/tenants/${selectedSlug}/social-connections/${instagram.id}`,
      );
      setConnections((current) =>
        current.map((connection) =>
          connection.id === instagram.id
            ? { ...connection, status: "disconnected", token_expires_at: null }
            : connection,
        ),
      );
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  async function logout() {
    try {
      await api.post("/api/v1/auth/logout");
    } finally {
      router.replace("/login");
    }
  }

  if (!me) {
    return (
      <main className="dashboard-shell">
        <div className="loading-card">{error || "Loading control center…"}</div>
      </main>
    );
  }

  const profile =
    details?.businessProfile ??
    details?.business_profile ??
    selected?.businessProfile ??
    selected?.business_profile;
  const settings = details?.settings;

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="wordmark">AI SMM</Link>

        <div className="workspace-picker">
          <span>Workspace</span>
          <select value={selectedSlug} onChange={(event) => setSelectedSlug(event.target.value)}>
            {me.tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.slug}>{tenant.name}</option>
            ))}
          </select>
        </div>

        <nav>
          <a className="active" href="#overview">Overview</a>
          <a href="#agents">AI agents</a>
          <a href="#content">Content</a>
          <a href="#calendar">Calendar</a>
          <a href="#analytics">Analytics</a>
          <a href="#connections">Connections</a>
        </nav>

        <button className="sidebar-logout" onClick={logout}>Sign out</button>
      </aside>

      <section className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">CONTROL CENTER</p>
            <h1>{selected?.name ?? "Workspace"}</h1>
            <p>
              {profile?.industry || "Business profile"} · {details?.timezone || selected?.timezone}
            </p>
          </div>
          <div className="status-pill">
            <span className="status-dot" />
            Tenant isolated
          </div>
        </header>

        {error ? <div className="inline-error">{error}</div> : null}

        <section className="metric-grid" id="overview">
          <article className="metric-card">
            <span>Autopilot</span>
            <strong>{settings?.autopilot_enabled ? "ON" : "OFF"}</strong>
            <p>Starts disabled for every new business.</p>
          </article>
          <article className="metric-card">
            <span>Publishing</span>
            <strong>{settings?.publishing_enabled ? "ON" : "OFF"}</strong>
            <p>Tenant kill switch is independent from every other client.</p>
          </article>
          <article className="metric-card">
            <span>Approval mode</span>
            <strong>{settings?.approval_mode?.replaceAll("_", " ") || "approval required"}</strong>
            <p>Full autopilot will be enabled only after setup.</p>
          </article>
        </section>

        <section className="panel-grid">
          <article className="panel" id="agents">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">COMING NEXT</p>
                <h2>AI agent team</h2>
              </div>
              <span className="crown">♛</span>
            </div>
            <div className="agent-list">
              {["SMM Director", "Strategist", "Creator", "Critic", "Publisher", "Learning"].map((agent) => (
                <div className="agent-row" key={agent}>
                  <span>{agent}</span>
                  <em>Not installed yet</em>
                </div>
              ))}
            </div>
          </article>

          <article className="panel" id="connections">
            <p className="eyebrow">BUSINESS SOURCE</p>
            <h2>{profile?.website ? "Website + social" : "Instagram-first ready"}</h2>
            <p className="panel-copy">
              {profile?.website
                ? `Website source: ${profile.website}`
                : "This workspace does not need a website. Instagram and owner-provided business facts can become its knowledge source."}
            </p>

            <div className="connection-placeholder">
              <div>
                <strong>Instagram</strong>
                <p className="panel-copy">
                  {instagram
                    ? `Connected as @${instagram.username || instagram.account_id}`
                    : "Connect a Business or Creator account with Meta OAuth."}
                </p>
              </div>

              {instagram ? (
                <button onClick={disconnectInstagram}>Disconnect</button>
              ) : (
                <button onClick={connectInstagram} disabled={connectingInstagram}>
                  {connectingInstagram ? "Connecting…" : "Connect Instagram"}
                </button>
              )}
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}
