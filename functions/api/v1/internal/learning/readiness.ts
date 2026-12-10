import { internalEndpoint } from "@functions/lib/catalog/internal-auth";
import { createServiceQueryGateway } from "@functions/lib/query-gateway";
import { buildRoleReadinessDisplay } from "@functions/lib/roleReadiness";
import { readinessRequestSchema } from "@functions/schemas/learning";
import { LEARNING_MESSAGES } from "@functions/shared/learningConfig";
import { apiLogger } from "@functions/shared/logger";

/**
 * Signed server-only read. Never a partial/warning 200: no active learning path (or
 * any failure building the display) is reported as 503, matching skillpassport's
 * fail-closed "temporarily_unavailable" outcome — it must never read as a passing
 * readiness check under any application policy.
 */
export const onRequestPost = internalEndpoint(async (context, body, correlation) => {
  const parsed = readinessRequestSchema.safeParse(JSON.parse(body));
  if (!parsed.success) {
    return Response.json({ error: LEARNING_MESSAGES.invalidReadinessRequest }, { status: 400 });
  }
  try {
    const qb = createServiceQueryGateway(context.env, correlation);
    const display = await buildRoleReadinessDisplay(qb, parsed.data.userId);
    if (!display) {
      return Response.json({ error: LEARNING_MESSAGES.readinessUnavailable }, { status: 503 });
    }
    return Response.json({
      schemaVersion: 1,
      score: display.score,
      computedAt: new Date().toISOString(),
    });
  } catch (error) {
    apiLogger.error(LEARNING_MESSAGES.readinessUnavailable, error, correlation);
    return Response.json({ error: LEARNING_MESSAGES.readinessUnavailable }, { status: 503 });
  }
});
