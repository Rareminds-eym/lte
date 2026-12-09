import type { MembershipStatus } from "@rareminds-eym/auth-core";

export interface R2BucketBinding {
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: unknown,
  ): Promise<unknown>;
  get(key: string, options?: unknown): Promise<unknown>;
  head(key: string): Promise<unknown>;
  delete(key: string | string[]): Promise<void>;
  list?(options: { prefix: string; cursor?: string; limit?: number }): Promise<{
    objects: Array<{ key: string }>;
    truncated: boolean;
    cursor?: string;
  }>;
}

export interface AssetsBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface QueueSender {
  send(msg: unknown, opts?: { contentType?: string }): Promise<void>;
}

export interface RateLimitKvBinding {
  list(options: { prefix: string; limit: number; cursor?: string }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
}

export interface LteEnv {
  /** Required by review routes and explicit learning-path refreshes. */
  RATE_LIMIT_KV: RateLimitKvBinding;
  ASSETS: AssetsBinding;
  LTE_SYNC_QUEUE?: QueueSender;
  LTE_ASSET_VALIDATION_QUEUE?: { sendBatch(messages: Array<{ body: unknown }>): Promise<void> };
  SSO_SERVICE: SsoRpcService;
  STORAGE_BUCKET: R2BucketBinding;
  R2_PUBLIC_DOMAIN?: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  COOKIE_DOMAIN?: string;
  SKILLPASSPORT_INTERNAL_URL: string;
  /** Shared server-only signing secret for gateway, certificate, catalogue and learning requests. */
  LTE_INTERNAL_SECRET: string;
  OPENROUTER_API_KEY?: string;
  AI_CORE_LTE_ASSERT_SECRET?: string;
  AI_SERVICE?: { intelligentCore(request: import('@rareminds-eym/ai-protocol').CoreRequest): Promise<Response> };
  BROWSER_RENDERING_API_TOKEN: string;
  CF_ACCOUNT_ID: string;
  CERTIFICATE_VERIFY_BASE_URL: string;
}

export interface SsoSubscriptionSnapshot {
  plan_revision_id?: string;
  lifecycle_state?: Record<string, unknown>;
  lifecycle_policy?: Record<string, unknown>;
  lifecycle_activated_at?: string;
  id: string;
  user_id: string;
  organization_id: string | null;
  plan_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  plan_type: string | null;
  plan_amount: number | null;
  billing_cycle: string | null;
  status: string;
  features: unknown[];
  product_code: string;
  product_id: string | null;
  subscription_start_date: string | null;
  subscription_end_date: string | null;
  updated_at: string | null;
}

export interface PagesContext<Env = LteEnv> {
  request: Request;
  env: Env;
  params: Record<string, string>;
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException: () => void;
  next: (input?: RequestInfo, init?: RequestInit) => Promise<Response>;
  data?: Record<string, unknown>;
}

export interface AuthApiUser {
  id: string;
  email: string;
  org_id: string;
  roles: string[];
  products: string[];
  membership_status: MembershipStatus;
  is_email_verified: boolean;
  user_metadata: Record<string, unknown>;
}

export interface AuthSuccessResponse {
  access_token: string;
  user: AuthApiUser;
  expires_in: number;
}

export interface ErrorResponse {
  success: false;
  error: { message: string; code?: string; details?: unknown };
  error_string?: string;
  requestId?: string;
}

export interface SsoExchangeResponse {
  access_token: string;
  refresh_token: string;
  user: {
    sub: string;
    email: string;
    org_id: string;
    roles: string[];
    products: string[];
    membership_status: MembershipStatus;
    is_email_verified: boolean;
    user_metadata: Record<string, unknown>;
  };
  subscription: SsoSubscriptionSnapshot | null;
  expires_in?: number;
}

export interface SsoServiceBinding {
  getJwks(input: { correlationId: string }): Promise<unknown>;
  exchangeAuthorizationCode(params: {
    code: string;
    state: string;
    redirectUri: string;
    targetApp: string;
    ip?: string;
    ua?: string;
  }): Promise<SsoExchangeResponse>;
  provisionLteAccess(params: {
    userId: string;
    orgId: string;
  }): Promise<{ success: boolean; alreadyProvisioned?: boolean }>;
  [key: string]: unknown;
}

/** Shared contract for the identity RPC methods consumed by LTE reviews. */
export interface SsoRpcService extends SsoServiceBinding {
  getSubscriptionActionContext(
    token: string,
    subscriptionId: string,
    productId: string,
  ): Promise<unknown>;
  getUserById(
    id: string,
  ): Promise<{ email: string; is_blocked: boolean; is_email_verified: boolean } | null>;
  getUserMemberships(
    id: string,
  ): Promise<{ memberships: Array<{ status: string; org_id: string; role: string }> }>;
}
