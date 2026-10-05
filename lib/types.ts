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
  ai_instructions: string | null;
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
    allow_ai_images: boolean;
    allow_ai_story_images: boolean;
    story_visual_mode: StoryVisualMode;
    critic_auto_mode: boolean;
    critic_approval_threshold: number;
    critic_max_revisions: number;
    trend_auto_refresh: boolean;
    trend_refresh_interval_hours: 3 | 6 | 12 | 24;
    trend_last_attempted_at: string | null;
    trend_last_refreshed_at: string | null;
    trend_last_refresh_status: string | null;
    trend_last_refresh_error: string | null;
    market_auto_refresh: boolean;
    market_refresh_interval_hours: 6 | 12 | 24 | 48 | 72 | 168;
    market_country: string | null;
    market_region: string | null;
    market_city: string | null;
    market_last_attempted_at: string | null;
    market_last_refreshed_at: string | null;
    market_last_refresh_status: string | null;
    market_last_refresh_error: string | null;
    website_auto_sync: boolean;
    website_sync_interval_hours: 3 | 6 | 12 | 24 | 48 | 72 | 168;
    website_last_attempted_at: string | null;
    website_last_synced_at: string | null;
    website_last_sync_status: string | null;
    website_last_sync_error: string | null;
    conversation_intelligence_enabled: boolean;
    instagram_sales_pipeline_enabled: boolean;
    reply_drafts_enabled: boolean;
    reply_sending_enabled: boolean;
    approval_mode: string;
    default_languages: string[] | null;
    agent_overrides?: Record<string, boolean> | null;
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

export type SourceAssetAnalysis = {
  subject_category?: string | null;
  composition?: string | null;
  human_presence?: string | null;
  lighting?: string | null;
  color_profile?: string | null;
  visual_energy?: string | null;
  authenticity?: string | null;
  text_overlay?: string | null;
  seasonality?: "year_round" | "seasonal" | "mixed" | "unclear" | null;
  seasonal_fit?: Array<"spring" | "summer" | "autumn" | "winter" | "year_round">;
  occasion_fit?: string[];
  seasonal_signals?: string[];
  domain_summary?: string | null;
  business_entities?: Array<{
    category: string;
    name: string;
    confidence: "low" | "medium" | "high";
    prominence: "primary" | "secondary" | "accent";
    evidence: string;
  }>;
  business_attributes?: Array<{
    key: string;
    value: string;
    confidence: "low" | "medium" | "high";
    evidence: string;
  }>;
  profile_version?: number | null;
  opening_scene_type?: string | null;
  dominant_scene_type?: string | null;
  scene_variety?: string | null;
  has_audio?: boolean | null;
  summary?: string | null;
  tags?: string[];
  content_opportunities?: string[];
  suggested_formats?: string[];
  confidence?: string | null;
  analyzed_at?: string | null;
};

