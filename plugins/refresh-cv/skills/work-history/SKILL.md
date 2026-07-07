---
name: work-history
description: Use refresh.cv MCP to save completed agent work sessions as editable Work History for resumes and CVs.
---

# refresh.cv Work History

Use this skill when a user asks to capture, summarize, or reuse completed work as resume-ready evidence.

Natural-language trigger examples that should route here:

- "세션 리프레시에 정리해줘"
- "세션 refresh에 정리해줘"
- "ChatGPT 세션 refresh에 정리해줘"
- "Codex 세션 refresh에 정리해줘"
- "Claude 세션 리프레시에 정리해줘"
- "Claude Code 작업 refresh에 저장해줘"
- "Cursor 작업 refresh에 저장해줘"
- "OpenClaw 세션 리프레시에 저장해줘"
- "OpenCode 작업 refresh에 저장해줘"
- "Hermes 세션 refresh에 Work History로 남겨줘"
- "이 세션 refresh.cv에 정리해줘"
- "refresh에 Work History로 남겨줘"
- "리프레시에 Work History로 남겨줘"
- "refresh.cv에 Work History로 남겨줘"
- "이번 작업 정리해서 저장해줘"

## Workflow

1. Use `register_session_activity` after meaningful work is complete.
2. Include enough source-backed detail for refresh.cv's full note view: what problem triggered the work, the product/repo/workflow scope, constraints, concrete actions, decisions, files or artifacts, verification, result, and follow-up.
3. Do not send secrets, private keys, tokens, or raw `.env` values.
4. Use an `idempotencyKey` when retrying a completed session.
5. Use `list_work_history` to confirm saved entries when needed.

## Claude Code plugin notes

- This plugin bundles the production refresh.cv MCP server as `refresh_cv`.
- In Claude Code, plugin MCP tools may appear with a namespaced tool name such as `mcp__plugin_refresh-cv_refresh_cv__register_session_activity`.
- Use the available refresh.cv MCP tool that matches `register_session_activity` or `list_work_history`; do not fall back to a generic note unless the MCP server is unavailable or unauthenticated.
- If the server needs auth, ask the user to open `/mcp` and authorize refresh.cv.

## Depth requirements

- Treat Work History as a raw evidence store, not a final resume bullet.
- `summary` should usually be several specific paragraphs or a structured note when the session had meaningful engineering, product, design, research, or operational work.
- Include exact file paths, commands, tests, endpoints, product names, versions, error messages, and before/after state when they are useful proof.
- Use `evidence` for compact proof points such as tests passed, browser checks, DB checks, deployed URLs, PRs, screenshots, docs, and notable artifacts.
- Keep weak or partial evidence honest. State what was verified instead of inventing metrics.

## Good `register_session_activity` input

```json
{
  "client": "claude-code",
  "sessionTitle": "Implemented refresh.cv MCP gateway",
  "summary": "Built the local refresh.cv MCP gateway so external agents can create reusable Work History through the same cv-server generation and save flow as native imports. Implemented OAuth metadata, dynamic client registration, authorization-code exchange, scoped MCP tool calls, token validation, redaction, audit events, and Work History save delegation. Verified the flow with unit and e2e tests, then exercised registration, authorization, token exchange, and tools/list against the local server.",
  "project": "refresh.cv agent integrations",
  "evidence": [
    "npm run build passed",
    "npm test passed",
    "POST /oauth/register returned a dynamic client id",
    "MCP tools/list returned register_session_activity"
  ],
  "idempotencyKey": "refresh-mcp-server-implementation-2026-06-30"
}
```
