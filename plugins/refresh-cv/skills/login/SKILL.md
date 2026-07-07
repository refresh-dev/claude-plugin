---
name: login
description: Login or reconnect the refresh.cv MCP server for Claude Code, Codex, OpenClaw, and OpenCode.
argument-hint: '[claude-code|codex|openclaw|opencode] [server-name]'
allowed-tools: [Bash]
---

# refresh.cv MCP Login

Use this command when the user invokes `/refresh-cv:login` or asks to reconnect
refresh.cv MCP authentication.

## Defaults

- Production MCP URL: `https://mcp.refresh.cv/mcp`
- Claude Code plugin server name: `refresh_cv`
- Codex server name: `refresh_cv`
- OpenClaw server name: `refresh.cv`
- OpenCode server name: `refresh.cv`

## Workflow

1. Parse `$ARGUMENTS` for an optional client name and server name.
2. If the user says Claude Code, tell them to open `/mcp`, select
   `refresh_cv`, and authorize refresh.cv. Claude Code owns that OAuth UI.
3. If the user says Codex, run `codex mcp login <server-name>`. If the server
   is missing, run `npx -y refresh-cv@latest --client codex`.
4. If the user says OpenClaw, add the remote server if needed, then run the
   login flow:

```bash
openclaw mcp add refresh.cv --transport streamable-http --url https://mcp.refresh.cv/mcp --auth oauth
openclaw mcp login refresh.cv
openclaw mcp probe refresh.cv
```

If the browser lands on `http://127.0.0.1:8989/oauth/callback?...`, copy only
the `code` query parameter and retry while it is fresh:

```bash
openclaw mcp login refresh.cv --code <code>
```

5. If the user says OpenCode, confirm the remote MCP config exists, then run:

```bash
opencode mcp auth refresh.cv
opencode mcp list
```

If the server is missing, add this to OpenCode config first:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "refresh.cv": {
      "type": "remote",
      "url": "https://mcp.refresh.cv/mcp"
    }
  }
}
```

6. Never paste or store refresh.cv access tokens. Authorization codes from
   localhost callback URLs are short-lived and should only be passed directly to
   the matching CLI login command.
