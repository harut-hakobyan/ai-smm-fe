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
  connected_at: string | null;
  token_expires_at: string | null;
};
