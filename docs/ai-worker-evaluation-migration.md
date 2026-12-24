# LTE artifact evaluation through AI Worker

Implemented locally on 2026-12-24. This is the existing synchronous artifact-evaluation flow moved to the governed `core/1` execution boundary. It does not introduce a new asynchronous submission/UI contract or claim production activation.

## Execution and configuration

`LTE authenticated submission → AI_SERVICE.intelligentCore → AI Worker → OpenRouter → google/gemini-2.5-flash`.

- Both initial submission and missing-flow duplicate recovery reach the shared `processAndSaveArtifactEvaluation` implementation.
- LTE keeps the current system prompt, context/evidence preparation, extractability gate, rubric evidence verification, score/decision recomputation, organization review policy, evaluation persistence, XP and progress application.
- The caller signs platform `lte`, learner identity, submission/session ID, action, operation and the complete canonical request hash with `AI_SERVICE_SECRET`. The operation is `artifact:<submission ID>:attempt:<attempt number>`, so replay uses the existing worker execution instead of a fresh inference.
- Action `artifact.evaluate` revision **2** requires prompt `lte.artifact.evaluation/1` and output schema `artifact-evaluation/1`. Revision 2 rejects an older worker registration before that worker can spend on its previous Cloudflare model chain. Deploy compatible worker code before the LTE caller.
- AI Worker pins **only `google/gemini-2.5-flash`**, 4,096 output tokens, temperature 0.2, JSON-object response mode, 30-second provider timeout, 64,000-token execution budget, 174,000-character input limit and 10 requests/minute per registered rate key. There is no secondary-model substitution for this action.
- Funding remains platform-funded, matching the previous LTE provider call; this migration does not introduce a customer wallet debit.
- OpenRouter attempts and generation IDs enter AI Worker's usage outbox and existing cost-evidence reconciliation pipeline. Tests verify trace production, not a live provider's final bill.
- Missing/invalid/unavailable results retain LTE's existing human-review, zero-XP protections. No new automatic provider fallback is added. Signed scope denials and idempotency conflicts propagate without saving a review or awarding XP. Uncertain worker responses are not redispatched directly to OpenRouter.

## Local setup

1. Keep matching `AI_SERVICE_SECRET` values in LTE and AI Worker `.dev.vars` files. Existing local values were already configured and were not printed or rotated during this task.
2. Keep `OPENROUTER_API_KEY` in AI Worker. LTE environment validation now requires its AI binding/secret instead of a provider key.
3. Run SSO and AI Worker. From LTE, `npm run workers:ai` starts the sibling AI Worker; reuse an already-running SkillPassport AI Worker instead of starting a duplicate.
4. Restart LTE with `npm run pages:dev`. Its script and local Wrangler configuration bind `AI_SERVICE=ai-api#AiService`.

Deployed LTE Pages bindings are dashboard-managed. Configure an environment-matched `AI_SERVICE` binding and the matching `AI_SERVICE_SECRET` before shipping the updated caller. Remote production/preview binding names were not invented or changed, and no deployment was performed.

## Compatibility and verification

- Baseline: 23 LTE suites / 321 tests passed before changes.
- Migrated focused suites: 25 suites / 338 tests passed before adding the additional scope-denial/environment regression cases.
- Full LTE backend run: 1,364 passed, one failed because generated certificate stylesheet bytes were stale. Running the normal `npm run certificates:styles` prerequisite resolved that check; its two-test suite passed on rerun with no semantic stylesheet diff. The migration's additional authorization-denial test passed in the full run.
- Final adapter/environment rerun: 19 tests passed.
- AI Worker full suite: 37 suites / 268 tests passed; after the action-revision compatibility guard, the affected worker suites passed all nine tests, including the new old-worker rejection test.
- LTE and AI Worker TypeScript checks passed. LTE Pages Functions compiled. New LTE adapter ESLint/Biome checks passed. Build emitted existing Node built-in compatibility warnings; the checked-in Wrangler configuration already enables `nodejs_compat`.
- Cross-repository tests use the real LTE signer, worker request authorization, action registry and orchestration entry, with in-memory stores and synthetic OpenRouter responses. They verify model/JSON-mode selection, no Cloudflare dispatch, generation tracing, completed replay, changed-input conflicts, altered signatures/input, and older-worker rejection. They are not real Durable Object concurrency or production-provider smoke tests.
- Provider caller scan found no active artifact/application calls to the legacy LTE OpenRouter client. It remains outside the active AI-engine barrel for rollback reference; no live credentials were deleted. The explicit operator replay tool also uses signed AI Worker HTTP requests now.

