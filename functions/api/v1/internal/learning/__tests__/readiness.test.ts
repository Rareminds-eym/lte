import { beforeEach, expect, it, vi } from "vitest";
import { signedContext } from "./helpers";

const f = vi.hoisted(() => ({ build: vi.fn(), create: vi.fn() }));
vi.mock("@functions/lib/query-gateway", () => ({ createServiceQueryGateway: f.create }));
vi.mock("@functions/lib/roleReadiness", () => ({ buildRoleReadinessDisplay: f.build }));

import { onRequestPost } from "../readiness";

const userId = "40000000-0000-4000-8000-000000000001";
const learnerId = "50000000-0000-4000-8000-000000000001";
const payload = { userId, learnerId };

beforeEach(() => {
  vi.clearAllMocks();
  f.create.mockReturnValue({});
});

it("returns the score, never the full readiness display, on a passing lookup", async () => {
  f.build.mockResolvedValueOnce({ score: 73, band: "Internship Ready" });
  const response = await onRequestPost(await signedContext("readiness", payload));
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toEqual({ schemaVersion: 1, score: 73, computedAt: expect.any(String) });
  expect(f.build).toHaveBeenCalledWith(expect.anything(), userId);
});

it("fails closed (503, never a partial 200) when there is no active learning path", async () => {
  f.build.mockResolvedValueOnce(null);
  const response = await onRequestPost(await signedContext("readiness", payload));
  expect(response.status).toBe(503);
});

it("fails closed on an unexpected lookup error without leaking internals", async () => {
  f.build.mockRejectedValueOnce(new Error("secret driver internals"));
  const response = await onRequestPost(await signedContext("readiness", payload));
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain("secret driver internals");
});

it.each([{ userId: "not-a-uuid", learnerId }, { ...payload, unexpected: true }])(
  "rejects invalid request %j without database work",
  async (body) => {
    expect((await onRequestPost(await signedContext("readiness", body))).status).toBe(400);
    expect(f.build).not.toHaveBeenCalled();
  },
);

it("rejects malformed JSON before database work", async () => {
  expect((await onRequestPost(await signedContext("readiness", undefined, "{"))).status).toBe(400);
  expect(f.build).not.toHaveBeenCalled();
});

it("rejects unsigned access before database work", async () => {
  const ctx = await signedContext("readiness", payload);
  ctx.request.headers.delete("x-lte-signature");
  expect((await onRequestPost(ctx)).status).toBe(401);
  expect(f.build).not.toHaveBeenCalled();
});
