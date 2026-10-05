"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { API_BASE_URL, api, errorMessage } from "@/lib/api";
import SalesAttributionPanel from "./SalesAttributionPanel";
import MarketIntelligencePanel from "./MarketIntelligencePanel";
import MetaAdsConnectionPanel from "./MetaAdsConnectionPanel";
import PaidGrowthPanel from "./PaidGrowthPanel";
import type { AgentCommandCenterState, ApprovalQueueState, AutopilotRun, AutopilotStatus, BusinessKnowledgeState, ContentCalendarPlan, ContentCalendarState, ContentDraftState, ContentGenerationRun, ConversationIntelligenceState, DirectorAssetRequest, DirectorRun, DirectorState, ImageGenerationProvider, InstagramPerformance, ManualContentRun, ManualContentType, MeResponse, PublisherState, SocialConnection, SocialMediaItem, SourceAsset, StoryOverlayMode, StoryVisualMode, Tenant, TrendIntelligenceState, VisualAsset, VisualAssetState, WebsiteSyncState, VisualGenerationRun } from "@/lib/types";

const AUTOPILOT_STAGE_LABELS: Record<string, string> = {
  instagram_sync: "Instagram sync",
  trend_intelligence: "Trend Intelligence",
  market_intelligence: "Market Intelligence",
  learning: "Learning",
  revenue_intelligence: "Revenue Intelligence",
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
  ["Market Intelligence", "market_intelligence"],
  ["Paid Growth Agent", "paid_growth"],
  ["Ad Director", "ad_director"],
  ["Revenue Intelligence", "revenue_intelligence"],
  ["Reel Intelligence", "reel_intelligence"],
  ["Conversation Intelligence", "conversation_intelligence"],
  ["Reply Draft Agent", "reply_drafts"],
  ["Creator", "creator"],
  ["Critic", "critic"],
  ["Calendar Planner", "calendar"],
  ["Visual / Reel Creator", "visual_creator"],
  ["Visual / Reel Critic", "visual_critic"],
  ["Experiment Agent", "experiments"],
  ["Approval Gate", "approval_gate"],
  ["Publisher", "publisher"],
] as const;

const STORY_OVERLAY_MODES: Array<[StoryOverlayMode, string, string]> = [
  ["auto", "Auto", "AI chooses the best low-clutter overlay for the approved Story."],
  ["poll", "Poll", "Visual poll-style card + CTA. This is not a native clickable Instagram sticker."],
  ["cta", "CTA", "Strong hook, support line, CTA bar and handle."],
  ["minimal", "Minimal", "Premium low-text layout with a lighter visual treatment."],
  ["none", "None", "Use the transformed Story image without baked-in text overlays."],
];

const MANUAL_CONTENT_FORMATS: Array<[ManualContentType, string, string]> = [
  ["photo", "Photo", "Single Instagram feed image"],
  ["carousel", "Carousel", "Four-slide coordinated carousel"],
  ["reel", "Reel", "Vertical short-form video"],
  ["story", "Image Story", "Vertical 9:16 Instagram Story image"],
  ["story_video", "Video Story", "Vertical Instagram Story from tenant-owned video"],
];

const IMAGE_GENERATION_MODELS: Array<{
  provider: ImageGenerationProvider;
  model: string;
  label: string;
  providerLabel: string;
}> = [
  {
    provider: "openai",
    model: "gpt-image-2.5-sunburst",
    label: "GPT Image 2.5 Sunburst",
    providerLabel: "OpenAI",
  },
  {
    provider: "gemini",
    model: "gemini-3.1-flash-image",
    label: "Gemini 3.1 Flash Image · recommended",
    providerLabel: "Google AI Studio",
  },
  {
    provider: "gemini",
    model: "gemini-3-pro-image",
    label: "Gemini 3 Pro Image · highest quality",
    providerLabel: "Google AI Studio",
  },
  {
    provider: "gemini",
    model: "gemini-3.1-flash-lite-image",
    label: "Gemini 3.1 Flash Lite Image · fastest",
    providerLabel: "Google AI Studio",
  },
  {
    provider: "gemini",
    model: "gemini-2.5-flash-image",
    label: "Gemini 2.5 Flash Image",
    providerLabel: "Google AI Studio",
  },
];

const DASHBOARD_NAV = [
  ["overview", "Overview", "/dashboard"],
  ["autopilot", "Autopilot", "/dashboard/autopilot"],
  ["create", "Create Content", "/dashboard/create"],
  ["media-library", "Media Library", "/dashboard/media-library"],
  ["knowledge", "Knowledge", "/dashboard/knowledge"],
  ["agents", "AI agents", "/dashboard/agents"],
  ["market-intelligence", "Market Intelligence", "/dashboard/market-intelligence"],
  ["paid-growth", "Paid Growth", "/dashboard/paid-growth"],
  ["command-center", "Agent Command Center", "/dashboard/command-center"],
  ["content", "Content", "/dashboard/content"],
  ["calendar", "Calendar", "/dashboard/calendar"],
  ["visuals", "Visuals", "/dashboard/visuals"],
  ["approval", "Approval", "/dashboard/approval"],
  ["publisher", "Publisher", "/dashboard/publisher"],
  ["inbox", "Inbox", "/dashboard/inbox"],
  ["orders", "Sales & Orders", "/dashboard/orders"],
  ["analytics", "Analytics", "/dashboard/analytics"],
  ["connections", "Connections", "/dashboard/connections"],
] as const;

type DashboardSection = typeof DASHBOARD_NAV[number][0];

function dashboardSectionFromPath(pathname: string): DashboardSection {
  const segment = pathname.split("/").filter(Boolean)[1] ?? "overview";

  return DASHBOARD_NAV.some(([key]) => key === segment)
    ? segment as DashboardSection
    : "overview";
}

function autopilotStageLabel(stage: string): string {
  const agent = AGENT_STAGES.find(([, key]) => key === stage);

  return agent?.[0] ?? AUTOPILOT_STAGE_LABELS[stage] ?? stage.replaceAll("_", " ");
}

function criticLevelLabel(value: number): string {
  if (value >= 97) return "Extreme";
  if (value >= 90) return "Very strict";
  if (value >= 80) return "Strict";
  if (value >= 60) return "Standard";
  return "Flexible";
}

