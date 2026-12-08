import { beforeEach, expect, it, vi } from "vitest";
import { signedContext } from "./helpers";

const f = vi.hoisted(() => ({ read: vi.fn(), create: vi.fn() }));
vi.mock("@functions/lib/query-gateway", () => ({ createServiceQueryGateway: f.create }));

import { onRequestPost } from "../gap-path";

const userId = "40000000-0000-4000-8000-000000000001";
const learnerId = "50000000-0000-4000-8000-000000000001";
const capabilityId = "60000000-0000-4000-8000-000000000001";
const roleSequenceId = "70000000-0000-4000-8000-000000000001";
const basePayload = { userId, learnerId, capabilityId, requiredLevel: 3 };

beforeEach(() => {
  vi.clearAllMocks();
  f.create.mockReturnValue({ read: f.read });
});

it("reports no further path when the learner is already at or above the required level", async () => {
  f.read
    .mockResolvedValueOnce([{ id: roleSequenceId }]) // role_capability_sequence
    .mockResolvedValueOnce([{ current_level: 5, updated_at: "2026-01-01T00:00:00Z" }]); // user_capabilities
  const response = await onRequestPost(await signedContext("gap-path", basePayload));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ hasPath: true, path: [] });
  expect(f.read).toHaveBeenCalledTimes(2);
});

it("returns the contiguous published level path from the learner's current level", async () => {
  f.read
    .mockResolvedValueOnce([{ id: roleSequenceId }])
    .mockResolvedValueOnce([{ current_level: 1, updated_at: "2026-01-01T00:00:00Z" }])
    .mockResolvedValueOnce([
      { id: "level-2", title: "Level 2 course", level_scale: { level_no: 2 } },
      { id: "level-3", title: "Level 3 course", level_scale: { level_no: 3 } },
    ]);
  const response = await onRequestPost(await signedContext("gap-path", basePayload));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    hasPath: true,
    path: [
      { levelId: "level-2", levelNumber: 2, courseTitle: "Level 2 course" },
      { levelId: "level-3", levelNumber: 3, courseTitle: "Level 3 course" },
    ],
  });
});

it("treats a learner with no capability record yet as starting from level 0", async () => {
  f.read
    .mockResolvedValueOnce([{ id: roleSequenceId }])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      { id: "level-1", title: "Level 1 course", level_scale: { level_no: 1 } },
      { id: "level-2", title: "Level 2 course", level_scale: [{ level_no: 2 }] },
      { id: "level-3", title: "Level 3 course", level_scale: { level_no: 3 } },
    ]);
  const response = await onRequestPost(await signedContext("gap-path", basePayload));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    hasPath: true,
    path: [
      { levelId: "level-1", levelNumber: 1, courseTitle: "Level 1 course" },
      { levelId: "level-2", levelNumber: 2, courseTitle: "Level 2 course" },
      { levelId: "level-3", levelNumber: 3, courseTitle: "Level 3 course" },
    ],
  });
});

it("never skips a missing intermediate level — reports no approved path instead", async () => {
  f.read
    .mockResolvedValueOnce([{ id: roleSequenceId }])
    .mockResolvedValueOnce([{ current_level: 1, updated_at: "2026-01-01T00:00:00Z" }])
    .mockResolvedValueOnce([{ id: "level-3", title: "Level 3 course", level_scale: { level_no: 3 } }]);
  const response = await onRequestPost(await signedContext("gap-path", basePayload));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ hasPath: false, reason: "NO_APPROVED_PATH" });
});

it("fails closed on an unexpected lookup error without leaking internals", async () => {
  f.read.mockRejectedValueOnce(new Error("secret driver internals"));
  const response = await onRequestPost(await signedContext("gap-path", basePayload));
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain("secret driver internals");
});

it.each([{ ...basePayload, requiredLevel: 6 }, { ...basePayload, unexpected: true }])(
  "rejects invalid request %j without database work",
  async (body) => {
    expect((await onRequestPost(await signedContext("gap-path", body))).status).toBe(400);
    expect(f.read).not.toHaveBeenCalled();
  },
);

it("rejects unsigned access before database work", async () => {
  const ctx = await signedContext("gap-path", basePayload);
  ctx.request.headers.delete("x-lte-signature");
  expect((await onRequestPost(ctx)).status).toBe(401);
  expect(f.read).not.toHaveBeenCalled();
});
