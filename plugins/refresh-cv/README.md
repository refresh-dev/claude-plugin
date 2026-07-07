# refresh-cv

Install the refresh.cv MCP server for supported agent clients.

## Codex

```bash
npx -y refresh-cv@latest --client codex
```

This configures Codex with:

```text
https://mcp.refresh.cv/mcp
```

Then it starts the Codex OAuth login flow.

## OpenCode

```bash
npx -y refresh-cv@latest --client opencode
```

This writes the remote MCP server to OpenCode config and starts:

```bash
opencode mcp auth refresh.cv
```

If you prefer a shorter server name:

```bash
npx -y refresh-cv@latest --client opencode --name refresh
opencode mcp auth refresh
```

## Claude Code

This package also contains the refresh.cv Claude Code plugin. Install it through the public refresh.cv marketplace:

```text
/plugin marketplace add https://mcp.refresh.cv/claude/marketplace.json
/plugin install refresh-cv@refresh-cv
/mcp
```

Then authorize refresh.cv from `/mcp`.

The plugin also provides a login helper command:

```text
/refresh-cv:login
```

Claude Code namespaces plugin slash commands by plugin name, so this package uses `/refresh-cv:login` rather than `/refresh:login`.

## OpenClaw

MCP-only install:

```bash
npx -y refresh-cv@latest --client openclaw
```

Plugin marketplace install from GitHub:

```text
openclaw plugins install refresh-cv --marketplace refresh-dev/claude-plugin
```

The npm-style command below will only work after an npm package named `@refresh-dev/claude-plugin` is published:

```bash
openclaw plugins install @refresh-dev/claude-plugin
```

If the browser lands on a callback URL instead of completing inside OpenClaw, copy only the `code` query parameter and run:

```bash
openclaw mcp login refresh.cv --code <code>
```

## Hermes

Target installer shape:

```bash
uv tool install hermes-refresh
hermes-refresh install
```

That requires publishing a separate Python package named `hermes-refresh`.
Until then, add `https://mcp.refresh.cv/mcp` through Hermes' remote MCP config.

## Local server

```bash
npx -y refresh-cv@latest --client codex --local
```

This configures Codex with:

```text
http://localhost:8010/mcp
```

The default local server name is `refresh_cv_local`, so production and local MCP connections can coexist.

## Options

- `--client codex`: configure Codex.
- `--client openclaw`: configure OpenClaw with `openclaw mcp add`, then run OAuth.
- `--client opencode`: configure OpenCode JSONC config, then run `opencode mcp auth`.
- `--url <url>`: override the MCP endpoint.
- `--local`: configure `http://localhost:8010/mcp` as `refresh_cv_local`.
- `--name <name>`: override the MCP server name. Codex defaults to `refresh_cv`; OpenClaw/OpenCode default to `refresh.cv`; local mode defaults to `refresh_cv_local`.
- `--force`: replace an existing supported config entry where possible.
- `--skip-login`: add the MCP server but skip OAuth login.
