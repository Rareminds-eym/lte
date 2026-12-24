import { describe, expect, it } from "vitest";
import { validateBackendEnv } from "../env";

const validEnv = {
  ASSETS: { fetch: async () => new Response() },
  RATE_LIMIT_KV: { list: async () => ({ keys: [], list_complete: true }), put: async () => {} },
  BROWSER_RENDERING_API_TOKEN: "test-browser-token",
  CF_ACCOUNT_ID: "a".repeat(32),
  CERTIFICATE_VERIFY_BASE_URL: "https://skillpassport.rareminds.in/verify",
  SSO_SERVICE: {},
  STORAGE_BUCKET: {
    put: () => Promise.resolve({}),
    get: () => Promise.resolve(null),
    head: () => Promise.resolve(null),
    delete: () => Promise.resolve(undefined),
    list: async () => ({ objects: [], truncated: false }),
  },
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SECRET_KEY: "service-role-key",
  SKILLPASSPORT_INTERNAL_URL: "https://skillpassport.example.com",
  LTE_INTERNAL_SECRET: "a-secret-that-is-at-least-32-characters-long",
  AI_SERVICE_SECRET: "test-worker-secret-at-least-32-characters",
  AI_SERVICE: { intelligentCore: async () => new Response() },
};

describe("validateBackendEnv", () => {
  it("requires the AI service binding and a strong server signing secret instead of a provider key", () => {
    const { AI_SERVICE: _binding, ...withoutBinding } = validEnv;
    expect(() => validateBackendEnv(withoutBinding)).toThrow(/AI_SERVICE/);
    expect(() => validateBackendEnv({ ...validEnv, AI_SERVICE_SECRET: "short" })).toThrow(/AI_SERVICE_SECRET/);
    expect(() => validateBackendEnv({ ...validEnv, AI_SERVICE: {} })).toThrow(/AI_SERVICE/);
  });
  it("returns the env when valid", () => {
    expect(validateBackendEnv(validEnv)).toEqual(validEnv);
  });

  it("retains a valid KV binding", () => {
    const kv = { list: async () => ({ keys: [], list_complete: true }), put: async () => {} };
    expect(validateBackendEnv({ ...validEnv, RATE_LIMIT_KV: kv }).RATE_LIMIT_KV).toBe(kv);
  });
  it("rejects a malformed KV binding", () => {
    expect(() => validateBackendEnv({ ...validEnv, RATE_LIMIT_KV: {} })).toThrow(/RATE_LIMIT_KV/);
  });
  it("rejects a missing SSO_SERVICE binding", () => {
    const { SSO_SERVICE: _ignored, ...rest } = validEnv;
    expect(() => validateBackendEnv(rest)).toThrow(/SSO_SERVICE service binding is required/);
  });

  it("rejects a null SSO_SERVICE binding", () => {
    expect(() => validateBackendEnv({ ...validEnv, SSO_SERVICE: null })).toThrow(
      /SSO_SERVICE service binding is required/,
    );
  });

  it("rejects a missing STORAGE_BUCKET binding", () => {
    const { STORAGE_BUCKET: _ignored, ...rest } = validEnv;
    expect(() => validateBackendEnv(rest)).toThrow(/STORAGE_BUCKET must be a valid binding/);
  });

  it("rejects an invalid STORAGE_BUCKET binding", () => {
    expect(() => validateBackendEnv({ ...validEnv, STORAGE_BUCKET: {} })).toThrow(
      /STORAGE_BUCKET must be a valid binding/,
    );
  });

  it("rejects an invalid R2_PUBLIC_DOMAIN", () => {
    expect(() => validateBackendEnv({ ...validEnv, R2_PUBLIC_DOMAIN: "not-a-url" })).toThrow(
      /R2_PUBLIC_DOMAIN must be a valid URL/,
    );
  });

  it("rejects an invalid SUPABASE_URL", () => {
    expect(() => validateBackendEnv({ ...validEnv, SUPABASE_URL: "not-a-url" })).toThrow(
      /SUPABASE_URL must be a valid URL/,
    );
  });

  it("rejects an empty SUPABASE_SECRET_KEY", () => {
    expect(() => validateBackendEnv({ ...validEnv, SUPABASE_SECRET_KEY: "" })).toThrow(
      /SUPABASE_SECRET_KEY must not be empty/,
    );
  });

  it("accepts a missing optional COOKIE_DOMAIN", () => {
    expect(validateBackendEnv(validEnv)).toEqual(validEnv);
  });
});