export type SourceAsset = {
  id: number;
  uuid: string;
  status: string;
  ai_enabled: boolean;
  asset_type: "image" | "video";
  source_type: string;
  source_url: string | null;
  source_synced_at: string | null;
  original_name: string | null;
  mime_type: string;
  bytes: number;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  orientation: string | null;
  title: string | null;
  alt_text: string | null;
  tags: string[];
  usage_count: number;
  last_used_at: string | null;
  analysis_status: "pending" | "ready" | "disabled";
  analysis: SourceAssetAnalysis | null;
  file_url: string;
  created_at: string | null;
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

export type DirectorRecommendation = {
  revenue_opportunity_id: string;
  commercial_goal:
    | "direct_order"
    | "qualified_dm"
    | "website_order"
    | "repeat_order"
    | "upsell"
    | "product_discovery"
    | "brand_support";
  primary_kpi:
    | "orders"
    | "revenue"
    | "qualified_dms"
    | "website_conversions"
    | "repeat_orders"
    | "purchase_intent"
    | "engagement_support";
  offer_angle: string;
  target_audience: string;
  funnel_stage: string;
  content_pillar: string;
  content_type: "photo" | "carousel" | "story" | "story_video" | "reel";
  language: string;
  angle: string;
  rationale: string;
  evidence: string[];
  required_media: Array<{
    subject: string;
    asset_type: "image" | "video";
    min_count: number;
    rationale: string;
    match_terms: string[];
  }>;
};

export type DirectorResult = {
  status: "ready" | "insufficient_data";
  confidence: "low" | "medium" | "high";
  summary: string;
  priorities: string[];
  schedule_guidance: {
    recommended_posts_per_week: number;
    cadence: "lighter" | "steady" | "heavier";
    preferred_formats: Array<"photo" | "carousel" | "story" | "story_video" | "reel">;
    rationale: string;
  };
  recommendations: DirectorRecommendation[];
  risks: string[];
  next_actions: string[];
};

export type DirectorRun = {
  id: number;
  tenant_id: number;
  status: "queued" | "starting" | "running" | "completed" | "failed";
  request: Record<string, unknown> | null;
  result: DirectorResult | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type DirectorState = {
  mode?: "manual" | "draft" | "approval" | "autopilot";
  capabilities?: AutopilotCapabilities;
  shadow_mode: boolean;
  configured: boolean;
  enabled: boolean;
  model: string;
  latest_run: DirectorRun | null;
  recent_runs: DirectorRun[];
  learning: {
    patterns: number;
    reliable_patterns: number;
    last_refreshed_at: string | null;
  };
  agents: Array<{
    name: string;
    status: "installed" | "pending" | "disabled" | "enabled" | "manual";
    mode: string | null;
  }>;
};


export type ContentReview = {
  id: number;
  status: "approved" | "needs_revision" | "rejected";
  score: number;
  factual_safety_score: number;
  brand_fit_score: number;
  language_quality_score: number;
  repetition_safety_score: number;
  rationale: string;
  issues: string[];
  suggestions: string[];
};

export type ContentDraft = {
  id: number;
  tenant_id: number;
  smm_director_run_id: number;
  generation_run_id: number;
  draft_group_uuid: string;
  supersedes_draft_id: number | null;
  version: number;
  status: "draft" | "approved" | "needs_revision" | "rejected";
  language: string;
  content_type: "photo" | "carousel" | "story" | "story_video" | "reel";
  funnel_stage: string | null;
  target_audience: string | null;
  content_pillar: string | null;
  angle: string | null;
  hook: string | null;
  headline: string;
  caption: string;
  cta: string | null;
  hashtags: string[];
  visual_brief: string | null;
  approved_at: string | null;
  review: ContentReview | null;
  created_at: string | null;
};

export type ContentGenerationRun = {
  id: number;
  tenant_id: number;
  smm_director_run_id: number;
  status: "queued" | "running" | "completed" | "failed";
  request: Record<string, unknown> | null;
  result: {
    groups?: number;
    approved?: number;
    needs_revision?: number;
    rejected?: number;
    latest_draft_ids?: number[];
  } | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type ContentDraftState = {
  mode?: "manual" | "draft" | "approval" | "autopilot";
  shadow_mode: boolean;
  publishing_allowed: boolean;
  creator_enabled: boolean;
  critic_enabled: boolean;
  latest_generation_run: ContentGenerationRun | null;
  groups: Array<{
    draft_group_uuid: string;
    latest: ContentDraft | null;
    versions: ContentDraft[];
  }>;
};

export type ManualContentType = "photo" | "carousel" | "story" | "story_video" | "reel";
export type StoryOverlayMode = "auto" | "poll" | "cta" | "minimal" | "none";
export type StoryRenderingMode = "system" | "ai_full_creative";
export type StoryVisualMode =
  | "smart_real_media"
  | "ai_enhance"
  | "ai_full_creative";
export type ImageGenerationProvider = "openai" | "gemini";

export type ManualContentRun = {
  id: number;
  status: "queued" | "running" | "completed" | "failed";
  content_type: ManualContentType | null;
  topic: string | null;
  goal: string | null;
  language: string | null;
  generation_mode: "quick" | "autopilot_like";
  use_latest_director_context: boolean;
  post_generation_action: "draft" | "approval" | "schedule";
  story_overlay_mode?: StoryOverlayMode;
  story_rendering_mode?: StoryRenderingMode;
  image_generation_provider?: ImageGenerationProvider;
  image_generation_model?: string;
  allow_ai_images: boolean;
  allow_ai_story_images: boolean;
  story_visual_mode?: StoryVisualMode;
  scheduled_for: string | null;
  manual_content: {
    status: string;
    draft_id?: number;
    draft_group_uuid?: string;
    content_type?: ManualContentType;
    calendar_plan_id?: number;
    calendar_item_id?: number;
    visual_generation_run_id?: number;
    visual_asset_id?: number;
    visual_purpose?: string;
    story_overlay_mode?: StoryOverlayMode;
    story_rendering_mode?: StoryRenderingMode;
    allow_ai_story_images?: boolean;
    story_visual_mode?: StoryVisualMode;
    image_generation_provider?: ImageGenerationProvider;
    image_generation_model?: string;
    final_render_provider?: "local_renderer" | "openai_image" | string;
    overlay_rendered?: boolean;
    overlay_template?: "headline_cta" | "poll_cta" | "minimal_premium" | "none" | null;
    approval_status?: string;
    post_generation_action?: "draft" | "approval" | "schedule";
    planned_for?: string;
    automatic_publishing_allowed?: boolean;
  } | null;
  draft: {
    id: number;
    status: string;
    headline: string;
    content_type: ManualContentType;
    language: string;
  } | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
};


export type ContentCalendarItem = {
  id: number;
  sequence: number;
  planned_for: string | null;
  planned_for_local: string | null;
  status: "suggested";
  slot_source: "learned" | "baseline";
  slot_confidence: "low" | "medium" | "high";
  rationale: string;
  evidence: Record<string, unknown>;
  draft: {
    id: number;
    draft_group_uuid: string;
    version: number;
    status: string;
    language: string;
    content_type: "photo" | "carousel" | "story" | "story_video" | "reel";
    funnel_stage: string | null;
    content_pillar: string | null;
    headline: string;
    hook: string | null;
    caption: string;
    visual_brief: string | null;
    review_score: number | null;
  } | null;
};

export type ContentCalendarPlan = {
  id: number;
  tenant_id: number;
  smm_director_run_id: number | null;
  generation_run_id: number | null;
  status: "active" | "superseded";
  timezone: string;
  starts_on: string | null;
  ends_on: string | null;
  recommended_posts_per_week: number;
  planned_items: number;
  confidence: "low" | "medium" | "high";
  rationale: string;
  evidence: Record<string, unknown>;
  planned_at: string | null;
  items: ContentCalendarItem[];
};

export type ContentCalendarState = {
  mode?: "manual" | "draft" | "approval" | "autopilot";
  shadow_mode: boolean;
  publishing_allowed: boolean;
  active_plan: ContentCalendarPlan | null;
  recent_plans: Array<{
    id: number;
    status: string;
    confidence: string;
    starts_on: string | null;
    ends_on: string | null;
    planned_items: number;
    planned_at: string | null;
  }>;
};


export type VisualReview = {
  id: number;
  status: "approved" | "needs_revision" | "rejected";
  score: number;
  brief_alignment_score: number;
  factual_visual_safety_score: number;
  brand_fit_score: number;
  platform_fit_score: number;
  text_safety_score: number;
  rationale: string;
  issues: string[];
  suggestions: string[];
};

export type VisualAsset = {
  id: number;
  tenant_id: number;
  visual_generation_run_id: number;
  calendar_item_id: number;
  social_content_draft_id: number;
  asset_group_uuid: string;
  supersedes_asset_id: number | null;
  version: number;
  status: "generated" | "approved" | "needs_revision" | "rejected";
  asset_type: "image" | "video";
  purpose: "post_image" | "story_image" | "story_video" | "carousel_cover" | "carousel_slide" | "reel_cover" | "reel";
  mime_type: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  model: string;
  origin?: "source_media" | "generated";
  source_media_asset_id?: number | null;
  source_selection_confidence?: string | null;
  source_selection_rationale?: string | null;
  generated_at: string | null;
  approved_at: string | null;
  file_url: string;
  draft: {
    id: number;
    headline: string;
    content_type: "photo" | "carousel" | "story" | "story_video" | "reel";
    language: string;
  } | null;
  review: VisualReview | null;
  created_at: string | null;
};

export type VisualGenerationRun = {
  id: number;
  tenant_id: number;
  calendar_plan_id: number;
  status: "queued" | "running" | "completed" | "failed";
  request: Record<string, unknown> | null;
  result: {
    assets?: number;
    approved?: number;
    needs_revision?: number;
    rejected?: number;
    latest_asset_ids?: number[];
  } | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type VisualAssetState = {
  mode?: "manual" | "draft" | "approval" | "autopilot";
  shadow_mode: boolean;
  publishing_allowed: boolean;
  enabled: boolean;
  image_model: string;
  quality: string;
  latest_generation_run: VisualGenerationRun | null;
  groups: Array<{
    asset_group_uuid: string;
    latest: VisualAsset | null;
    versions: VisualAsset[];
  }>;
};


export type ApprovalRevisionState = {
  status: string;
  message?: string | null;
  scope?: "copy" | "visual" | "both";
  routing?: {
    scope?: "copy" | "visual" | "both";
    summary?: string;
    confidence?: string;
    requires_ai_image_edit?: boolean;
    replace_source?: boolean;
  };
  revised_draft_id?: number;
  revised_draft_version?: number;
  error?: string | null;
  queued_at?: string;
  started_at?: string;
  completed_at?: string;
};

export type ApprovalHistoryEvent = {
  id: number;
  action: "approved" | "auto_approved" | "changes_requested" | "revision_completed" | "rejected";
  from_status: string | null;
  to_status: string;
  comment: string | null;
  user: { id: number; name: string } | null;
  locked_draft_id: number | null;
  locked_visual_asset_id: number | null;
  snapshot: Record<string, unknown>;
  created_at: string | null;
};

export type ApprovalQueueVisual = {
  id: number;
  version: number;
  status: string;
  purpose: string;
  slide_index: number | null;
  width: number | null;
  height: number | null;
  review_score: number | null;
  file_url: string;
};

export type ApprovalQueueItem = {
  id: number;
  calendar_plan_id: number;
  sequence: number;
  planned_for: string | null;
  planned_for_local: string | null;
  approval_status: "pending" | "approved" | "changes_requested" | "rejected";
  revision: ApprovalRevisionState | null;
  ready_to_publish: boolean;
  approved_at: string | null;
  ready_to_publish_at: string | null;
  approved_by: { id: number; name: string } | null;
  draft: {
    id: number;
    version: number;
    status: string;
    language: string;
    content_type: string;
    headline: string;
    hook: string | null;
    caption: string;
    cta: string | null;
    hashtags: string[];
    visual_brief: string | null;
    review_score: number | null;
  } | null;
  recommended_visual: ApprovalQueueVisual | null;
  approved_visuals: ApprovalQueueVisual[];
  locked_draft: {
    id: number;
    version: number;
    headline: string;
    review_score: number | null;
  } | null;
  locked_visual: ApprovalQueueVisual | null;
  history: ApprovalHistoryEvent[];
};

export type ApprovalQueueState = {
  mode?: "manual" | "draft" | "approval" | "autopilot";
  approval_mode?: string;
  human_approval_required?: boolean;
  automatic_approval_allowed?: boolean;
  shadow_mode: boolean;
  publishing_allowed: boolean;
  active_plan_id: number | null;
  timezone: string;
  stats: {
    total: number;
    pending: number;
    ready_to_publish: number;
    changes_requested: number;
    rejected: number;
  };
  items: ApprovalQueueItem[];
};


export type PublisherPublication = {
  id: number;
  status: string;
  calendar_item_id: number;
  scheduled_for: string | null;
  attempt_count: number;
  next_attempt_at: string | null;
  instagram_media_id: string | null;
  permalink: string | null;
  last_error: string | null;
  published_at: string | null;
  draft: {
    id: number;
    version: number;
    headline: string;
    content_type: string;
    language: string;
  } | null;
  visual: {
    id: number;
    version: number;
    purpose: string;
  } | null;
};

export type PublisherState = {
  global_enabled: boolean;
  tenant_enabled: boolean;
  approval_mode: string;
  instagram_connected: boolean;
  instagram_username: string | null;
  publish_scope_granted: boolean;
  photo_ready: number;
  story_ready?: number;
  story_image_ready?: number;
  story_video_ready?: number;
  reel_ready?: number;
  carousel_ready?: number;
  supported_ready?: number;
  unsupported_ready: number;
  due_now: number;
  publications: PublisherPublication[];
  supported_content_types: string[];
  publishing_active: boolean;
};


export type ConversationSignal = {
  locale: string;
  intent: string;
  planning_stage: string;
  is_question: boolean;
  canonical_question: string | null;
  content_opportunity: string | null;
  confidence: "low" | "medium" | "high";
  sales_stage:
    | "none"
    | "lead"
    | "high_intent"
    | "order_candidate"
    | "order_placed"
    | "cancelled";
  sales_confidence: "low" | "medium" | "high";
  explicit_order: boolean;
  explicit_cancellation: boolean;
  detected_order_amount: number | null;
  detected_order_currency: string | null;
  sales_evidence_summary: string | null;
  commercial_quality_score?: number | null;
  commercial_quality_band?: string | null;
  lost_sale_reason?: string | null;
  lost_sale_confidence?: string | null;
  lost_sale_evidence_summary?: string | null;
};

export type ConversationReplyDraft = {
  status: "draft" | "needs_human" | "no_reply";
  channel: "private_dm" | "public_comment";
  language: string;
  body: string | null;
  rationale: string | null;
  safety_flags: string[];
  generated_at: string | null;
};

export type ConversationReplySend = {
  id: number;
  status: "pending" | "sending" | "sent" | "failed" | "uncertain";
  channel: "private_dm" | "public_comment";
  body: string;
  attempt_count: number;
  external_reply_id: string | null;
  last_error: string | null;
  sent_at: string | null;
  approved_by: { id: number; name: string } | null;
};

export type ConversationEvent = {
  id: number;
  source_kind: "comment" | "dm";
  sender_username: string | null;
  body: string | null;
  message_type: string;
  reply_eligible: boolean;
  processing_status: string;
  processing_error: string | null;
  received_at: string | null;
  signal: ConversationSignal | null;
  reply_draft: ConversationReplyDraft | null;
  reply_send: ConversationReplySend | null;
};

export type InstagramSalesPipelineConversation = {
  id: number;
  status:
    | "new"
    | "lead"
    | "high_intent"
    | "order_candidate"
    | "order_placed"
    | "cancelled";
  status_source: "ai" | "instagram_native" | "manual_order" | string;
  confidence: "low" | "medium" | "high";
  native_label: string | null;
  latest_intent: string | null;
  latest_planning_stage: string | null;
  detected_order_amount: number | null;
  detected_order_currency: string | null;
  evidence_summary: string | null;
  quality_score?: number | null;
  quality_band?: string | null;
  lost_sale_reason?: string | null;
  lost_sale_confidence?: string | null;
  lost_sale_evidence_summary?: string | null;
  lost_sale_at?: string | null;
  event_count: number;
  social_sales_order_id: number | null;
  sales_order_status: string | null;
  last_activity_at: string | null;
  last_event: {
    id: number;
    sender_username: string | null;
    body: string | null;
    received_at: string | null;
  } | null;
};

export type ConversationIntelligenceState = {
  enabled: boolean;
  instagram_sales_pipeline_enabled: boolean;
  reply_drafts_enabled: boolean;
  reply_sending: {
    global_enabled: boolean;
    tenant_enabled: boolean;
    active: boolean;
  };
  auto_reply_enabled: boolean;
  webhook: {
    callback_url: string;
    verify_token_configured: boolean;
    signature_secret_configured: boolean;
    connection_account_id: string | null;
    username: string | null;
    comments_scope: boolean;
    messages_scope: boolean;
    subscribed_fields: string[];
    subscription_checked_at: string | null;
    last_webhook_at: string | null;
    last_reconciled_at: string | null;
    reconcile_stats: {
      comments_fetched: number;
      dms_fetched: number;
      created: number;
      duplicates: number;
      comment_errors: number;
      dm_errors: number;
    } | null;
    reconcile_error: string | null;
  };
  stats: {
    signals: number;
    comments: number;
    dms: number;
    questions: number;
    ready_to_contact: number;
    failed_processing: number;
  };
  top_intents: Array<{
    intent: string;
    count: number;
    comments: number;
    dms: number;
    questions: number;
    ready_to_contact: number;
    confidence: string;
  }>;
  top_questions: Array<{
    question: string | null;
    intent: string | null;
    count: number;
    confidence: string;
  }>;
  commerce_intelligence?: {
    window_days: number;
    ready: boolean;
    conversations: number;
    qualified_conversations: number;
    high_intent_conversations: number;
    orders_placed: number;
    cancelled: number;
    stalled_without_order: number;
    average_quality_score: number | null;
    qualified_rate_percent: number;
    high_intent_rate_percent: number;
    conversation_to_order_percent: number;
    qualified_to_order_percent: number;
    quality_bands: Record<string, number>;
    lost_sale_reasons: Array<{
      reason: string;
      count: number;
      share_percent: number;
      high_confidence: number;
      evidence_level: string;
    }>;
    top_intents: Array<{
      intent: string;
      count: number;
      qualified: number;
      orders: number;
    }>;
    rules: Record<string, boolean>;
  };
  sales_pipeline: {
    enabled: boolean;
    stats: {
      conversations: number;
      leads: number;
      high_intent: number;
      order_candidates: number;
      order_placed: number;
      cancelled: number;
      lead_to_order_percent: number;
    };
    conversations: InstagramSalesPipelineConversation[];
  };
  recent_events: ConversationEvent[];
  rules: {
    private_inbox_text_encrypted_at_rest: boolean;
    sender_ids_encrypted_at_rest: boolean;
    sender_identity_sent_to_ai: boolean;
    raw_messages_used_by_director: boolean;
    ads_receive_aggregate_conversation_commerce_only?: boolean;
    sales_pipeline_automatic: boolean;
    ai_order_placed_requires_explicit_high_confidence: boolean;
    manual_order_overrides_ai_stage: boolean;
    auto_reply: boolean;
    human_send_requires_click: boolean;
    uncertain_sends_auto_retry: boolean;
  };
};


export type BusinessKnowledgeItem = {
  id: number;
  kind: "fact" | "service" | "product" | "faq" | "offer" | "policy";
  title: string;
  content: string;
  language: string | null;
  metadata: Record<string, unknown> | null;
  source_type: string;
  source_url: string | null;
  active: boolean;
  verified_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type BusinessKnowledgeState = {
  items: BusinessKnowledgeItem[];
  kinds: Array<BusinessKnowledgeItem["kind"]>;
  website: string | null;
};

export type WebsiteSyncState = {
  website: string | null;
  configured: boolean;
  auto_sync: boolean;
  sync_interval_hours: 3 | 6 | 12 | 24 | 48 | 72 | 168;
  last_attempted_at: string | null;
  last_synced_at: string | null;
  last_status: string | null;
  last_error: string | null;
  media_count: number;
  image_count: number;
  video_count: number;
  knowledge_candidate_count: number;
  verified_knowledge_count: number;
  latest_result?: {
    media?: {
      pages_discovered?: number;
      media_discovered?: number;
      assets_created?: number;
      assets_updated?: number;
      assets_unchanged?: number;
      duplicate_media?: number;
      rejected_media?: number;
      analysis_queued?: number;
    } | null;
    knowledge?: {
      pages_discovered?: number;
      pages_scanned?: number;
      candidates_created?: number;
      candidates_updated?: number;
      verified_preserved?: number;
    } | null;
    completed_at?: string | null;
  } | null;
};


export type TrendIntelligenceState = {
  enabled: boolean;
  auto_refresh: boolean;
  refresh_interval_hours: 3 | 6 | 12 | 24;
  last_attempted_at: string | null;
  last_refreshed_at: string | null;
  last_refresh_status: string | null;
  last_refresh_error: string | null;
  stale: boolean;
  next_refresh_at: string | null;
  active_count: number;
  reliable_count: number;
  provisional_count: number;
  reliable_trends: Array<{
    topic?: string;
    category?: string;
    confidence?: string;
    overall_score?: number;
  }>;
  provisional_trends: Array<{
    topic?: string;
    category?: string;
    confidence?: string;
    overall_score?: number;
  }>;
};

export type MarketIntelligenceOpportunity = {
  id: number;
  uuid: string;
  type: "sell_now" | "test_existing" | "market_gap" | "watch";
  product_key: string | null;
  product_name: string | null;
  commercial_goal: string | null;
  scores: {
    demand: number | null;
    competition: number | null;
    product_fit: number | null;
    timing: number | null;
    opportunity: number | null;
  };
  confidence: number | null;
  audience_hypothesis: string | null;
  offer_hypothesis: string | null;
  creative_hypothesis: string | null;
  recommended_action: string | null;
  evidence: Array<{
    source_id?: number;
    url?: string;
    title?: string | null;
    domain?: string | null;
  }>;
  constraints: {
    tenant_product_match?: boolean;
    declared_tenant_product_match?: boolean;
    ad_eligible?: boolean;
    requires_verified_product?: boolean;
    requires_real_media?: boolean;
    do_not_invent_price_offer_stock_or_delivery?: boolean;
    product_match_basis?: string | null;
  };
  valid_until: string | null;
};

export type MarketIntelligenceState = {
  enabled: boolean;
  model: string;
  policy: {
    auto_refresh: boolean;
    refresh_interval_hours: 6 | 12 | 24 | 48 | 72 | 168;
    country: string | null;
    region: string | null;
    city: string | null;
    last_attempted_at: string | null;
    last_refreshed_at: string | null;
    last_refresh_status: string | null;
    last_refresh_error: string | null;
  };
  latest_run: {
    id: number;
    uuid: string;
    status: string;
    trigger: string;
    market: {
      country: string | null;
      region: string | null;
      city: string | null;
      industry: string | null;
      category: string | null;
    };
    counts: {
      sources: number;
      signals: number;
      opportunities: number;
    };
    confidence: number | null;
    summary: {
      summary?: string;
      market_state?: {
        demand_direction?: string;
        competition_level?: string;
        commercial_note?: string;
      };
      data_gaps?: string[];
      search_queries?: string[];
      scoring?: Record<string, unknown>;
    };
    error: string | null;
    started_at: string | null;
    completed_at: string | null;
    sources: Array<{
      id: number;
      type: string;
      name: string | null;
      url: string;
      title: string | null;
      published_at: string | null;
      observed_at: string | null;
      credibility_score: number | null;
    }>;
    signals: Array<{
      id: number;
      type: string;
      subject_key: string | null;
      title: string;
      direction: string;
      score: number | null;
      confidence: number | null;
      insight: string | null;
      evidence_source_ids: number[];
      expires_at: string | null;
    }>;
    opportunities: MarketIntelligenceOpportunity[];
  } | null;
};

export type MetaAdsAccount = {
  id: string;
  account_id?: string | null;
  name: string | null;
  account_status?: number | null;
  currency: string | null;
  timezone_name: string | null;
  timezone_offset_hours_utc?: number | null;
  disable_reason?: number | null;
};

export type MetaAdsConnectionState = {
  configured: boolean;
  app_configuration: {
    mode: "platform" | "custom";
    configured: boolean;
    platform_configured: boolean;
    custom_configured: boolean;
    client_id: string | null;
    secret_configured: boolean;
    app_name: string | null;
    redirect_uri: string | null;
    scopes: string[];
  };
  connected: boolean;
  status:
    | "disconnected"
    | "active"
    | "account_selection_required"
    | "permission_incomplete"
    | "no_ad_accounts"
    | "error"
    | string;
  meta_user: {
    id: string | null;
    name: string | null;
  } | null;
  requested_scopes: string[];
  permissions: Record<string, string>;
  available_ad_accounts: MetaAdsAccount[];
  selected_ad_account: MetaAdsAccount | null;
  execution_assets: {
    available_pages: Array<{
      id: string;
      name: string | null;
      tasks?: string[];
      can_advertise?: boolean;
      instagram_actor?: {
        id: string;
        username: string | null;
      } | null;
    }>;
    selected_page: {
      id: string;
      name: string | null;
      instagram_actor: {
        id: string;
        username: string | null;
      } | null;
    } | null;
    available_pixels: Array<{
      id: string;
      name: string | null;
      last_fired_time?: string | null;
    }>;
    selected_pixel: {
      id: string;
      name: string | null;
    } | null;
    capabilities: {
      page_discovery_ready?: boolean;
      pages_visible?: boolean;
      advertisable_page_ready?: boolean;
      instagram_actor_visible?: boolean;
      pixel_discovery_ready?: boolean;
      pixels_visible?: boolean;
      page_actor_ready?: boolean;
      instagram_actor_ready?: boolean;
      pixel_ready?: boolean;
      planning_only?: boolean;
      execution_allowed?: boolean;
    };
    last_verified_at: string | null;
  };
  capabilities: {
    token_valid?: boolean;
    ads_management?: boolean;
    ads_read?: boolean;
    business_management?: boolean;
    ad_accounts_visible?: boolean;
    required_permissions_ready?: boolean;
    account_selected?: boolean;
    planning_only?: boolean;
    execution_allowed?: boolean;
  };
  diagnostics: {
    missing_required_permissions?: string[];
    requested_scopes?: string[];
    ad_accounts_count?: number;
    graph_version?: string;
    verified_at?: string;
  };
  token_expires_at: string | null;
  connected_at: string | null;
  last_verified_at: string | null;
  last_error: string | null;
};

export type PaidGrowthMetaPerformanceSnapshot = {
  id: number;
  campaign_status: string | null;
  campaign_effective_status: string | null;
  adset_status: string | null;
  adset_effective_status: string | null;
  ad_status: string | null;
  ad_effective_status: string | null;
  account_currency: string | null;
  spend: string | number;
  impressions: number;
  clicks: number;
  reach: number;
  frequency: number | null;
  actions: Record<string, number>;
  action_values: Record<string, number>;
  derived_metrics: {
    purchase_actions?: number | null;
    purchase_value?: number | null;
    message_conversations?: number | null;
    lead_actions?: number | null;
    cost_per_purchase_action?: number | null;
    cost_per_message_conversation?: number | null;
    cost_per_lead_action?: number | null;
    reported_roas?: number | null;
    cpc?: number | null;
    cpm?: number | null;
    ctr_percent?: number | null;
  };
  insights_error: string | null;
  observed_at: string | null;
};

export type PaidGrowthMetaActivationEvent = {
  id: number;
  uuid: string;
  status: "requested" | "activated" | "rolled_back" | "failed" | string;
  confirmation_snapshot: {
    confirmation_phrase?: string;
    execution_uuid?: string;
    daily_budget?: number | string;
    currency?: string;
    confirmed_at?: string;
  };
  preflight_snapshot: Record<string, unknown>;
  remote_statuses: Record<string, {
    id?: string;
    status?: string | null;
    effective_status?: string | null;
  }>;
  result: {
    activated?: boolean;
    automatic_agent_activation?: boolean;
    human_confirmation_required?: boolean;
    daily_budget?: number | string;
    currency?: string;
    rollback_attempted?: boolean;
    rollback_all_paused?: boolean;
    rollback_errors?: Record<string, string>;
  };
  error: string | null;
  requested_by: { id: number; name: string } | null;
  activated_at: string | null;
  rolled_back_at: string | null;
  created_at: string | null;
};

export type PaidGrowthMetaExecution = {
  id: number;
  uuid: string;
  status: "queued" | "running" | "completed" | "rolled_back" | "failed" | string;
  mode: "paused_create" | string;
  package_id: number;
  package_uuid: string | null;
  graph_version: string;
  ad_account_id: string;
  source_asset_id: string | null;
  image_hash: string | null;
  campaign_id: string | null;
  adset_id: string | null;
  creative_id: string | null;
  ad_id: string | null;
  preflight: Record<string, unknown>;
  responses: Record<string, unknown>;
  remote_status: {
    before?: Record<string, {
      id?: string | null;
      exists?: boolean | null;
      status?: string | null;
      effective_status?: string | null;
      http_status?: number;
      error?: string;
    }>;
    violations?: string[];
    auto_repause?: Record<string, {
      success?: boolean;
      http_status?: number;
      response?: Record<string, unknown>;
    }>;
    after?: Record<string, {
      id?: string | null;
      exists?: boolean | null;
      status?: string | null;
      effective_status?: string | null;
      http_status?: number;
      error?: string;
    }>;
    safe_after_sync?: boolean;
    synced_at?: string;
    activation?: {
      event_uuid?: string;
      requested_by_user_id?: number;
      activated_at?: string | null;
      statuses?: Record<string, {
        id?: string;
        status?: string | null;
        effective_status?: string | null;
      }>;
      daily_budget?: number | string;
      currency?: string;
      human_confirmation_required?: boolean;
      automatic_agent_activation?: boolean;
    };
    manual_pause?: {
      reason?: string;
      requested_by_user_id?: number;
      objects?: Record<string, {
        attempted?: boolean;
        success?: boolean;
        reason?: string;
        http_status?: number;
        error?: string;
      }>;
      verified_statuses?: Record<string, {
        id?: string;
        status?: string | null;
        effective_status?: string | null;
        http_status?: number;
      }>;
      all_paused?: boolean;
      errors?: Record<string, string>;
      paused_at?: string;
    };
  };
  last_remote_synced_at: string | null;
  safety_violation_at: string | null;
  remote_deleted_at: string | null;
  remote_delete_audit: {
    objects?: Record<string, {
      attempted?: boolean;
      success?: boolean;
      reason?: string;
      http_status?: number;
      error?: string;
    }>;
    success?: boolean;
    requested_by_user_id?: number;
    attempted_at?: string;
  };
  rollback: Record<string, {
    attempted?: boolean;
    success?: boolean;
    http_status?: number;
    error?: string;
    response?: Record<string, unknown>;
  }>;
  safety_snapshot: Record<string, boolean | number | string | null>;
  error: string | null;
  created_by: { id: number; name: string } | null;
  started_at: string | null;
  completed_at: string | null;
  latest_performance_snapshot: PaidGrowthMetaPerformanceSnapshot | null;
  latest_activation_event: PaidGrowthMetaActivationEvent | null;
  created_at: string | null;
};

export type PaidGrowthMetaExecutionState = {
  execution_enabled: boolean;
  paused_write_enabled: boolean;
  paused_safety_monitor_enabled: boolean;
  activation_enabled: boolean;
  activation_allowed: boolean;
  automatic_activation_allowed: false;
  real_money_activation_allowed: boolean;
  executions: PaidGrowthMetaExecution[];
};

export type PaidGrowthExecutionPackage = {
  id: number;
  uuid: string;
  status: "draft" | "approved" | "rejected" | string;
  version: number;
  draft_id: number;
  draft_uuid: string | null;
  graph_version: string;
  ad_account_id: string;
  page_id: string;
  instagram_actor_id: string | null;
  pixel_id: string | null;
  currency: string | null;
  daily_budget_major: string | number | null;
  daily_budget_minor: number | null;
  copy_snapshot: {
    primary_text?: string;
    headline?: string;
    description?: string;
    cta?: string;
    proof_points?: string[];
    claims_guardrail_notes?: string[];
    source?: string;
    copy_requires_human_approval?: boolean;
  };
  campaign_payload: Record<string, unknown>;
  adset_payload: Record<string, unknown>;
  creative_payload: Record<string, unknown>;
  ad_payload: Record<string, unknown>;
  readiness: {
    strategy_draft_approved?: boolean;
    meta_connection_ready?: boolean;
    ad_account_ready?: boolean;
    page_actor_ready?: boolean;
    instagram_actor_ready?: boolean;
    pixel_ready?: boolean;
    budget_currency_matches?: boolean;
    budget_minor_units_resolved?: boolean;
    country_targeting_ready?: boolean;
    copy_generated?: boolean;
    real_media_snapshot_ready?: boolean;
    media_upload_to_meta_pending?: boolean;
    meta_validate_only_pending?: boolean;
    execution_package_approved?: boolean;
    paused_object_creation_ready?: boolean;
    activation_allowed?: boolean;
    real_money_execution_allowed?: boolean;
  };
  safety_constraints: Record<string, boolean>;
  created_by: { id: number; name: string } | null;
  approved_by: { id: number; name: string } | null;
  approved_at: string | null;
  rejected_by: { id: number; name: string } | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  expires_at: string | null;
  created_at: string | null;
};

export type PaidGrowthAdDraft = {
  id: number;
  uuid: string;
  status: "draft" | "approved" | "rejected" | string;
  version: number;
  plan_id: number;
  plan_item_id: number;
  product_name: string | null;
  audience_type: string | null;
  objective_intent: string;
  destination: string;
  currency: string | null;
  daily_budget: string | number | null;
  selected_ad_account_id: string | null;
  commercial_snapshot: {
    product_key?: string | null;
    product_name?: string | null;
    verified_product_id?: number | null;
    commercial_goal?: string | null;
    primary_kpi?: string | null;
    revenue_opportunity_id?: string | null;
    market_opportunity_uuid?: string | null;
    priority_score?: number | null;
    confidence?: number | null;
    plan_uuid?: string | null;
    plan_item_id?: number | null;
  };
  targeting_snapshot: {
    audience_type?: string | null;
    audience_hypothesis?: string | null;
    geography?: {
      country?: string;
      region?: string;
      city?: string;
    };
    exclusions?: string[];
    commercial_segment_only?: boolean;
    named_person_targeting_forbidden?: boolean;
    sensitive_traits_forbidden?: boolean;
    required_capability?: string | null;
  };
  creative_snapshot: {
    source_asset_ids?: number[];
    requested_source_asset_ids?: number[];
    creative_direction?: string | null;
    product_name?: string | null;
    assets?: Array<{
      id?: number;
      uuid?: string;
      asset_type?: string;
      title?: string | null;
      orientation?: string | null;
      summary?: string | null;
      domain_summary?: string | null;
      profile_confidence?: string | null;
    }>;
    real_media_only?: boolean;
  };
  meta_payload_preview: {
    api_call_allowed?: boolean;
    campaign?: Record<string, unknown>;
    ad_set?: Record<string, unknown>;
    creative?: Record<string, unknown>;
    missing_execution_resolution?: string[];
  };
  readiness: {
    meta_account_verified?: boolean;
    verified_product?: boolean;
    real_tenant_media?: boolean;
    budget_guardrail_ready?: boolean;
    commercial_audience_only?: boolean;
    sensitive_targeting_forbidden?: boolean;
    audience_capability_ready?: boolean;
    audience_capability_required?: string | null;
    creative_actor_ready?: boolean;
    creative_actor_required?: string | null;
    destination_capability_ready?: boolean;
    destination_capability_required?: string | null;
    human_approval?: boolean;
    approval_locked?: boolean;
    execution_build_ready?: boolean;
    real_money_execution_allowed?: boolean;
  };
  safety_constraints: Record<string, boolean>;
  created_by: { id: number; name: string } | null;
  approved_by: { id: number; name: string } | null;
  approved_at: string | null;
  rejected_by: { id: number; name: string } | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  expires_at: string | null;
  created_at: string | null;
};

export type PaidGrowthPlanItem = {
  id: number;
  sequence: number;
  market_opportunity_uuid: string | null;
  revenue_opportunity_id: string | null;
  product_key: string | null;
  product_name: string;
  commercial_goal: string;
  primary_kpi: string;
  audience_type:
    | "broad_acquisition"
    | "warm_engagement"
    | "website_retargeting"
    | "customer_repeat"
    | "customer_seed_expansion";
  audience_hypothesis: string;
  audience_constraints: {
    analysis_mode?: "cold_start_market" | string;
    historical_private_data_used?: boolean;
    product_source?: "verified_business_knowledge" | "observed_current_media" | string;
    commercial_segment_only?: boolean;
    sensitive_traits_forbidden?: boolean;
    named_person_targeting_forbidden?: boolean;
    requirements?: {
      external_capability_required?: boolean;
      capability?: string | null;
    };
    geography?: {
      country?: string;
      region?: string;
      city?: string;
    };
    exclusions?: string[];
    aggregated_paid_performance_used?: boolean;
    ai_proposed_budget_share_percent?: number;
    product_audience_intelligence?: {
      ready: boolean;
      reason?: string;
      best_age_bands?: string[];
      best_opportunity_score?: number | null;
      confidence?: number;
      age_band_scores?: Array<{
        age_band: string;
        opportunity_score: number;
        confidence: number;
        support_level: string;
        occasions?: string[];
        buyer_contexts?: string[];
      }>;
      matched_rows?: Array<Record<string, unknown>>;
      rule?: string;
    };
    competitor_intelligence?: {
      ready: boolean;
      reason?: string;
      dominant_formats?: Record<string, number>;
      repeated_patterns?: number;
      saturation_signal?: string;
      patterns?: Array<Record<string, unknown>>;
      rule?: string;
    };
    occasion_intelligence?: {
      ready: boolean;
      reason?: string;
      best_occasion?: string | null;
      best_phase?: string | null;
      best_peak_date?: string | null;
      days_until_peak?: number | null;
      best_urgency_score?: number | null;
      matches?: Array<Record<string, unknown>>;
      rule?: string;
    };
    creative_audience_intelligence?: {
      ready: boolean;
      reason?: string;
      best_asset_id?: number;
      best_match_score?: number | null;
      recommended_asset_ids?: number[];
      ranked_assets?: Array<{
        asset_id: number;
        asset_type: string;
        selected_by_ai: boolean;
        match_score: number;
        product_fit_score: number;
        occasion_fit_score: number;
        format_fit_score: number;
        profile_confidence: number;
      }>;
      rule?: string;
    };
    specialist_council?: {
      specialists: Record<string, {
        status: string;
        score: number;
        recommendation: string;
        evidence_basis: string[];
      }>;
      consensus_score: number;
      consensus_status: string;
      score_spread: number;
      disagreement_detected: boolean;
      recommended_next_experiment?: {
        field_key: string;
        control_value: string;
        challenger: string;
        current_confidence: number;
        causal_status: string;
        primary_metric: string;
        secondary_metrics: string[];
        test_rule: string;
        decision_rule: string;
      } | null;
      rules?: Record<string, boolean>;
    };
    counterfactual_critic?: {
      agent: "counterfactual_critic" | string;
      verdict: "approve" | "approve_with_test" | "research_first" | "block" | string;
      challenge_score: number;
      prelaunch_score_reviewed: number;
      strongest_case_against: string;
      strongest_case_for: string;
      plan_can_be_wrong_because: Array<{
        key: string;
        severity: "low" | "medium" | "high" | string;
        reason: string;
        evidence: string[];
      }>;
      contradicting_evidence: Array<{
        field_key?: string;
        type?: string;
        selected_value?: string;
        other_value?: string;
        strength?: string;
        resolution?: string;
      }>;
      correlation_causation_checks: Array<{
        key: string;
        severity: string;
        warning: string;
        resolution: string;
      }>;
      cheaper_alternative_tests: Array<{
        type: string;
        field_key: string;
        control: string;
        challenger: string;
        why_cheaper: string;
        decision_rule: string;
      }>;
      required_actions: string[];
      evidence_balance: {
        support_score: number;
        high_risks: number;
        medium_risks: number;
        contradictions: number;
        causal_warnings: number;
        measured_executions: number;
        attributed_orders: number;
      };
      questions_asked: string[];
      rules: Record<string, boolean>;
    };
    ad_director?: {
      agent: "ad_director" | string;
      decision: "run" | "test" | "research" | "hold" | "block" | string;
      director_score: number;
      reason: string;
      inputs: {
        critic_verdict?: string;
        critic_challenge_score?: number;
        specialist_consensus_score?: number;
        specialist_consensus_status?: string | null;
        prelaunch_score?: number;
        portfolio_role?: string;
        portfolio_expected_value_score?: number;
        portfolio_exploit_allowed?: boolean;
        learning_ready?: boolean;
        measured_executions?: number;
        attributed_orders?: number;
        hypothesis_score?: number;
        conversation_commerce_ready?: boolean;
        meta_connection_ready?: boolean;
        budget_ready?: boolean;
      };
      recommended_test?: Record<string, unknown> | null;
      required_actions: string[];
      gate: {
        ad_draft_allowed: boolean;
        exploit_allowed: boolean;
        execution_package_allowed: boolean;
        real_money_activation_allowed: boolean;
      };
      final_budget_share_percent?: number;
      suggested_daily_budget?: number | null;
      rules: Record<string, boolean>;
    };
    portfolio_intelligence?: {
      role: "exploit" | "explore" | "validate" | string;
      mode: string;
      measured_executions: number;
      order_executions: number;
      attributed_orders: number;
      same_currency_spend: number;
      reliable_attributed_revenue: number;
      observed_roas: number | null;
      verified_gross_margin_percent: number | null;
      observed_contribution_after_ad_spend: number | null;
      observed_contribution_per_ad_spend: number | null;
      smoothed_order_signal_probability_percent: number | null;
      profit_ready: boolean;
      commercial_evidence_ready: boolean;
      expected_value_score: number;
      historical_commercial_score: number;
      uncertainty_score: number;
      hypothesis_alignment: {
        score: number;
        status: string | null;
        field_key: string | null;
        probability_percent: number | null;
        evidence_count: number;
      };
      counterfactual_critic_verdict?: string;
      counterfactual_critic_challenge_score?: number;
      counterfactual_critic_allows_exploit?: boolean;
      final_budget_share_percent: number;
      exploit_component_percent: number;
      explore_component_percent: number;
      suggested_daily_budget: number | null;
      expected_daily_contribution_after_ad_spend: number | null;
      expected_contribution_ready: boolean;
      expectation_caveat: string;
      allocation_reason: string;
      currency?: string | null;
    };
    decision_quality?: {
      field_status_counts?: Record<string, number>;
      research_gaps?: Array<{
        field_key: string;
        level: string;
        reason: string;
      }>;
      evidence_contradictions?: Array<{
        field_key: string;
        type: string;
        selected_value: string;
        other_value: string;
        strength: string;
        resolution: string;
      }>;
      prelaunch_simulation?: {
        overall_score: number;
        classification: string;
        score_components?: Record<string, number>;
        challenger_tests?: Array<{
          field_key: string;
          current_value: string;
          challenger: string;
          test_rule: string;
        }>;
        note?: string;
      };
    };
    meta_field_recommendations?: Record<string, {
      value: string;
      reason: string;
      evidence: string[];
      confidence: number;
      verification_level?: "verified" | "directional" | "hypothesis" | "blocked";
      verification_basis?: Array<
        | "external_market"
        | "tenant_verified"
        | "meta_capability"
        | "real_asset"
        | "user_constraint"
        | "seasonality"
        | "first_party_performance"
      >;
      evidence_urls?: string[];
      source_types?: string[];
      caveat?: string;
      evidence_source_domains?: number;
      server_verified?: boolean;
      first_party_learning?: Record<string, unknown> | null;
      alternative_test: string;
    }>;
    experiment_design?: {
      hypothesis?: string;
      control?: string;
      variant?: string;
      single_variable?: string;
      duration_days?: number;
      primary_success_metric?: string;
      stop_condition?: string;
      scale_condition?: string;
    };
  };
  creative_asset_ids: number[];
  creative_direction: string;
  destination: "website" | "instagram_dm" | "landing_page";
  optimization_goal:
    | "purchase"
    | "conversion"
    | "qualified_lead"
    | "messaging_conversation";
  suggested_daily_budget: string | number | null;
  budget_share_percent: number | null;
  priority_score: number;
  confidence: number;
  readiness:
    | "planning_only"
    | "waiting_for_asset"
    | "needs_meta_capability";
  evidence: string[];
  assumptions: string[];
  safety_constraints: Record<string, boolean>;
};

export type PaidGrowthState = {
  enabled: boolean;
  execution_mode: "planning_only";
  analysis_mode?: "cold_start_market" | string;
  historical_private_data_used?: boolean;
  real_money_execution_allowed: false;
  learning?: {
    window_days: number;
    ready: boolean;
    measured_executions: number;
    total_impressions: number;
    commercial_events: number;
    attributed_orders?: number;
    spend_by_currency: Record<string, number>;
    purchase_value_by_currency: Record<string, number>;
    reliable_field_patterns: Array<Record<string, unknown>>;
    provisional_field_patterns: Array<Record<string, unknown>>;
    prediction_calibration: Record<string, Record<string, number | null>>;
    prediction_vs_actual: Array<Record<string, unknown>>;
    rules: Record<string, boolean>;
  };
  hypothesis_memory?: {
    total: number;
    status_counts: Record<string, number>;
    hypotheses: Array<{
      id: number;
      uuid: string;
      product_key?: string | null;
      product_name?: string | null;
      field_key: string;
      control_value: string;
      challenger_value: string;
      status: string;
      outcome_metric: string;
      control_trials: number;
      control_successes: number;
      challenger_trials: number;
      challenger_successes: number;
      probability_challenger_better: number;
      probability_percent: number;
      expected_lift_percent?: number | null;
      confidence: string;
      evidence_count: number;
      last_evidence_at?: string | null;
    }>;
    rules: Record<string, boolean>;
  };
  conversation_commerce?: {
    window_days: number;
    ready: boolean;
    conversations: number;
    qualified_conversations: number;
    high_intent_conversations: number;
    orders_placed: number;
    cancelled: number;
    stalled_without_order: number;
    average_quality_score: number | null;
    qualified_rate_percent: number;
    high_intent_rate_percent: number;
    conversation_to_order_percent: number;
    qualified_to_order_percent: number;
    quality_bands: Record<string, number>;
    lost_sale_reasons: Array<{
      reason: string;
      count: number;
      share_percent: number;
      high_confidence: number;
      evidence_level: string;
    }>;
    top_intents: Array<Record<string, unknown>>;
    rules: Record<string, boolean>;
  };
  meta_ads_connection: {
    configured: boolean;
    connected: boolean;
    status: string;
    selected_ad_account: {
      id: string;
      name: string | null;
      currency: string | null;
      timezone_name: string | null;
    } | null;
    required_permissions_ready: boolean;
    execution_allowed: false;
    reason: string | null;
  };
  model: string;
  latest_run: {
    id: number;
    uuid: string;
    status: "queued" | "running" | "completed" | "failed" | string;
    trigger: string;
    request: {
      daily_test_budget?: number | null;
      currency?: string | null;
      max_items?: number | null;
      execution_mode?: string;
      analysis_mode?: string;
    };
    result: {
      plan_uuid?: string;
      items?: number;
      summary?: string | null;
      confidence?: number | null;
      execution_mode?: string;
    };
    error: string | null;
    started_at: string | null;
    completed_at: string | null;
  } | null;
  active_plan: {
    id: number;
    uuid: string;
    status: string;
    execution_mode: "planning_only";
    objective: string;
    currency: string | null;
    suggested_daily_test_budget: string | number | null;
    max_daily_budget_guardrail: string | number | null;
    confidence: number | null;
    summary: string | null;
    rules: Record<string, unknown>;
    portfolio_intelligence?: {
      mode: string;
      profit_optimization_ready: boolean;
      commercial_exploitation_ready: boolean;
      target_exploitation_share_percent: number;
      target_exploration_share_percent: number;
      actual_exploitation_share_percent: number;
      actual_exploration_share_percent: number;
      role_counts: Record<string, number>;
      daily_budget_guardrail?: number | null;
      currency?: string | null;
      items: number;
      direct_attributed_orders: number;
      direct_attributed_order_executions: number;
      profit_ready_executions: number;
      rules: Record<string, boolean>;
    } | null;
    ad_director?: {
      agent: "ad_director" | string;
      decision: "run" | "test" | "research" | "hold" | "block" | string;
      director_score: number;
      items: Array<{
        plan_item_id: number;
        product_name: string;
        decision: string;
        director_score: number;
        reason: string;
      }>;
      priority_order: Array<{
        plan_item_id: number;
        product_name: string;
        decision: string;
        director_score: number;
        reason: string;
      }>;
      decision_counts: Record<string, number>;
      execution_policy: Record<string, string>;
      rules: Record<string, boolean>;
    } | null;
    planned_at: string | null;
    items: PaidGrowthPlanItem[];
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
  autopilot_ready?: boolean;
  required_autopilot_stages?: string[];
  missing_autopilot_stages?: string[];
  content_generation?: {
    photo_generation_available: boolean;
    story_generation_available: boolean;
    story_video_generation_available: boolean;
    reel_generation_available: boolean;
    usable_reel_sources: number;
    reel_block_code?: string | null;
    reel_block_reason?: string | null;
    carousel_generation_available: boolean;
    generatable_content_types: string[];
  };
  instagram?: {
    connected: boolean;
    username: string | null;
    token_present: boolean;
    token_valid: boolean;
    publish_scope_granted: boolean;
    insights_scope_granted: boolean;
    insights_ready: boolean;
    sync_ready: boolean;
  };
  stages: Record<string, boolean>;
  agent_controls?: {
    available: string[];
    overrides: Record<string, boolean>;
  };
  stop_after: string;
  safety: Record<string, boolean>;
};

export type AutopilotStep = {
  id: number;
  sequence: number;
  stage: string;
  status: "pending" | "running" | "completed" | "skipped" | "failed" | "waiting_for_asset";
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
  status: "queued" | "running" | "completed" | "failed" | "cancelled" | "waiting_for_asset";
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
export type AgentCommandPipelineItem = {
  key: string;
  label: string;
  stage: string;
  status: "waiting" | "running" | "completed" | "skipped" | "failed" | "waiting_for_asset";
  attempt: number;
  started_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
  error: string | null;
};

export type AgentCommandEvent = {
  id: number;
  agent_key: string;
  agent_label: string;
  event_type: string;
  title: string;
  message: string | null;
  input_summary: Record<string, unknown>;
  output_summary: Record<string, unknown>;
  metadata: Record<string, unknown>;
  occurred_at: string | null;
};

export type AgentCommandRun = {
  id: number;
  uuid: string;
  status: string;
  trigger: string;
  mode: string;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
  duration_ms?: number | null;
  completed_agents: number;
  total_agents: number;
  estimated_cost_usd: number | null;
};

export type AgentCommandCurrentAgent = {
  key: string;
  label: string;
  status: string;
  description: string;
  input_summary: Record<string, unknown>;
  decision_summary: string | null;
  output_summary: Record<string, unknown>;
  handoff_to: string | null;
  duration_ms: number | null;
  confidence: unknown;
  events: AgentCommandEvent[];
};

export type AgentCommandOverviewItem = {
  key: string;
  label: string;
  status: string;
  summary: string;
  handoff_to: string | null;
};

export type AgentCommandHandoff = {
  from: string;
  from_label: string;
  to: string;
  to_label: string;
  message: string | null;
  occurred_at: string | null;
};

export type DirectorAssetRequest = {
  id: number;
  uuid: string;
  status: "waiting" | "fulfilled" | "declined" | "superseded";
  asset_type: "image" | "video";
  subject: string;
  quantity: number;
  rationale: string | null;
  match_terms: string[];
  strategy_context: Record<string, unknown>;
  fulfilled_asset_ids: number[];
  requested_at: string | null;
  fulfilled_at: string | null;
  declined_at: string | null;
};

export type RevenueOpportunity = {
  id: string;
  title: string;
  product_or_offer: string;
  commercial_goal: string;
  funnel_stage: string;
  target_audience: string;
  sales_score: number;
  confidence: "low" | "medium" | "high";
  purchase_intent_score: number;
  tenant_fit_score: number;
  market_demand_score: number;
  seasonality_score: number;
  media_readiness_score: number;
  competition_opportunity_score: number;
  expected_value_class: "low" | "medium" | "high" | "unknown";
  recommended_formats: string[];
  offer_angle: string;
  cta_strategy: string;
  evidence: string[];
  assumptions: string[];
  required_media: Array<{
    subject: string;
    asset_type: "image" | "video";
    min_count: number;
    rationale: string;
    match_terms: string[];
  }>;
  execution_readiness: "ready" | "waiting_for_asset" | "needs_business_fact" | "experimental";
  test_type: "exploit" | "explore";
  rationale: string;
};

export type RevenueIntelligenceState = {
  id: number;
  uuid: string;
  status: string;
  confidence: "low" | "medium" | "high" | null;
  summary: string | null;
  market_scope: { label?: string; basis?: string };
  objective: { primary?: string; optimization_rule?: string };
  funnel_diagnosis: {
    primary_bottleneck?: string;
    summary?: string;
    evidence?: string[];
  };
  portfolio_strategy: {
    exploit_percent?: number;
    explore_percent?: number;
    rationale?: string;
  };
  opportunities: RevenueOpportunity[];
  next_measurements: string[];
  data_gaps: string[];
  started_at: string | null;
  completed_at: string | null;
};

export type AgentCommandCenterState = {
  run: AgentCommandRun | null;
  pipeline: AgentCommandPipelineItem[];
  events: AgentCommandEvent[];
  current_agent: AgentCommandCurrentAgent | null;
  agent_overview: AgentCommandOverviewItem[];
  handoffs: AgentCommandHandoff[];
  revenue_intelligence: RevenueIntelligenceState | null;
  ad_director: {
    plan_id: number;
    plan_uuid: string;
    agent: string;
    decision: "run" | "test" | "research" | "hold" | "block" | string;
    director_score: number | null;
    decision_counts: Record<string, number>;
    priority_order: Array<{
      plan_item_id: number;
      product_name: string;
      decision: string;
      director_score: number;
      reason: string;
    }>;
    execution_policy: Record<string, string>;
    rules: Record<string, boolean>;
    items: Array<{
      plan_item_id: number;
      product_name: string;
      decision: string;
      director_score: number | null;
      reason: string | null;
      draft_allowed: boolean;
      exploit_allowed: boolean;
      budget_share_percent: number | null;
    }>;
    planned_at: string | null;
  } | null;
  asset_requests: DirectorAssetRequest[];
  recent_runs: AgentCommandRun[];
};