function formatLocalDateTime(value: string | null | undefined): string {
  if (!value) return "Never";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function formatAgentDuration(value: number | null | undefined): string {
  if (value == null) return "—";
  if (value < 1000) return value + "ms";

  const seconds = Math.round(value / 1000);
  if (seconds < 60) return seconds + "s";

  const minutes = Math.floor(seconds / 60);
  return minutes + "m " + (seconds % 60) + "s";
}

function compactAgentPayload(value: Record<string, unknown> | null | undefined): string {
  if (!value || Object.keys(value).length === 0) return "No structured data recorded.";

  const text = JSON.stringify(value, null, 2);
  return text.length > 1400 ? text.slice(0, 1400) + "\n…" : text;
}

function approvalRevisionIsActive(status: string | null | undefined): boolean {
  return [
    "queued",
    "routing",
    "routed",
    "revising_content",
    "critic_review",
    "reusing_visual",
    "revising_visual",
  ].includes(status ?? "");
}

function approvalRevisionLabel(status: string | null | undefined): string {
  return ({
    queued: "Queued",
    routing: "Feedback Router",
    routed: "Routed",
    revising_content: "Creator",
    critic_review: "Critic",
    reusing_visual: "Reusing approved visual",
    revising_visual: "Visual Creator / Visual Critic",
    completed: "Returned to Approval",
    failed: "Revision failed",
    superseded: "Superseded",
  } as Record<string, string>)[status ?? ""] ?? "Revision";
}

export default function DashboardPage() {
  const router = useRouter();
  const pathname = usePathname();
  const activeSection = dashboardSectionFromPath(pathname);
  const [me, setMe] = useState<MeResponse["data"] | null>(null);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [details, setDetails] = useState<Tenant | null>(null);
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [instagramMedia, setInstagramMedia] = useState<SocialMediaItem[]>([]);
  const [instagramPerformance, setInstagramPerformance] = useState<InstagramPerformance | null>(null);
  const [sourceAssets, setSourceAssets] = useState<SourceAsset[]>([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaMessage, setMediaMessage] = useState("");
  const [mediaBusyId, setMediaBusyId] = useState<number | null>(null);
  const [mediaFilter, setMediaFilter] = useState<"all" | "image" | "video" | "ready" | "pending">("all");
  const [autopilotStatus, setAutopilotStatus] = useState<AutopilotStatus | null>(null);
  const [autopilotAction, setAutopilotAction] = useState(false);
  const [autopilotMessage, setAutopilotMessage] = useState("");
  const [commandCenter, setCommandCenter] = useState<AgentCommandCenterState | null>(null);
  const [commandCenterRunId, setCommandCenterRunId] = useState<number | null>(null);
  const [assetRequestBusyId, setAssetRequestBusyId] = useState<number | null>(null);
  const [trendState, setTrendState] = useState<TrendIntelligenceState | null>(null);
  const [trendScanBusy, setTrendScanBusy] = useState(false);
  const [agentSettingsBusy, setAgentSettingsBusy] = useState<string | null>(null);
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [criticThresholdDraft, setCriticThresholdDraft] = useState(85);
  const [criticMaxRevisionsDraft, setCriticMaxRevisionsDraft] = useState(1);
  const [director, setDirector] = useState<DirectorState | null>(null);
  const [draftState, setDraftState] = useState<ContentDraftState | null>(null);
  const [calendarState, setCalendarState] = useState<ContentCalendarState | null>(null);
  const [visualState, setVisualState] = useState<VisualAssetState | null>(null);
  const [approvalState, setApprovalState] = useState<ApprovalQueueState | null>(null);
  const [publisherState, setPublisherState] = useState<PublisherState | null>(null);
  const [conversationState, setConversationState] = useState<ConversationIntelligenceState | null>(null);
  const [knowledgeState, setKnowledgeState] = useState<BusinessKnowledgeState | null>(null);
  const [knowledgeKind, setKnowledgeKind] = useState<BusinessKnowledgeState["kinds"][number]>("fact");
  const [knowledgeTitle, setKnowledgeTitle] = useState("");
  const [knowledgeContent, setKnowledgeContent] = useState("");
  const [knowledgeLanguage, setKnowledgeLanguage] = useState("");
  const [knowledgeBusy, setKnowledgeBusy] = useState<number | "create" | "import" | null>(null);
  const [knowledgeMessage, setKnowledgeMessage] = useState("");
  const [websiteSyncState, setWebsiteSyncState] = useState<WebsiteSyncState | null>(null);
  const [websiteSyncBusy, setWebsiteSyncBusy] = useState(false);
  const [websiteSyncMessage, setWebsiteSyncMessage] = useState("");
  const [conversationBusy, setConversationBusy] = useState(false);
  const [replySendingId, setReplySendingId] = useState<number | null>(null);
  const [replyEdits, setReplyEdits] = useState<Record<number, string>>({});
  const [publisherBusy, setPublisherBusy] = useState(false);
  const [publisherRetryId, setPublisherRetryId] = useState<number | null>(null);
  const [approvalComments, setApprovalComments] = useState<Record<number, string>>({});
  const [approvalPreviewVisualIds, setApprovalPreviewVisualIds] = useState<Record<number, number>>({});
  const [approvalBusyItem, setApprovalBusyItem] = useState<number | null>(null);
  const [runningDirector, setRunningDirector] = useState(false);
  const [generatingDrafts, setGeneratingDrafts] = useState(false);
  const [draftDeleteBusy, setDraftDeleteBusy] = useState<string | "all" | null>(null);
  const [draftCleanupMessage, setDraftCleanupMessage] = useState("");
  const [draftCount, setDraftCount] = useState(1);
  const [manualRuns, setManualRuns] = useState<ManualContentRun[]>([]);
  const [manualContentType, setManualContentType] = useState<ManualContentType>("story");
  const [manualTopic, setManualTopic] = useState("");
  const [manualGoal, setManualGoal] = useState("");
  const [manualLanguage, setManualLanguage] = useState("en");
  const [manualAudience, setManualAudience] = useState("");
  const [manualFunnelStage, setManualFunnelStage] = useState("consideration");
  const [manualCta, setManualCta] = useState("");
  const [manualStoryOverlayMode, setManualStoryOverlayMode] = useState<StoryOverlayMode>("auto");
  const [manualImageProvider, setManualImageProvider] = useState<ImageGenerationProvider>("openai");
  const [manualImageModel, setManualImageModel] = useState("gpt-image-2.5-sunburst");
  const [manualAllowAiImages, setManualAllowAiImages] = useState(false);
  const [manualAllowAiStoryImages, setManualAllowAiStoryImages] = useState(false);
  const [manualStoryVisualMode, setManualStoryVisualMode] = useState<StoryVisualMode>("ai_enhance");
  const [manualAutopilotLike, setManualAutopilotLike] = useState(true);
  const [manualUseDirector, setManualUseDirector] = useState(true);
  const [manualAction, setManualAction] = useState<"draft" | "approval" | "schedule">("approval");
  const [manualScheduledFor, setManualScheduledFor] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const [manualMessage, setManualMessage] = useState("");
  const [planningCalendar, setPlanningCalendar] = useState(false);
  const [generatingVisuals, setGeneratingVisuals] = useState(false);
  const [connectingInstagram, setConnectingInstagram] = useState(false);
  const [syncingInstagram, setSyncingInstagram] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<MeResponse>("/api/v1/me")
      .then(({ data }) => {
        setMe(data.data);
        const storedSlug = window.sessionStorage.getItem("ai-smm-workspace");
        const storedTenant = data.data.tenants.find((tenant) => tenant.slug === storedSlug);
        setSelectedSlug(storedTenant?.slug ?? data.data.tenants[0]?.slug ?? "");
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
    if (selectedSlug) {
      window.sessionStorage.setItem("ai-smm-workspace", selectedSlug);
    }
  }, [selectedSlug]);

  useEffect(() => {
    setCriticThresholdDraft(details?.settings?.critic_approval_threshold ?? 85);
    setCriticMaxRevisionsDraft(details?.settings?.critic_max_revisions ?? 1);
  }, [
    details?.settings?.critic_approval_threshold,
    details?.settings?.critic_max_revisions,
  ]);

  useEffect(() => {
    if (!selectedSlug) return;

    setError("");

    Promise.all([
      api.get<{ data: Tenant }>(`/api/v1/tenants/${selectedSlug}`),
      api.get<{ data: BusinessKnowledgeState }>(`/api/v1/tenants/${selectedSlug}/business-knowledge`),
      api.get<{ data: SocialConnection[] }>(`/api/v1/tenants/${selectedSlug}/social-connections`),
      api.get<{ data: SourceAsset[] }>(`/api/v1/tenants/${selectedSlug}/source-assets`),
      api.get<{ data: DirectorState }>(`/api/v1/tenants/${selectedSlug}/director`),
      api.get<{ data: ContentDraftState }>(`/api/v1/tenants/${selectedSlug}/content-drafts`),
      api.get<{ data: ContentCalendarState }>(`/api/v1/tenants/${selectedSlug}/content-calendar`),
      api.get<{ data: VisualAssetState }>(`/api/v1/tenants/${selectedSlug}/visual-assets`),
      api.get<{ data: ApprovalQueueState }>(`/api/v1/tenants/${selectedSlug}/approval-queue`),
      api.get<{ data: PublisherState }>(`/api/v1/tenants/${selectedSlug}/publisher`),
      api.get<{ data: ConversationIntelligenceState }>(`/api/v1/tenants/${selectedSlug}/conversation-intelligence`),
    ])
      .then(([tenantResponse, knowledgeResponse, connectionsResponse, sourceAssetsResponse, directorResponse, draftResponse, calendarResponse, visualResponse, approvalResponse, publisherResponse, conversationResponse]) => {
        setDetails(tenantResponse.data.data);
        setKnowledgeState(knowledgeResponse.data.data);
        setConnections(connectionsResponse.data.data);
        setSourceAssets(sourceAssetsResponse.data.data);
        setDirector(directorResponse.data.data);
        setDraftState(draftResponse.data.data);
        setCalendarState(calendarResponse.data.data);
        setVisualState(visualResponse.data.data);
        setApprovalState(approvalResponse.data.data);
        setPublisherState(publisherResponse.data.data);
        setConversationState(conversationResponse.data.data);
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
    if (!selectedSlug) {
      setTrendState(null);
      return;
    }

    loadTrendIntelligence().catch((caught) => setError(errorMessage(caught)));
  }, [selectedSlug]);

  useEffect(() => {
    if (!selectedSlug) {
      setWebsiteSyncState(null);
      return;
    }

    loadWebsiteSync().catch((caught) => setError(errorMessage(caught)));
  }, [selectedSlug]);

  useEffect(() => {
    if (
      !selectedSlug ||
      !["queued", "running"].includes(websiteSyncState?.last_status ?? "")
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      loadWebsiteSync()
        .then((state) => {
          if (!state || ["queued", "running"].includes(state.last_status ?? "")) {
            return;
          }

          if (state.last_status === "completed") {
            const media = state.latest_result?.media;
            setWebsiteSyncMessage(
              `Website sync complete · ${media?.assets_created ?? 0} new media · ` +
              `${media?.assets_updated ?? 0} refreshed · ${media?.analysis_queued ?? 0} queued for AI analysis.`,
            );
            Promise.all([
              loadSourceAssets(),
              loadKnowledge(),
            ]).catch(() => undefined);
          } else if (state.last_status === "failed") {
            setWebsiteSyncMessage("");
          }
        })
        .catch((caught) => setError(errorMessage(caught)));
    }, 5000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, websiteSyncState?.last_status]);

  useEffect(() => {
    if (!selectedSlug || activeSection !== "command-center") {
      return;
    }

    loadCommandCenter(commandCenterRunId).catch((caught) =>
      setError(errorMessage(caught)),
    );
  }, [selectedSlug, activeSection, commandCenterRunId]);

  useEffect(() => {
    if (!selectedSlug || activeSection !== "command-center") {
      return;
    }

    const timer = window.setInterval(() => {
      loadCommandCenter(commandCenterRunId).catch((caught) =>
        setError(errorMessage(caught)),
      );
    }, 4000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, activeSection, commandCenterRunId]);

  useEffect(() => {
    const hasActiveRevision = approvalState?.items.some((item) =>
      approvalRevisionIsActive(item.revision?.status),
    ) ?? false;

    if (
      !selectedSlug
      || activeSection !== "approval"
      || !hasActiveRevision
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      Promise.all([
        loadApprovalQueue(),
        loadVisualAssets(),
        loadPublisher(),
      ]).catch((caught) => setError(errorMessage(caught)));
    }, 3000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, activeSection, approvalState]);

  useEffect(() => {
    const runStatus = autopilotStatus?.latest_run?.status;

    if (!selectedSlug || !["queued", "running", "waiting_for_asset"].includes(runStatus ?? "")) {
      return;
    }

    const timer = window.setInterval(() => {
      Promise.all([
        loadAutopilot(),
        loadTrendIntelligence(),
      ]).catch((caught) => setError(errorMessage(caught)));
    }, 4000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, autopilotStatus?.latest_run?.status]);

  useEffect(() => {
    if (!selectedSlug) {
      setManualRuns([]);
      return;
    }

    loadManualRuns().catch((caught) => setError(errorMessage(caught)));
  }, [selectedSlug]);

  useEffect(() => {
    const latest = manualRuns[0];

    if (!selectedSlug || !latest || !["queued", "running"].includes(latest.status)) {
      return;
    }

    const timer = window.setInterval(() => {
      loadManualRuns().catch((caught) => setError(errorMessage(caught)));
    }, 4000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, manualRuns[0]?.id, manualRuns[0]?.status]);

  useEffect(() => {
    const latest = manualRuns[0];

    if (!latest || !["completed", "failed"].includes(latest.status)) {
      return;
    }

    if (latest.status === "failed") {
      setManualMessage(latest.error || "Manual content creation failed.");
      return;
    }

    const resultStatus = latest.manual_content?.status?.replaceAll("_", " ") || "completed";
    setManualMessage(`Manual content ${resultStatus}.`);

    Promise.all([
      loadDrafts().catch(() => null),
      loadCalendar().catch(() => null),
      loadVisualAssets().catch(() => null),
      loadApprovalQueue().catch(() => null),
      loadPublisher().catch(() => null),
    ]).catch(() => undefined);
  }, [manualRuns[0]?.id, manualRuns[0]?.status]);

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

  const visualByCalendarItem = useMemo(() => {
    const map = new Map<number, VisualAsset>();

    for (const group of visualState?.groups ?? []) {
      if (group.latest) {
        map.set(group.latest.calendar_item_id, group.latest);
      }
    }

    return map;
  }, [visualState]);

  const visibleSourceAssets = useMemo(() => {
    if (mediaFilter === "all") return sourceAssets;
    if (mediaFilter === "image" || mediaFilter === "video") {
      return sourceAssets.filter((asset) => asset.asset_type === mediaFilter);
    }
    if (mediaFilter === "ready") {
      return sourceAssets.filter((asset) => asset.analysis_status === "ready" && asset.ai_enabled);
    }

    return sourceAssets.filter((asset) => asset.analysis_status === "pending" && asset.ai_enabled);
  }, [mediaFilter, sourceAssets]);

  const sourceMediaStats = useMemo(() => ({
    total: sourceAssets.length,
    images: sourceAssets.filter((asset) => asset.asset_type === "image").length,
    videos: sourceAssets.filter((asset) => asset.asset_type === "video").length,
    ready: sourceAssets.filter((asset) => asset.analysis_status === "ready" && asset.ai_enabled).length,
    pending: sourceAssets.filter((asset) => asset.analysis_status === "pending" && asset.ai_enabled).length,
  }), [sourceAssets]);

  useEffect(() => {
    if (!selectedSlug || !sourceAssets.some((asset) => asset.analysis_status === "pending" && asset.ai_enabled)) {
      return;
    }

    const timer = window.setInterval(() => {
      loadSourceAssets().catch((caught) => setError(errorMessage(caught)));
    }, 8000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, sourceAssets]);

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

  async function loadSourceAssets(): Promise<SourceAsset[]> {
    if (!selectedSlug) return [];

    const { data } = await api.get<{ data: SourceAsset[] }>(
      `/api/v1/tenants/${selectedSlug}/source-assets`,
    );

    setSourceAssets(data.data);
    return data.data;
  }

  async function uploadSourceFiles(files: File[], assetRequestId?: number) {
    if (!selectedSlug || files.length === 0) return;

    const accepted = files
      .filter((file) => [
        "image/jpeg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/quicktime",
      ].includes(file.type))
      .slice(0, 20);

    if (accepted.length === 0) {
      setError("Choose JPG, PNG, WEBP, MP4, or MOV files.");
      return;
    }

    setMediaUploading(true);
    setMediaMessage("");
    setError("");

    try {
      for (let index = 0; index < accepted.length; index += 1) {
        const file = accepted[index];
        setMediaMessage(`Uploading ${index + 1}/${accepted.length}: ${file.name}`);

        const form = new FormData();
        form.append("file", file);
        form.append("title", file.name.replace(/\.[^.]+$/, "").replaceAll("_", " "));
        if (assetRequestId) {
          form.append("asset_request_id", String(assetRequestId));
        }

        await api.post(
          `/api/v1/tenants/${selectedSlug}/source-assets`,
          form,
        );
      }

      const assets = await loadSourceAssets();
      setMediaMessage(
        assetRequestId
          ? `${accepted.length} requested file(s) uploaded. Media Intelligence is analyzing them now; Director will resume automatically when the request is satisfied.`
          : `${accepted.length} file(s) uploaded. AI analysis is running in the background · ${assets.length} total assets.`,
      );
      await loadAutopilot().catch(() => undefined);
      if (activeSection === "command-center") {
        await loadCommandCenter(commandCenterRunId).catch(() => undefined);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setMediaUploading(false);
    }
  }

  async function uploadDirectorRequestFiles(
    request: DirectorAssetRequest,
    files: File[],
  ) {
    if (!files.length) return;

    setAssetRequestBusyId(request.id);
    try {
      await uploadSourceFiles(files, request.id);
    } finally {
      setAssetRequestBusyId(null);
    }
  }

  async function declineDirectorAssetRequest(request: DirectorAssetRequest) {
    if (!selectedSlug || request.status !== "waiting") return;

    setAssetRequestBusyId(request.id);
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/asset-requests/${request.id}/decline`,
      );
      setAutopilotMessage(
        `Director was told that “${request.subject}” cannot be provided. The saved cycle is re-planning now.`,
      );
      await Promise.all([
        loadCommandCenter(commandCenterRunId).catch(() => undefined),
        loadAutopilot().catch(() => undefined),
        loadDirector().catch(() => undefined),
      ]);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAssetRequestBusyId(null);
    }
  }

  async function setSourceAssetAi(assetId: number, enabled: boolean) {
    if (!selectedSlug) return;

    setMediaBusyId(assetId);
    setError("");

    try {
      const { data } = await api.patch<{ data: SourceAsset }>(
        `/api/v1/tenants/${selectedSlug}/source-assets/${assetId}`,
        { ai_enabled: enabled },
      );

      setSourceAssets((current) =>
        current.map((asset) => asset.id === assetId ? data.data : asset),
      );
      await loadAutopilot().catch(() => undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setMediaBusyId(null);
    }
  }

  async function archiveSourceAsset(assetId: number) {
    if (!selectedSlug) return;

    setMediaBusyId(assetId);
    setError("");

    try {
      await api.delete(
        `/api/v1/tenants/${selectedSlug}/source-assets/${assetId}`,
      );
      setSourceAssets((current) => current.filter((asset) => asset.id !== assetId));
      await loadAutopilot().catch(() => undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setMediaBusyId(null);
    }
  }

  function sourceAssetUrl(asset: SourceAsset): string {
    return `${API_BASE_URL.replace(/\/$/, "")}${asset.file_url}`;
  }

  async function updateTenantSettings(
    payload: Record<string, unknown>,
    busyKey: string,
  ) {
    if (!selectedSlug) return;

    setAgentSettingsBusy(busyKey);
    setError("");

    try {
      const { data } = await api.put<{
        data: NonNullable<Tenant["settings"]>;
      }>(`/api/v1/tenants/${selectedSlug}/settings`, payload);

      setDetails((current) =>
        current ? { ...current, settings: data.data } : current,
      );

      await Promise.all([
        loadAutopilot().catch(() => undefined),
        loadTrendIntelligence().catch(() => undefined),
        loadDirector().catch(() => undefined),
        loadConversation().catch(() => undefined),
        loadPublisher().catch(() => undefined),
      ]);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAgentSettingsBusy(null);
    }
  }

  async function setAutopilotEnabled(enabled: boolean) {
    await updateTenantSettings(
      { autopilot_enabled: enabled },
      "autopilot",
    );
    setAutopilotMessage(
      enabled
        ? "Autopilot enabled for this tenant. Live publishing still follows the separate publishing safety switches."
        : "Autopilot disabled. Manual tools and enabled agents remain available.",
    );
  }

  async function setAutopilotVisualAiEnabled(enabled: boolean) {
    await updateTenantSettings(
      {
        allow_ai_images: enabled,
        ...(enabled
          ? {}
          : {
              allow_ai_story_images: false,
              story_visual_mode: "smart_real_media",
            }),
      },
      "visual-ai",
    );

    setAutopilotMessage(
      enabled
        ? "Visual Creator AI image editing is enabled. Real Media Library assets are still preferred first."
        : "Visual Creator AI image editing is disabled. Autopilot will use real Media Library images only and fail safely instead of inventing products.",
    );
  }

  async function setAutopilotStoryAiEnabled(enabled: boolean) {
    const currentMode = details?.settings?.story_visual_mode;
    const nextMode: StoryVisualMode = enabled
      ? (
        currentMode === "ai_full_creative" || currentMode === "ai_enhance"
          ? currentMode
          : "ai_enhance"
      )
      : "smart_real_media";

    await updateTenantSettings(
      {
        allow_ai_images: enabled ? true : details?.settings?.allow_ai_images,
        allow_ai_story_images: enabled,
        story_visual_mode: nextMode,
      },
      "story-ai",
    );

    setAutopilotMessage(
      enabled
        ? "Story AI modification enabled in " + nextMode.replaceAll("_", " ") + " mode. Real Media Library images remain the factual source."
        : "Story AI modification disabled. Autopilot Stories now use Smart real media with local rendering and no image-generation/edit API call.",
    );
  }

  async function setAutopilotStoryVisualMode(mode: StoryVisualMode) {
    await updateTenantSettings(
      {
        allow_ai_images: mode !== "smart_real_media"
          ? true
          : details?.settings?.allow_ai_images,
        allow_ai_story_images: mode !== "smart_real_media",
        story_visual_mode: mode,
      },
      "story-visual-mode",
    );

    setAutopilotMessage(
      mode === "ai_full_creative"
        ? "Story mode set to AI Full Creative. The final composition uses one image-model call and at most one AI revision."
        : mode === "ai_enhance"
          ? "Story mode set to AI Enhance. Good real source images remain untouched; AI edits only weaker sources."
          : "Story mode set to Smart real media. Stories use real Media Library images and local rendering.",
    );
  }

  async function setTrendAutoRefresh(enabled: boolean) {
    await updateTenantSettings(
      { trend_auto_refresh: enabled },
      "trend-auto-refresh",
    );

    setAutopilotMessage(
      enabled
        ? "Trend Intelligence Auto refresh enabled. Autopilot refreshes only when saved trends are stale."
        : "Trend Intelligence Auto refresh disabled. Autopilot will reuse cached valid trend signals until you scan manually.",
    );
  }

  async function setTrendRefreshInterval(hours: 3 | 6 | 12 | 24) {
    await updateTenantSettings(
      { trend_refresh_interval_hours: hours },
      "trend-refresh-interval",
    );

    setAutopilotMessage(`Trend Intelligence refresh interval set to ${hours} hours.`);
  }

  async function scanTrendsNow() {
    if (!selectedSlug || trendScanBusy) return;

    setTrendScanBusy(true);
    setError("");

    try {
      const { data } = await api.post<{
        data: {
          status: string;
          reason?: string;
          error?: string;
          trend_state: TrendIntelligenceState;
        };
      }>(`/api/v1/tenants/${selectedSlug}/trend-intelligence/refresh`);

      setTrendState(data.data.trend_state);
      setAutopilotMessage(
        data.data.status === "refreshed"
          ? "Trend scan completed. Fresh signals are ready for Director and Campaign Planner."
          : data.data.reason || "Trend scan finished using cached signals.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setTrendScanBusy(false);
    }
  }

  async function setCriticAutoMode(enabled: boolean) {
    await updateTenantSettings(
      { critic_auto_mode: enabled },
      "critic-policy",
    );

    setAutopilotMessage(
      enabled
        ? "Critic Auto mode enabled. Approval works exactly like the current built-in Critic policy."
        : "Critic Custom mode enabled. Your approval threshold and revision limit now control approval quality.",
    );
  }

  async function saveCriticThreshold(value: number) {
    const threshold = Math.max(0, Math.min(100, Math.round(value)));
    setCriticThresholdDraft(threshold);

    if (threshold === (details?.settings?.critic_approval_threshold ?? 85)) {
      return;
    }

    await updateTenantSettings(
      { critic_approval_threshold: threshold },
      "critic-threshold",
    );
  }

  async function setCriticMaxRevisions(value: number) {
    const revisions = Math.max(0, Math.min(3, Math.round(value)));
    setCriticMaxRevisionsDraft(revisions);

    await updateTenantSettings(
      { critic_max_revisions: revisions },
      "critic-revisions",
    );
  }

  async function setAgentEnabled(stage: string, enabled: boolean) {
    const current = details?.settings?.agent_overrides ?? {};
    const payload: Record<string, unknown> = {
      agent_overrides: {
        ...current,
        [stage]: enabled,
      },
    };

    if (stage === "conversation_intelligence") {
      payload.conversation_intelligence_enabled = enabled;
    }

    if (stage === "reply_drafts") {
      payload.reply_drafts_enabled = enabled;
    }

    await updateTenantSettings(payload, stage);
  }

  async function setAllAgents(enabled: boolean) {
    const overrides = Object.fromEntries(
      AGENT_STAGES.map(([, stage]) => [stage, enabled]),
    );

    await updateTenantSettings(
      {
        agent_overrides: overrides,
        conversation_intelligence_enabled: enabled,
        reply_drafts_enabled: enabled,
      },
      "all-agents",
    );
  }

  async function loadTrendIntelligence(): Promise<TrendIntelligenceState> {
    if (!selectedSlug) {
      throw new Error("No workspace selected.");
    }

    const { data } = await api.get<{ data: TrendIntelligenceState }>(
      `/api/v1/tenants/${selectedSlug}/trend-intelligence`,
    );

    setTrendState(data.data);
    return data.data;
  }

  async function loadCommandCenter(runId?: number | null): Promise<AgentCommandCenterState> {
    if (!selectedSlug) {
      throw new Error("No workspace selected.");
    }

    const query = runId ? `?run_id=${runId}` : "";
    const { data } = await api.get<{ data: AgentCommandCenterState }>(
      `/api/v1/tenants/${selectedSlug}/agent-command-center${query}`,
    );

    setCommandCenter(data.data);
    return data.data;
  }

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

  async function loadKnowledge(): Promise<BusinessKnowledgeState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: BusinessKnowledgeState }>(
      `/api/v1/tenants/${selectedSlug}/business-knowledge`,
    );
    setKnowledgeState(data.data);

    return data.data;
  }

  async function loadWebsiteSync(): Promise<WebsiteSyncState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: WebsiteSyncState }>(
      `/api/v1/tenants/${selectedSlug}/website-sync`,
    );

    setWebsiteSyncState(data.data);
    return data.data;
  }

  async function syncWebsite() {
    if (!selectedSlug || !websiteSyncState?.configured) return;

    setWebsiteSyncBusy(true);
    setWebsiteSyncMessage("");
    setError("");

    try {
      await api.post(`/api/v1/tenants/${selectedSlug}/website-sync`);
      setWebsiteSyncMessage(
        "Website sync queued. Pages, images, and videos will be imported and analyzed in the background.",
      );
      await loadWebsiteSync();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setWebsiteSyncBusy(false);
    }
  }

  async function setWebsiteAutoSync(enabled: boolean) {
    await updateTenantSettings(
      { website_auto_sync: enabled },
      "website-auto-sync",
    );
    await loadWebsiteSync().catch(() => undefined);
  }

  async function setWebsiteSyncInterval(hours: WebsiteSyncState["sync_interval_hours"]) {
    await updateTenantSettings(
      { website_sync_interval_hours: hours },
      "website-sync-interval",
    );
    await loadWebsiteSync().catch(() => undefined);
  }

  async function importWebsiteKnowledge() {
    if (!selectedSlug || !knowledgeState?.website) return;

    setKnowledgeBusy("import");
    setKnowledgeMessage("");
    setError("");

    try {
      const { data } = await api.post<{
        data: {
          website: string;
          pages_discovered: number;
          pages_scanned: number;
          candidates_created: number;
          candidates_updated: number;
          verified_preserved: number;
          errors: Array<{ url: string; error: string }>;
        };
      }>(`/api/v1/tenants/${selectedSlug}/business-knowledge/import-website`);

      await loadKnowledge();
      setKnowledgeMessage(
        `Scanned ${data.data.pages_scanned} page(s) · ` +
        `${data.data.candidates_created} new candidate(s) · ` +
        `${data.data.candidates_updated} refreshed · ` +
        `${data.data.verified_preserved} verified item(s) preserved.`,
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setKnowledgeBusy(null);
    }
  }

  async function createKnowledgeItem() {
    if (!selectedSlug || !knowledgeTitle.trim() || !knowledgeContent.trim()) return;

    setKnowledgeBusy("create");
    setError("");

    try {
      await api.post(`/api/v1/tenants/${selectedSlug}/business-knowledge`, {
        kind: knowledgeKind,
        title: knowledgeTitle.trim(),
        content: knowledgeContent.trim(),
        language: knowledgeLanguage.trim() || null,
        active: true,
      });

      setKnowledgeTitle("");
      setKnowledgeContent("");
      setKnowledgeLanguage("");
      await loadKnowledge();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setKnowledgeBusy(null);
    }
  }

  async function setKnowledgeActive(itemId: number, active: boolean) {
    if (!selectedSlug) return;

    setKnowledgeBusy(itemId);
    setError("");

    try {
      await api.put(
        `/api/v1/tenants/${selectedSlug}/business-knowledge/${itemId}`,
        { active },
      );
      await loadKnowledge();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setKnowledgeBusy(null);
    }
  }

  async function deleteKnowledgeItem(itemId: number) {
    if (!selectedSlug) return;

    setKnowledgeBusy(itemId);
    setError("");

    try {
      await api.delete(
        `/api/v1/tenants/${selectedSlug}/business-knowledge/${itemId}`,
      );
      await loadKnowledge();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setKnowledgeBusy(null);
    }
  }

  async function loadDirector(): Promise<DirectorState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: DirectorState }>(
      `/api/v1/tenants/${selectedSlug}/director`,
    );
    setDirector(data.data);

    return data.data;
  }

  async function runDirector() {
    if (!selectedSlug || !director?.configured || !director.enabled) return;

    setRunningDirector(true);
    setError("");

    try {
      const { data } = await api.post<{ data: DirectorRun }>(
        `/api/v1/tenants/${selectedSlug}/director/run`,
      );
      const runId = data.data.id;

      for (let attempt = 0; attempt < 70; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const state = await loadDirector();
        const latest = state?.latest_run;

        if (latest?.id === runId && ["completed", "failed"].includes(latest.status)) {
          if (latest.status === "failed") {
            setError(latest.error || "Director run failed without an error message.");
          }
          break;
        }

        if (attempt === 69) {
          setError("Director polling timed out. The background job may still be running.");
        }
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setRunningDirector(false);
    }
  }

  async function loadManualRuns(): Promise<ManualContentRun[]> {
    if (!selectedSlug) return [];

    const { data } = await api.get<{ data: ManualContentRun[] }>(
      `/api/v1/tenants/${selectedSlug}/manual-content`,
    );

    setManualRuns(data.data);
    return data.data;
  }

  async function createManualContent() {
    if (!selectedSlug || !manualTopic.trim()) return;

    setManualBusy(true);
    setManualMessage("");
    setError("");

    try {
      const payload: Record<string, unknown> = {
        content_type: manualContentType,
        topic: manualTopic.trim(),
        goal: manualGoal.trim() || null,
        language: manualLanguage.trim() || "en",
        target_audience: manualAudience.trim() || null,
        funnel_stage: manualFunnelStage,
        cta: manualCta.trim() || null,
        story_overlay_mode: manualContentType === "story" ? manualStoryOverlayMode : "none",
        story_rendering_mode:
          manualContentType === "story"
          && manualAllowAiImages
          && manualAllowAiStoryImages
          && manualStoryVisualMode === "ai_full_creative"
            ? "ai_full_creative"
            : "system",
        story_visual_mode:
          manualContentType === "story"
            ? (
              manualAllowAiImages && manualAllowAiStoryImages
                ? manualStoryVisualMode
                : "smart_real_media"
            )
            : "smart_real_media",
        allow_ai_story_images:
          manualContentType === "story"
          && manualAllowAiImages
          && manualAllowAiStoryImages,
        image_generation_provider: manualImageProvider,
        image_generation_model: manualImageModel,
        allow_ai_images: manualAllowAiImages,
        generation_mode: manualAutopilotLike ? "autopilot_like" : "quick",
        use_latest_director_context: manualAutopilotLike && manualUseDirector,
        post_generation_action: manualAction,
      };

      if (manualAction === "schedule" && manualScheduledFor) {
        payload.scheduled_for = manualScheduledFor;
      }

      const { data } = await api.post<{ data: ManualContentRun }>(
        `/api/v1/tenants/${selectedSlug}/manual-content`,
        payload,
      );

      setManualRuns((current) => [
        data.data,
        ...current.filter((run) => run.id !== data.data.id),
      ]);
      setManualMessage("Manual Creator queued. Creator, Critic and visual quality checks are running.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setManualBusy(false);
    }
  }

  async function loadDrafts(): Promise<ContentDraftState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: ContentDraftState }>(
      `/api/v1/tenants/${selectedSlug}/content-drafts`,
    );
    setDraftState(data.data);

    return data.data;
  }

  async function generateDrafts() {
    if (!selectedSlug || director?.latest_run?.status !== "completed") return;

    setGeneratingDrafts(true);
    setError("");

    try {
      const { data } = await api.post<{ data: ContentGenerationRun }>(
        `/api/v1/tenants/${selectedSlug}/content-drafts/generate`,
        { draft_count: draftCount },
      );
      const runId = data.data.id;

      for (let attempt = 0; attempt < 140; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const state = await loadDrafts();
        const latest = state?.latest_generation_run;

        if (latest?.id === runId && ["completed", "failed"].includes(latest.status)) {
          if (latest.status === "failed") {
            setError(latest.error || "Creator/Critic pipeline failed without an error message.");
          }
          break;
        }

        if (attempt === 139) {
          setError("Draft generation polling timed out. The background job may still be running.");
        }
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setGeneratingDrafts(false);
    }
  }

  async function deleteDraftGroup(
    draftGroupUuid: string,
    headline: string,
  ) {
    if (!selectedSlug) return;

    const confirmed = window.confirm(
      `Remove "${headline}" from Content? Unused drafts will be permanently deleted. Drafts already used by Calendar, Visuals, Approval or Publisher will be safely archived instead.`,
    );
    if (!confirmed) return;

    setDraftDeleteBusy(draftGroupUuid);
    setDraftCleanupMessage("");
    setError("");

    try {
      const { data } = await api.delete<{
        data: {
          draft_group_uuid: string;
          mode: "deleted" | "archived";
          removed_versions: number;
        };
      }>(
        `/api/v1/tenants/${selectedSlug}/content-drafts/${encodeURIComponent(draftGroupUuid)}`,
      );

      setDraftCleanupMessage(
        data.data.mode === "archived"
          ? "Draft removed from Content and safely archived because it is already referenced by later workflow stages."
          : "Draft deleted permanently.",
      );
      await loadDrafts();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setDraftDeleteBusy(null);
    }
  }

  async function deleteAllDrafts() {
    if (!selectedSlug || !(draftState?.groups.length)) return;

    const count = draftState.groups.length;
    const confirmed = window.confirm(
      `Remove all ${count} draft${count === 1 ? "" : "s"} from Content? Unused drafts will be permanently deleted. Referenced drafts will be safely archived so Calendar/Publisher history is not broken.`,
    );
    if (!confirmed) return;

    setDraftDeleteBusy("all");
    setDraftCleanupMessage("");
    setError("");

    try {
      const { data } = await api.delete<{
        data: {
          removed_groups: number;
          deleted_groups: number;
          archived_groups: number;
        };
      }>(`/api/v1/tenants/${selectedSlug}/content-drafts`);

      const archivedText = data.data.archived_groups
        ? ` ${data.data.archived_groups} archived because they are already referenced.`
        : "";

      setDraftCleanupMessage(
        `Removed ${data.data.removed_groups} draft group${data.data.removed_groups === 1 ? "" : "s"}. ${data.data.deleted_groups} permanently deleted.${archivedText}`,
      );
      await loadDrafts();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setDraftDeleteBusy(null);
    }
  }

  async function loadCalendar(): Promise<ContentCalendarState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: ContentCalendarState }>(
      `/api/v1/tenants/${selectedSlug}/content-calendar`,
    );
    setCalendarState(data.data);

    return data.data;
  }

  async function planCalendar() {
    if (!selectedSlug) return;

    setPlanningCalendar(true);
    setError("");

    try {
      const { data } = await api.post<{ data: ContentCalendarPlan }>(
        `/api/v1/tenants/${selectedSlug}/content-calendar/plan`,
        { force: false },
      );

      setCalendarState((current) => ({
        shadow_mode: true,
        publishing_allowed: false,
        active_plan: data.data,
        recent_plans: current?.recent_plans ?? [],
      }));

      await loadCalendar();
      await loadApprovalQueue();
      await loadPublisher();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPlanningCalendar(false);
    }
  }

  async function loadConversation(): Promise<ConversationIntelligenceState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: ConversationIntelligenceState }>(
      `/api/v1/tenants/${selectedSlug}/conversation-intelligence`,
    );
    setConversationState(data.data);

    return data.data;
  }

  async function setConversationSetting(
    key:
      | "conversation_intelligence_enabled"
      | "instagram_sales_pipeline_enabled"
      | "reply_drafts_enabled"
      | "reply_sending_enabled",
    enabled: boolean,
  ) {
    if (!selectedSlug) return;

    setConversationBusy(true);
    setError("");

    try {
      const { data } = await api.put<{
        data: NonNullable<Tenant["settings"]>;
      }>(`/api/v1/tenants/${selectedSlug}/settings`, {
        [key]: enabled,
        ...(key === "conversation_intelligence_enabled"
          ? {
              agent_overrides: {
                ...(details?.settings?.agent_overrides ?? {}),
                conversation_intelligence: enabled,
              },
            }
          : key === "reply_drafts_enabled"
            ? {
                agent_overrides: {
                  ...(details?.settings?.agent_overrides ?? {}),
                  reply_drafts: enabled,
                },
              }
            : {}),
      });

      setDetails((current) =>
        current ? { ...current, settings: data.data } : current,
      );
      await loadConversation();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setConversationBusy(false);
    }
  }

  async function copyWebhookUrl() {
    if (!conversationState?.webhook.callback_url) return;

    try {
      await navigator.clipboard.writeText(conversationState.webhook.callback_url);
      setSyncMessage("Webhook callback copied.");
      window.setTimeout(() => setSyncMessage(""), 2500);
    } catch {
      setError("Could not copy the webhook URL.");
    }
  }

  async function sendConversationReply(eventId: number) {
    if (!selectedSlug || !conversationState?.reply_sending.active) return;

    const event = conversationState.recent_events.find((candidate) => candidate.id === eventId);
    const fallback = event?.reply_draft?.body ?? "";
    const body = (replyEdits[eventId] ?? fallback).trim();

    if (!body) {
      setError("Reply text is required before sending.");
      return;
    }

    setReplySendingId(eventId);
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/conversation-intelligence/${eventId}/reply/send`,
        { body },
      );
      await loadConversation();
      setReplyEdits((current) => {
        const next = { ...current };
        delete next[eventId];
        return next;
      });
    } catch (caught) {
      setError(errorMessage(caught));
      await loadConversation().catch(() => undefined);
    } finally {
      setReplySendingId(null);
    }
  }

  async function loadPublisher(): Promise<PublisherState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: PublisherState }>(
      `/api/v1/tenants/${selectedSlug}/publisher`,
    );
    setPublisherState(data.data);

    return data.data;
  }

  async function setTenantPublishing(enabled: boolean) {
    if (!selectedSlug) return;

    setPublisherBusy(true);
    setError("");

    try {
      const { data } = await api.put<{
        data: NonNullable<Tenant["settings"]>;
      }>(`/api/v1/tenants/${selectedSlug}/settings`, {
        publishing_enabled: enabled,
      });

      setDetails((current) =>
        current ? { ...current, settings: data.data } : current,
      );
      await loadPublisher();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPublisherBusy(false);
    }
  }

  async function retryPublication(publicationId: number) {
    if (!selectedSlug) return;

    setPublisherRetryId(publicationId);
    setError("");

    try {
      await api.post(
        `/api/v1/tenants/${selectedSlug}/publisher/${publicationId}/retry`,
      );
      await loadPublisher();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPublisherRetryId(null);
    }
  }

  async function loadApprovalQueue(): Promise<ApprovalQueueState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: ApprovalQueueState }>(
      `/api/v1/tenants/${selectedSlug}/approval-queue`,
    );
    setApprovalState(data.data);

    return data.data;
  }

  async function approvalAction(
    itemId: number,
    action: "approve" | "request-changes" | "reject",
  ) {
    if (!selectedSlug) return;

    const item = approvalState?.items.find((candidate) => candidate.id === itemId);
    if (!item) return;

    setApprovalBusyItem(itemId);
    setError("");

    try {
      if (action === "approve") {
        if (!item.draft || !item.recommended_visual) {
          setError("This calendar item needs an approved text draft and approved visual before human approval.");
          return;
        }

        await api.post(
          `/api/v1/tenants/${selectedSlug}/approval-queue/${itemId}/approve`,
          {
            draft_id: item.draft.id,
            visual_asset_id: item.recommended_visual.id,
            comment: approvalComments[itemId]?.trim() || null,
          },
        );
      } else {
        const comment = approvalComments[itemId]?.trim() || "";
        if (comment.length < 3) {
          setError("Add a short approval comment before requesting changes or rejecting.");
          return;
        }

        await api.post(
          `/api/v1/tenants/${selectedSlug}/approval-queue/${itemId}/${action}`,
          { comment },
        );
      }

      setApprovalComments((current) => ({ ...current, [itemId]: "" }));
      await loadApprovalQueue();
      await loadPublisher();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setApprovalBusyItem(null);
    }
  }

  async function loadVisualAssets(): Promise<VisualAssetState | null> {
    if (!selectedSlug) return null;

    const { data } = await api.get<{ data: VisualAssetState }>(
      `/api/v1/tenants/${selectedSlug}/visual-assets`,
    );
    setVisualState(data.data);

    return data.data;
  }

  async function generateVisuals() {
    if (!selectedSlug || !calendarState?.active_plan) return;

    setGeneratingVisuals(true);
    setError("");

    try {
      const { data } = await api.post<{ data: VisualGenerationRun }>(
        `/api/v1/tenants/${selectedSlug}/visual-assets/generate`,
      );
      const runId = data.data.id;

      for (let attempt = 0; attempt < 360; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const state = await loadVisualAssets();
        const latest = state?.latest_generation_run;

        if (latest?.id === runId && ["completed", "failed"].includes(latest.status)) {
          if (latest.status === "failed") {
            setError(latest.error || "Visual Creator/Critic pipeline failed without an error message.");
          } else {
            await loadApprovalQueue();
          }
          break;
        }

        if (attempt === 359) {
          setError("Visual generation polling timed out. The background job may still be running.");
        }
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setGeneratingVisuals(false);
    }
  }

  useEffect(() => {
    if (!selectedSlug || !conversationState?.enabled) return;

    const timer = window.setInterval(() => {
      loadConversation().catch((caught) => setError(errorMessage(caught)));
    }, 15000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, conversationState?.enabled]);

  useEffect(() => {
    if (!selectedSlug || !publisherState?.publishing_active) return;

    const timer = window.setInterval(() => {
      loadPublisher().catch((caught) => setError(errorMessage(caught)));
    }, 15000);

    return () => window.clearInterval(timer);
  }, [selectedSlug, publisherState?.publishing_active]);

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
  const latestManualRun = manualRuns[0] ?? null;
  const manualRunning = ["queued", "running"].includes(latestManualRun?.status ?? "");
  const canVideoStory =
    autopilotStatus?.capabilities.content_generation?.story_video_generation_available === true;

  return (
    <main className={`dashboard-shell dashboard-page-${activeSection}`}>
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
          {DASHBOARD_NAV.map(([key, label, href]) => (
            <Link
              key={key}
              className={activeSection === key ? "active" : ""}
              href={href}
            >
              {label}
            </Link>
          ))}
          <Link href={`/onboarding?workspace=${encodeURIComponent(selectedSlug)}`}>Business & AI setup</Link>
        </nav>

        <button className="sidebar-logout" onClick={logout}>Sign out</button>
      </aside>

      <section className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">
              CONTROL CENTER · {DASHBOARD_NAV.find(([key]) => key === activeSection)?.[1]?.toUpperCase()}
            </p>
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

        {activeSection === "market-intelligence" ? (
          <MarketIntelligencePanel selectedSlug={selectedSlug} />
        ) : null}

        {activeSection === "paid-growth" ? (
          <PaidGrowthPanel selectedSlug={selectedSlug} />
        ) : null}

        <section
          className={`agent-command-center ${activeSection === "command-center" ? "" : "dashboard-section-hidden"}`}
          id="command-center"
        >
          <div className="acc-titlebar">
            <div>
              <p className="eyebrow">LIVE AI OPERATIONS</p>
              <h2>Agent Command Center</h2>
              <p>See what every AI agent is doing, decided, produced, and handed off.</p>
            </div>
            <div className="acc-title-actions">
              {commandCenterRunId ? (
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => setCommandCenterRunId(null)}
                >
                  Return to live
                </button>
              ) : null}
              <span className={`acc-live-pill acc-${commandCenter?.run?.status ?? "idle"}`}>
                <i />
                {commandCenter?.run?.status === "running"
                  ? "Autopilot Running"
                  : commandCenter?.run?.status === "waiting_for_asset"
                    ? "Waiting for media"
                    : commandCenter?.run?.status ?? "No active run"}
              </span>
            </div>
          </div>

          <div className="acc-metrics">
            <article>
              <span>Current run</span>
              <strong>
                {commandCenter?.run ? "#" + commandCenter.run.id : "—"}
              </strong>
              <small>
                {commandCenter?.run?.started_at
                  ? "Started " + formatLocalDateTime(commandCenter.run.started_at)
                  : "No run selected"}
              </small>
            </article>
            <article>
              <span>Estimated cost</span>
              <strong>
                {commandCenter?.run?.estimated_cost_usd != null
                  ? "$" + commandCenter.run.estimated_cost_usd.toFixed(2)
                  : "—"}
              </strong>
              <small>Usage-cost telemetry will appear here when recorded.</small>
            </article>
            <article>
              <span>Completed agents</span>
              <strong>
                {commandCenter?.run
                  ? (commandCenter.run.status === "completed"
                      ? commandCenter.run.total_agents
                      : commandCenter.run.completed_agents)
                    + "/" + commandCenter.run.total_agents
                  : "0/14"}
              </strong>
              <div className="acc-progress">
                <span
                  style={{
                    width: commandCenter?.run
                      ? Math.round(
                          ((commandCenter.run.status === "completed"
                              ? commandCenter.run.total_agents
                              : commandCenter.run.completed_agents)
                            / Math.max(1, commandCenter.run.total_agents))
                            * 100,
                        ) + "%"
                      : "0%",
                  }}
                />
              </div>
            </article>
            <article>
              <span>Active agent</span>
              <strong>{commandCenter?.current_agent?.label ?? "Waiting"}</strong>
              <small>
                {commandCenter?.current_agent?.status === "running"
                  ? "Processing now"
                  : "Latest agent activity"}
              </small>
            </article>
          </div>

          {commandCenter?.ad_director ? (
            <article className="acc-panel acc-revenue-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Ad Director</strong>
                  <small>Final paid-media authority above Paid Growth, Portfolio and Counterfactual Critic</small>
                </div>
                <span>
                  {commandCenter.ad_director.decision.replaceAll("_", " ").toUpperCase()}
                  {commandCenter.ad_director.director_score != null
                    ? ` · ${Math.round(commandCenter.ad_director.director_score)}/100`
                    : ""}
                </span>
              </div>

              <div className="acc-revenue-summary">
                <section>
                  <span>Run</span>
                  <strong>{commandCenter.ad_director.decision_counts.run ?? 0}</strong>
                </section>
                <section>
                  <span>Test</span>
                  <strong>{commandCenter.ad_director.decision_counts.test ?? 0}</strong>
                </section>
                <section>
                  <span>Research / Hold</span>
                  <strong>
                    {(commandCenter.ad_director.decision_counts.research ?? 0)
                      + (commandCenter.ad_director.decision_counts.hold ?? 0)}
                  </strong>
                </section>
                <section>
                  <span>Block</span>
                  <strong>{commandCenter.ad_director.decision_counts.block ?? 0}</strong>
                </section>
              </div>

              <div className="acc-revenue-opportunities">
                {commandCenter.ad_director.priority_order.slice(0, 4).map((row) => (
                  <div className="acc-revenue-opportunity" key={row.plan_item_id}>
                    <div className="acc-revenue-opportunity-head">
                      <div>
                        <span>{row.decision.toUpperCase()}</span>
                        <h3>{row.product_name}</h3>
                      </div>
                      <strong>{Math.round(row.director_score)}</strong>
                    </div>
                    <p>{row.reason}</p>
                  </div>
                ))}
              </div>

              <small>
                Updated from Paid Growth plan #{commandCenter.ad_director.plan_id}
                {commandCenter.ad_director.planned_at
                  ? ` · ${formatLocalDateTime(commandCenter.ad_director.planned_at)}`
                  : ""}
              </small>
            </article>
          ) : null}

          {commandCenter?.revenue_intelligence ? (
            <article className="acc-panel acc-revenue-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Revenue Intelligence</strong>
                  <small>Commercial opportunity ranking focused on orders and revenue</small>
                </div>
                <span>
                  {commandCenter.revenue_intelligence.confidence
                    ? commandCenter.revenue_intelligence.confidence + " confidence"
                    : commandCenter.revenue_intelligence.status}
                </span>
              </div>

              <div className="acc-revenue-summary">
                <section>
                  <span>Market</span>
                  <strong>
                    {commandCenter.revenue_intelligence.market_scope?.label || "Tenant market"}
                  </strong>
                </section>
                <section>
                  <span>Primary objective</span>
                  <strong>
                    {commandCenter.revenue_intelligence.objective?.primary?.replaceAll("_", " ") || "Orders"}
                  </strong>
                </section>
                <section>
                  <span>Funnel bottleneck</span>
                  <strong>
                    {commandCenter.revenue_intelligence.funnel_diagnosis?.primary_bottleneck?.replaceAll("_", " ") || "Unknown"}
                  </strong>
                </section>
                <section>
                  <span>Portfolio</span>
                  <strong>
                    {(commandCenter.revenue_intelligence.portfolio_strategy?.exploit_percent ?? 0)
                      + "% exploit · "
                      + (commandCenter.revenue_intelligence.portfolio_strategy?.explore_percent ?? 0)
                      + "% explore"}
                  </strong>
                </section>
              </div>

              {commandCenter.revenue_intelligence.summary ? (
                <p className="acc-revenue-brief">
                  {commandCenter.revenue_intelligence.summary}
                </p>
              ) : null}

              <div className="acc-revenue-opportunities">
                {commandCenter.revenue_intelligence.opportunities.slice(0, 3).map((opportunity) => (
                  <div className="acc-revenue-opportunity" key={opportunity.id}>
                    <div className="acc-revenue-opportunity-head">
                      <div>
                        <span>{opportunity.test_type.toUpperCase()} · {opportunity.commercial_goal.replaceAll("_", " ")}</span>
                        <h3>{opportunity.title}</h3>
                      </div>
                      <strong>{opportunity.sales_score}</strong>
                    </div>
                    <p>{opportunity.rationale}</p>
                    <div className="acc-revenue-score-grid">
                      <span>Intent <b>{opportunity.purchase_intent_score}</b></span>
                      <span>Tenant fit <b>{opportunity.tenant_fit_score}</b></span>
                      <span>Market <b>{opportunity.market_demand_score}</b></span>
                      <span>Media <b>{opportunity.media_readiness_score}</b></span>
                    </div>
                    <div className="acc-revenue-meta">
                      <span>{opportunity.execution_readiness.replaceAll("_", " ")}</span>
                      <span>{opportunity.recommended_formats.join(" · ")}</span>
                    </div>
                    <small>{opportunity.offer_angle}</small>
                  </div>
                ))}
              </div>

              {commandCenter.revenue_intelligence.data_gaps?.length ? (
                <div className="acc-revenue-gaps">
                  <strong>Data gaps</strong>
                  <span>{commandCenter.revenue_intelligence.data_gaps.slice(0, 4).join(" · ")}</span>
                </div>
              ) : null}
            </article>
          ) : null}

          {commandCenter?.asset_requests?.length ? (
            <article className="acc-panel acc-asset-requests-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Director Media Requests</strong>
                  <small>Strategic assets needed before the saved plan can continue</small>
                </div>
                <span>
                  {commandCenter.asset_requests.filter((request) => request.status === "waiting").length} waiting
                </span>
              </div>
              <div className="acc-asset-request-grid">
                {commandCenter.asset_requests.map((request) => {
                  const fulfilledCount = request.fulfilled_asset_ids?.length ?? 0;
                  const busy = assetRequestBusyId === request.id;
                  const inputId = `director-asset-request-${request.id}`;

                  return (
                    <div className={`acc-asset-request acc-request-${request.status}`} key={request.id}>
                      <div className="acc-asset-request-head">
                        <div>
                          <span>{request.asset_type === "video" ? "VIDEO REQUEST" : "IMAGE REQUEST"}</span>
                          <h3>{request.subject}</h3>
                        </div>
                        <em>{request.status.replaceAll("_", " ")}</em>
                      </div>
                      <p>
                        {request.rationale || "Director requires this real business media for the selected strategy."}
                      </p>
                      <div className="acc-asset-request-meta">
                        <span>{Math.min(fulfilledCount, request.quantity)}/{request.quantity} matched</span>
                        {request.match_terms?.length ? (
                          <span>Match: {request.match_terms.slice(0, 4).join(" · ")}</span>
                        ) : null}
                      </div>
                      {request.status === "waiting" ? (
                        <div className="acc-asset-request-actions">
                          <label className="button primary" htmlFor={inputId}>
                            {busy ? "Working…" : "Upload requested media"}
                          </label>
                          <input
                            id={inputId}
                            className="media-file-input"
                            type="file"
                            accept={request.asset_type === "video"
                              ? "video/mp4,video/quicktime"
                              : "image/jpeg,image/png,image/webp"}
                            multiple={request.quantity > 1}
                            disabled={busy || mediaUploading}
                            onChange={(event) => {
                              const files = Array.from(event.target.files ?? []);
                              void uploadDirectorRequestFiles(request, files);
                              event.target.value = "";
                            }}
                          />
                          <button
                            type="button"
                            className="button ghost danger"
                            disabled={busy || mediaUploading}
                            onClick={() => void declineDirectorAssetRequest(request)}
                          >
                            Can’t provide
                          </button>
                        </div>
                      ) : (
                        <small className="acc-asset-request-finished">
                          {request.status === "fulfilled"
                            ? "Media Intelligence matched this request. The plan resumed automatically."
                            : request.status === "declined"
                              ? "Unavailable — Director was asked to re-plan."
                              : "Superseded by a newer Director plan."}
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          ) : null}

          <article className="acc-panel acc-pipeline-panel">
            <div className="acc-panel-heading">
              <div>
                <strong>Agent Pipeline</strong>
                <small>Live progress through your AI agent team</small>
              </div>
              <span>Run {commandCenter?.run ? "#" + commandCenter.run.id : "—"}</span>
            </div>
            <div className="acc-pipeline">
              {commandCenter?.pipeline.map((agent, index) => (
                <div className="acc-pipeline-node-wrap" key={agent.key}>
                  <div className={`acc-pipeline-node acc-state-${commandCenter?.run?.status === "completed" && agent.status === "waiting" ? "not-recorded" : agent.status}`}>
                    <div className="acc-agent-orb">
                      {agent.label.slice(0, 1)}
                    </div>
                    <strong>{agent.label}</strong>
                    <small>{commandCenter?.run?.status === "completed" && agent.status === "waiting" ? "not recorded" : agent.status.replaceAll("_", " ")}</small>
                  </div>
                  {index < (commandCenter?.pipeline.length ?? 0) - 1 ? (
                    <span className={`acc-pipeline-line acc-state-${commandCenter?.run?.status === "completed" && agent.status === "waiting" ? "not-recorded" : agent.status}`} />
                  ) : null}
                </div>
              ))}
            </div>
          </article>

          <div className="acc-main-grid">
            <article className="acc-panel acc-activity-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Live Agent Activity</strong>
                  <small>Recorded actions and agent-to-agent handoffs</small>
                </div>
                <span>{commandCenter?.events.length ?? 0} events</span>
              </div>
              <div className="acc-event-list">
                {commandCenter?.events.length ? (
                  commandCenter.events.map((event) => (
                    <div className="acc-event" key={event.id}>
                      <time>
                        {event.occurred_at
                          ? new Date(event.occurred_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })
                          : "—"}
                      </time>
                      <div className={`acc-event-dot type-${event.event_type}`} />
                      <div>
                        <strong>{event.title}</strong>
                        <span>{event.message || event.agent_label}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="acc-empty">
                    {commandCenter?.run?.status === "completed"
                      ? "This historical run predates detailed Agent Activity tracking. New runs will show the full live event timeline."
                      : "New Autopilot runs will stream agent activity here."}
                  </div>
                )}
              </div>
            </article>

            <article className="acc-panel acc-current-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Current Agent</strong>
                  <small>Useful decision summary, not hidden chain-of-thought</small>
                </div>
                <span className={`acc-status-tag acc-state-${commandCenter?.current_agent?.status ?? "waiting"}`}>
                  {commandCenter?.current_agent?.status ?? "waiting"}
                </span>
              </div>

              {commandCenter?.current_agent ? (
                <div className="acc-current-agent">
                  <div className="acc-current-hero">
                    <div className="acc-agent-orb large">
                      {commandCenter.current_agent.label.slice(0, 1)}
                    </div>
                    <div>
                      <h3>{commandCenter.current_agent.label}</h3>
                      <p>{commandCenter.current_agent.description}</p>
                    </div>
                  </div>

                  <div className="acc-agent-detail-grid">
                    <section>
                      <span>Inputs</span>
                      <pre>{compactAgentPayload(commandCenter.current_agent.input_summary)}</pre>
                    </section>
                    <section>
                      <span>Decision Summary</span>
                      <p>
                        {commandCenter.current_agent.decision_summary
                          || "This agent has not recorded a decision summary yet."}
                      </p>
                    </section>
                    <section>
                      <span>Output</span>
                      <pre>{compactAgentPayload(commandCenter.current_agent.output_summary)}</pre>
                    </section>
                    <section>
                      <span>Handoff</span>
                      <p>
                        {commandCenter.current_agent.handoff_to
                          ? "Sent forward to "
                            + commandCenter.current_agent.handoff_to.replaceAll("_", " ")
                          : "No downstream handoff recorded yet."}
                      </p>
                    </section>
                  </div>

                  <div className="acc-current-stats">
                    <div>
                      <span>Duration</span>
                      <strong>
                        {formatAgentDuration(commandCenter.current_agent.duration_ms)}
                      </strong>
                    </div>
                    <div>
                      <span>Confidence</span>
                      <strong>
                        {commandCenter.current_agent.confidence != null
                          ? String(commandCenter.current_agent.confidence)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      <span>Events</span>
                      <strong>{commandCenter.current_agent.events.length}</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="acc-empty">No agent activity has been recorded yet.</div>
              )}
            </article>
          </div>

          <article className="acc-panel">
            <div className="acc-panel-heading">
              <div>
                <strong>Agent Overview</strong>
                <small>Status and latest output from each agent in this run</small>
              </div>
            </div>
            <div className="acc-agent-overview">
              {commandCenter?.agent_overview.map((agent) => (
                <div className={`acc-overview-card acc-state-${agent.status}`} key={agent.key}>
                  <div>
                    <strong>{agent.label}</strong>
                    <span>{agent.status.replaceAll("_", " ")}</span>
                  </div>
                  <p>{agent.summary}</p>
                  <small>
                    {agent.handoff_to
                      ? "Sent to " + agent.handoff_to.replaceAll("_", " ")
                      : "No handoff yet"}
                  </small>
                </div>
              ))}
            </div>
          </article>

          <div className="acc-bottom-grid">
            <article className="acc-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Handoffs</strong>
                  <small>How work moved between agents</small>
                </div>
              </div>
              <div className="acc-handoffs">
                {commandCenter?.handoffs.length ? (
                  commandCenter.handoffs.map((handoff, index) => (
                    <div key={handoff.from + handoff.to + index}>
                      <span>{handoff.from_label}</span>
                      <b>→</b>
                      <span>{handoff.to_label}</span>
                    </div>
                  ))
                ) : (
                  <div className="acc-empty">No handoffs recorded for this run yet.</div>
                )}
              </div>
            </article>

            <article className="acc-panel">
              <div className="acc-panel-heading">
                <div>
                  <strong>Recent Runs</strong>
                  <small>Open an earlier run without leaving the Command Center</small>
                </div>
              </div>
              <div className="acc-runs">
                {commandCenter?.recent_runs.map((run) => (
                  <button
                    type="button"
                    key={run.id}
                    className={commandCenter?.run?.id === run.id ? "is-active" : ""}
                    onClick={() => setCommandCenterRunId(run.id)}
                  >
                    <span>#{run.id}</span>
                    <time>{formatLocalDateTime(run.started_at || run.created_at)}</time>
                    <em className={`acc-state-${run.status}`}>{run.status}</em>
                    <strong>{run.completed_agents}/{run.total_agents}</strong>
                  </button>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className={`metric-grid ${activeSection === "overview" ? "" : "dashboard-section-hidden"}`} id="overview">
          <article className="metric-card">
            <span>Operating mode</span>
            <strong>{autopilotStatus?.capabilities.mode || (settings?.autopilot_enabled ? "enabled" : "manual")}</strong>
            <p>
              {autopilotStatus?.capabilities.stop_after
                ? `Pipeline stops at: ${autopilotStatus.capabilities.stop_after.replaceAll("_", " ")}.`
                : "Autopilot state is loading."}
            </p>
          </article>
          <article className="metric-card">
            <span>Publishing</span>
            <strong>{autopilotStatus?.capabilities.approved_publishing_allowed ? "READY" : "BLOCKED"}</strong>
            <p>
              {autopilotStatus?.capabilities.automatic_publishing_allowed
                ? "Automatic publishing is allowed for approved supported content."
                : "Safety switches, token state, or permissions currently block automatic publishing."}
            </p>
          </article>
          <article className="metric-card">
            <span>Reel generation</span>
            <strong>
              {autopilotStatus?.capabilities.content_generation?.reel_generation_available
                ? "READY"
                : "NO SOURCE VIDEO"}
            </strong>
            <p>
              {autopilotStatus?.capabilities.content_generation
                ? `${autopilotStatus.capabilities.content_generation.usable_reel_sources} usable source video(s).`
                : "Media capability is loading."}
            </p>
          </article>
          <article className="metric-card">
            <span>Instagram analytics</span>
            <strong>
              {!autopilotStatus?.capabilities.instagram?.connected
                ? "NOT CONNECTED"
                : autopilotStatus.capabilities.instagram.insights_ready
                  ? "READY"
                  : "RECONNECT"}
            </strong>
            <p>
              {!autopilotStatus?.capabilities.instagram?.connected
                ? "Connect Instagram to enable performance learning."
                : autopilotStatus.capabilities.instagram.insights_ready
                  ? "Media insights are available for performance learning."
                  : "Reconnect Instagram once to grant instagram_business_manage_insights."}
            </p>
          </article>
        </section>

        <section className={`autopilot-panel ${activeSection === "autopilot" ? "" : "dashboard-section-hidden"}`} id="autopilot">
          <div className="autopilot-heading">
            <div>
              <p className="eyebrow">RESUMABLE ORCHESTRATION</p>
              <h2>Autopilot pipeline</h2>
              <p className="panel-copy">
                Each stage is saved separately. If an AI request fails or times out,
                completed stages stay intact and the same run resumes from its failed checkpoint.
              </p>
            </div>
            <div className="autopilot-master-control">
              <div>
                <strong>Autopilot</strong>
                <small>
                  Turn the autonomous planning pipeline on or off. Publishing is controlled separately.
                </small>
              </div>
              <button
                className={autopilotStatus?.capabilities.autopilot_enabled ? "agent-switch is-on" : "agent-switch"}
                onClick={() => void setAutopilotEnabled(!autopilotStatus?.capabilities.autopilot_enabled)}
                disabled={agentSettingsBusy !== null}
                aria-pressed={autopilotStatus?.capabilities.autopilot_enabled === true}
              >
                <span />
                {autopilotStatus?.capabilities.autopilot_enabled ? "ON" : "OFF"}
              </button>
            </div>
            <div className="autopilot-actions">
              <span className={`run-badge run-${autopilotStatus?.latest_run?.status || "idle"}`}>
                {autopilotStatus?.latest_run?.status || "idle"}
              </span>
              {autopilotStatus?.latest_run?.status === "failed" ? (
                <button
                  className="button ghost"
                  onClick={() => resumeAutopilot(autopilotStatus.latest_run!)}
                  disabled={
                    autopilotAction ||
                    autopilotStatus?.capabilities.autopilot_ready === false
                  }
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
                    autopilotStatus?.capabilities.autopilot_ready === false ||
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

          {autopilotStatus?.capabilities.autopilot_enabled &&
          autopilotStatus.capabilities.autopilot_ready === false ? (
            <div className="autopilot-notice">
              Autopilot is not ready. Missing prerequisites:{" "}
              {(autopilotStatus.capabilities.missing_autopilot_stages ?? [])
                .map(autopilotStageLabel)
                .join(", ") || "configuration check required"}.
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
              id: index + 1,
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
              <article className={`autopilot-step step-${step.status}`} key={step.id}>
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
                            ? "Skipped by current mode or capability"
                            : "Waiting"}
                  </span>
                </div>
                <span className={`step-status status-${step.status}`}>{step.status}</span>
              </article>
            ))}
          </div>
        </section>

        {instagram && instagramPerformance ? (
          <section className={`performance-panel ${activeSection === "analytics" ? "" : "dashboard-section-hidden"}`} id="analytics">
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

        <section className={`media-library-panel ${activeSection === "media-library" ? "" : "dashboard-section-hidden"}`} id="media-library">
          <div className="media-library-heading">
            <div>
              <p className="eyebrow">REAL BUSINESS MEDIA</p>
              <h2>Media Library</h2>
              <p className="panel-copy">
                Upload client-owned photos and videos. AI analyzes every enabled asset, gives the Director
                a media inventory, and can reuse the strongest matching real media in future planned posts and Reels.
              </p>
            </div>
            <div className="media-library-heading-actions">
              <span className="media-ready-count">{sourceMediaStats.ready} AI ready</span>
              <label className="button primary media-upload-button" htmlFor="media-library-upload">
                {mediaUploading ? "Uploading…" : "Upload media"}
              </label>
              <input
                id="media-library-upload"
                className="media-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
                multiple
                disabled={mediaUploading}
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []);
                  void uploadSourceFiles(files);
                  event.target.value = "";
                }}
              />
            </div>
          </div>

          <div
            className="media-upload-dropzone"
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(event) => {
              event.preventDefault();
              void uploadSourceFiles(Array.from(event.dataTransfer.files));
            }}
          >
            <strong>Drop photos or videos here</strong>
            <span>JPG · PNG · WEBP · MP4 · MOV · up to 150 MB per file</span>
            <small>
              New uploads stay private inside this tenant. Uploading media does not publish anything to Instagram.
            </small>
          </div>

          {mediaMessage ? <p className="sync-success">{mediaMessage}</p> : null}

          <div className="media-library-stats">
            <div>
              <span>Total assets</span>
              <strong>{sourceMediaStats.total}</strong>
            </div>
            <div>
              <span>Photos</span>
              <strong>{sourceMediaStats.images}</strong>
            </div>
            <div>
              <span>Videos</span>
              <strong>{sourceMediaStats.videos}</strong>
            </div>
            <div>
              <span>AI ready</span>
              <strong>{sourceMediaStats.ready}</strong>
            </div>
            <div>
              <span>Analyzing</span>
              <strong>{sourceMediaStats.pending}</strong>
            </div>
          </div>

          <div className="media-filter-row">
            {([
              ["all", "All"],
              ["image", "Photos"],
              ["video", "Videos"],
              ["ready", "AI ready"],
              ["pending", "Analyzing"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                className={mediaFilter === value ? "active" : ""}
                onClick={() => setMediaFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="media-library-grid">
            {visibleSourceAssets.map((asset) => (
              <article className="media-asset-card" key={asset.id}>
                <div className="media-preview">
                  {asset.asset_type === "video" ? (
                    <video
                      src={sourceAssetUrl(asset)}
                      controls
                      preload="metadata"
                      playsInline
                    />
                  ) : (
                    <img
                      src={sourceAssetUrl(asset)}
                      alt={asset.alt_text || asset.title || asset.original_name || "Uploaded business media"}
                      loading="lazy"
                    />
                  )}
                  <div className="media-preview-badges">
                    <span>{asset.asset_type === "video" ? "VIDEO" : "PHOTO"}</span>
                    {asset.source_type === "website" ? <span>WEBSITE</span> : null}
                    <span className={`analysis-${asset.analysis_status}`}>
                      {asset.analysis_status === "ready"
                        ? "AI READY"
                        : asset.analysis_status === "disabled"
                          ? "AI OFF"
                          : "ANALYZING"}
                    </span>
                  </div>
                </div>

                <div className="media-asset-body">
                  <div className="media-asset-title">
                    <div>
                      <strong>{asset.title || asset.original_name || `Media #${asset.id}`}</strong>
                      <small>
                        {asset.orientation || "unknown"}
                        {asset.duration_ms
                          ? ` · ${Math.round(asset.duration_ms / 1000)} sec`
                          : asset.width && asset.height
                            ? ` · ${asset.width}×${asset.height}`
                            : ""}
                      </small>
                    </div>
                    <span className="media-use-count">Used {asset.usage_count}×</span>
                  </div>

                  {asset.analysis ? (
                    <details className="media-analysis-disclosure">
                      <summary>
                        <div className="media-analysis-summary-copy">
                          <strong>AI analysis</strong>
                          <small>
                            {asset.analysis.domain_summary ||
                              asset.analysis.summary ||
                              "Analysis completed."}
                          </small>
                        </div>
                        <span className="media-analysis-expand" aria-hidden="true" />
                      </summary>
                      <div className="media-analysis">
                        <p>{asset.analysis.summary || "AI analysis completed."}</p>
                      <div className="media-analysis-tags">
                        {(asset.analysis.tags ?? []).slice(0, 6).map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                      {asset.analysis.seasonality ? (
                        <div className="media-seasonality">
                          <div>
                            <strong>Season fit</strong>
                            <span>{asset.analysis.seasonality.replaceAll("_", " ")}</span>
                          </div>
                          {(asset.analysis.seasonal_fit ?? []).length ? (
                            <div className="media-season-chips">
                              {(asset.analysis.seasonal_fit ?? []).map((season) => (
                                <span key={season}>{season.replaceAll("_", " ")}</span>
                              ))}
                            </div>
                          ) : null}
                          {(asset.analysis.occasion_fit ?? []).length ? (
                            <small>
                              Occasions: {(asset.analysis.occasion_fit ?? []).slice(0, 4).join(" · ")}
                            </small>
                          ) : null}
                        </div>
                      ) : null}
                      {(asset.analysis.business_entities ?? []).length ||
                      (asset.analysis.business_attributes ?? []).length ? (
                        <div className="media-domain-intelligence">
                          <div className="media-domain-heading">
                            <strong>Business recognition</strong>
                            <span>Tenant-aware</span>
                          </div>
                          {asset.analysis.domain_summary ? (
                            <p>{asset.analysis.domain_summary}</p>
                          ) : null}
                          {(asset.analysis.business_entities ?? []).length ? (
                            <div className="media-domain-entities">
                              {(asset.analysis.business_entities ?? []).slice(0, 10).map((entity, index) => (
                                <span
                                  key={`${entity.category}-${entity.name}-${index}`}
                                  title={entity.evidence}
                                >
                                  <small>{entity.category.replaceAll("_", " ")}</small>
                                  {entity.name}
                                  <em>{entity.confidence}</em>
                                </span>
                              ))}
                            </div>
                          ) : null}
                          {(asset.analysis.business_attributes ?? []).length ? (
                            <div className="media-domain-attributes">
                              {(asset.analysis.business_attributes ?? []).slice(0, 8).map((attribute, index) => (
                                <span key={`${attribute.key}-${index}`} title={attribute.evidence}>
                                  <small>{attribute.key.replaceAll("_", " ")}</small>
                                  {attribute.value}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                      {(asset.analysis.content_opportunities ?? []).length ? (
                        <div className="media-opportunities">
                          <strong>Content opportunities</strong>
                          <span>
                            {(asset.analysis.content_opportunities ?? []).slice(0, 3).join(" · ")}
                          </span>
                        </div>
                      ) : null}
                      <div className="media-analysis-meta">
                        {asset.analysis.subject_category ? (
                          <span>{asset.analysis.subject_category.replaceAll("_", " ")}</span>
                        ) : null}
                        {asset.analysis.dominant_scene_type ? (
                          <span>{asset.analysis.dominant_scene_type.replaceAll("_", " ")}</span>
                        ) : null}
                        {asset.analysis.visual_energy ? (
                          <span>{asset.analysis.visual_energy} energy</span>
                        ) : null}
                        {asset.analysis.confidence ? (
                          <span>{asset.analysis.confidence} confidence</span>
                        ) : null}
                      </div>
                    </div>
                    </details>
                  ) : (
                    <div className="media-analysis-pending">
                      {asset.ai_enabled
                        ? "AI is scanning this asset. It becomes available to planning when analysis finishes."
                        : "This asset is private but excluded from AI planning."}
                    </div>
                  )}

                  <div className="media-asset-actions">
                    <button
                      className={asset.ai_enabled ? "media-ai-toggle enabled" : "media-ai-toggle"}
                      disabled={mediaBusyId === asset.id}
                      onClick={() => setSourceAssetAi(asset.id, !asset.ai_enabled)}
                    >
                      {asset.ai_enabled ? "✓ Available to AI" : "Enable for AI"}
                    </button>
                    <button
                      className="media-archive-button"
                      disabled={mediaBusyId === asset.id}
                      onClick={() => archiveSourceAsset(asset.id)}
                    >
                      Remove
                    </button>
                  </div>

                  {asset.last_used_at ? (
                    <small className="media-last-used">
                      Last selected {new Date(asset.last_used_at).toLocaleDateString()}
                    </small>
                  ) : null}
                </div>
              </article>
            ))}

            {!visibleSourceAssets.length ? (
              <div className="empty-media-state">
                <strong>
                  {sourceAssets.length ? "No assets match this filter" : "No client media uploaded yet"}
                </strong>
                <p>
                  {sourceAssets.length
                    ? "Choose another filter or upload more media."
                    : "Upload real photos and videos so the AI team can understand what content the business already owns and reuse it when it fits a planned post."}
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className={`knowledge-panel ${activeSection === "knowledge" ? "" : "dashboard-section-hidden"}`} id="knowledge">
          <div className="knowledge-heading">
            <div>
              <p className="eyebrow">VERIFIED BUSINESS FACTS</p>
              <h2>Business Knowledge Base</h2>
              <p className="panel-copy">
                This is the factual authority used by Director, Creator/Critic, and AI reply drafts.
                Add only information the business owner confirms as true.
              </p>
            </div>
            <div className="knowledge-heading-actions">
              <span className="knowledge-count">
                {(knowledgeState?.items.filter((item) => item.active).length ?? 0)} active
              </span>
              {knowledgeState?.website ? (
                <button
                  className="knowledge-import"
                  onClick={importWebsiteKnowledge}
                  disabled={knowledgeBusy === "import"}
                >
                  {knowledgeBusy === "import" ? "Importing…" : "Import website candidates"}
                </button>
              ) : null}
            </div>
          </div>

          {knowledgeState?.website ? (
            <div className="knowledge-import-note">
              <div>
                <strong>Website source</strong>
                <a href={knowledgeState.website} target="_blank" rel="noreferrer">
                  {knowledgeState.website}
                </a>
              </div>
              <p>
                Imported pages are unverified and inactive until you review and explicitly verify them.
              </p>
              {knowledgeMessage ? <small>{knowledgeMessage}</small> : null}
            </div>
          ) : (
            <div className="knowledge-import-note">
              <strong>Instagram-first workspace</strong>
              <p>No website is required. Add owner-confirmed facts manually below.</p>
            </div>
          )}

          <div className="knowledge-form">
            <select
              value={knowledgeKind}
              onChange={(event) =>
                setKnowledgeKind(event.target.value as BusinessKnowledgeState["kinds"][number])
              }
            >
              {(knowledgeState?.kinds ?? ["fact", "service", "product", "faq", "offer", "policy"]).map(
                (kind) => <option value={kind} key={kind}>{kind}</option>,
              )}
            </select>

            <input
              value={knowledgeTitle}
              onChange={(event) => setKnowledgeTitle(event.target.value)}
              placeholder="Title, e.g. Private tours"
              maxLength={191}
            />

            <input
              value={knowledgeLanguage}
              onChange={(event) => setKnowledgeLanguage(event.target.value)}
              placeholder="Language (optional), e.g. en"
              maxLength={16}
            />

            <textarea
              value={knowledgeContent}
              onChange={(event) => setKnowledgeContent(event.target.value)}
              placeholder="Verified fact. Example: Private tours are available with an individual driver and guide. Do not add a price unless the price is confirmed."
              maxLength={5000}
              rows={4}
            />

            <button
              className="knowledge-add"
              onClick={createKnowledgeItem}
              disabled={
                knowledgeBusy === "create" ||
                !knowledgeTitle.trim() ||
                !knowledgeContent.trim()
              }
            >
              {knowledgeBusy === "create" ? "Saving…" : "Add verified knowledge"}
            </button>
          </div>

          <div className="knowledge-list">
            {(knowledgeState?.items ?? []).map((item) => (
              <article
                className={`knowledge-item ${item.active ? "" : "knowledge-item-disabled"}`}
                key={item.id}
              >
                <div className="knowledge-item-head">
                  <div>
                    <span>{item.kind}{item.language ? ` · ${item.language.toUpperCase()}` : ""}</span>
                    <strong>{item.title}</strong>
                  </div>
                  <span>
                    {item.active
                      ? "VERIFIED · ACTIVE"
                      : item.verified_at
                        ? "VERIFIED · INACTIVE"
                        : "NEEDS REVIEW"}
                  </span>
                </div>
                <p>{item.content}</p>
                {item.source_url ? (
                  <a
                    className="knowledge-source-link"
                    href={item.source_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Source: {item.source_url}
                  </a>
                ) : null}
                <div className="knowledge-item-actions">
                  <button
                    onClick={() => setKnowledgeActive(item.id, !item.active)}
                    disabled={knowledgeBusy === item.id}
                  >
                    {item.active
                      ? "Disable"
                      : item.verified_at
                        ? "Enable"
                        : "Verify & use"}
                  </button>
                  <button
                    className="knowledge-delete"
                    onClick={() => deleteKnowledgeItem(item.id)}
                    disabled={knowledgeBusy === item.id}
                  >
                    Delete
                  </button>
                  <small>
                    {item.verified_at
                      ? `Verified ${new Date(item.verified_at).toLocaleString()}`
                      : "Not verified"}
                  </small>
                </div>
              </article>
            ))}

            {!knowledgeState?.items.length ? (
              <div className="empty-knowledge-state">
                <strong>No business knowledge yet</strong>
                <p>
                  {knowledgeState?.website
                    ? "Import website candidates or add owner-confirmed facts manually. Imported candidates stay untrusted until you verify them."
                    : "Add services, products, prices, FAQs, offers, policies, and operational facts before asking AI to make concrete business claims."}
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className={`panel-grid ${["agents", "connections"].includes(activeSection) ? "" : "dashboard-section-hidden"}`}>
          <article className={`panel director-panel ${activeSection === "agents" ? "" : "dashboard-section-hidden"}`} id="agents">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">{(autopilotStatus?.capabilities.mode || "strategy").toUpperCase()} MODE</p>
                <h2>AI agent team</h2>
              </div>
              <span className="crown">♛</span>
            </div>

            <div className="agent-control-toolbar">
              <div>
                <strong>Tenant agent switches</strong>
                <small>
                  These controls apply only to {selected?.name ?? "this workspace"}.
                </small>
              </div>
              <div>
                <button
                  className="button ghost"
                  onClick={() => void setAllAgents(true)}
                  disabled={agentSettingsBusy !== null}
                >
                  Enable all
                </button>
                <button
                  className="button ghost"
                  onClick={() => void setAllAgents(false)}
                  disabled={agentSettingsBusy !== null}
                >
                  Disable all
                </button>
              </div>
            </div>

            <div className="agent-list agent-control-list">
              {AGENT_STAGES.map(([agent, stage]) => {
                const effectiveEnabled = autopilotStatus?.capabilities.stages?.[stage] === true;
                const override = details?.settings?.agent_overrides?.[stage];
                const switchedOn = override !== false;
                const busy = agentSettingsBusy === stage || agentSettingsBusy === "all-agents";
                const expanded = expandedAgent === stage;
                const aiImagesAllowed = details?.settings?.allow_ai_images !== false;
                const storyAiAllowed =
                  aiImagesAllowed
                  && details?.settings?.allow_ai_story_images === true;
                const reelBlockReason =
                  stage === "reel_intelligence"
                    ? autopilotStatus?.capabilities.content_generation?.reel_block_reason
                    : null;

                return (
                  <div
                    className={"agent-config-item " + (expanded ? "is-expanded" : "")}
                    key={stage}
                  >
                    <div
                      className="agent-row agent-control-row agent-expand-row"
                      role="button"
                      tabIndex={0}
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedAgent((current) =>
                          current === stage ? null : stage
                        )
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setExpandedAgent((current) =>
                            current === stage ? null : stage
                          );
                        }
                      }}
                    >
                      <div className="agent-row-main">
                        <span>{agent}</span>
                        <em className={effectiveEnabled ? "agent-ready" : ""}>
                          {effectiveEnabled
                            ? stage === "reel_intelligence" && reelBlockReason
                              ? "Active · blocked"
                              : "Active"
                            : switchedOn
                              ? "On · unavailable by configuration/safety"
                              : "Switched off"}
                        </em>
                        {stage === "visual_creator" ? (
                          <small>
                            {aiImagesAllowed
                              ? "Real media first · AI image edits allowed"
                              : "Real-media-only mode"}
                          </small>
                        ) : stage === "critic" ? (
                          <small>
                            {details?.settings?.critic_auto_mode !== false
                              ? "Auto quality policy"
                              : "Custom · minimum " + criticThresholdDraft + "/100"}
                          </small>
                        ) : stage === "trend_intelligence" ? (
                          <small>
                            {details?.settings?.trend_auto_refresh !== false
                              ? `Auto · ${details?.settings?.trend_refresh_interval_hours ?? 12}h · ${trendState?.stale ? "stale" : "fresh"}`
                              : "Manual refresh · cached trends"}
                          </small>
                        ) : stage === "reel_intelligence" ? (
                          <small>
                            {reelBlockReason
                              ?? `Usable Reel sources: ${autopilotStatus?.capabilities.content_generation?.usable_reel_sources ?? 0}`}
                          </small>
                        ) : null}
                      </div>

                      <div className="agent-row-actions">
                        <button
                          type="button"
                          className={"agent-expand-button " + (expanded ? "is-open" : "")}
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpandedAgent((current) =>
                              current === stage ? null : stage
                            );
                          }}
                          aria-label={(expanded ? "Collapse " : "Configure ") + agent}
                        >
                          ▾
                        </button>
                        <button
                          className={switchedOn ? "agent-switch is-on" : "agent-switch"}
                          onClick={(event) => {
                            event.stopPropagation();
                            void setAgentEnabled(stage, !switchedOn);
                          }}
                          disabled={busy || (agentSettingsBusy !== null && !busy)}
                          aria-pressed={switchedOn}
                        >
                          <span />
                          {busy ? "…" : switchedOn ? "ON" : "OFF"}
                        </button>
                      </div>
                    </div>

                    {expanded ? (
                      <div className="agent-config-panel">
                        {stage === "trend_intelligence" ? (
                          <div className="trend-agent-settings">
                            <div className="agent-config-heading">
                              <div>
                                <strong>Trend Intelligence refresh policy</strong>
                                <small>
                                  Autopilot checks trend freshness before Learning and Director. Fresh signals are reused; stale signals are rescanned.
                                </small>
                              </div>
                              <span className="agent-config-cost-hint">
                                {!switchedOn
                                  ? "OFF"
                                  : trendState?.stale
                                    ? "STALE"
                                    : "FRESH"}
                              </span>
                            </div>

                            <label className="agent-config-toggle">
                              <input
                                type="checkbox"
                                checked={details?.settings?.trend_auto_refresh !== false}
                                onChange={(event) =>
                                  void setTrendAutoRefresh(event.target.checked)
                                }
                                disabled={!switchedOn || agentSettingsBusy !== null}
                              />
                              <span>
                                <strong>Auto refresh</strong>
                                <small>
                                  On by default. Autopilot scans only when the last successful trend refresh is older than the selected interval.
                                </small>
                              </span>
                            </label>

                            <div className={"trend-refresh-options " + (details?.settings?.trend_auto_refresh !== false ? "" : "is-disabled")}>
                              <div>
                                <strong>Refresh interval</strong>
                                <small>Reuse fresh trend signals until this age is reached.</small>
                              </div>
                              <div className="trend-interval-buttons">
                                {([3, 6, 12, 24] as const).map((hours) => (
                                  <button
                                    type="button"
                                    key={hours}
                                    className={
                                      (details?.settings?.trend_refresh_interval_hours ?? 12) === hours
                                        ? "is-active"
                                        : ""
                                    }
                                    onClick={() => void setTrendRefreshInterval(hours)}
                                    disabled={
                                      !switchedOn
                                      || details?.settings?.trend_auto_refresh === false
                                      || agentSettingsBusy !== null
                                    }
                                  >
                                    {hours}h
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="trend-status-grid">
                              <div>
                                <span>Last successful scan</span>
                                <strong>{formatLocalDateTime(trendState?.last_refreshed_at)}</strong>
                              </div>
                              <div>
                                <span>Next refresh</span>
                                <strong>
                                  {details?.settings?.trend_auto_refresh === false
                                    ? "Manual only"
                                    : formatLocalDateTime(trendState?.next_refresh_at)}
                                </strong>
                              </div>
                              <div>
                                <span>Reliable trends</span>
                                <strong>{trendState?.reliable_count ?? 0}</strong>
                              </div>
                              <div>
                                <span>Provisional</span>
                                <strong>{trendState?.provisional_count ?? 0}</strong>
                              </div>
                            </div>

                            <div className="trend-scan-action">
                              <div>
                                <strong>
                                  {trendState?.last_refresh_status
                                    ? "Last status · " + trendState.last_refresh_status.replaceAll("_", " ")
                                    : "No scan recorded yet"}
                                </strong>
                                <small>
                                  {trendState?.last_refresh_error
                                    || "If a fresh scan fails during Autopilot, cached valid trends are reused and the run continues."}
                                </small>
                              </div>
                              <button
                                type="button"
                                className="button ghost"
                                onClick={() => void scanTrendsNow()}
                                disabled={!switchedOn || trendScanBusy || agentSettingsBusy !== null}
                              >
                                {trendScanBusy ? "Scanning…" : "Scan now"}
                              </button>
                            </div>

                            {trendState?.reliable_trends?.length ? (
                              <div className="trend-topic-list">
                                {trendState.reliable_trends.slice(0, 5).map((trend, index) => (
                                  <span key={(trend.topic || "trend") + index}>
                                    {trend.topic || "Untitled trend"}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : stage === "critic" ? (
                          <div className="critic-agent-settings">
                            <div className="agent-config-heading">
                              <div>
                                <strong>Critic approval policy</strong>
                                <small>
                                  Auto preserves the current built-in Critic behavior. Turn Auto off to require your own minimum score before approval.
                                </small>
                              </div>
                              <span className="agent-config-cost-hint">
                                {details?.settings?.critic_auto_mode !== false ? "AUTO" : "CUSTOM"}
                              </span>
                            </div>

                            <label className="agent-config-toggle">
                              <input
                                type="checkbox"
                                checked={details?.settings?.critic_auto_mode !== false}
                                onChange={(event) =>
                                  void setCriticAutoMode(event.target.checked)
                                }
                                disabled={agentSettingsBusy !== null}
                              />
                              <span>
                                <strong>Auto</strong>
                                <small>
                                  Checked by default. Uses the same Critic rules as today, including the current quality gates and one revision pass.
                                </small>
                              </span>
                            </label>

                            <div
                              className={"critic-custom-settings " + (details?.settings?.critic_auto_mode !== false ? "is-disabled" : "")}
                            >
                              <div className="critic-threshold-heading">
                                <div>
                                  <strong>Minimum approval score</strong>
                                  <small>
                                    Content must reach at least this overall Critic score to be approved. Hard factual-safety gates still apply.
                                  </small>
                                </div>
                                <div className="critic-threshold-value">
                                  <strong>{criticThresholdDraft}</strong>
                                  <span>/ 100 · {criticLevelLabel(criticThresholdDraft)}</span>
                                </div>
                              </div>

                              <input
                                className="critic-threshold-range"
                                type="range"
                                min="0"
                                max="100"
                                step="1"
                                value={criticThresholdDraft}
                                onChange={(event) =>
                                  setCriticThresholdDraft(Number(event.target.value))
                                }
                                onPointerUp={() =>
                                  void saveCriticThreshold(criticThresholdDraft)
                                }
                                onBlur={() =>
                                  void saveCriticThreshold(criticThresholdDraft)
                                }
                                disabled={
                                  details?.settings?.critic_auto_mode !== false
                                  || agentSettingsBusy !== null
                                }
                                style={{
                                  background:
                                    "linear-gradient(to right, var(--accent) 0%, var(--accent) "
                                    + criticThresholdDraft
                                    + "%, rgba(255,255,255,.09) "
                                    + criticThresholdDraft
                                    + "%, rgba(255,255,255,.09) 100%)",
                                }}
                              />
                              <div className="critic-range-scale">
                                <span>0</span>
                                <span>25</span>
                                <span>50</span>
                                <span>75</span>
                                <span>100</span>
                              </div>

                              <div className="critic-revision-setting">
                                <div>
                                  <strong>Maximum Critic revisions</strong>
                                  <small>
                                    If content is below your threshold, Creator can revise and Critic can score it again up to this many times.
                                  </small>
                                </div>
                                <div className="critic-revision-options">
                                  {[0, 1, 2, 3].map((value) => (
                                    <button
                                      type="button"
                                      key={value}
                                      className={criticMaxRevisionsDraft === value ? "is-active" : ""}
                                      onClick={() => void setCriticMaxRevisions(value)}
                                      disabled={
                                        details?.settings?.critic_auto_mode !== false
                                        || agentSettingsBusy !== null
                                      }
                                    >
                                      {value}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="critic-policy-example">
                                <strong>{criticThresholdDraft}/100 approval floor</strong>
                                <span>
                                  Example: with 95, a score of 94 is not approved. It is revised again when revision budget remains; otherwise it stays blocked for review.
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : stage === "visual_creator" ? (
                          <div className="visual-agent-settings">
                            <div className="agent-config-heading">
                              <div>
                                <strong>Visual Creator configuration</strong>
                                <small>
                                  Tenant-wide Autopilot defaults. Inventory grounding remains mandatory in every mode.
                                </small>
                              </div>
                              <span className="agent-config-cost-hint">
                                {aiImagesAllowed ? "HYBRID" : "CHEAPEST"}
                              </span>
                            </div>

                            <label className="agent-config-toggle">
                              <input
                                type="checkbox"
                                checked={aiImagesAllowed}
                                onChange={(event) =>
                                  void setAutopilotVisualAiEnabled(event.target.checked)
                                }
                                disabled={agentSettingsBusy !== null}
                              />
                              <span>
                                <strong>Allow AI edit / generate images</strong>
                                <small>
                                  Off forces Autopilot photos, carousels and Stories to use suitable real Media Library images only. AI image APIs are not called.
                                </small>
                              </span>
                            </label>

                            <div className={"agent-config-subsection " + (aiImagesAllowed ? "" : "is-disabled")}>
                              <label className="agent-config-toggle">
                                <input
                                  type="checkbox"
                                  checked={storyAiAllowed}
                                  onChange={(event) =>
                                    void setAutopilotStoryAiEnabled(event.target.checked)
                                  }
                                  disabled={!aiImagesAllowed || agentSettingsBusy !== null}
                                />
                                <span>
                                  <strong>Allow AI modify Story images</strong>
                                  <small>
                                    Off uses Smart real media: real source + local crop/layout/rendering, with no Story image-model call.
                                  </small>
                                </span>
                              </label>

                              {storyAiAllowed ? (
                                <div className="agent-story-mode-options">
                                  {([
                                    ["ai_enhance", "AI Enhance", "Edit only weaker source images when needed."],
                                    ["ai_full_creative", "AI Full Creative", "One premium final AI composition from the real source."],
                                  ] as Array<[StoryVisualMode, string, string]>).map(
                                    ([value, label, description]) => (
                                      <button
                                        type="button"
                                        key={value}
                                        className={
                                          details?.settings?.story_visual_mode === value
                                            ? "is-active"
                                            : ""
                                        }
                                        onClick={() =>
                                          void setAutopilotStoryVisualMode(value)
                                        }
                                        disabled={agentSettingsBusy !== null}
                                      >
                                        <strong>{label}</strong>
                                        <small>{description}</small>
                                      </button>
                                    )
                                  )}
                                </div>
                              ) : (
                                <div className="agent-config-mode-note">
                                  <strong>Smart real media</strong>
                                  <span>
                                    Cheapest Story path. Uses real tenant media and deterministic local visual rendering.
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="agent-config-rule">
                              <strong>Inventory grounding</strong>
                              <span>
                                Always on. AI may never invent a product, flower variety, packaging or sellable item that is not grounded in tenant media.
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="agent-config-empty">
                            <strong>{agent}</strong>
                            <span>
                              Use the switch above to enable or disable this agent. Additional agent-specific controls can live here as we add them.
                            </span>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="director-controls">
              <div>
                <strong>Director · {director?.model || "GPT"}</strong>
                <p className="panel-copy">
                  {director?.configured
                    ? `Learning: ${director.learning.patterns} patterns · ${director.learning.reliable_patterns} reliable`
                    : "OpenAI API key is not configured on this isolated server yet."}
                </p>
              </div>
              <button
                className="director-run-button"
                onClick={runDirector}
                disabled={
                  runningDirector ||
                  !director?.configured ||
                  !director.enabled ||
                  !instagram
                }
              >
                {runningDirector ||
                ["queued", "starting", "running"].includes(director?.latest_run?.status || "")
                  ? "Director running…"
                  : "Run Director"}
              </button>
            </div>

            {director?.latest_run ? (
              <div className="director-output">
                <div className="director-output-head">
                  <span>Latest run</span>
                  <strong>{director.latest_run.status}</strong>
                  {director.latest_run.result?.confidence ? (
                    <em>{director.latest_run.result.confidence} confidence</em>
                  ) : null}
                </div>

                {director.latest_run.error ? (
                  <p className="inline-error">{director.latest_run.error}</p>
                ) : null}

                {director.latest_run.result ? (
                  <>
                    <p className="director-summary">{director.latest_run.result.summary}</p>

                    <div className="director-cadence">
                      <span>7-day cadence</span>
                      <strong>
                        {director.latest_run.result.schedule_guidance.recommended_posts_per_week} posts ·{" "}
                        {director.latest_run.result.schedule_guidance.cadence}
                      </strong>
                      <small>
                        {director.latest_run.result.schedule_guidance.preferred_formats.join(" · ")}
                      </small>
                    </div>

                    <div className="director-recommendations">
                      {director.latest_run.result.recommendations.map((recommendation, index) => (
                        <div className="director-recommendation" key={`${recommendation.angle}-${index}`}>
                          <span>
                            {recommendation.language.toUpperCase()} · {recommendation.content_type} ·{" "}
                            {recommendation.funnel_stage}
                          </span>
                          <strong>{recommendation.angle}</strong>
                          <p>{recommendation.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="panel-copy">
                    {director.latest_run.status === "failed"
                      ? "The Director run failed. See the error above."
                      : "The queued Director is reviewing this tenant's business profile, Instagram evidence and learning patterns."}
                  </p>
                )}
              </div>
            ) : null}
          </article>

          <article className={`panel ${activeSection === "connections" ? "" : "dashboard-section-hidden"}`} id="connections">
            <p className="eyebrow">CONNECTIONS</p>
            <h2>Website, Instagram & Meta Ads</h2>
            <p className="panel-copy">
              Manage the data sources and Meta advertising connections for this workspace in one place.
            </p>

            <div className="connection-placeholder">
              <div>
                <strong>Website</strong>
                <p className="panel-copy">
                  {websiteSyncState?.configured
                    ? "Sync public website pages, useful images, and direct videos into AI SMM."
                    : "Add the website URL in Business & AI setup to enable website sync."}
                </p>
                {websiteSyncState?.website ? (
                  <a href={websiteSyncState.website} target="_blank" rel="noreferrer">
                    {websiteSyncState.website}
                  </a>
                ) : null}
              </div>

              <div className="connection-actions">
                <button
                  onClick={syncWebsite}
                  disabled={
                    !websiteSyncState?.configured ||
                    websiteSyncBusy ||
                    ["queued", "running"].includes(websiteSyncState?.last_status ?? "")
                  }
                >
                  {websiteSyncBusy || ["queued", "running"].includes(websiteSyncState?.last_status ?? "")
                    ? "Syncing website…"
                    : "Sync website now"}
                </button>
                {websiteSyncState?.configured ? (
                  <label className="media-ai-toggle enabled">
                    <input
                      type="checkbox"
                      checked={websiteSyncState.auto_sync}
                      disabled={agentSettingsBusy === "website-auto-sync"}
                      onChange={(event) => void setWebsiteAutoSync(event.target.checked)}
                    />
                    Auto sync
                  </label>
                ) : null}
              </div>
            </div>

            {websiteSyncState?.configured ? (
              <div className="instagram-sync">
                <div className="sync-meta">
                  <span>
                    Website media: <strong>{websiteSyncState.media_count}</strong>
                    {" · "}{websiteSyncState.image_count} images
                    {" · "}{websiteSyncState.video_count} videos
                  </span>
                  <span>
                    Knowledge: <strong>{websiteSyncState.knowledge_candidate_count}</strong> candidate(s)
                    {" · "}{websiteSyncState.verified_knowledge_count} verified
                  </span>
                  <span>
                    Last sync:{" "}
                    <strong>
                      {websiteSyncState.last_synced_at
                        ? new Date(websiteSyncState.last_synced_at).toLocaleString()
                        : "Not synced yet"}
                    </strong>
                  </span>
                  <span>
                    Auto refresh:{" "}
                    <select
                      value={websiteSyncState.sync_interval_hours}
                      disabled={
                        !websiteSyncState.auto_sync ||
                        agentSettingsBusy === "website-sync-interval"
                      }
                      onChange={(event) =>
                        void setWebsiteSyncInterval(
                          Number(event.target.value) as WebsiteSyncState["sync_interval_hours"],
                        )
                      }
                    >
                      {[3, 6, 12, 24, 48, 72, 168].map((hours) => (
                        <option value={hours} key={hours}>
                          {hours === 168 ? "Weekly" : `Every ${hours}h`}
                        </option>
                      ))}
                    </select>
                  </span>
                </div>

                {websiteSyncMessage ? <p className="sync-success">{websiteSyncMessage}</p> : null}
                {websiteSyncState.last_error ? (
                  <p className="inline-error">{websiteSyncState.last_error}</p>
                ) : null}

                <div className="autopilot-notice">
                  Website photos/videos go to Media Library and use the same AI media analysis as uploads.
                  Website text is imported as unverified knowledge candidates, so scraped claims are not trusted
                  until you verify them in Knowledge.
                </div>
              </div>
            ) : null}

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
                  {autopilotStatus?.capabilities.instagram?.insights_ready === false ? (
                    <button onClick={connectInstagram} disabled={connectingInstagram}>
                      {connectingInstagram ? "Connecting…" : "Reconnect permissions"}
                    </button>
                  ) : null}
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
                {autopilotStatus?.capabilities.instagram?.insights_ready === false ? (
                  <div className="autopilot-notice">
                    Instagram media sync is connected, but analytics permission is missing. Reconnect once to enable
                    performance insights and learning.
                  </div>
                ) : null}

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

            <div className="connections-meta-section" id="meta-ads">
              <div className="connections-meta-section-heading">
                <div>
                  <p className="eyebrow">PAID ADVERTISING</p>
                  <h3>Meta Ads</h3>
                </div>
                <span>Workspace-specific</span>
              </div>
              <MetaAdsConnectionPanel selectedSlug={selectedSlug} />
            </div>
          </article>
        </section>

        <section className={`manual-create-panel ${activeSection === "create" ? "" : "dashboard-section-hidden"}`} id="create">
          <div className="manual-create-heading">
            <div>
              <p className="eyebrow">MANUAL CREATE · AUTOPILOT QUALITY</p>
              <h2>Create Instagram content</h2>
              <p className="panel-copy">
                Choose the format and idea yourself. The same tenant-aware Creator, Critic, visual/video generator
                and quality gates used by Autopilot will build the final creative.
              </p>
            </div>
            <span className="manual-quality-badge">Same AI quality pipeline</span>
          </div>

          <div className="manual-create-layout">
            <div className="manual-create-form">
              <label>
                <span>Format</span>
                <select
                  value={manualContentType}
                  onChange={(event) => setManualContentType(event.target.value as ManualContentType)}
                  disabled={manualRunning}
                >
                  {MANUAL_CONTENT_FORMATS.map(([value, label]) => (
                    <option
                      value={value}
                      key={value}
                      disabled={value === "story_video" && !canVideoStory}
                    >
                      {label}{value === "story_video" && !canVideoStory ? " · upload analyzed video first" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <div className="manual-format-note">
                <strong>{MANUAL_CONTENT_FORMATS.find(([value]) => value === manualContentType)?.[1]}</strong>
                <span>{MANUAL_CONTENT_FORMATS.find(([value]) => value === manualContentType)?.[2]}</span>
                {manualContentType === "story_video" ? (
                  <small>
                    {canVideoStory
                      ? "Usable tenant video is available. AI will select and edit suitable source footage."
                      : "Upload a video in Media Library and wait for AI analysis before creating a Video Story."}
                  </small>
                ) : null}
              </div>

              <label className="manual-create-wide">
                <span>Topic / idea *</span>
                <textarea
                  value={manualTopic}
                  onChange={(event) => setManualTopic(event.target.value)}
                  placeholder="Example: Show our newest bouquet as an elegant gift idea without inventing a price or promotion."
                  maxLength={1000}
                  rows={4}
                  disabled={manualRunning}
                />
              </label>

              <label className="manual-create-wide">
                <span>Goal</span>
                <textarea
                  value={manualGoal}
                  onChange={(event) => setManualGoal(event.target.value)}
                  placeholder="Example: Increase replies and product interest."
                  maxLength={1000}
                  rows={2}
                  disabled={manualRunning}
                />
              </label>

              <label>
                <span>Language</span>
                <input
                  value={manualLanguage}
                  onChange={(event) => setManualLanguage(event.target.value)}
                  placeholder="en"
                  maxLength={16}
                  disabled={manualRunning}
                />
              </label>

              <label>
                <span>Funnel stage</span>
                <select
                  value={manualFunnelStage}
                  onChange={(event) => setManualFunnelStage(event.target.value)}
                  disabled={manualRunning}
                >
                  <option value="discovery">Discovery</option>
                  <option value="consideration">Consideration</option>
                  <option value="intent">Intent</option>
                  <option value="trust">Trust</option>
                  <option value="retention">Retention</option>
                </select>
              </label>

              {["photo", "carousel", "story"].includes(manualContentType) ? (
                <div className="story-ai-render-control manual-create-wide">
                  <label>
                    <input
                      type="checkbox"
                      checked={manualAllowAiImages}
                      onChange={(event) => {
                        setManualAllowAiImages(event.target.checked);
                        if (!event.target.checked) {
                          setManualAllowAiStoryImages(false);
                          setManualStoryVisualMode("ai_enhance");
                        }
                      }}
                      disabled={manualRunning}
                    />
                    <span>
                      <strong>Allow AI edit / generate images</strong>
                      <small>
                        Off uses only real Media Library images with local crop/resize. On still prefers real images first and uses AI only when a slide needs transformation or a unique source is unavailable.
                      </small>
                    </span>
                  </label>
                  <p>
                    {manualAllowAiImages
                      ? "Hybrid mode: real media first, AI image edits only when needed."
                      : "Real-media-only mode: no image-generation/edit API calls. A carousel fails safely if there are not enough unique relevant real images."}
                  </p>
                </div>
              ) : null}

              {manualAllowAiImages && ["photo", "carousel", "story"].includes(manualContentType) ? (
                <label className="manual-create-wide">
                  <span>Image generation model</span>
                  <select
                    value={manualImageProvider + "|" + manualImageModel}
                    onChange={(event) => {
                      const [provider, model] = event.target.value.split("|");
                      setManualImageProvider(provider as ImageGenerationProvider);
                      setManualImageModel(model);
                    }}
                    disabled={manualRunning}
                  >
                    <optgroup label="OpenAI">
                      {IMAGE_GENERATION_MODELS
                        .filter((option) => option.provider === "openai")
                        .map((option) => (
                          <option
                            key={option.provider + ":" + option.model}
                            value={option.provider + "|" + option.model}
                          >
                            {option.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Google AI Studio">
                      {IMAGE_GENERATION_MODELS
                        .filter((option) => option.provider === "gemini")
                        .map((option) => (
                          <option
                            key={option.provider + ":" + option.model}
                            value={option.provider + "|" + option.model}
                          >
                            {option.label}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                  <small>
                    Selected model is used for generated photos, carousel slides, Story source-image transformations, and AI Full Creative background generation.
                  </small>
                </label>
              ) : null}

              <label className="manual-create-wide">
                <span>Target audience · optional</span>
                <input
                  value={manualAudience}
                  onChange={(event) => setManualAudience(event.target.value)}
                  placeholder="Example: People choosing a thoughtful flower gift"
                  maxLength={500}
                  disabled={manualRunning}
                />
              </label>

              <label className="manual-create-wide">
                <span>CTA direction · optional</span>
                <input
                  value={manualCta}
                  onChange={(event) => setManualCta(event.target.value)}
                  placeholder="Example: Send us a message"
                  maxLength={400}
                  disabled={manualRunning}
                />
              </label>

              {manualContentType === "story" ? (
                <div className="story-ai-render-control manual-create-wide">
                  <label>
                    <input
                      type="checkbox"
                      checked={manualAllowAiImages && manualAllowAiStoryImages}
                      onChange={(event) => {
                        setManualAllowAiStoryImages(event.target.checked);
                        if (!event.target.checked) {
                          setManualStoryVisualMode("ai_enhance");
                        }
                      }}
                      disabled={manualRunning || !manualAllowAiImages}
                    />
                    <span>
                      <strong>Allow AI modify Story image</strong>
                      <small>
                        Off uses Smart real media: the selected real Media Library photo is kept unchanged, Story copy/layout is planned cheaply, placement is deterministic, and no image-model or Visual Critic call is used.
                      </small>
                    </span>
                  </label>

                  {manualAllowAiImages && manualAllowAiStoryImages ? (
                    <div className="story-overlay-options">
                      {([
                        ["ai_enhance", "AI Enhance"],
                        ["ai_full_creative", "AI Full Creative"],
                      ] as Array<[StoryVisualMode, string]>).map(([value, label]) => (
                        <button
                          type="button"
                          key={value}
                          className={manualStoryVisualMode === value ? "is-active" : ""}
                          onClick={() => setManualStoryVisualMode(value)}
                          disabled={manualRunning}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <p>
                    {!manualAllowAiImages || !manualAllowAiStoryImages
                      ? "Smart real media: zero Story image-generation/edit calls. The real source is cropped locally and the overlay is rendered locally."
                      : manualStoryVisualMode === "ai_full_creative"
                        ? "AI Full Creative: one final AI composition from the untouched real source, then at most one AI Visual Critic revision."
                        : "AI Enhance: keep a good real source untouched; use one AI image edit only when source size, orientation or image-analysis confidence says enhancement is needed."}
                  </p>
                </div>
              ) : null}

              {manualContentType === "story" ? (
                <div className="story-overlay-control manual-create-wide">
                  <div className="story-overlay-heading">
                    <div>
                      <span>Story overlay</span>
                      <strong>
                        {STORY_OVERLAY_MODES.find(([value]) => value === manualStoryOverlayMode)?.[1]}
                      </strong>
                    </div>
                    <small>
                      {STORY_OVERLAY_MODES.find(([value]) => value === manualStoryOverlayMode)?.[2]}
                    </small>
                  </div>
                  <div className="story-overlay-options">
                    {STORY_OVERLAY_MODES.map(([value, label]) => (
                      <button
                        type="button"
                        key={value}
                        className={manualStoryOverlayMode === value ? "is-active" : ""}
                        onClick={() => setManualStoryOverlayMode(value)}
                        disabled={manualRunning}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {manualStoryOverlayMode === "poll" ? (
                    <p>
                      Poll mode creates the visual card inside the Story image. It does not create a native Instagram poll sticker.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="manual-create-switches manual-create-wide">
                <label>
                  <input
                    type="checkbox"
                    checked={manualAutopilotLike}
                    onChange={(event) => {
                      setManualAutopilotLike(event.target.checked);
                      if (!event.target.checked) setManualUseDirector(false);
                    }}
                    disabled={manualRunning}
                  />
                  <span>
                    <strong>Generate like Autopilot</strong>
                    <small>Uses the same intelligence, fatigue avoidance and tenant context.</small>
                  </span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={manualUseDirector}
                    onChange={(event) => setManualUseDirector(event.target.checked)}
                    disabled={manualRunning || !manualAutopilotLike}
                  />
                  <span>
                    <strong>Use latest Director strategy</strong>
                    <small>Keep this manual request aligned with the latest strategic priorities.</small>
                  </span>
                </label>
              </div>

              <div className="manual-create-action manual-create-wide">
                <span>After generation</span>
                <div>
                  {([
                    ["draft", "Draft only"],
                    ["approval", "Send to approval"],
                    ["schedule", "Schedule"],
                  ] as const).map(([value, label]) => (
                    <button
                      type="button"
                      className={manualAction === value ? "is-active" : ""}
                      onClick={() => setManualAction(value)}
                      disabled={manualRunning}
                      key={value}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {manualAction === "schedule" ? (
                <label className="manual-create-wide">
                  <span>Schedule time · {details?.timezone || selected?.timezone}</span>
                  <input
                    type="datetime-local"
                    value={manualScheduledFor}
                    onChange={(event) => setManualScheduledFor(event.target.value)}
                    disabled={manualRunning}
                  />
                  <small>
                    In auto-publish mode the item can be auto-approved. Otherwise it is scheduled and waits for approval.
                  </small>
                </label>
              ) : null}

              <button
                className="manual-create-submit manual-create-wide"
                onClick={() => void createManualContent()}
                disabled={
                  manualBusy ||
                  manualRunning ||
                  !manualTopic.trim() ||
                  (manualContentType === "story_video" && !canVideoStory) ||
                  (manualAction === "schedule" && !manualScheduledFor) ||
                  director?.latest_run?.status !== "completed"
                }
              >
                {manualBusy || manualRunning
                  ? "Creating content…"
                  : `Create ${MANUAL_CONTENT_FORMATS.find(([value]) => value === manualContentType)?.[1] || "content"}`}
              </button>

              {director?.latest_run?.status !== "completed" ? (
                <p className="manual-create-warning">
                  Run the SMM Director successfully at least once before Manual Create so the standard tenant context is available.
                </p>
              ) : null}

              {manualMessage ? <p className="manual-create-message">{manualMessage}</p> : null}
            </div>

            <aside className="manual-create-history">
              <div className="manual-history-heading">
                <div>
                  <span>Recent manual creations</span>
                  <strong>{manualRuns.length}</strong>
                </div>
                <button onClick={() => void loadManualRuns()} disabled={!selectedSlug}>Refresh</button>
              </div>

              {manualRuns.length ? manualRuns.slice(0, 6).map((run) => (
                <article className="manual-run-card" key={run.id}>
                  <div className="manual-run-head">
                    <div>
                      <span>{run.content_type?.replaceAll("_", " ") || "content"} · {run.language?.toUpperCase()}</span>
                      <strong>{run.topic || run.draft?.headline || `Manual run #${run.id}`}</strong>
                    </div>
                    <em className={`manual-run-status manual-run-status-${run.status}`}>
                      {run.status}
                    </em>
                  </div>

                  {run.draft?.headline ? <p>{run.draft.headline}</p> : null}

                  {run.manual_content ? (
                    <div className="manual-run-result">
                      <span>Result <strong>{run.manual_content.status.replaceAll("_", " ")}</strong></span>
                      {run.content_type === "story" ? (
                        <>
                          <span>
                            Story visual <strong>
                              {(run.story_visual_mode || "smart_real_media").replaceAll("_", " ")}
                            </strong>
                          </span>
                          <span>
                            Overlay <strong>{run.manual_content.overlay_template?.replaceAll("_", " ") || run.story_overlay_mode || "auto"}</strong>
                          </span>
                        </>
                      ) : null}
                      <span>
                        Visual mode <strong>
                          {run.allow_ai_images
                            ? "Real media + AI when needed"
                            : "Real media only"}
                        </strong>
                      </span>
                      {run.allow_ai_images && run.image_generation_model ? (
                        <span>
                          Image model <strong>
                            {(run.image_generation_provider || "openai") + " · " + run.image_generation_model}
                          </strong>
                        </span>
                      ) : null}
                      {run.manual_content.approval_status ? (
                        <span>Approval <strong>{run.manual_content.approval_status}</strong></span>
                      ) : null}
                      {run.manual_content.planned_for ? (
                        <span>
                          Planned <strong>{new Date(run.manual_content.planned_for).toLocaleString()}</strong>
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  {run.error ? <p className="inline-error">{run.error}</p> : null}

                  {run.manual_content?.calendar_item_id ? (
                    <div className="manual-run-links">
                      <Link href="/dashboard/visuals">Visual</Link>
                      <Link href="/dashboard/approval">Approval</Link>
                      <Link href="/dashboard/calendar">Calendar</Link>
                      <Link href="/dashboard/publisher">Publisher</Link>
                    </div>
                  ) : null}
                </article>
              )) : (
                <div className="manual-create-empty">
                  <strong>No manual content yet</strong>
                  <p>Create your first manual Story, Reel, photo or carousel with the same AI quality gates as Autopilot.</p>
                </div>
              )}
            </aside>
          </div>
        </section>

        <section className={`content-draft-panel ${activeSection === "content" ? "" : "dashboard-section-hidden"}`} id="content">
          <div className="content-draft-heading">
            <div>
              <p className="eyebrow">CREATOR + CRITIC</p>
              <h2>Tenant draft library</h2>
              <p className="panel-copy">
                Choose how many drafts to create. Each selected strategy direction is generated, quality-reviewed,
                and revised once when needed. Nothing here can publish.
              </p>
            </div>
            <div className="draft-heading-actions">
              <span className="shadow-badge">Draft only · publishing locked</span>
              <label className="draft-count-control">
                <span>Drafts</span>
                <input
                  type="number"
                  min={1}
                  max={7}
                  step={1}
                  inputMode="numeric"
                  value={draftCount}
                  disabled={generatingDrafts}
                  onChange={(event) => {
                    const value = Number.parseInt(event.target.value, 10);
                    setDraftCount(Number.isFinite(value) ? Math.min(7, Math.max(1, value)) : 1);
                  }}
                />
              </label>
              <button
                className="draft-delete-all"
                onClick={deleteAllDrafts}
                disabled={
                  generatingDrafts ||
                  draftDeleteBusy !== null ||
                  !(draftState?.groups.length)
                }
              >
                {draftDeleteBusy === "all" ? "Removing…" : "Delete all drafts"}
              </button>
              <button
                className="director-run-button"
                onClick={generateDrafts}
                disabled={
                  generatingDrafts ||
                  !draftState?.creator_enabled ||
                  !draftState?.critic_enabled ||
                  director?.latest_run?.status !== "completed"
                }
              >
                {generatingDrafts ||
                ["queued", "running"].includes(draftState?.latest_generation_run?.status || "")
                  ? "Creator + Critic running…"
                  : "Generate Drafts"}
              </button>
            </div>
          </div>

          {draftState?.latest_generation_run ? (
            <div className="draft-run-summary">
              <span>
                Latest pipeline: <strong>{draftState.latest_generation_run.status}</strong>
              </span>
              {draftState.latest_generation_run.result ? (
                <>
                  <span>
                    Approved <strong>{draftState.latest_generation_run.result.approved ?? 0}</strong>
                  </span>
                  <span>
                    Needs revision <strong>{draftState.latest_generation_run.result.needs_revision ?? 0}</strong>
                  </span>
                  <span>
                    Rejected <strong>{draftState.latest_generation_run.result.rejected ?? 0}</strong>
                  </span>
                </>
              ) : null}
            </div>
          ) : null}

          {draftState?.latest_generation_run?.error ? (
            <p className="inline-error">{draftState.latest_generation_run.error}</p>
          ) : null}

          {draftCleanupMessage ? (
            <div className="draft-cleanup-message">{draftCleanupMessage}</div>
          ) : null}

          <div className="draft-grid">
            {(draftState?.groups ?? []).map((group) => {
              const draft = group.latest;
              if (!draft) return null;

              return (
                <article className="draft-card" key={group.draft_group_uuid}>
                  <div className="draft-card-head">
                    <div>
                      <span>
                        {draft.language.toUpperCase()} · {draft.content_type} · {draft.funnel_stage || "strategy"}
                      </span>
                      <h3>{draft.headline}</h3>
                    </div>
                    <div className="draft-card-actions">
                      <span className={`draft-status draft-status-${draft.status}`}>
                        {draft.status.replaceAll("_", " ")}
                      </span>
                      <button
                        className="draft-delete-button"
                        onClick={() => deleteDraftGroup(group.draft_group_uuid, draft.headline)}
                        disabled={draftDeleteBusy !== null || generatingDrafts}
                        aria-label={`Delete draft ${draft.headline}`}
                      >
                        {draftDeleteBusy === group.draft_group_uuid ? "Removing…" : "Delete"}
                      </button>
                    </div>
                  </div>

                  <p className="draft-hook">{draft.hook}</p>
                  <p className="draft-caption">{draft.caption}</p>

                  {draft.cta ? (
                    <div className="draft-field">
                      <span>CTA</span>
                      <p>{draft.cta}</p>
                    </div>
                  ) : null}

                  {draft.visual_brief ? (
                    <div className="draft-field">
                      <span>Visual brief</span>
                      <p>{draft.visual_brief}</p>
                    </div>
                  ) : null}

                  {draft.hashtags.length ? (
                    <div className="draft-hashtags">
                      {draft.hashtags.map((tag) => <span key={tag}>{tag}</span>)}
                    </div>
                  ) : null}

                  {draft.review ? (
                    <div className="critic-box">
                      <div className="critic-box-head">
                        <strong>Critic review</strong>
                        <span>{draft.review.score}/100</span>
                      </div>
                      <div className="critic-scores">
                        <span>Facts {draft.review.factual_safety_score}</span>
                        <span>Brand {draft.review.brand_fit_score}</span>
                        <span>Language {draft.review.language_quality_score}</span>
                        <span>Freshness {draft.review.repetition_safety_score}</span>
                      </div>
                      <p>{draft.review.rationale}</p>
                      {draft.review.issues.length ? (
                        <ul>
                          {draft.review.issues.slice(0, 4).map((issue) => <li key={issue}>{issue}</li>)}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}

                  <details className="version-history">
                    <summary>
                      Version history · {group.versions.length} version{group.versions.length === 1 ? "" : "s"}
                    </summary>
                    <div>
                      {group.versions.map((version) => (
                        <div className="version-row" key={version.id}>
                          <span>v{version.version}</span>
                          <strong>{version.status.replaceAll("_", " ")}</strong>
                          <small>{version.headline}</small>
                          {version.review ? <em>{version.review.score}/100</em> : null}
                        </div>
                      ))}
                    </div>
                  </details>
                </article>
              );
            })}

            {!draftState?.groups.length ? (
              <div className="empty-draft-state">
                <strong>No drafts yet</strong>
                <p>
                  Run the Shadow Director first, then Generate Drafts. Creator and Critic stay read-only.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className={`calendar-panel ${activeSection === "calendar" ? "" : "dashboard-section-hidden"}`} id="calendar">
          <div className="calendar-heading">
            <div>
              <p className="eyebrow">CONTENT CALENDAR</p>
              <h2>7-day evidence plan</h2>
              <p className="panel-copy">
                Critic-approved drafts are placed into suggested local-time slots using learned Instagram timing
                evidence when available and conservative baseline spacing otherwise.
              </p>
            </div>
            <div className="calendar-actions">
              <span className="shadow-badge">Suggested only · not scheduled on Instagram</span>
              <button
                className="director-run-button"
                onClick={planCalendar}
                disabled={
                  planningCalendar ||
                  !(draftState?.groups ?? []).some((group) => group.latest?.status === "approved")
                }
              >
                {planningCalendar ? "Planning…" : calendarState?.active_plan ? "Refresh Calendar" : "Plan Calendar"}
              </button>
            </div>
          </div>

          {calendarState?.active_plan ? (
            <>
              <div className="calendar-summary-grid">
                <div>
                  <span>Timezone</span>
                  <strong>{calendarState.active_plan.timezone}</strong>
                </div>
                <div>
                  <span>Director target</span>
                  <strong>{calendarState.active_plan.recommended_posts_per_week} / week</strong>
                </div>
                <div>
                  <span>Approved drafts placed</span>
                  <strong>{calendarState.active_plan.planned_items}</strong>
                </div>
                <div>
                  <span>Schedule confidence</span>
                  <strong className={`calendar-confidence calendar-confidence-${calendarState.active_plan.confidence}`}>
                    {calendarState.active_plan.confidence}
                  </strong>
                </div>
              </div>

              <p className="calendar-rationale">{calendarState.active_plan.rationale}</p>

              <div className="calendar-timeline">
                {calendarState.active_plan.items.map((item) => {
                  const visual = visualByCalendarItem.get(item.id);

                  return (
                  <article className="calendar-item" key={item.id}>
                    <div className="calendar-time">
                      <span>Slot {item.sequence}</span>
                      <strong>{item.planned_for_local || "Time unavailable"}</strong>
                      <small>{calendarState.active_plan?.timezone}</small>
                      {visual ? (
                        <img
                          className="calendar-visual-thumb"
                          src={`${API_BASE_URL}${visual.file_url}`}
                          alt={visual.draft?.headline || "Generated visual draft"}
                        />
                      ) : null}
                    </div>

                    <div className="calendar-item-body">
                      <div className="calendar-item-meta">
                        <span className={`slot-source slot-source-${item.slot_source}`}>
                          {item.slot_source === "learned" ? "Learned timing" : "Baseline timing"}
                        </span>
                        <span>{item.slot_confidence} confidence</span>
                        {item.draft ? (
                          <>
                            <span>{item.draft.language.toUpperCase()}</span>
                            <span>{item.draft.content_type}</span>
                            {item.draft.review_score != null ? <span>Critic {item.draft.review_score}/100</span> : null}
                          </>
                        ) : null}
                      </div>

                      {item.draft ? (
                        <>
                          <h3>{item.draft.headline}</h3>
                          {item.draft.hook ? <p className="calendar-hook">{item.draft.hook}</p> : null}
                          <div className="calendar-draft-link">
                            <span>Draft v{item.draft.version}</span>
                            <span>{item.draft.content_pillar || item.draft.funnel_stage || "strategy direction"}</span>
                          </div>
                        </>
                      ) : (
                        <p className="panel-copy">Draft unavailable.</p>
                      )}

                      <p className="calendar-slot-rationale">{item.rationale}</p>
                    </div>
                  </article>
                  );
                })}
              </div>

              {calendarState.recent_plans.length > 1 ? (
                <details className="calendar-history">
                  <summary>Plan history · {calendarState.recent_plans.length} recent versions</summary>
                  <div>
                    {calendarState.recent_plans.map((plan) => (
                      <div className="calendar-history-row" key={plan.id}>
                        <span>#{plan.id}</span>
                        <strong>{plan.status}</strong>
                        <span>{plan.starts_on} → {plan.ends_on}</span>
                        <span>{plan.planned_items} items</span>
                        <span>{plan.confidence} confidence</span>
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
            </>
          ) : (
            <div className="empty-calendar-state">
              <strong>No calendar plan yet</strong>
              <p>
                Generate Critic-approved drafts first, then plan the next seven days. The calendar remains
                recommendation-only until publishing is explicitly enabled in a later milestone.
              </p>
            </div>
          )}
        </section>

        <section className={`visual-panel ${activeSection === "visuals" ? "" : "dashboard-section-hidden"}`} id="visuals">
          <div className="visual-heading">
            <div>
              <p className="eyebrow">VISUAL CREATOR + VISUAL CRITIC</p>
              <h2>Private asset library</h2>
              <p className="panel-copy">
                Generate a real tenant-private primary visual for each approved calendar draft, then review the
                exact generated image for factual safety, composition, brand fit, Instagram fit and accidental text.
              </p>
            </div>
            <div className="visual-actions">
              <span className="shadow-badge">Private draft assets · publishing locked</span>
              <button
                className="director-run-button"
                onClick={generateVisuals}
                disabled={
                  generatingVisuals ||
                  !visualState?.enabled ||
                  !calendarState?.active_plan
                }
              >
                {generatingVisuals ||
                ["queued", "running"].includes(visualState?.latest_generation_run?.status || "")
                  ? "Generating + reviewing…"
                  : "Generate Visuals"}
              </button>
            </div>
          </div>

          <div className="visual-model-strip">
            <span>
              Image model <strong>{visualState?.image_model || "Not loaded"}</strong>
            </span>
            <span>
              Quality <strong>{visualState?.quality || "—"}</strong>
            </span>
            <span>
              Mode <strong>private / draft only</strong>
            </span>
          </div>

          {visualState?.latest_generation_run ? (
            <div className="draft-run-summary">
              <span>
                Latest visual pipeline: <strong>{visualState.latest_generation_run.status}</strong>
              </span>
              {visualState.latest_generation_run.result ? (
                <>
                  <span>
                    Approved <strong>{visualState.latest_generation_run.result.approved ?? 0}</strong>
                  </span>
                  <span>
                    Needs revision <strong>{visualState.latest_generation_run.result.needs_revision ?? 0}</strong>
                  </span>
                  <span>
                    Rejected <strong>{visualState.latest_generation_run.result.rejected ?? 0}</strong>
                  </span>
                </>
              ) : null}
            </div>
          ) : null}

          {visualState?.latest_generation_run?.error ? (
            <p className="inline-error">{visualState.latest_generation_run.error}</p>
          ) : null}

          <div className="visual-grid">
            {(visualState?.groups ?? []).map((group) => {
              const asset = group.latest;
              if (!asset) return null;

              return (
                <article className="visual-card" key={group.asset_group_uuid}>
                  <div className="visual-preview-wrap">
                    <img
                      className="visual-preview"
                      src={`${API_BASE_URL}${asset.file_url}`}
                      alt={asset.draft?.headline || "Generated visual draft"}
                    />
                    <span className={`visual-status visual-status-${asset.status}`}>
                      {asset.status.replaceAll("_", " ")}
                    </span>
                    {asset.origin === "source_media" ? (
                      <span className="visual-origin-badge">REAL MEDIA</span>
                    ) : null}
                  </div>

                  <div className="visual-card-body">
                    <span className="visual-purpose">
                      {asset.purpose.replaceAll("_", " ")} · v{asset.version}
                    </span>
                    <h3>{asset.draft?.headline || "Visual asset"}</h3>
                    <p className="panel-copy">
                      {asset.width && asset.height ? `${asset.width}×${asset.height}` : "Image"} ·{" "}
                      {asset.draft?.language?.toUpperCase() || "—"} · {asset.draft?.content_type || "image"}
                    </p>

                    {asset.origin === "source_media" ? (
                      <div className="visual-source-note">
                        <strong>Selected from Media Library</strong>
                        <span>
                          Source #{asset.source_media_asset_id ?? "—"}
                          {asset.source_selection_confidence
                            ? ` · ${asset.source_selection_confidence} confidence`
                            : ""}
                        </span>
                        {asset.source_selection_rationale ? (
                          <p>{asset.source_selection_rationale}</p>
                        ) : null}
                      </div>
                    ) : null}

                    {asset.review ? (
                      <div className="visual-review">
                        <div className="critic-box-head">
                          <strong>Visual Critic</strong>
                          <span>{asset.review.score}/100</span>
                        </div>
                        <div className="critic-scores">
                          <span>Brief {asset.review.brief_alignment_score}</span>
                          <span>Facts {asset.review.factual_visual_safety_score}</span>
                          <span>Brand {asset.review.brand_fit_score}</span>
                          <span>Instagram {asset.review.platform_fit_score}</span>
                          <span>Text {asset.review.text_safety_score}</span>
                        </div>
                        <p>{asset.review.rationale}</p>
                        {asset.review.issues.length ? (
                          <ul>
                            {asset.review.issues.slice(0, 4).map((issue) => <li key={issue}>{issue}</li>)}
                          </ul>
                        ) : null}
                      </div>
                    ) : null}

                    <details className="version-history">
                      <summary>
                        Visual history · {group.versions.length} version{group.versions.length === 1 ? "" : "s"}
                      </summary>
                      <div>
                        {group.versions.map((version) => (
                          <div className="version-row" key={version.id}>
                            <span>v{version.version}</span>
                            <strong>{version.status.replaceAll("_", " ")}</strong>
                            <small>{version.purpose.replaceAll("_", " ")}</small>
                            {version.review ? <em>{version.review.score}/100</em> : null}
                          </div>
                        ))}
                      </div>
                    </details>
                  </div>
                </article>
              );
            })}

            {!visualState?.groups.length ? (
              <div className="empty-visual-state">
                <strong>No generated visual assets yet</strong>
                <p>
                  Plan the calendar, then Generate Visuals. Photo drafts receive a feed image; carousel and Reel
                  drafts receive a primary cover/key visual in this milestone. Full multi-slide and video assembly
                  stays separate from publishing.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className={`approval-panel ${activeSection === "approval" ? "" : "dashboard-section-hidden"}`} id="approval">
          <div className="approval-heading">
            <div>
              <p className="eyebrow">HUMAN APPROVAL GATE</p>
              <h2>Ready-to-publish queue</h2>
              <p className="panel-copy">
                Approving locks the exact text draft version and exact Visual-Critic-approved asset version.
                Later AI revisions cannot silently replace what you approved.
              </p>
            </div>
            <span className="publisher-lock-badge">
              {publisherState?.publishing_active
                ? "Publisher armed · scheduled photo publishing"
                : "Publisher gated · no Instagram publishing"}
            </span>
          </div>

          <div className="approval-stats">
            <div><span>Total</span><strong>{approvalState?.stats.total ?? 0}</strong></div>
            <div><span>Pending</span><strong>{approvalState?.stats.pending ?? 0}</strong></div>
            <div><span>Ready to publish</span><strong>{approvalState?.stats.ready_to_publish ?? 0}</strong></div>
            <div><span>Changes requested</span><strong>{approvalState?.stats.changes_requested ?? 0}</strong></div>
            <div><span>Rejected</span><strong>{approvalState?.stats.rejected ?? 0}</strong></div>
          </div>

          <div className="approval-list">
            {(approvalState?.items ?? []).map((item) => (
              <article className="approval-card" key={item.id}>
                <div className="approval-card-header">
                  <div>
                    <span>Slot {item.sequence} · {item.planned_for_local || "time unavailable"}</span>
                    <h3>{item.draft?.headline || "Calendar item"}</h3>
                  </div>
                  <span className={`approval-status approval-status-${item.approval_status}`}>
                    {item.ready_to_publish
                      ? "ready to publish"
                      : item.approval_status.replaceAll("_", " ")}
                  </span>
                </div>

                <div className="approval-content-grid">
                  <div className="approval-copy">
                    <div className="approval-meta">
                      {item.draft ? (
                        <>
                          <span>Text v{item.draft.version}</span>
                          <span>{item.draft.language.toUpperCase()}</span>
                          <span>{item.draft.content_type}</span>
                          {item.draft.review_score != null ? <span>Critic {item.draft.review_score}/100</span> : null}
                        </>
                      ) : null}
                    </div>

                    {item.draft?.hook ? <p className="approval-hook">{item.draft.hook}</p> : null}
                    {item.draft?.caption ? <p className="approval-caption">{item.draft.caption}</p> : null}
                    {item.draft?.cta ? (
                      <div className="approval-cta"><span>CTA</span><p>{item.draft.cta}</p></div>
                    ) : null}
                  </div>

                  <div className="approval-visual">
                    {item.recommended_visual ? (
                      (() => {
                        const carouselVisuals = item.draft?.content_type === "carousel"
                          ? item.approved_visuals
                              .filter((visual) =>
                                visual.purpose === "carousel_cover" ||
                                visual.purpose === "carousel_slide"
                              )
                              .sort((a, b) =>
                                (a.slide_index ?? Number.MAX_SAFE_INTEGER) -
                                (b.slide_index ?? Number.MAX_SAFE_INTEGER)
                              )
                              .slice(0, 4)
                          : [];
                        const selectedVisual = carouselVisuals.find(
                          (visual) => visual.id === approvalPreviewVisualIds[item.id],
                        ) ?? item.recommended_visual;

                        return (
                          <>
                            <div className="approval-visual-main">
                              <img
                                src={`${API_BASE_URL}${selectedVisual.file_url}`}
                                alt={
                                  selectedVisual.slide_index
                                    ? `Carousel slide ${selectedVisual.slide_index}`
                                    : item.draft?.headline || "Approved visual candidate"
                                }
                              />
                              {carouselVisuals.length === 4 ? (
                                <span className="approval-carousel-badge">Carousel · 4 slides</span>
                              ) : null}
                            </div>

                            {carouselVisuals.length ? (
                              <div className="approval-carousel-thumbs" aria-label="Carousel slides">
                                {carouselVisuals.map((visual, index) => {
                                  const slideNumber = visual.slide_index ?? index + 1;
                                  const isActive = selectedVisual.id === visual.id;

                                  return (
                                    <button
                                      type="button"
                                      className={`approval-carousel-thumb ${isActive ? "is-active" : ""}`}
                                      onClick={() =>
                                        setApprovalPreviewVisualIds((current) => ({
                                          ...current,
                                          [item.id]: visual.id,
                                        }))
                                      }
                                      aria-label={`Preview carousel slide ${slideNumber}`}
                                      aria-pressed={isActive}
                                      key={visual.id}
                                    >
                                      <img
                                        src={`${API_BASE_URL}${visual.file_url}`}
                                        alt=""
                                      />
                                      <span>{slideNumber}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : null}

                            <div className="approval-meta">
                              <span>
                                {selectedVisual.slide_index
                                  ? `Slide ${selectedVisual.slide_index} · `
                                  : ""}
                                Visual v{selectedVisual.version}
                              </span>
                              {selectedVisual.review_score != null
                                ? <span>Visual Critic {selectedVisual.review_score}/100</span>
                                : null}
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <div className="approval-missing-visual">
                        No Visual-Critic-approved asset yet.
                      </div>
                    )}
                  </div>
                </div>

                {item.ready_to_publish ? (
                  <div className="locked-approval">
                    <strong>Exact versions locked</strong>
                    <span>
                      Text v{item.locked_draft?.version ?? "—"} · Visual v{item.locked_visual?.version ?? "—"}
                    </span>
                    <span>
                      Approved by {item.approved_by?.name || "user"}
                      {item.approved_at ? ` · ${new Date(item.approved_at).toLocaleString()}` : ""}
                    </span>
                  </div>
                ) : null}

                {item.revision && ["changes_requested", "pending"].includes(item.approval_status) ? (
                  <div className={`approval-revision-state revision-${item.revision.status}`}>
                    <div>
                      <strong>{approvalRevisionLabel(item.revision.status)}</strong>
                      <span>
                        {item.revision.message || "AI agents are processing the requested changes."}
                      </span>
                    </div>
                    <div className="approval-revision-meta">
                      {item.revision.scope ? (
                        <span>Scope · {item.revision.scope}</span>
                      ) : null}
                      {item.revision.revised_draft_version != null ? (
                        <span>Text v{item.revision.revised_draft_version}</span>
                      ) : null}
                    </div>
                    {item.revision.error ? <p>{item.revision.error}</p> : null}
                  </div>
                ) : null}

                <textarea
                  className="approval-comment"
                  value={approvalComments[item.id] ?? ""}
                  onChange={(event) =>
                    setApprovalComments((current) => ({
                      ...current,
                      [item.id]: event.target.value,
                    }))
                  }
                  maxLength={2000}
                  placeholder={
                    item.approval_status === "approved"
                      ? "Optional note, or add a reason before requesting changes/rejecting…"
                      : "Approval note; required for Request changes or Reject…"
                  }
                />

                <div className="approval-actions">
                  <button
                    className="approval-approve"
                    onClick={() => approvalAction(item.id, "approve")}
                    disabled={
                      approvalBusyItem === item.id ||
                      approvalRevisionIsActive(item.revision?.status) ||
                      !item.draft ||
                      item.draft.status !== "approved" ||
                      !item.recommended_visual ||
                      item.recommended_visual.status !== "approved"
                    }
                  >
                    {approvalBusyItem === item.id ? "Saving…" : "Approve exact versions"}
                  </button>
                  <button
                    onClick={() => approvalAction(item.id, "request-changes")}
                    disabled={
                      approvalBusyItem === item.id ||
                      approvalRevisionIsActive(item.revision?.status)
                    }
                  >
                    {approvalRevisionIsActive(item.revision?.status)
                      ? "Agents revising…"
                      : "Request changes"}
                  </button>
                  <button
                    className="approval-reject"
                    onClick={() => approvalAction(item.id, "reject")}
                    disabled={
                      approvalBusyItem === item.id ||
                      approvalRevisionIsActive(item.revision?.status)
                    }
                  >
                    Reject
                  </button>
                </div>

                {item.history.length ? (
                  <details className="approval-history">
                    <summary>Approval history · {item.history.length} event{item.history.length === 1 ? "" : "s"}</summary>
                    <div>
                      {item.history.map((event) => (
                        <div className="approval-history-row" key={event.id}>
                          <div>
                            <strong>{event.action.replaceAll("_", " ")}</strong>
                            <span>{event.user?.name || "User"}</span>
                            <span>{event.created_at ? new Date(event.created_at).toLocaleString() : ""}</span>
                          </div>
                          {event.comment ? <p>{event.comment}</p> : null}
                          {event.locked_draft_id && event.locked_visual_asset_id ? (
                            <small>
                              Locked draft #{event.locked_draft_id} · visual #{event.locked_visual_asset_id}
                            </small>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </article>
            ))}

            {!approvalState?.items.length ? (
              <div className="empty-approval-state">
                <strong>Nothing to approve yet</strong>
                <p>
                  Complete the Director → Drafts → Calendar → Visuals flow first. Only approved text + approved
                  visual combinations can pass this human gate.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className={`publisher-panel ${activeSection === "publisher" ? "" : "dashboard-section-hidden"}`} id="publisher">
          <div className="publisher-heading">
            <div>
              <p className="eyebrow">INSTAGRAM PUBLISHER</p>
              <h2>Scheduled execution control</h2>
              <p className="panel-copy">
                Human-approved photo posts can publish only at their calendar time and only when both publishing
                switches are ON. Carousel and Reel covers remain blocked until their full media payloads exist.
              </p>
            </div>
            <span className={`publisher-state-badge ${publisherState?.publishing_active ? "publisher-state-live" : ""}`}>
              {publisherState?.publishing_active ? "ARMED" : "SAFE / OFF"}
            </span>
          </div>

          <div className="publisher-gates">
            <div>
              <span>Global kill switch</span>
              <strong>{publisherState?.global_enabled ? "ON" : "OFF"}</strong>
              <small>Server-controlled SOCIAL_PUBLISH_ENABLED</small>
            </div>
            <div>
              <span>Tenant publishing</span>
              <strong>{publisherState?.tenant_enabled ? "ON" : "OFF"}</strong>
              <button
                className={publisherState?.tenant_enabled ? "publisher-disable" : "publisher-enable"}
                onClick={() => setTenantPublishing(!publisherState?.tenant_enabled)}
                disabled={publisherBusy}
              >
                {publisherBusy
                  ? "Saving…"
                  : publisherState?.tenant_enabled
                    ? "Disarm tenant"
                    : "Arm tenant"}
              </button>
            </div>
            <div>
              <span>Instagram</span>
              <strong>{publisherState?.instagram_connected ? "CONNECTED" : "NOT CONNECTED"}</strong>
              <small>
                {publisherState?.instagram_username ? `@${publisherState.instagram_username}` : "—"}
              </small>
            </div>
            <div>
              <span>Publish permission</span>
              <strong>{publisherState?.publish_scope_granted ? "GRANTED" : "MISSING"}</strong>
              <small>instagram_business_content_publish</small>
            </div>
          </div>

          {!publisherState?.global_enabled ? (
            <div className="publisher-warning">
              <strong>Global kill switch is OFF.</strong>
              <span>
                Arming this tenant alone will not publish anything. The server-wide switch must also be explicitly enabled.
              </span>
            </div>
          ) : null}

          <div className="publisher-counts">
            <span>Ready photos <strong>{publisherState?.photo_ready ?? 0}</strong></span>
            <span>Ready Stories <strong>{publisherState?.story_ready ?? 0}</strong></span>
            <span>Image Stories <strong>{publisherState?.story_image_ready ?? 0}</strong></span>
            <span>Video Stories <strong>{publisherState?.story_video_ready ?? 0}</strong></span>
            <span>Due now <strong>{publisherState?.due_now ?? 0}</strong></span>
            <span>Unsupported ready items <strong>{publisherState?.unsupported_ready ?? 0}</strong></span>
            <span>Supported now <strong>{publisherState?.supported_content_types.join(", ") || "photo"}</strong></span>
          </div>

          <div className="publication-list">
            {(publisherState?.publications ?? []).map((publication) => (
              <article className="publication-row" key={publication.id}>
                <div className="publication-main">
                  <div>
                    <span>Publication #{publication.id}</span>
                    <h3>{publication.draft?.headline || "Instagram content"}</h3>
                  </div>
                  <span className={`publication-status publication-status-${publication.status}`}>
                    {publication.status.replaceAll("_", " ")}
                  </span>
                </div>

                <div className="publication-meta">
                  <span>Scheduled {publication.scheduled_for ? new Date(publication.scheduled_for).toLocaleString() : "—"}</span>
                  <span>Text v{publication.draft?.version ?? "—"}</span>
                  <span>Visual v{publication.visual?.version ?? "—"}</span>
                  <span>Attempts {publication.attempt_count}</span>
                </div>

                {publication.last_error ? (
                  <p className="publication-error">{publication.last_error}</p>
                ) : null}

                {publication.status === "published" ? (
                  <div className="publication-success">
                    <strong>Published</strong>
                    <span>
                      {publication.published_at
                        ? new Date(publication.published_at).toLocaleString()
                        : ""}
                    </span>
                    {publication.permalink ? (
                      <a href={publication.permalink} target="_blank" rel="noreferrer">
                        Open on Instagram
                      </a>
                    ) : null}
                  </div>
                ) : null}

                {["failed", "retry_scheduled", "reconcile_required", "reconcile_manual"].includes(publication.status) ? (
                  <button
                    className="publisher-retry"
                    onClick={() => retryPublication(publication.id)}
                    disabled={publisherRetryId === publication.id}
                  >
                    {publisherRetryId === publication.id ? "Retrying…" : "Retry safely"}
                  </button>
                ) : null}
              </article>
            ))}

            {!publisherState?.publications.length ? (
              <div className="empty-publisher-state">
                <strong>No publication attempts yet</strong>
                <p>
                  Once approved Instagram content reaches its scheduled time and both switches are enabled, the scheduler
                  creates one idempotent publication and sends it through the correct Instagram container flow.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <SalesAttributionPanel
          selectedSlug={selectedSlug}
          active={activeSection === "orders"}
        />

        <section className={`conversation-panel ${activeSection === "inbox" ? "" : "dashboard-section-hidden"}`} id="inbox">
          <div className="conversation-heading">
            <div>
              <p className="eyebrow">COMMENTS + DMS</p>
              <h2>Conversation intelligence inbox</h2>
              <p className="panel-copy">
                Signed Instagram webhooks are routed to this tenant, classified without sender identity,
                and turned into human-review reply drafts plus privacy-safe marketing signals.
              </p>
            </div>
            <span className="conversation-safety-badge">Auto reply OFF</span>
          </div>

          <div className="conversation-switches">
            <div>
              <span>Conversation intelligence</span>
              <strong>{conversationState?.enabled ? "ON" : "OFF"}</strong>
              <button
                onClick={() =>
                  setConversationSetting(
                    "conversation_intelligence_enabled",
                    !conversationState?.enabled,
                  )
                }
                disabled={conversationBusy}
              >
                {conversationState?.enabled ? "Disable" : "Enable"}
              </button>
            </div>
            <div>
              <span>Instagram sales pipeline</span>
              <strong>{conversationState?.instagram_sales_pipeline_enabled ? "ON" : "OFF"}</strong>
              <button
                onClick={() =>
                  setConversationSetting(
                    "instagram_sales_pipeline_enabled",
                    !conversationState?.instagram_sales_pipeline_enabled,
                  )
                }
                disabled={conversationBusy || !conversationState?.enabled}
              >
                {conversationState?.instagram_sales_pipeline_enabled
                  ? "Disable pipeline"
                  : "Enable pipeline"}
              </button>
              <small>Automatic Lead → Order stages. Manual Sales & Orders stays available.</small>
            </div>
            <div>
              <span>Reply drafts</span>
              <strong>{conversationState?.reply_drafts_enabled ? "ON" : "OFF"}</strong>
              <button
                onClick={() =>
                  setConversationSetting(
                    "reply_drafts_enabled",
                    !conversationState?.reply_drafts_enabled,
                  )
                }
                disabled={conversationBusy || !conversationState?.enabled}
              >
                {conversationState?.reply_drafts_enabled ? "Disable drafts" : "Enable drafts"}
              </button>
            </div>
            <div>
              <span>Human reply sending</span>
              <strong>{conversationState?.reply_sending.tenant_enabled ? "ON" : "OFF"}</strong>
              <button
                onClick={() =>
                  setConversationSetting(
                    "reply_sending_enabled",
                    !conversationState?.reply_sending.tenant_enabled,
                  )
                }
                disabled={conversationBusy || !conversationState?.reply_sending.global_enabled}
              >
                {conversationState?.reply_sending.tenant_enabled ? "Disable send" : "Enable send"}
              </button>
              <small>
                Global gate {conversationState?.reply_sending.global_enabled ? "ON" : "OFF"}
              </small>
            </div>
            <div>
              <span>Comments scope</span>
              <strong>{conversationState?.webhook.comments_scope ? "GRANTED" : "MISSING"}</strong>
              <small>instagram_business_manage_comments</small>
            </div>
            <div>
              <span>DM scope</span>
              <strong>{conversationState?.webhook.messages_scope ? "GRANTED" : "MISSING"}</strong>
              <small>instagram_business_manage_messages</small>
            </div>
          </div>

          <div className="webhook-setup">
            <div>
              <span>Webhook callback</span>
              <code>{conversationState?.webhook.callback_url || "Not loaded"}</code>
            </div>
            <button onClick={copyWebhookUrl} disabled={!conversationState?.webhook.callback_url}>
              Copy callback
            </button>
            <span className={conversationState?.webhook.verify_token_configured ? "webhook-ok" : "webhook-missing"}>
              Verify token {conversationState?.webhook.verify_token_configured ? "configured" : "missing"}
            </span>
            <span className={conversationState?.webhook.signature_secret_configured ? "webhook-ok" : "webhook-missing"}>
              Signature secret {conversationState?.webhook.signature_secret_configured ? "configured" : "missing"}
            </span>
          </div>

          <div className="inbox-diagnostics">
            <div>
              <span>Meta subscription</span>
              <strong>
                {conversationState?.webhook.subscribed_fields?.length
                  ? conversationState.webhook.subscribed_fields.join(" + ")
                  : "Not confirmed"}
              </strong>
              <small>
                {conversationState?.webhook.subscription_checked_at
                  ? `Checked ${new Date(conversationState.webhook.subscription_checked_at).toLocaleString()}`
                  : "No subscription check stored yet"}
              </small>
            </div>
            <div>
              <span>Last webhook delivery</span>
              <strong>
                {conversationState?.webhook.last_webhook_at
                  ? new Date(conversationState.webhook.last_webhook_at).toLocaleString()
                  : "No real delivery yet"}
              </strong>
              <small>Updated when Meta reaches this tenant webhook.</small>
            </div>
            <div>
              <span>Last reconciliation</span>
              <strong>
                {conversationState?.webhook.last_reconciled_at
                  ? new Date(conversationState.webhook.last_reconciled_at).toLocaleString()
                  : "Not run yet"}
              </strong>
              <small>Automatic recovery runs every 10 minutes.</small>
            </div>
            <div>
              <span>Recovery result</span>
              <strong>
                {conversationState?.webhook.reconcile_stats
                  ? `${conversationState.webhook.reconcile_stats.created} recovered · ${conversationState.webhook.reconcile_stats.duplicates} duplicates`
                  : "No result yet"}
              </strong>
              <small>
                {conversationState?.webhook.reconcile_stats
                  ? `${conversationState.webhook.reconcile_stats.comments_fetched} comments · ${conversationState.webhook.reconcile_stats.dms_fetched} DMs`
                  : "Webhook remains the primary ingestion path."}
              </small>
            </div>
          </div>

          {conversationState?.webhook.reconcile_error ? (
            <div className="diagnostic-warning">
              Conversation recovery warning: {conversationState.webhook.reconcile_error}
            </div>
          ) : null}

          <div className="conversation-stats">
            <div><span>Signals</span><strong>{conversationState?.stats.signals ?? 0}</strong></div>
            <div><span>Comments</span><strong>{conversationState?.stats.comments ?? 0}</strong></div>
            <div><span>DMs</span><strong>{conversationState?.stats.dms ?? 0}</strong></div>
            <div><span>Questions</span><strong>{conversationState?.stats.questions ?? 0}</strong></div>
            <div><span>Ready to contact</span><strong>{conversationState?.stats.ready_to_contact ?? 0}</strong></div>
          </div>

          <div className="instagram-sales-pipeline">
            <div className="instagram-sales-pipeline-head">
              <div>
                <span>Instagram sales pipeline</span>
                <strong>Automatic Lead → Order tracking</strong>
                <small>
                  Native Instagram labels are preferred when Meta exposes them; otherwise AI classifies the conversation.
                  Manual orders remain authoritative.
                </small>
              </div>
              <span className={conversationState?.sales_pipeline.enabled ? "sales-pipeline-on" : "sales-pipeline-off"}>
                {conversationState?.sales_pipeline.enabled ? "ACTIVE" : "OFF"}
              </span>
            </div>

            <div className="instagram-sales-pipeline-kpis">
              <div><span>Leads</span><strong>{conversationState?.sales_pipeline.stats.leads ?? 0}</strong></div>
              <div><span>High intent</span><strong>{conversationState?.sales_pipeline.stats.high_intent ?? 0}</strong></div>
              <div><span>Order candidates</span><strong>{conversationState?.sales_pipeline.stats.order_candidates ?? 0}</strong></div>
              <div><span>Order placed</span><strong>{conversationState?.sales_pipeline.stats.order_placed ?? 0}</strong></div>
              <div><span>Lead → Order</span><strong>{conversationState?.sales_pipeline.stats.lead_to_order_percent ?? 0}%</strong></div>
            </div>

            {(conversationState?.sales_pipeline.conversations.length ?? 0) > 0 ? (
              <div className="instagram-sales-conversations">
                {conversationState?.sales_pipeline.conversations.slice(0, 12).map((conversation) => (
                  <div className="instagram-sales-conversation" key={conversation.id}>
                    <div className="instagram-sales-conversation-main">
                      <div>
                        <strong>
                          {conversation.last_event?.sender_username
                            ? `@${conversation.last_event.sender_username}`
                            : `Conversation #${conversation.id}`}
                        </strong>
                        <span>
                          {conversation.event_count} message signal{conversation.event_count === 1 ? "" : "s"}
                          {conversation.last_activity_at
                            ? ` · ${new Date(conversation.last_activity_at).toLocaleString()}`
                            : ""}
                        </span>
                      </div>
                      <span className={`sales-stage-badge sales-stage-${conversation.status}`}>
                        {conversation.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <div className="instagram-sales-conversation-meta">
                      <span>
                        Source: {conversation.status_source === "instagram_native"
                          ? "Instagram"
                          : conversation.status_source === "manual_order"
                            ? "Manual order"
                            : "AI"}
                      </span>
                      <span>{conversation.confidence} confidence</span>
                      {conversation.social_sales_order_id ? (
                        <span>Linked order #{conversation.social_sales_order_id}</span>
                      ) : null}
                      {conversation.detected_order_amount !== null ? (
                        <span>
                          Detected {conversation.detected_order_amount.toLocaleString()}{" "}
                          {conversation.detected_order_currency || ""}
                        </span>
                      ) : null}
                    </div>

                    {conversation.evidence_summary ? (
                      <p>{conversation.evidence_summary}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="instagram-sales-pipeline-empty">
                <strong>Waiting for Instagram conversation data</strong>
                <p>
                  The messages subscription is configured, but no DM/history has reached this tenant yet.
                  New webhooks and historical reconciliation will populate this automatically when Meta returns conversations.
                </p>
              </div>
            )}
          </div>

          {(conversationState?.top_intents.length ?? 0) > 0 ? (
            <div className="conversation-insights">
              <div>
                <span>Top audience needs</span>
                <div className="intent-chips">
                  {conversationState?.top_intents.map((intent) => (
                    <span key={intent.intent}>
                      {intent.intent.replaceAll("_", " ")} · {intent.count} · {intent.confidence}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <span>Recurring questions</span>
                <div className="question-list">
                  {conversationState?.top_questions.slice(0, 6).map((question, index) => (
                    <p key={`${question.question}-${index}`}>
                      <strong>{question.count}×</strong> {question.question || "General question"}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          <div className="inbox-list">
            {(conversationState?.recent_events ?? []).map((event) => (
              <article className="inbox-card" key={event.id}>
                <div className="inbox-card-head">
                  <div>
                    <span>
                      {event.source_kind === "dm" ? "Direct message" : "Comment"}
                      {event.sender_username ? ` · @${event.sender_username}` : ""}
                    </span>
                    <small>
                      {event.received_at ? new Date(event.received_at).toLocaleString() : ""}
                    </small>
                  </div>
                  <span className={`inbox-processing inbox-processing-${event.processing_status}`}>
                    {event.processing_status.replaceAll("_", " ")}
                  </span>
                </div>

                <p className="inbox-message">
                  {event.body || (event.message_type === "attachment" ? "Attachment / shared media" : "No text")}
                </p>

                {event.signal ? (
                  <div className="inbox-signal">
                    <span>{event.signal.intent.replaceAll("_", " ")}</span>
                    <span>{event.signal.planning_stage.replaceAll("_", " ")}</span>
                    <span>{event.signal.locale.toUpperCase()}</span>
                    <span>{event.signal.confidence} confidence</span>
                    {event.signal.sales_stage !== "none" ? (
                      <span className={`sales-stage-badge sales-stage-${event.signal.sales_stage}`}>
                        {event.signal.sales_stage.replaceAll("_", " ")} · {event.signal.sales_confidence}
                      </span>
                    ) : null}
                    {event.signal.detected_order_amount !== null ? (
                      <span>
                        {event.signal.detected_order_amount.toLocaleString()}{" "}
                        {event.signal.detected_order_currency || ""}
                      </span>
                    ) : null}
                    {event.signal.canonical_question ? (
                      <p><strong>Question:</strong> {event.signal.canonical_question}</p>
                    ) : null}
                    {event.signal.content_opportunity ? (
                      <p><strong>Content opportunity:</strong> {event.signal.content_opportunity}</p>
                    ) : null}
                    {event.signal.sales_evidence_summary ? (
                      <p><strong>Sales signal:</strong> {event.signal.sales_evidence_summary}</p>
                    ) : null}
                  </div>
                ) : null}

                <div className="inbox-commerce-row">
                  <button
                    className="inbox-order-button"
                    onClick={() => {
                      window.sessionStorage.setItem(
                        "ai-smm-sales-inbound-event",
                        String(event.id),
                      );
                      router.push("/dashboard/orders");
                    }}
                  >
                    Create order from this conversation
                  </button>
                  <span>Links this customer interaction to real sales attribution.</span>
                </div>

                {event.reply_draft ? (
                  <div className={`reply-draft reply-draft-${event.reply_draft.status}`}>
                    <div>
                      <strong>AI reply draft</strong>
                      <span>
                        {event.reply_draft.channel.replaceAll("_", " ")} · {event.reply_draft.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    {event.reply_send?.status === "sent" ? (
                      <div className="reply-send-success">
                        <strong>Sent to Instagram</strong>
                        <p>{event.reply_send.body}</p>
                        <small>
                          {event.reply_send.sent_at
                            ? new Date(event.reply_send.sent_at).toLocaleString()
                            : ""}
                          {event.reply_send.approved_by
                            ? ` · approved by ${event.reply_send.approved_by.name}`
                            : ""}
                        </small>
                      </div>
                    ) : (
                      <>
                        <textarea
                          className="reply-editor"
                          rows={4}
                          maxLength={1000}
                          value={replyEdits[event.id] ?? event.reply_draft.body ?? ""}
                          onChange={(changeEvent) =>
                            setReplyEdits((current) => ({
                              ...current,
                              [event.id]: changeEvent.target.value,
                            }))
                          }
                          disabled={
                            event.reply_draft.status === "no_reply" ||
                            event.reply_send?.status === "sending" ||
                            event.reply_send?.status === "uncertain"
                          }
                        />

                        <div className="reply-send-row">
                          <button
                            className="reply-send-button"
                            onClick={() => sendConversationReply(event.id)}
                            disabled={
                              replySendingId === event.id ||
                              !conversationState?.reply_sending.active ||
                              !event.reply_eligible ||
                              event.reply_draft.status === "no_reply" ||
                              event.reply_send?.status === "sending" ||
                              event.reply_send?.status === "uncertain"
                            }
                          >
                            {replySendingId === event.id
                              ? "Sending…"
                              : event.reply_send?.status === "failed"
                                ? "Retry human send"
                                : "Send to Instagram"}
                          </button>
                          <span>
                            Human click required · Auto reply OFF
                          </span>
                        </div>
                      </>
                    )}

                    {event.reply_draft.rationale ? <small>{event.reply_draft.rationale}</small> : null}

                    {event.reply_draft.safety_flags.length ? (
                      <div className="reply-flags">
                        {event.reply_draft.safety_flags.map((flag) => <span key={flag}>{flag}</span>)}
                      </div>
                    ) : null}

                    {!event.reply_eligible ? (
                      <p className="reply-send-warning">
                        This event is not eligible for sending with the current Instagram permission/context.
                      </p>
                    ) : null}

                    {event.reply_send?.last_error ? (
                      <p className="reply-send-error">
                        {event.reply_send.last_error}
                      </p>
                    ) : null}

                    {event.reply_send?.status === "uncertain" ? (
                      <p className="reply-send-warning">
                        Delivery result is uncertain. Check Instagram manually before any retry to avoid duplicates.
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {event.processing_error ? (
                  <p className="publication-error">{event.processing_error}</p>
                ) : null}
              </article>
            ))}

            {!conversationState?.recent_events.length ? (
              <div className="empty-inbox-state">
                <strong>No inbound Instagram conversations yet</strong>
                <p>
                  Configure the Meta webhook callback and subscribe comment/message events. New signed webhook
                  deliveries will appear here automatically.
                </p>
              </div>
            ) : null}
          </div>
        </section>
      </section>
    </main>
  );
}
