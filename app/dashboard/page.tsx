"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import type {
  AutopilotRun,
  AutopilotStatus,
  InstagramPerformance,
  MeResponse,
  SocialConnection,
  SocialMediaItem,
  Tenant,
} from "@/lib/types";

const AUTOPILOT_STAGE_LABELS: Record<string, string> = {
  instagram_sync: "Instagram sync",
  learning: "Learning",
  director: "SMM Director",
  campaign: "Campaign Planner",
  creator_critic: "Creator + Critic",
  calendar: "Calendar",
  visual: "Visual + Reel",
  approval: "Approval",
  publisher_ready: "Publisher ready",
};

const AGENT_STAGES = [
  ["SMM Director", "director"],
  ["Campaign Planner", "campaign_planner"],
  ["Learning", "learning"],
  ["Trend Intelligence", "trend_intelligence"],
  ["Reel Intelligence", "reel_intelligence"],
  ["Creator", "creator"],
  ["Critic", "critic"],
  ["Calendar Planner", "calendar"],
  ["Visual / Reel Creator", "visual_creator"],
  ["Visual / Reel Critic", "visual_critic"],
  ["Experiment Agent", "experiments"],
  ["Approval Gate", "approval_gate"],
  ["Publisher", "publisher"],
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse["data"] | null>(null);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [details, setDetails] = useState<Tenant | null>(null);
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [instagramMedia, setInstagramMedia] = useState<SocialMediaItem[]>([]);
  const [instagramPerformance, setInstagramPerformance] = useState<InstagramPerformance | null>(null);
  const [autopilotStatus, setAutopilotStatus] = useState<AutopilotStatus | null>(null);
  const [autopilotAction, setAutopilotAction] = useState(false);
  const [autopilotMessage, setAutopilotMessage] = useState("");
  const [connectingInstagram, setConnectingInstagram] = useState(false);
  const [syncingInstagram, setSyncingInstagram] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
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

  useEffect(() => {
    if (!selectedSlug) {
      setAutopilotStatus(null);
      return;
    }

    loadAutopilot().catch((caught) => setError(errorMessage(caught)));
  }, [selectedSlug]);

  useEffect(() => {
    const runStatus = autopilotStatus?.latest_run?.status;

    if (!selectedSlug || !["queued", "running"].includes(runStatus ?? "")) {
      return;
    }

    const timer = window.setInterval(() => {
      loadAutopilot().catch((caught) => setError(errorMessage(caught)));
    }, 4000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, autopilotStatus?.latest_run?.status]);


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

  useEffect(() => {
    if (!selectedSlug || !instagram) {
      setInstagramMedia([]);
      setInstagramPerformance(null);
      return;
    }

    Promise.all([
      api.get<{ data: SocialMediaItem[] }>(
        `/api/v1/tenants/${selectedSlug}/social-connections/${instagram.id}/media`,
      ),
      api.get<{ data: InstagramPerformance }>(
        `/api/v1/tenants/${selectedSlug}/social-connections/${instagram.id}/performance`,
      ),
    ])
      .then(([mediaResponse, performanceResponse]) => {
        setInstagramMedia(mediaResponse.data.data);
        setInstagramPerformance(performanceResponse.data.data);
      })
      .catch((caught) => setError(errorMessage(caught)));
  }, [instagram?.id, selectedSlug]);

  async function loadAutopilot(): Promise<AutopilotStatus> {
    if (!selectedSlug) {
      throw new Error("No workspace selected.");
    }

    const { data } = await api.get<{ data: AutopilotStatus }>(
      `/api/v1/tenants/${selectedSlug}/autopilot`,
    );

    setAutopilotStatus(data.data);
    return data.data;
  }

  async function startAutopilot() {
    if (!selectedSlug) return;

    setAutopilotAction(true);
    setAutopilotMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: AutopilotRun }>(
        `/api/v1/tenants/${selectedSlug}/autopilot/run`,
      );

      setAutopilotStatus((current) => current
        ? { ...current, latest_run: data.data }
        : current);
      setAutopilotMessage("Autopilot cycle queued. Progress is saved after every stage.");
      await loadAutopilot();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAutopilotAction(false);
    }
  }

  async function resumeAutopilot(run: AutopilotRun) {
    if (!selectedSlug) return;

    setAutopilotAction(true);
    setAutopilotMessage("");
    setError("");

    try {
      const { data } = await api.post<{ data: AutopilotRun }>(
        `/api/v1/tenants/${selectedSlug}/autopilot/${run.id}/resume`,
      );

      setAutopilotStatus((current) => current
        ? { ...current, latest_run: data.data }
        : current);
      setAutopilotMessage("Failed cycle resumed from its saved checkpoint.");
      await loadAutopilot();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAutopilotAction(false);
    }
  }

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

  async function syncInstagram() {
    if (!selectedSlug || !instagram) return;

    setSyncingInstagram(true);
    setSyncMessage("");
    setError("");

    try {
      const { data } = await api.post<{
        data: {
          connection: SocialConnection;
          synced_media: number;
          synced_insights: number;
          insight_warnings: number;
          media: SocialMediaItem[];
          performance: InstagramPerformance;
        };
      }>(`/api/v1/tenants/${selectedSlug}/social-connections/${instagram.id}/sync`);

      setConnections((current) =>
        current.map((connection) =>
          connection.id === instagram.id ? data.data.connection : connection,
        ),
      );
      setInstagramMedia(data.data.media);
      setInstagramPerformance(data.data.performance);
      setSyncMessage(
        `Synced ${data.data.synced_media} media items and ${data.data.synced_insights} performance snapshots` +
          (data.data.insight_warnings ? ` · ${data.data.insight_warnings} insight warning(s)` : "."),
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSyncingInstagram(false);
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
      setInstagramMedia([]);
      setInstagramPerformance(null);
      setSyncMessage("");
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
          <a href="#autopilot">Autopilot</a>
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
            <span>Operating mode</span>
            <strong>{autopilotStatus?.capabilities.mode || (settings?.autopilot_enabled ? "enabled" : "manual")}</strong>
            <p>{autopilotStatus?.capabilities.stop_after
              ? `Pipeline stops at: ${autopilotStatus.capabilities.stop_after.replaceAll("_", " ")}.`
              : "Autopilot state is loading."}</p>
          </article>
          <article className="metric-card">
            <span>Publishing</span>
            <strong>{autopilotStatus?.capabilities.approved_publishing_allowed ? "READY" : "BLOCKED"}</strong>
            <p>
              {autopilotStatus?.capabilities.automatic_publishing_allowed
                ? "Automatic publishing is allowed for approved supported content."
                : "Global, tenant, token, or permission safety checks are blocking automatic publishing."}
            </p>
          </article>
          <article className="metric-card">
            <span>Reel generation</span>
            <strong>{autopilotStatus?.capabilities.content_generation?.reel_generation_available ? "READY" : "NO SOURCE VIDEO"}</strong>
            <p>
              {autopilotStatus?.capabilities.content_generation
                ? `${autopilotStatus.capabilities.content_generation.usable_reel_sources} usable source video(s).`
                : "Media capability is loading."}
            </p>
          </article>
        </section>

        <section className="autopilot-panel" id="autopilot">
          <div className="autopilot-heading">
            <div>
              <p className="eyebrow">RESUMABLE ORCHESTRATION</p>
              <h2>Autopilot pipeline</h2>
              <p className="panel-copy">
                Every stage is persisted separately. If an AI request fails or times out, completed stages stay saved and the same run can resume from the failed checkpoint.
              </p>
            </div>
            <div className="autopilot-actions">
              <span className={`run-badge run-${autopilotStatus?.latest_run?.status || "idle"}`}>
                {autopilotStatus?.latest_run?.status || "idle"}
              </span>
              {autopilotStatus?.latest_run?.status === "failed" ? (
                <button
                  className="button ghost"
                  onClick={() => resumeAutopilot(autopilotStatus.latest_run!)}
                  disabled={autopilotAction}
                >
                  {autopilotAction ? "Resuming…" : "Resume failed cycle"}
                </button>
              ) : (
                <button
                  className="button primary"
                  onClick={startAutopilot}
                  disabled={
                    autopilotAction ||
                    !autopilotStatus?.capabilities.autopilot_enabled ||
                    ["queued", "running"].includes(autopilotStatus?.latest_run?.status || "")
                  }
                >
                  {autopilotAction ? "Starting…" : "Run Autopilot"}
                </button>
              )}
            </div>
          </div>

          {autopilotMessage ? <p className="sync-success">{autopilotMessage}</p> : null}

          {!autopilotStatus?.capabilities.autopilot_enabled ? (
            <div className="autopilot-notice">
              Autopilot is disabled for this tenant. Enable it in tenant settings before starting an automatic cycle.
            </div>
          ) : null}

          {autopilotStatus?.latest_run?.error ? (
            <div className="autopilot-error">
              <strong>Last failure</strong>
              <p>{autopilotStatus.latest_run.error}</p>
            </div>
          ) : null}

          <div className="autopilot-summary">
            <div>
              <span>Mode</span>
              <strong>{autopilotStatus?.capabilities.mode || "—"}</strong>
            </div>
            <div>
              <span>Run</span>
              <strong>{autopilotStatus?.latest_run ? `#${autopilotStatus.latest_run.id}` : "—"}</strong>
            </div>
            <div>
              <span>Started</span>
              <strong>
                {autopilotStatus?.latest_run?.started_at
                  ? new Date(autopilotStatus.latest_run.started_at).toLocaleString()
                  : "—"}
              </strong>
            </div>
            <div>
              <span>Completed stages</span>
              <strong>
                {autopilotStatus?.latest_run
                  ? `${autopilotStatus.latest_run.steps.filter((step) => ["completed", "skipped"].includes(step.status)).length}/${autopilotStatus.latest_run.steps.length}`
                  : "0/0"}
              </strong>
            </div>
          </div>

          <div className="autopilot-steps">
            {(autopilotStatus?.latest_run?.steps || Object.keys(AUTOPILOT_STAGE_LABELS).map((stage, index) => ({
              id: index,
              sequence: (index + 1) * 10,
              stage,
              status: "pending" as const,
              attempt: 0,
              request: {},
              result: {},
              error: null,
              started_at: null,
              completed_at: null,
            }))).map((step) => (
              <article className={`autopilot-step step-${step.status}`} key={step.id || step.stage}>
                <div className="step-index">{String(step.sequence / 10).padStart(2, "0")}</div>
                <div className="step-copy">
                  <strong>{AUTOPILOT_STAGE_LABELS[step.stage] || step.stage.replaceAll("_", " ")}</strong>
                  <span>
                    {step.status === "failed" && step.error
                      ? step.error
                      : step.status === "running"
                        ? "Running now…"
                        : step.status === "completed"
                          ? "Saved checkpoint"
                          : step.status === "skipped"
                            ? "Skipped by current mode/capability"
                            : "Waiting"}
                  </span>
                </div>
                <span className={`step-status status-${step.status}`}>{step.status}</span>
              </article>
            ))}
          </div>
        </section>

        {instagram && instagramPerformance ? (
          <section className="performance-panel" id="analytics">
            <div className="performance-heading">
              <div>
                <p className="eyebrow">INSTAGRAM INTELLIGENCE</p>
                <h2>Performance learning layer</h2>
                <p className="panel-copy">
                  Latest per-media insight snapshots. Historical snapshots are stored automatically every hour.
                </p>
              </div>
              <span className="auto-sync-badge">Hourly auto-sync</span>
            </div>

            <div className="performance-grid">
              <div>
                <span>Media analyzed</span>
                <strong>{instagramPerformance.media_with_insights.toLocaleString()}</strong>
              </div>
              <div>
                <span>Cumulative views</span>
                <strong>{instagramPerformance.cumulative_views.toLocaleString()}</strong>
              </div>
              <div>
                <span>Cumulative post reach</span>
                <strong>{instagramPerformance.cumulative_post_reach.toLocaleString()}</strong>
              </div>
              <div>
                <span>Interactions</span>
                <strong>{instagramPerformance.total_interactions.toLocaleString()}</strong>
              </div>
              <div>
                <span>Interaction / reach</span>
                <strong>
                  {instagramPerformance.interaction_rate_on_reach == null
                    ? "—"
                    : `${instagramPerformance.interaction_rate_on_reach}%`}
                </strong>
              </div>
            </div>

            {instagramPerformance.top_media ? (
              <a
                className="top-media"
                href={instagramPerformance.top_media.permalink || "#"}
                target={instagramPerformance.top_media.permalink ? "_blank" : undefined}
                rel={instagramPerformance.top_media.permalink ? "noreferrer" : undefined}
              >
                <div>
                  <span>Top content by interactions</span>
                  <strong>
                    {instagramPerformance.top_media.media_product_type ||
                      instagramPerformance.top_media.media_type ||
                      "Instagram media"}
                  </strong>
                  <p>
                    {instagramPerformance.top_media.caption?.trim()
                      ? instagramPerformance.top_media.caption.slice(0, 180)
                      : "No caption"}
                  </p>
                </div>
                <div className="top-media-stats">
                  <span>{(instagramPerformance.top_media.views ?? 0).toLocaleString()} views</span>
                  <span>{(instagramPerformance.top_media.reach ?? 0).toLocaleString()} reach</span>
                  <span>
                    {(instagramPerformance.top_media.total_interactions ?? 0).toLocaleString()} interactions
                  </span>
                </div>
              </a>
            ) : null}
          </section>
        ) : null}

        <section className="panel-grid">
          <article className="panel" id="agents">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">LIVE CAPABILITIES</p>
                <h2>AI agent team</h2>
              </div>
              <span className="crown">♛</span>
            </div>
            <div className="agent-list">
              {AGENT_STAGES.map(([agent, stage]) => {
                const enabled = autopilotStatus?.capabilities.stages?.[stage] === true;

                return (
                  <div className="agent-row" key={stage}>
                    <span>{agent}</span>
                    <em className={enabled ? "agent-enabled" : "agent-disabled"}>
                      {enabled ? "Enabled" : "Disabled / unavailable"}
                    </em>
                  </div>
                );
              })}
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
                <div className="connection-actions">
                  <button onClick={syncInstagram} disabled={syncingInstagram}>
                    {syncingInstagram ? "Syncing…" : "Sync Instagram"}
                  </button>
                  <button onClick={disconnectInstagram}>Disconnect</button>
                </div>
              ) : (
                <button onClick={connectInstagram} disabled={connectingInstagram}>
                  {connectingInstagram ? "Connecting…" : "Connect Instagram"}
                </button>
              )}
            </div>

            {instagram ? (
              <div className="instagram-sync">
                <div className="sync-meta">
                  <span>
                    Account type: <strong>{instagram.profile_data?.account_type || "Professional"}</strong>
                  </span>
                  <span>
                    Last sync:{" "}
                    <strong>
                      {instagram.last_synced_at
                        ? new Date(instagram.last_synced_at).toLocaleString()
                        : "Not synced yet"}
                    </strong>
                  </span>
                </div>

                {syncMessage ? <p className="sync-success">{syncMessage}</p> : null}
                {instagram.sync_error ? <p className="inline-error">{instagram.sync_error}</p> : null}

                <div className="social-media-list">
                  {instagramMedia.length ? (
                    instagramMedia.slice(0, 8).map((item) => (
                      <a
                        className="social-media-item"
                        href={item.permalink || "#"}
                        target={item.permalink ? "_blank" : undefined}
                        rel={item.permalink ? "noreferrer" : undefined}
                        key={item.id}
                      >
                        <strong>{item.media_product_type || item.media_type || "MEDIA"}</strong>
                        <p>
                          {item.caption?.trim()
                            ? item.caption.slice(0, 110)
                            : "Instagram media without a caption"}
                        </p>
                        <span>
                          {item.latest_insight
                            ? `${(item.latest_insight.views ?? 0).toLocaleString()} views · ${(item.latest_insight.total_interactions ?? 0).toLocaleString()} interactions`
                            : item.published_at
                              ? new Date(item.published_at).toLocaleDateString()
                              : "No insight snapshot yet"}
                        </span>
                      </a>
                    ))
                  ) : (
                    <p className="panel-copy">
                      No imported media yet. Click Sync Instagram to pull recent posts and Reels.
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </article>
        </section>
      </section>
    </main>
  );
}
