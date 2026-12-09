import { CoreRequestSchema, CoreOutputSchema, serializeCoreIdentity } from '@rareminds-eym/ai-protocol';
import type { LteEnv } from '../types';

export type CoreEvaluationEnv = Pick<LteEnv, 'AI_CORE_LTE_ASSERT_SECRET' | 'AI_SERVICE'>;
export class CoreEvaluationPendingError extends Error {
  constructor(readonly executionId: string) { super('AI evaluation is pending; reconcile the existing execution'); this.name = 'CoreEvaluationPendingError'; }
}
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha = async (value: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(v => v.toString(16).padStart(2, '0')).join('');

/** Called only after LTE has authorized and loaded the owned submission. */
export async function callCoreEvaluation(env: CoreEvaluationEnv, actorId: string, submissionId: string, system: string, content: string) {
  if (!env.AI_SERVICE || !env.AI_CORE_LTE_ASSERT_SECRET || env.AI_CORE_LTE_ASSERT_SECRET.length < 32) throw new Error('AI core binding/signing configuration unavailable');
  const revision = await sha(JSON.stringify([system, content]));
  const request = CoreRequestSchema.parse({ contractVersion: 'core/1', requestId: crypto.randomUUID(),
    operationId: `evaluation:${submissionId}:${revision}`.slice(0, 128), executionAssertion: 'preparing',
    actor: { actorId, product: 'lte' }, action: 'artifact.evaluate', actionVersion: '1', mode: 'response',
    input: { sessionId: submissionId, prompt: { id: 'lte.artifact.evaluation', version: '1', system },
      message: content, history: [], evidence: [], outputSchemaId: 'artifact-evaluation/1' } });
  const now = Date.now();
  const claims = { issuer: 'lte', audience: 'ai-api', action: 'intelligentCore.artifact.evaluate', userId: actorId, product: 'lte',
    entitlements: ['artifact.evaluate'], issuedAt: now, expiresAt: now + 60000, operationId: request.operationId,
    sessionId: submissionId, workerInputHash: await sha(serializeCoreIdentity(request)) };
  const payload = b64url(new TextEncoder().encode(JSON.stringify(claims)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.AI_CORE_LTE_ASSERT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  request.executionAssertion = `v1.${payload}.${b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))))}`;
  let response: Response;
  let body: { data?: unknown; error?: { code?: string } };
  try {
    response = await env.AI_SERVICE.intelligentCore(request);
    body = await response.json() as typeof body;
  } catch {
    // An uncertain transport acknowledgement cannot justify another inference
    // or a final human-review write over an execution that may still complete.
    throw new CoreEvaluationPendingError(request.operationId);
  }
  if (!response.ok) throw new Error(`AI core evaluation unavailable (${body.error?.code ?? 'unknown'})`);
  const duplicate = body.data as { duplicate?: unknown; executionId?: unknown } | undefined;
  if (duplicate?.duplicate === true && typeof duplicate.executionId === 'string') throw new CoreEvaluationPendingError(duplicate.executionId);
  const output = CoreOutputSchema.safeParse(body.data);
  if (!output.success || !output.data.model) throw new Error('AI core result pending or invalid; do not repeat inference');
  return output.data;
}
