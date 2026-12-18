---
name: graphify
description: Query and maintain this workspace's knowledge graphs. Prefer available Graphify MCP tools for codebase relationships and source sections; use local tooling only for unsupported operations or when MCP is absent.
---

# Graphify

## Choose the operation

Follow root workspace policy and applicable project instructions. Prefer MCP over CLI whenever the exposed tool supports the requested operation; inspect its schema rather than inventing a tool or parameter. Graphify reads currently include `query_graph`, `get_node`, `get_neighbors`, `get_section`, `shortest_path`, `god_nodes`, `get_community` and `graph_stats`.

- **Question, path or explanation:** read [query.md](references/query.md). Keep inspection read-only and confirm consequential behavior in current source.
- **Build or refresh:** read [build.md](references/build.md), [update.md](references/update.md) and [publication.md](references/publication.md). Do not rebuild to answer a question. MCP read tools do not authorize or implement graph mutation.
- **Semantic extraction:** additionally read [extraction-spec.md](references/extraction-spec.md); delegate only when authorized and supported by the host. Require complete, current-run results.
- **URL or watcher:** read [add-watch.md](references/add-watch.md).
- **Multiple repositories:** read [github-and-merge.md](references/github-and-merge.md).
- **Audio/video:** read [transcribe.md](references/transcribe.md).
- **Optional exports:** read [exports.md](references/exports.md).
- **Hook/integration request:** read [hooks.md](references/hooks.md). Never install or invoke Claude Code hooks in this workspace.

For help, explain these operations without executing commands. HTML is optional output; Obsidian is generated only when explicitly requested. Check the installed tool's help for supported flags instead of treating examples as executable defaults.

## Select the project

Resolve the owning project explicitly. For LTE use its absolute directory as MCP `project_path`, or its dedicated graph via the CLI `--graph` option; do not accidentally query the workspace graph. For workspace queries use the workspace root. Inspect tool schemas: `get_section` can retrieve current Markdown source, while structural edges are navigation evidence and can be stale or inferred.

## Boundaries

- Preserve native task registration and task-based unlazy selection. Builds write artifacts; factual queries do not require editing-task registration.
- Do not install or upgrade tools, change integrations, transmit a corpus to a provider or publish remotely merely because a binary, API key or credential exists. Obtain the action/target authorization required by workspace policy. Never expose secrets in prompts, command arguments, reports or logs.
- No new or extended application/data/provider fallback without specific approval. An inspection-only tool substitution is permitted by root policy; state a failed tool honestly and use the permitted inspection route.
- A failed or missing chunk, unsupported parser, changed source or failed publication is incomplete work. Keep prior published state and report the blocker; never announce a complete graph from partial results.
- Never invent an edge. Distinguish extracted, inferred and ambiguous relationships; report incomplete coverage. Token costs are measured or explicitly unavailable, never fabricated.
- Refresh code graphs once after final edits as root policy requires; skip graph refresh for documentation-only changes. Do not start watchers or feedback loops for ordinary questions.
