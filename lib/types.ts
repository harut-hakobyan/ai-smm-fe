export type BusinessProfile = {
  id: number;
  tenant_id: number;
  business_name: string;
  industry: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
  city: string | null;
  languages: string[] | null;
  goals: string[] | null;
  brand_tone: string | null;
};

export type Tenant = {
  id: number;
  name: string;
  slug: string;
  status: string;
  timezone: string;
  business_profile?: BusinessProfile | null;
  businessProfile?: BusinessProfile | null;
  settings?: {
    autopilot_enabled: boolean;
    publishing_enabled: boolean;
    approval_mode: string;
    default_languages: string[] | null;
  } | null;
};

export type User = {
  id: number;
  name: string;
  email: string;
};

export type MeResponse = {
  data: {
    user: User;
    tenants: Tenant[];
  };
};

export type SocialConnection = {
  id: number;
  tenant_id: number;
  platform: string;
  account_id: string | null;
  username: string | null;
  status: string;
  profile_data?: {
    id?: string;
    username?: string;
    account_type?: string;
  } | null;
  connected_at: string | null;
  token_expires_at: string | null;
  last_synced_at?: string | null;
  sync_error?: string | null;
};

export type SocialMediaInsight = {
  id: number;
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saved: number | null;
  shares: number | null;
  total_interactions: number | null;
  avg_watch_time_ms: number | null;
  total_watch_time_ms: number | null;
  snapshot_hour: string;
};

export type SocialMediaItem = {
  id: number;
  tenant_id: number;
  social_connection_id: number;
  platform: string;
  external_id: string;
  media_type: string | null;
  media_product_type: string | null;
  caption: string | null;
  media_url: string | null;
  thumbnail_url: string | null;
  permalink: string | null;
  published_at: string | null;
  like_count: number | null;
  comments_count: number | null;
  latest_insight?: SocialMediaInsight | null;
};

export type InstagramPerformance = {
  media_with_insights: number;
  cumulative_views: number;
  cumulative_post_reach: number;
  total_interactions: number;
  interaction_rate_on_reach: number | null;
  top_media: {
    external_id: string | null;
    media_type: string | null;
    media_product_type: string | null;
    caption: string | null;
    permalink: string | null;
    published_at: string | null;
    views: number | null;
    reach: number | null;
    total_interactions: number | null;
  } | null;
};


export type AutopilotCapabilities = {
  mode: "manual" | "draft" | "approval" | "autopilot";
  autopilot_enabled: boolean;
  approval_mode: string;
  human_approval_required: boolean;
  automatic_approval_allowed: boolean;
  approved_publishing_allowed: boolean;
  automatic_publishing_allowed: boolean;
  global_publishing_enabled: boolean;
  tenant_publishing_enabled: boolean;
  openai_configured: boolean;
  content_generation?: {
    photo_generation_available: boolean;
    reel_generation_available: boolean;
    usable_reel_sources: number;
    carousel_generation_available: boolean;
    generatable_content_types: string[];
  };
  instagram?: {
    connected: boolean;
    username: string | null;
    token_present: boolean;
    token_valid: boolean;
    publish_scope_granted: boolean;
    sync_ready: boolean;
  };
  stages: Record<string, boolean>;
  stop_after: string;
  safety: Record<string, boolean>;
};

export type AutopilotStep = {
  id: number;
  sequence: number;
  stage: string;
  status: "pending" | "running" | "completed" | "skipped" | "failed";
  attempt: number;
  request: Record<string, unknown>;
  result: Record<string, unknown>;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
};

export type AutopilotRun = {
  id: number;
  uuid: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  trigger: string;
  mode: string;
  capability_snapshot: AutopilotCapabilities | Record<string, unknown>;
  request: Record<string, unknown>;
  result: Record<string, unknown>;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
  steps: AutopilotStep[];
};

export type AutopilotStatus = {
  capabilities: AutopilotCapabilities;
  latest_run: AutopilotRun | null;
  recent_runs: AutopilotRun[];
};