No paid model call, database migration, remote secret change, deployment or visual change was performed. Live availability of the retained model and a production/provider smoke test remain unverified; model selection was intentionally not substituted. The historic workspace migration skill references helper scripts and a principal-engineer skill absent from this checkout; available policy files, source inspection and the actual repository checks above were used instead.

## Recovery and rollback

Repeated submission processing retains its signed operation identity. A completed execution replays its stored result; a changed input conflicts rather than silently spending again. An uncertain/failed evaluation follows existing human-review handling and never awards XP merely because the model call failed.

Deploy the compatible worker before LTE. To roll back a released migration, pause evaluation or coordinate caller/worker rollback after reconciling accepted executions. Do not enable automatic legacy OpenRouter retries alongside an uncertain accepted worker execution. Legacy provider source is retained only for controlled rollback review; no runtime fallback selects it.

## Files

- [ai-worker/README.md](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/README.md)
- [ai-worker/src/config/models.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/src/config/models.ts)
- [ai-worker/src/config/policy.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/src/config/policy.ts)
- [ai-worker/src/core/configuration.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/src/core/configuration.ts)
- [ai-worker/src/integrations/llm/client.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/src/integrations/llm/client.ts)
- [ai-worker/src/integrations/llm/openrouterAdapter.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/src/integrations/llm/openrouterAdapter.ts)
- [ai-worker/tests/configuration.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/tests/configuration.test.ts)
- [ai-worker/tests/lte-adapter.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/ai-worker/tests/lte-adapter.test.ts)
- [lte/.dev.vars.example](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/.dev.vars.example)
- [lte/README.md](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/README.md)
- [lte/docs/architecture/ARCHITECTURE.md](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/docs/architecture/ARCHITECTURE.md)
- [lte/functions/api/v1/artifacts/queries.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/api/v1/artifacts/queries.ts)
- [lte/functions/lib/__tests__/env.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/__tests__/env.test.ts)
- [lte/functions/lib/ai-engine/index.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/ai-engine/index.ts)
- [lte/functions/lib/ai-engine/openrouter/client.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/ai-engine/openrouter/client.ts)
- [lte/functions/lib/ai-engine/worker/__tests__/client.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/ai-engine/worker/__tests__/client.test.ts)
- [lte/functions/lib/ai-engine/worker/client.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/ai-engine/worker/client.ts)
- [lte/functions/lib/ai-engine/worker/index.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/ai-engine/worker/index.ts)
- [lte/functions/lib/artifact-evaluator/__tests__/artifact-evaluator.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/artifact-evaluator/__tests__/artifact-evaluator.test.ts)
- [lte/functions/lib/artifact-evaluator/__tests__/fixtures/gold-standard.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/artifact-evaluator/__tests__/fixtures/gold-standard.test.ts)
- [lte/functions/lib/artifact-evaluator/__tests__/process-and-save.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/artifact-evaluator/__tests__/process-and-save.test.ts)
- [lte/functions/lib/artifact-evaluator/__tests__/template-evidence.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/artifact-evaluator/__tests__/template-evidence.test.ts)
- [lte/functions/lib/artifact-evaluator/artifact-evaluator.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/artifact-evaluator/artifact-evaluator.ts)
- [lte/functions/lib/certificates/__tests__/fixtures.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/certificates/__tests__/fixtures.ts)
- [lte/functions/lib/env.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/lib/env.ts)
- [lte/functions/middleware/__tests__/auth.test.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/middleware/__tests__/auth.test.ts)
- [lte/functions/shared/types.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/functions/shared/types.ts)
- [lte/package-lock.json](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/package-lock.json)
- [lte/package.json](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/package.json)
- [lte/scripts/eval-replay.ts](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/scripts/eval-replay.ts)
- [lte/wrangler.toml](C:/Users/P.N.HARIPRASATH/Desktop/rm2/lte/wrangler.toml)
