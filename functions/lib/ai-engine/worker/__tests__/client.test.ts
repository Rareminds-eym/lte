import { CoreRequestSchema, serializeCoreIdentity } from "@rareminds-eym/ai-protocol";
import { describe, expect, it, vi } from "vitest";
import type { EvaluationWorkerRequest } from "../client";
import {
  AiWorkerAccessError,
  ARTIFACT_EVALUATION_MODEL,
  callArtifactEvaluationWorker,
} from "../client";

const secret = "test-service-secret-with-at-least-32-characters";
const input: EvaluationWorkerRequest = {
  actorId: "learner-1",
  submissionId: "11111111-1111-4111-8111-111111111111",
  attemptNo: 1,
  messages: [
    { role: "system", content: "Apply the authorized LTE rubric." },
    { role: "user", content: "Learner evidence" },
  ],
};
const completed = () =>
  Response.json({
    success: true,
    data: {
      executionId: "execution",
      text: "{}",
      model: ARTIFACT_EVALUATION_MODEL,
    },
  });
const decode = (value: string | undefined): Uint8Array<ArrayBuffer> => {
  if (!value) throw new Error("Missing assertion signature component");
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
};

describe("LTE AI Worker adapter", () => {
  it("signs platform, learner, action, stable submission operation and complete input identity", async () => {
    const intelligentCore = vi.fn().mockImplementation(completed);
    const env = { AI_SERVICE_SECRET: secret, AI_SERVICE: { intelligentCore } };
    expect(await callArtifactEvaluationWorker(env, input)).toBe("{}");
    await callArtifactEvaluationWorker(env, input);
    const request = CoreRequestSchema.parse(intelligentCore.mock.calls[0]?.[0]);
    const retry = CoreRequestSchema.parse(intelligentCore.mock.calls[1]?.[0]);
    expect(request.actor).toEqual({ actorId: "learner-1", product: "lte" });
    expect(request.operationId).toBe(retry.operationId);
    expect(request.input.outputSchemaId).toBe("artifact-evaluation/1");
    const [, payload, signature] = request.executionAssertion.split(".");
    const claims = JSON.parse(new TextDecoder().decode(decode(payload)));
    expect(claims).toMatchObject({
      issuer: "lte",
      action: "intelligentCore.artifact.evaluate",
      userId: "learner-1",
      operationId: request.operationId,
      entitlements: ["artifact.evaluate"],
    });
    const hash = new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(serializeCoreIdentity(request)),
      ),
    );
    expect(claims.workerInputHash).toBe(
      [...hash].map((v) => v.toString(16).padStart(2, "0")).join(""),
    );
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    expect(
      await crypto.subtle.verify("HMAC", key, decode(signature), new TextEncoder().encode(payload)),
    ).toBe(true);
    expect(claims.expiresAt - claims.issuedAt).toBe(60000);
  });
  it("rejects missing configuration and invalid server identity before dispatch", async () => {
    const intelligentCore = vi.fn();
    for (const candidate of [
      { ...input, actorId: "" },
      { ...input, submissionId: "bad" },
    ]) {
      await expect(
        callArtifactEvaluationWorker(
          { AI_SERVICE_SECRET: secret, AI_SERVICE: { intelligentCore } },
          candidate,
        ),
      ).rejects.toThrow();
    }
    await expect(
      callArtifactEvaluationWorker(
        { AI_SERVICE_SECRET: "short", AI_SERVICE: { intelligentCore } },
        input,
      ),
    ).rejects.toThrow();
    expect(intelligentCore).not.toHaveBeenCalled();
  });
  it("does not redispatch after a lost acknowledgement", async () => {
    const intelligentCore = vi.fn().mockRejectedValue(new Error("connection interrupted"));
    await expect(
      callArtifactEvaluationWorker(
        { AI_SERVICE_SECRET: secret, AI_SERVICE: { intelligentCore } },
        input,
      ),
    ).rejects.toThrow("connection interrupted");
    expect(intelligentCore).toHaveBeenCalledTimes(1);
  });
  it.each([
    "UNAUTHORIZED",
    "FEATURE_ACCESS_DENIED",
    "IDEMPOTENCY_CONFLICT",
  ])("preserves %s as a hard denial", async (code) => {
    const intelligentCore = vi
      .fn()
      .mockResolvedValue(Response.json({ error: { code } }, { status: 403 }));
    await expect(
      callArtifactEvaluationWorker(
        { AI_SERVICE_SECRET: secret, AI_SERVICE: { intelligentCore } },
        input,
      ),
    ).rejects.toBeInstanceOf(AiWorkerAccessError);
  });
  it("rejects pending, malformed and unexpected-model replies", async () => {
    for (const data of [
      { executionId: "e", duplicate: true },
      {},
      { executionId: "e", text: "{}", model: "other/model" },
    ]) {
      const intelligentCore = vi.fn().mockResolvedValue(Response.json({ data }));
      await expect(
        callArtifactEvaluationWorker(
          { AI_SERVICE_SECRET: secret, AI_SERVICE: { intelligentCore } },
          input,
        ),
      ).rejects.toThrow();
      expect(intelligentCore).toHaveBeenCalledTimes(1);
    }
  });
});
