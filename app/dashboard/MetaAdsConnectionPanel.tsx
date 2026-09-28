"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { MetaAdsConnectionState } from "@/lib/types";

type Props = {
  selectedSlug: string;
  onChanged?: () => void;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Never";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function statusLabel(value: string): string {
  return value.replaceAll("_", " ");
}

export default function MetaAdsConnectionPanel({
  selectedSlug,
  onChanged,
}: Props) {
  const [state, setState] = useState<MetaAdsConnectionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<
    | "connect"
    | "verify"
    | "select"
    | "assets"
    | "page"
    | "pixel"
    | "disconnect"
    | null
  >(null);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [selectedPageId, setSelectedPageId] = useState("");
  const [selectedPixelId, setSelectedPixelId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (): Promise<MetaAdsConnectionState> => {
    const { data } = await api.get<{ data: MetaAdsConnectionState }>(
      `/api/v1/tenants/${selectedSlug}/meta-ads`,
    );

    setState(data.data);
    setSelectedAccountId(
      data.data.selected_ad_account?.id
      || data.data.available_ad_accounts?.[0]?.id
      || "",
    );
    setSelectedPageId(
      data.data.execution_assets?.selected_page?.id
      || data.data.execution_assets?.available_pages?.find((page) => page.can_advertise !== false)?.id
      || "",
    );
    setSelectedPixelId(
      data.data.execution_assets?.selected_pixel?.id
      || data.data.execution_assets?.available_pixels?.[0]?.id
      || "",
    );

    return data.data;
  }, [selectedSlug]);

  useEffect(() => {
    if (!selectedSlug) return;

    setLoading(true);
    setError("");

    load()
      .then(() => {
        if (typeof window === "undefined") return;

        const result = new URLSearchParams(window.location.search).get("meta_ads");

        if (result === "connected") {
          setMessage(
            "Meta authorization returned successfully. Verify the account below and select the ad account you want Paid Growth to use.",
          );
        } else if (result === "cancelled") {
          setMessage("Meta authorization was cancelled. No ad connection was changed.");
        } else if (result === "invalid_state") {
          setError("Meta authorization state expired or was already used. Start the connection again.");
        } else if (result === "error") {
          setError("Meta authorization failed. Reconnect or check the backend connection diagnostics.");
        }
      })
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [selectedSlug, load]);

  async function connect() {
    if (!selectedSlug || busy) return;

    setBusy("connect");
    setError("");
    setMessage("");

    try {
      const { data } = await api.post<{
        data: {
          authorization_url: string;
          expires_at: string;
          scopes: string[];
        };
      }>(
        `/api/v1/tenants/${selectedSlug}/meta-ads/connect`,
        { return_to: "/dashboard/paid-growth" },
      );

      window.location.assign(data.data.authorization_url);
    } catch (caught) {
      setBusy(null);
      setError(errorMessage(caught));
    }
  }

  async function verify() {
    if (!selectedSlug || busy) return;

    setBusy("verify");
    setError("");
    setMessage("");

    try {
      const { data } = await api.post<{ data: MetaAdsConnectionState }>(
        `/api/v1/tenants/${selectedSlug}/meta-ads/verify`,
      );

      setState(data.data);
      setSelectedAccountId(
        data.data.selected_ad_account?.id
        || data.data.available_ad_accounts?.[0]?.id
        || "",
      );
      setMessage("Meta permissions and accessible ad accounts were re-verified.");
      onChanged?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function selectAccount() {
    if (!selectedSlug || !selectedAccountId || busy) return;

    setBusy("select");
    setError("");
    setMessage("");

    try {
      const { data } = await api.post<{ data: MetaAdsConnectionState }>(
        `/api/v1/tenants/${selectedSlug}/meta-ads/select-account`,
        { ad_account_id: selectedAccountId },
      );

      setState(data.data);
      setMessage(
        "Ad account selected for Paid Growth planning. Real ad execution remains disabled.",
      );
      onChanged?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function refreshExecutionAssets() {
    if (!selectedSlug || busy || !state?.selected_ad_account?.id) return;

    setBusy("assets");
    setError("");
    setMessage("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/meta-ads/assets/refresh`,
      );

      const next = await load();
      setMessage(
        "Meta execution assets refreshed. Page/Instagram actor and Pixel readiness now use verified API results.",
      );
      if (next.execution_assets.selected_page || next.execution_assets.selected_pixel) {
        onChanged?.();
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function selectPage() {
    if (!selectedSlug || busy || !selectedPageId) return;

    setBusy("page");
    setError("");
    setMessage("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/meta-ads/assets/select-page`,
        { page_id: selectedPageId },
      );

      await load();
      setMessage(
        "Page actor selected. A linked Instagram professional account is used only when Meta verified it for that Page.",
      );
      onChanged?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function selectPixel() {
    if (!selectedSlug || busy || !selectedPixelId) return;

    setBusy("pixel");
    setError("");
    setMessage("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/meta-ads/assets/select-pixel`,
        { pixel_id: selectedPixelId },
      );

      await load();
      setMessage(
        "Pixel selected for future website-conversion draft readiness. No tracking or ad campaign was created.",
      );
      onChanged?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    if (!selectedSlug || busy) return;

    setBusy("disconnect");
    setError("");
    setMessage("");

    try {
      const { data } = await api.delete<{ data: MetaAdsConnectionState }>(
        `/api/v1/tenants/${selectedSlug}/meta-ads`,
      );

      setState(data.data);
      setSelectedAccountId("");
      setSelectedPageId("");
      setSelectedPixelId("");
      setMessage(
        "Meta Ads was disconnected locally. No campaigns or ads were changed.",
      );
      onChanged?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <article className="panel meta-ads-panel">
        <span className="meta-ads-loading">Loading Meta Ads connection…</span>
      </article>
    );
  }

  const permissions = state?.permissions ?? {};
  const missing = state?.diagnostics?.missing_required_permissions ?? [];
  const accounts = state?.available_ad_accounts ?? [];
  const selected = state?.selected_ad_account;
  const executionAssets = state?.execution_assets;
  const pages = executionAssets?.available_pages ?? [];
  const advertisablePages = pages.filter((page) => page.can_advertise !== false);
  const pixels = executionAssets?.available_pixels ?? [];
  const selectedPage = executionAssets?.selected_page;
  const selectedPixel = executionAssets?.selected_pixel;

  return (
    <article className="panel meta-ads-panel">
      <div className="meta-ads-heading">
        <div>
          <p className="eyebrow">META MARKETING API</p>
          <h3>Meta Ads connection</h3>
          <p>
            Separate from Instagram Login. This connection verifies the Meta user,
            permissions and ad account that future paid execution may use.
          </p>
        </div>
        <span
          className={
            state?.status === "active"
              ? "meta-ads-status is-ready"
              : "meta-ads-status"
          }
        >
          {statusLabel(state?.status ?? "disconnected")}
        </span>
      </div>

      {message ? <div className="meta-ads-message">{message}</div> : null}
      {error ? <div className="inline-error">{error}</div> : null}
      {state?.last_error ? (
        <div className="inline-error">Meta diagnostics: {state.last_error}</div>
      ) : null}

      {!state?.configured ? (
        <div className="meta-ads-unconfigured">
          <strong>Backend OAuth credentials are not configured yet.</strong>
          <p>
            Add META_ADS_CLIENT_ID and META_ADS_CLIENT_SECRET on the backend.
            The feature remains unavailable until those credentials exist.
          </p>
        </div>
      ) : !state.connected ? (
        <div className="meta-ads-connect-state">
          <div>
            <strong>Connect a Meta account</strong>
            <p>
              The server will request Ads Management / Ads Read access and discover
              only ad accounts available to that authenticated Meta user.
            </p>
          </div>
          <button
            type="button"
            className="button primary"
            disabled={busy !== null}
            onClick={() => void connect()}
          >
            {busy === "connect" ? "Opening Meta…" : "Connect Meta Ads"}
          </button>
        </div>
      ) : (
        <>
          <div className="meta-ads-metrics">
            <div>
              <span>Meta user</span>
              <strong>{state.meta_user?.name || state.meta_user?.id || "Connected"}</strong>
            </div>
            <div>
              <span>Ad accounts</span>
              <strong>{accounts.length}</strong>
            </div>
            <div>
              <span>Permissions ready</span>
              <strong>
                {state.capabilities.required_permissions_ready ? "Yes" : "No"}
              </strong>
            </div>
            <div>
              <span>Token expires</span>
              <strong>{formatDate(state.token_expires_at)}</strong>
            </div>
          </div>

          <div className="meta-ads-permissions">
            {[
              "ads_management",
              "ads_read",
              "business_management",
              "pages_show_list",
              "pages_read_engagement",
              "instagram_basic",
            ].map((permission) => (
              <span
                key={permission}
                className={permissions[permission] === "granted" ? "is-granted" : ""}
              >
                {permission.replaceAll("_", " ")} · {permissions[permission] || "missing"}
              </span>
            ))}
          </div>

          {missing.length ? (
            <div className="meta-ads-warning">
              Missing required permission(s): {missing.join(", ")}
            </div>
          ) : null}

          <div className="meta-ads-account-picker">
            <label>
              Ad account
              <select
                value={selectedAccountId}
                onChange={(event) => setSelectedAccountId(event.target.value)}
                disabled={busy !== null || accounts.length === 0}
              >
                {!accounts.length ? <option value="">No accessible ad accounts</option> : null}
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {(account.name || account.id)
                      + (account.currency ? ` · ${account.currency}` : "")
                      + (account.timezone_name ? ` · ${account.timezone_name}` : "")}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="button primary"
              disabled={
                busy !== null
                || !selectedAccountId
                || selected?.id === selectedAccountId
              }
              onClick={() => void selectAccount()}
            >
              {busy === "select" ? "Saving…" : "Use this ad account"}
            </button>
          </div>

          {selected ? (
            <div className="meta-ads-selected">
              <span>Selected account</span>
              <strong>{selected.name || selected.id}</strong>
              <small>
                {selected.id}
                {selected.currency ? " · " + selected.currency : ""}
                {selected.timezone_name ? " · " + selected.timezone_name : ""}
              </small>
            </div>
          ) : null}

          {selected ? (
            <div className="meta-execution-assets">
              <div className="meta-execution-assets-heading">
                <div>
                  <span>Execution assets</span>
                  <strong>Page / Instagram actor / Pixel</strong>
                  <small>
                    These are verified dependencies for future Meta payload building.
                    Discovering them does not create or activate an ad.
                  </small>
                </div>
                <button
                  type="button"
                  className="button ghost"
                  disabled={busy !== null}
                  onClick={() => void refreshExecutionAssets()}
                >
                  {busy === "assets" ? "Discovering…" : "Refresh execution assets"}
                </button>
              </div>

              <div className="meta-execution-asset-metrics">
                <div>
                  <span>Page actor</span>
                  <strong>{selectedPage?.name || selectedPage?.id || "Not selected"}</strong>
                </div>
                <div>
                  <span>Instagram actor</span>
                  <strong>
                    {selectedPage?.instagram_actor?.username
                      ? "@" + selectedPage.instagram_actor.username
                      : selectedPage?.instagram_actor?.id || "Not linked"}
                  </strong>
                </div>
                <div>
                  <span>Pixel</span>
                  <strong>{selectedPixel?.name || selectedPixel?.id || "Not selected"}</strong>
                </div>
                <div>
                  <span>Assets verified</span>
                  <strong>{formatDate(executionAssets?.last_verified_at)}</strong>
                </div>
              </div>

              <div className="meta-execution-selectors">
                <div className="meta-execution-selector">
                  <label>
                    Advertisable Page
                    <select
                      value={selectedPageId}
                      disabled={busy !== null || advertisablePages.length === 0}
                      onChange={(event) => setSelectedPageId(event.target.value)}
                    >
                      {!advertisablePages.length ? (
                        <option value="">No verified advertisable Pages</option>
                      ) : null}
                      {advertisablePages.map((page) => (
                        <option value={page.id} key={page.id}>
                          {(page.name || page.id)
                            + (page.instagram_actor?.username
                              ? " · @" + page.instagram_actor.username
                              : page.instagram_actor?.id
                                ? " · IG " + page.instagram_actor.id
                                : " · no linked IG actor")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button ghost"
                    disabled={
                      busy !== null
                      || !selectedPageId
                      || selectedPage?.id === selectedPageId
                    }
                    onClick={() => void selectPage()}
                  >
                    {busy === "page" ? "Saving Page…" : "Use this Page"}
                  </button>
                </div>

                <div className="meta-execution-selector">
                  <label>
                    Pixel / Dataset signal
                    <select
                      value={selectedPixelId}
                      disabled={busy !== null || pixels.length === 0}
                      onChange={(event) => setSelectedPixelId(event.target.value)}
                    >
                      {!pixels.length ? (
                        <option value="">No verified Pixels</option>
                      ) : null}
                      {pixels.map((pixel) => (
                        <option value={pixel.id} key={pixel.id}>
                          {(pixel.name || pixel.id)
                            + (pixel.last_fired_time
                              ? " · fired " + formatDate(pixel.last_fired_time)
                              : "")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button ghost"
                    disabled={
                      busy !== null
                      || !selectedPixelId
                      || selectedPixel?.id === selectedPixelId
                    }
                    onClick={() => void selectPixel()}
                  >
                    {busy === "pixel" ? "Saving Pixel…" : "Use this Pixel"}
                  </button>
                </div>
              </div>

              <div className="meta-execution-readiness">
                {[
                  ["Page actor", executionAssets?.capabilities.page_actor_ready],
                  ["Instagram actor", executionAssets?.capabilities.instagram_actor_ready],
                  ["Pixel", executionAssets?.capabilities.pixel_ready],
                ].map(([label, ready]) => (
                  <span
                    key={String(label)}
                    className={ready === true ? "is-ready" : "is-blocked"}
                  >
                    {ready === true ? "✓" : "×"} {String(label)}
                  </span>
                ))}
                <span className="is-locked">Execution OFF</span>
              </div>
            </div>
          ) : null}

          <div className="meta-ads-actions">
            <button
              type="button"
              className="button ghost"
              disabled={busy !== null}
              onClick={() => void verify()}
            >
              {busy === "verify" ? "Verifying…" : "Re-verify Meta access"}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={busy !== null}
              onClick={() => void disconnect()}
            >
              {busy === "disconnect" ? "Disconnecting…" : "Disconnect locally"}
            </button>
          </div>

          <div className="meta-ads-execution-lock">
            <strong>Execution lock: ON</strong>
            <span>
              Connection verification does not authorize the AI to spend. Campaign
              creation will be a separate approval-gated checkpoint.
            </span>
          </div>
        </>
      )}
    </article>
  );
}
