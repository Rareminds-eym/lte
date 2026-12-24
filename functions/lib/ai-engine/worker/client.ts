import type { LteEnv } from "@functions/lib/types";
import {
  CoreOutputSchema,
  CoreRequestSchema,
  serializeCoreIdentity,
} from "@rareminds-eym/ai-protocol";
import { z } from "zod";

export const ARTIFACT_EVALUATION_MODEL = "google/gemini-2.5-flash";
export interface AiServiceBinding {
  intelligentCore(request: unknown): Promise<Response>;
}
export type EvaluationWorkerEnv = Pick<LteEnv, "AI_SERVICE" | "AI_SERVICE_SECRET">;
export interface EvaluationWorkerRequest {
  actorId: string;
  submissionId: string;
  attemptNo: number;
  messages: Array<{ role: "system" | "user"; content: string }>;
}

const configSchema = z.object({
  AI_SERVICE_SECRET: z.string().min(32),
  AI_SERVICE: z.custom<AiServiceBinding>((value) =>
    Boolean(
      value &&
        typeof value === "object" &&
        "intelligentCore" in value &&
        typeof value.intelligentCore === "function",
    ),
  ),
});
const envelopeSchema = z.object({
  data: z.unknown().optional(),
  error: z.object({ code: z.string() }).passthrough().optional(),
});

export class AiWorkerAccessError extends Error {
  constructor(readonly code: string) {
    super(`AI Worker rejected evaluation authorization: ${code}`);
    this.name = "AiWorkerAccessError";
  }
}

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** Server-only: the caller has already authorized this learner's submission. */
export async function callArtifactEvaluationWorker(
  env: EvaluationWorkerEnv,
  input: EvaluationWorkerRequest,
): Promise<string> {
  const config = configSchema.parse(env);
  const request = CoreRequestSchema.parse({
    contractVersion: "core/1",
    executionAssertion: "preparing",
    requestId: crypto.randomUUID(),
    operationId: `artifact:${input.submissionId}:attempt:${input.attemptNo}`,
    actor: { actorId: input.actorId, product: "lte" },
    action: "artifact.evaluate",
    actionVersion: "2",
    mode: "response",
    input: {
      sessionId: input.submissionId,
      prompt: {
        id: "lte.artifact.evaluation",
        version: "1",
        system: input.messages
          .filter((m) => m.role === "system")
          .map((m) => m.content)
          .join("\n\n"),
      },
      message: input.messages
        .filter((m) => m.role === "user")
        .map((m) => m.content)
        .join("\n\n"),
      history: [],
      evidence: [],
      outputSchemaId: "artifact-evaluation/1",
    },
  });
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(serializeCoreIdentity(request))),
  );
  const now = Date.now();
  const claims = {
    issuer: "lte",
    audience: "ai-api",
    product: "lte",
    userId: input.actorId,
    action: "intelligentCore.artifact.evaluate",
    entitlements: ["artifact.evaluate"],
    sessionId: request.input.sessionId,
    operationId: request.operationId,
    workerInputHash: [...hash].map((v) => v.toString(16).padStart(2, "0")).join(""),
    issuedAt: now,
    expiresAt: now + 60000,
  };
  const encoded = base64url(new TextEncoder().encode(JSON.stringify(claims)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(config.AI_SERVICE_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encoded));
  request.executionAssertion = `v1.${encoded}.${base64url(new Uint8Array(signature))}`;
  // Exactly one dispatch. A lost acknowledgement is never retried at a provider.
  const response = await config.AI_SERVICE.intelligentCore(request);
  const body = envelopeSchema.parse(await response.json());
  if (!response.ok) {
    const code = body.error?.code ?? "DEPENDENCY_UNAVAILABLE";
    if (
      ["UNAUTHORIZED", "FEATURE_ACCESS_DENIED", "INVALID_INPUT", "IDEMPOTENCY_CONFLICT"].includes(
        code,
      )
    )
      throw new AiWorkerAccessError(code);
    throw new Error(`AI Worker evaluation unavailable: ${code}`);
  }
  const result = CoreOutputSchema.parse(body.data);
  if (result.model !== ARTIFACT_EVALUATION_MODEL)
    throw new Error("AI Worker evaluation model differs from the registered LTE model");
  return result.text;
}
