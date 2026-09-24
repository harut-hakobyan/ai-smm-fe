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

export type SocialMediaItem = {
  id: number;
  tenant_id: number;
  social_connection_id: number;
  platform: string;
  external_id: string;
  media_type: string | null;
  caption: string | null;
  media_url: string | null;
  thumbnail_url: string | null;
  permalink: string | null;
  published_at: string | null;
};
