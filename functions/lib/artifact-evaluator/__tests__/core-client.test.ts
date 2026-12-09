import { describe, expect, it } from 'vitest';
import { callCoreEvaluation } from '../core-client';
import { CoreRequestSchema } from '@rareminds-eym/ai-protocol';
import type { CoreEvaluationEnv } from '../core-client';

describe('LTE Intelligent Core adapter', () => {
  it('uses a stable submission revision identity and keeps the prompt platform-owned', async () => {
    const requests: unknown[] = [];
    const env: CoreEvaluationEnv = { AI_CORE_LTE_ASSERT_SECRET: 'lte-only-test-secret-at-least-32-characters',
      AI_SERVICE: { intelligentCore: async request => {
        requests.push(request);
        return Response.json({ success: true, data: { executionId: 'e', text: '{}', model: 'approved-worker-model' } });
      } } };
    const sid = '123e4567-e89b-12d3-a456-426614174000';
    await callCoreEvaluation(env, 'user', sid, 'LTE rubric instructions', 'learner evidence');
    await callCoreEvaluation(env, 'user', sid, 'LTE rubric instructions', 'learner evidence');
    await callCoreEvaluation(env, 'user', sid, 'LTE rubric instructions', 'updated learner evidence');
    const a = CoreRequestSchema.parse(requests[0]);
    const b = CoreRequestSchema.parse(requests[1]);
    const c = CoreRequestSchema.parse(requests[2]);
    expect(a.operationId).toBe(b.operationId);
    expect(c.operationId).not.toBe(a.operationId);
    expect(a.input.prompt.system).toBe('LTE rubric instructions');
    expect(a.actor).toEqual({ actorId: 'user', product: 'lte' });
  });
  it('does not turn a duplicate/pending execution into another provider call', async () => {
    let calls = 0;
    const env: CoreEvaluationEnv = { AI_CORE_LTE_ASSERT_SECRET: 'lte-only-test-secret-at-least-32-characters',
      AI_SERVICE: { intelligentCore: async () => { calls++; return Response.json({ data: { duplicate: true, executionId: 'e' } }); } } };
    await expect(callCoreEvaluation(env, 'user', '123e4567-e89b-12d3-a456-426614174000', 'rubric', 'evidence')).rejects.toThrow('AI evaluation is pending');
    expect(calls).toBe(1);
  });
  it('rejects missing worker configuration before inference', async () => {
    await expect(callCoreEvaluation({}, 'user', '123e4567-e89b-12d3-a456-426614174000', 'rubric', 'evidence')).rejects.toThrow('configuration unavailable');
  });
});
