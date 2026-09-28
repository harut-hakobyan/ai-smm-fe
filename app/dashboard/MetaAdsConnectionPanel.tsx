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
    "connect" | "verify" | "select" | "disconnect" | null
  >(null);
  const [selectedAccountId, setSelectedAccountId] = useState("");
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
            {["ads_management", "ads_read", "business_management"].map((permission) => (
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
