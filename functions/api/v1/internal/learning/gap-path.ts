import { internalEndpoint } from "@functions/lib/catalog/internal-auth";
import { createServiceQueryGateway } from "@functions/lib/query-gateway";
import type { QueryGatewayReadPolicy } from "@functions/lib/query-gateway";
import { gapPathRequestSchema } from "@functions/schemas/learning";
import { LEARNING_MESSAGES } from "@functions/shared/learningConfig";
import { apiLogger } from "@functions/shared/logger";

// Resolves the capability's role-sequence row(s): user_capabilities is keyed by
// (user_id, role_sequence_id), not directly by capability_id.
const roleSequenceByCapabilityReadPolicy = {
  table: "role_capability_sequence",
  operation: "read",
  columns: ["id"],
  filters: ["capability_id"],
} as const satisfies QueryGatewayReadPolicy;

// Most-recently-updated user_capabilities row across any role sequence for this
// capability — a learner can only be gapped against one current level per capability.
const userCapabilityByRoleSequenceReadPolicy = {
  table: "user_capabilities",
  operation: "read",
  columns: ["current_level", "updated_at"],
  filters: ["user_id", "role_sequence_id"],
  sorts: ["updated_at"],
  maxPageSize: 50,
} as const satisfies QueryGatewayReadPolicy;

// Shortest continuous level-transition path: only published+active levels count,
// ordered by level_scale.level_no (1-5), never by levels.id or level_code.
const publishedLevelsByCapabilityReadPolicy = {
  table: "levels",
  operation: "read",
  select: "id,title,capability_id,status,is_active,level_scale(level_no)",
  filters: ["capability_id", "status", "is_active"],
  maxPageSize: 5,
} as const satisfies QueryGatewayReadPolicy;

interface LevelRow {
  id: string;
  title: string;
  level_scale?: { level_no: number } | Array<{ level_no: number }>;
}

function levelNoOf(row: LevelRow): number | null {
  const scale = Array.isArray(row.level_scale) ? row.level_scale[0] : row.level_scale;
  return typeof scale?.level_no === "number" ? scale.level_no : null;
}

/**
 * Signed server-only read. hasPath:false is a normal 200 (no approved path yet, or
 * already at/above the required level) — only an internal failure is 503, matching
 * the other internal learning endpoints.
 */
export const onRequestPost = internalEndpoint(async (context, body, correlation) => {
  const parsed = gapPathRequestSchema.safeParse(JSON.parse(body));
  if (!parsed.success) {
    return Response.json({ error: LEARNING_MESSAGES.invalidGapPathRequest }, { status: 400 });
  }
  const { userId, capabilityId, requiredLevel } = parsed.data;
  try {
    const qb = createServiceQueryGateway(context.env, correlation);

    const roleSequences = (await qb.read(roleSequenceByCapabilityReadPolicy, {
      filters: [{ column: "capability_id", op: "eq", value: capabilityId }],
    })) as Array<{ id: string }> | null;
    const roleSequenceIds = (roleSequences ?? []).map((r) => r.id);

    let currentLevel = 0;
    if (roleSequenceIds.length > 0) {
      const userCapabilities = (await qb.read(userCapabilityByRoleSequenceReadPolicy, {
        filters: [
          { column: "user_id", op: "eq", value: userId },
          { column: "role_sequence_id", op: "in", value: roleSequenceIds },
        ],
        sort: [{ column: "updated_at", ascending: false }],
      })) as Array<{ current_level: number; updated_at: string }> | null;
      if (userCapabilities && userCapabilities.length > 0) {
        currentLevel = userCapabilities[0].current_level;
      }
    }

    if (currentLevel >= requiredLevel) {
      return Response.json({ hasPath: true, path: [] });
    }

    const levels = (await qb.read(publishedLevelsByCapabilityReadPolicy, {
      filters: [
        { column: "capability_id", op: "eq", value: capabilityId },
        { column: "status", op: "eq", value: "published" },
        { column: "is_active", op: "eq", value: true },
      ],
    })) as LevelRow[] | null;

    const byLevelNo = new Map<number, LevelRow>();
    for (const row of levels ?? []) {
      const levelNo = levelNoOf(row);
      if (levelNo !== null) byLevelNo.set(levelNo, row);
    }

    const path: { levelId: string; levelNumber: number; courseTitle: string }[] = [];
    for (let levelNo = currentLevel + 1; levelNo <= requiredLevel; levelNo++) {
      const row = byLevelNo.get(levelNo);
      if (!row) {
        return Response.json({ hasPath: false, reason: "NO_APPROVED_PATH" });
      }
      path.push({ levelId: row.id, levelNumber: levelNo, courseTitle: row.title });
    }

    return Response.json({ hasPath: true, path });
  } catch (error) {
    apiLogger.error(LEARNING_MESSAGES.gapPathUnavailable, error, correlation);
    return Response.json({ error: LEARNING_MESSAGES.gapPathUnavailable }, { status: 503 });
  }
});
