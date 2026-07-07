# refresh.cv Claude Code plugin

Claude Code marketplace for connecting agents to refresh.cv.

## Install

Recommended URL marketplace install:

```text
/plugin marketplace add https://mcp.refresh.cv/claude/marketplace.json
/plugin install refresh-cv@refresh-cv
/mcp
```

GitHub marketplace install is also supported:

```text
/plugin marketplace add refresh-dev/claude-plugin
/plugin install refresh-cv@refresh-cv
/mcp
```

Authorize refresh.cv from `/mcp` after installing. The plugin provides:

- MCP server: `refresh_cv`
- Skill: `/refresh-cv:work-history`
- Login helper: `/refresh-cv:login`

OpenClaw can install the same Claude-compatible marketplace plugin:

```bash
openclaw plugins install refresh-cv --marketplace refresh-dev/claude-plugin
```

The npm-style OpenClaw command below requires publishing a separate npm package
named `@refresh-dev/claude-plugin`:

```bash
openclaw plugins install @refresh-dev/claude-plugin
```

## What it does

The plugin connects Claude Code to the production refresh.cv MCP server:

```text
https://mcp.refresh.cv/mcp
```

Claude can then save completed agent sessions as Work History, read saved Work History entries, read saved resumes, and search refresh.cv jobs according to the OAuth permissions granted during authorization.

## Local validation

```bash
claude plugin validate .
claude plugin validate ./plugins/refresh-cv
```

To test the install flow from a local checkout:

```bash
claude plugin marketplace add /path/to/claude-plugin
```

Then inside Claude Code:

```text
/plugin install refresh-cv@refresh-cv
/mcp
```

## Release checklist

1. Bump `.claude-plugin/marketplace.json` and `plugins/refresh-cv/.claude-plugin/plugin.json`.
2. Run `claude plugin validate .`.
3. For the URL marketplace flow, publish the main `refresh-cv` npm package from `refresh-mcp-server/packages/refresh-cv`.
4. Commit and push the marketplace repo if the GitHub marketplace changed.
5. Deploy the MCP server marketplace endpoint if its version changed.
6. Publish `@refresh-dev/claude-plugin` only if OpenClaw npm-style plugin installation should be supported.
7. Ask existing users to run:

```text
/plugin marketplace update refresh-cv
/plugin update refresh-cv@refresh-cv
```
