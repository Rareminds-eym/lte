/**
 * Gold-standard regression suite (Phase 3): pins end-to-end evaluation
 * behaviour (input → canned model response → validated output) so prompt,
 * template or validation changes cannot silently shift outcomes. Any change
 * to the evaluation pipeline must update these fixtures deliberately.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { evaluateArtifactSubmission as evaluateSubmission } from "../../artifact-evaluator";
import { goldStandardFixtures } from "./gold-standard";

const { modelTextProvider } = vi.hoisted(() => ({ modelTextProvider: vi.fn() }));

vi.mock('../../core-client', async importOriginal => {
  const original = await importOriginal<typeof import('../../core-client')>();
  return { ...original, callCoreEvaluation: vi.fn(async (...[env, _actorId, _submissionId, system, content]: Parameters<typeof original.callCoreEvaluation>) => {
    if (!env.AI_SERVICE) throw new Error('AI core binding unavailable');
    return { text: await modelTextProvider(env, { messages: [{ role: 'system', content: system }, { role: 'user', content }] }), model: 'test-model' };
  }) };
});
const evaluateArtifactSubmission = (env: Parameters<typeof evaluateSubmission>[0], input: Parameters<typeof evaluateSubmission>[1]) =>
  evaluateSubmission(env, input, '123e4567-e89b-12d3-a456-426614174000', undefined, { userId: 'user-1' });


describe("gold standard evaluation regression", () => {
  beforeEach(() => {
    modelTextProvider.mockReset();
  });

  for (const fixture of goldStandardFixtures) {
    it(fixture.name, async () => {
      vi.mocked(modelTextProvider).mockResolvedValue(fixture.modelRawResponse);

      const evaluated = await evaluateArtifactSubmission(
        { AI_SERVICE: {} as never } as never,
        fixture.input,
      );

      expect(evaluated.decision).toBe(fixture.expected.decision);
      expect(evaluated.overallScore).toBe(fixture.expected.overallScore);
      expect(evaluated.confidence).toBe(fixture.expected.confidence);
      expect(evaluated.provider).toBe("workers-ai");
      expect(
        evaluated.rubricRows.every((row) => row.evidenceValid === fixture.expected.evidenceValid),
      ).toBe(true);
    });
  }
});
