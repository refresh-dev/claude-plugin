#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const PACKAGE_VERSION = '0.1.7';
const PRODUCTION_MCP_URL = 'https://mcp.refresh.cv/mcp';
const DEV_MCP_URL = 'https://mcp.dev.refresh.cv/mcp';
const LOCAL_MCP_URL = 'http://localhost:8010/mcp';
const DEFAULT_SERVER_NAME = 'refresh_cv';
const DEV_DEFAULT_SERVER_NAME = 'refresh_cv_dev';
const LOCAL_DEFAULT_SERVER_NAME = 'refresh_cv_local';
const OPENCLAW_DEFAULT_SERVER_NAME = 'refresh.cv';
const OPENCODE_DEFAULT_SERVER_NAME = 'refresh.cv';
const SUPPORTED_CLIENTS = ['codex', 'openclaw', 'opencode'];
const SIMPLE_TOML_KEY = /^[A-Za-z0-9_-]+$/;
const SHELL_SAFE_NAME = /^[^\s"'`$\\]+$/;

const HELP = `refresh.cv MCP installer

Usage:
  npx -y refresh-cv@latest --client <client> [options]

Options:
  --client <client>       Agent client to configure: codex, openclaw, opencode
  --url <url>             Override the MCP endpoint URL
  --local                 Use ${LOCAL_MCP_URL} and default name ${LOCAL_DEFAULT_SERVER_NAME}
  --name <name>           MCP server name. Defaults vary by client.
  --force                 Replace an existing config entry when supported
  --skip-login            Add the server but skip the OAuth login command
  --version               Show this installer version
  --help                  Show this help message

Examples:
  npx -y refresh-cv@latest --client codex
  npx -y refresh-cv@latest --client openclaw
  npx -y refresh-cv@latest --client opencode
  npx -y refresh-cv@latest --client codex --local
`;

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    console.log(HELP);
    return;
  }

  if (options.version) {
    console.log(PACKAGE_VERSION);
    return;
  }

  if (!options.client) {
    fail(`Missing --client. Use one of: ${SUPPORTED_CLIENTS.join(', ')}.`);
  }

  if (!SUPPORTED_CLIENTS.includes(options.client)) {
    fail(
      `Unsupported client "${options.client}". Supported clients: ${SUPPORTED_CLIENTS.join(', ')}.`,
    );
  }

  if (
    [options.dev, options.local, Boolean(options.url)].filter(Boolean).length >
    1
  ) {
    fail('Use only one of --local, --dev, or --url.');
  }

  const serverName = options.name ?? defaultServerName(options);
  const mcpUrl =
    options.url ??
    (options.local
      ? LOCAL_MCP_URL
      : options.dev
        ? DEV_MCP_URL
        : PRODUCTION_MCP_URL);

  assertValidServerName(serverName, options.client);
  assertValidMcpUrl(mcpUrl);

  printHeader({ mcpUrl, options, serverName });

  if (options.client === 'codex') {
    await setupCodex({ mcpUrl, options, serverName });
  } else if (options.client === 'openclaw') {
    await setupOpenClaw({ mcpUrl, options, serverName });
  } else if (options.client === 'opencode') {
    await setupOpenCode({ mcpUrl, options, serverName });
  }
}

function defaultServerName(options) {
  if (options.local) return LOCAL_DEFAULT_SERVER_NAME;
  if (options.dev) return DEV_DEFAULT_SERVER_NAME;
  if (options.client === 'openclaw') return OPENCLAW_DEFAULT_SERVER_NAME;
  if (options.client === 'opencode') return OPENCODE_DEFAULT_SERVER_NAME;
  return DEFAULT_SERVER_NAME;
}

async function setupCodex({ mcpUrl, options, serverName }) {
  assertCommandAvailable(
    'codex',
    'Install Codex first, then rerun this command.',
  );

  const existing = getCodexMcp(serverName);
  if (existing.exists) {
    const existingUrl = existing.url;
    if (existingUrl === mcpUrl) {
      logOk(`Codex already has "${serverName}" configured.`);
    } else if (options.force && options.skipLogin) {
      writeCodexMcpConfig(serverName, mcpUrl);
    } else if (options.force) {
      logStep(`Replacing existing Codex MCP "${serverName}"...`);
      runCodex(['mcp', 'remove', serverName], {
        errorMessage: `Failed to remove existing Codex MCP server "${serverName}".`,
      });
      await addCodexMcp(serverName, mcpUrl, options);
    } else {
      fail(
        `Codex MCP server "${serverName}" already exists with URL ${existingUrl || '(unknown)'}.\n` +
          `Use --force to replace it, or choose a different --name.`,
      );
    }
  } else if (options.skipLogin) {
    writeCodexMcpConfig(serverName, mcpUrl);
  } else {
    await addCodexMcp(serverName, mcpUrl, options);
  }

  if (options.skipLogin) {
    logMuted(`Login skipped. Run when ready: codex mcp login ${serverName}`);
    return;
  }

  if (options.loginStartedDuringAdd) {
    logStep('Codex started OAuth during setup.');
    logMuted('Approve the browser prompt to finish connecting refresh.cv.');
    return;
  }

  logStep('Opening refresh.cv sign-in through Codex...');
  await runCodexStreaming(['mcp', 'login', serverName], {
    errorMessage: `Codex login did not complete. Retry with: codex mcp login ${serverName}`,
    mode: 'codex-login',
  });
  logOk('Done. refresh.cv is ready in Codex.');
}

async function setupOpenClaw({ mcpUrl, options, serverName }) {
  assertCommandAvailable(
    'openclaw',
    'Install OpenClaw first, then rerun this command.',
  );

  logStep(`Adding refresh.cv MCP to OpenClaw as "${serverName}"...`);
  await runCliStreaming(
    'openclaw',
    [
      'mcp',
      'add',
      serverName,
      '--transport',
      'streamable-http',
      '--url',
      mcpUrl,
      '--auth',
      'oauth',
    ],
    {
      errorMessage:
        `Failed to add refresh.cv MCP to OpenClaw. If it already exists, retry with: ` +
        `openclaw mcp login ${serverName}`,
    },
  );

  if (options.skipLogin) {
    logMuted(`Login skipped. Run when ready: openclaw mcp login ${serverName}`);
    return;
  }

  logStep('Opening refresh.cv sign-in through OpenClaw...');
  await runCliStreaming('openclaw', ['mcp', 'login', serverName], {
    errorMessage:
      `OpenClaw login did not complete. If the browser lands on a localhost callback URL, ` +
      `copy the code query parameter and run: openclaw mcp login ${serverName} --code <code>`,
  });

  await runCliStreaming('openclaw', ['mcp', 'probe', serverName], {
    errorMessage: `OpenClaw probe failed. Retry with: openclaw mcp probe ${serverName}`,
  });
  logOk('Done. refresh.cv is ready in OpenClaw.');
}

async function setupOpenCode({ mcpUrl, options, serverName }) {
  writeOpenCodeMcpConfig(serverName, mcpUrl, options);

  if (options.skipLogin) {
    logMuted(`Login skipped. Run when ready: opencode mcp auth ${serverName}`);
    return;
  }

  assertCommandAvailable(
    'opencode',
    'Install OpenCode first, then rerun this command or run "opencode mcp auth" manually.',
  );

  logStep('Opening refresh.cv sign-in through OpenCode...');
  await runCliStreaming('opencode', ['mcp', 'auth', serverName], {
    errorMessage: `OpenCode login did not complete. Retry with: opencode mcp auth ${serverName}`,
  });

  await runCliStreaming('opencode', ['mcp', 'list'], {
    errorMessage:
      'OpenCode MCP verification failed. Retry with: opencode mcp list',
  });
  logOk('Done. refresh.cv is ready in OpenCode.');
}

function parseArgs(args) {
  const options = {
    client: undefined,
    dev: false,
    force: false,
    help: false,
    loginStartedDuringAdd: false,
    local: false,
    name: undefined,
    skipLogin: false,
    url: undefined,
    version: false,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const [flag, inlineValue] = arg.includes('=') ? arg.split(/=(.*)/s, 2) : [];

    switch (arg) {
      case '--client':
        options.client = readValue(args, ++index, '--client').toLowerCase();
        break;
      case '--force':
        options.force = true;
        break;
      case '--dev':
        options.dev = true;
        break;
      case '--help':
      case '-h':
        options.help = true;
        break;
      case '--local':
        options.local = true;
        break;
      case '--name':
        options.name = readValue(args, ++index, '--name');
        break;
      case '--skip-login':
      case '--no-login':
        options.skipLogin = true;
        break;
      case '--url':
        options.url = readValue(args, ++index, '--url');
        break;
      case '--version':
      case '-v':
        options.version = true;
        break;
      default:
        if (flag === '--client') {
          options.client = readInlineValue(
            inlineValue,
            '--client',
          ).toLowerCase();
          break;
        }
        if (flag === '--name') {
          options.name = readInlineValue(inlineValue, '--name');
          break;
        }
        if (flag === '--url') {
          options.url = readInlineValue(inlineValue, '--url');
          break;
        }
        fail(`Unknown option "${arg}".\n\n${HELP}`);
    }
  }

  return options;
}

function readValue(args, index, flag) {
  const value = args[index];
  if (!value || value.startsWith('--')) {
    fail(`Missing value for ${flag}.`);
  }
  return value;
}

function readInlineValue(value, flag) {
  if (!value) {
    fail(`Missing value for ${flag}.`);
  }
  return value;
}

function assertValidServerName(value, client) {
  if (client === 'codex' && !SIMPLE_TOML_KEY.test(value)) {
    fail(
      'Codex MCP server name may only contain letters, numbers, underscores, and hyphens.',
    );
  }
  if (client !== 'codex' && !SHELL_SAFE_NAME.test(value)) {
    fail('MCP server name may not contain whitespace or shell metacharacters.');
  }
}

function assertValidMcpUrl(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    fail(`Invalid MCP URL: ${value}`);
  }

  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
    fail('MCP URL must use https, except localhost URLs.');
  }

  if (parsed.pathname !== '/mcp') {
    fail('MCP URL must point to the /mcp endpoint.');
  }
}

function assertCommandAvailable(command, installMessage) {
  const result = spawnSync(command, ['--version'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error?.code === 'ENOENT') {
    fail(`Could not find "${command}" in PATH. ${installMessage}`);
  }
  if (result.status !== 0) {
    fail(
      `Could not run "${command} --version". ${formatCommandOutput(result)}`,
    );
  }
}

function getCodexMcp(serverName) {
  const result = spawnSync('codex', ['mcp', 'get', serverName, '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  if (result.status !== 0) {
    return { exists: false, url: undefined };
  }

  try {
    const parsed = JSON.parse(result.stdout);
    return {
      exists: true,
      url:
        parsed?.transport?.type === 'streamable_http'
          ? parsed.transport.url
          : undefined,
    };
  } catch {
    return { exists: true, url: undefined };
  }
}

async function addCodexMcp(serverName, mcpUrl, options) {
  logStep(`Adding refresh.cv MCP to Codex as "${serverName}"...`);
  const result = await runCodexStreaming(
    ['mcp', 'add', serverName, '--url', mcpUrl],
    {
      errorMessage: 'Failed to add refresh.cv MCP to Codex.',
      mode: 'codex-login',
    },
  );

  if (codexAddStartedOAuth(result.output)) {
    options.loginStartedDuringAdd = true;
  }
}

function runCodex(args, { errorMessage }) {
  const result = spawnSync('codex', args, { stdio: 'inherit' });
  if (result.error?.code === 'ENOENT') {
    fail('Could not find "codex" in PATH.');
  }
  if (result.status !== 0) {
    fail(errorMessage);
  }
}

function runCodexStreaming(args, { errorMessage, mode = 'raw' }) {
  return new Promise((resolve) => {
    const child = spawn('codex', args, { stdio: ['inherit', 'pipe', 'pipe'] });
    const printer = mode === 'codex-login' ? createCodexLoginPrinter() : null;
    let output = '';

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      output += text;
      if (printer) {
        printer.write(text, process.stdout);
      } else {
        process.stdout.write(text);
      }
    });
    child.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      output += text;
      if (printer) {
        printer.write(text, process.stderr);
      } else {
        process.stderr.write(text);
      }
    });
    child.on('error', (error) => {
      if (error.code === 'ENOENT') {
        fail('Could not find "codex" in PATH.');
      }
      fail(`${errorMessage} ${error.message}`);
    });
    child.on('close', (status) => {
      printer?.flush();
      if (status !== 0) {
        fail(errorMessage);
      }
      resolve({ status, output });
    });
  });
}

function runCliStreaming(command, args, { errorMessage }) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'inherit' });
    child.on('error', (error) => {
      if (error.code === 'ENOENT') {
        fail(`Could not find "${command}" in PATH.`);
      }
      fail(`${errorMessage} ${error.message}`);
    });
    child.on('close', (status) => {
      if (status !== 0) {
        fail(errorMessage);
      }
      resolve({ status });
    });
  });
}

function createCodexLoginPrinter() {
  let pending = '';
  let waitingForUrl = false;
  let printedUrl = false;

  return {
    write(text, stream) {
      pending += text;
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() ?? '';
      for (const line of lines) {
        handleCodexLoginLine(line, stream);
      }
    },
    flush() {
      if (pending) {
        handleCodexLoginLine(pending, process.stdout);
        pending = '';
      }
    },
  };

  function handleCodexLoginLine(rawLine, stream) {
    const line = rawLine.trim();
    if (!line) return;

    if (
      /^Authorize `[^`]+` by opening this URL in your browser:?$/.test(line)
    ) {
      waitingForUrl = true;
      return;
    }

    if ((waitingForUrl || line.includes('/oauth/authorize')) && isUrl(line)) {
      printAuthorizeUrl(line);
      waitingForUrl = false;
      printedUrl = true;
      return;
    }

    if (line.startsWith('http') && isUrl(line)) {
      printAuthorizeUrl(line);
      printedUrl = true;
      return;
    }

    if (printedUrl && /authorize|opening this url/i.test(line)) {
      return;
    }

    stream.write(`  ${line}\n`);
  }
}

function codexAddStartedOAuth(output) {
  return (
    output.includes('Detected OAuth support') ||
    output.includes('Starting OAuth flow') ||
    output.includes('Authorize `')
  );
}

function printHeader({ mcpUrl, options, serverName }) {
  console.log('refresh.cv MCP');
  console.log('');
  console.log(`  Client   ${clientDisplayName(options.client)}`);
  console.log(`  Profile  ${serverName}`);
  console.log(`  Endpoint ${mcpUrl}`);
  console.log(
    `  Mode     ${options.local ? 'local' : options.dev ? 'dev' : 'production'}`,
  );
  console.log('');
}

function clientDisplayName(client) {
  if (client === 'openclaw') return 'OpenClaw';
  if (client === 'opencode') return 'OpenCode';
  return 'Codex';
}

function logStep(message) {
  console.log(`[..] ${message}`);
}

function logOk(message) {
  console.log(`[ok] ${message}`);
}

function logMuted(message) {
  console.log(`     ${message}`);
}

function printAuthorizeUrl(url) {
  console.log('');
  console.log('Open this link to approve refresh.cv:');
  console.log(`  ${url}`);
  console.log('');
  console.log('Waiting for Codex to finish the login...');
}

function isUrl(value) {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function writeCodexMcpConfig(serverName, mcpUrl) {
  const codexHome = process.env.CODEX_HOME || join(homedir(), '.codex');
  const configPath = join(codexHome, 'config.toml');
  mkdirSync(codexHome, { recursive: true });

  const current = existsSync(configPath)
    ? readFileSync(configPath, 'utf8')
    : '';
  const next = `${removeCodexMcpSection(current, serverName).trimEnd()}

[mcp_servers.${serverName}]
url = ${tomlString(mcpUrl)}
`;

  writeFileSync(configPath, next.trimStart());
  logOk(`Configured "${serverName}" in Codex.`);
}

function writeOpenCodeMcpConfig(serverName, mcpUrl, options) {
  const configPath =
    process.env.OPENCODE_CONFIG ||
    join(homedir(), '.config', 'opencode', 'opencode.jsonc');
  mkdirSync(dirname(configPath), { recursive: true });

  const current = existsSync(configPath)
    ? readFileSync(configPath, 'utf8')
    : '';
  const config = current.trim()
    ? parseOpenCodeConfig(current, configPath)
    : { $schema: 'https://opencode.ai/config.json' };

  config.$schema ??= 'https://opencode.ai/config.json';
  config.mcp ??= {};

  const existing = config.mcp[serverName];
  if (existing?.url === mcpUrl && existing?.type === 'remote') {
    logOk(`OpenCode already has "${serverName}" configured.`);
    return;
  }

  if (existing && !options.force) {
    fail(
      `OpenCode MCP server "${serverName}" already exists with a different config. ` +
        `Use --force to replace it, or choose a different --name.`,
    );
  }

  config.mcp[serverName] = {
    type: 'remote',
    url: mcpUrl,
  };

  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  logOk(`Configured "${serverName}" in OpenCode at ${configPath}.`);
}

function parseOpenCodeConfig(raw, configPath) {
  try {
    return JSON.parse(stripJsonc(raw).replace(/,\s*([}\]])/g, '$1'));
  } catch (error) {
    fail(
      `Could not parse OpenCode config at ${configPath}. ` +
        `Fix the JSONC file or rerun with OPENCODE_CONFIG pointing at another config. ` +
        `${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function stripJsonc(raw) {
  let output = '';
  let inString = false;
  let quote = '';
  let escaping = false;

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    const next = raw[index + 1];

    if (inString) {
      output += char;
      if (escaping) {
        escaping = false;
      } else if (char === '\\') {
        escaping = true;
      } else if (char === quote) {
        inString = false;
        quote = '';
      }
      continue;
    }

    if (char === '"' || char === "'") {
      inString = true;
      quote = char;
      output += char;
      continue;
    }

    if (char === '/' && next === '/') {
      while (index < raw.length && raw[index] !== '\n') index += 1;
      output += '\n';
      continue;
    }

    if (char === '/' && next === '*') {
      index += 2;
      while (
        index < raw.length &&
        !(raw[index] === '*' && raw[index + 1] === '/')
      ) {
        index += 1;
      }
      index += 1;
      continue;
    }

    output += char;
  }

  return output;
}

function removeCodexMcpSection(config, serverName) {
  const lines = config.split(/\r?\n/);
  const output = [];
  let skipping = false;
  const sectionPrefix = `[mcp_servers.${serverName}`;

  for (const line of lines) {
    const header = line.trim().match(/^\[[^\]]+\]$/)?.[0];
    if (header) {
      skipping = header.startsWith(sectionPrefix);
    }
    if (!skipping) {
      output.push(line);
    }
  }

  return output.join('\n');
}

function tomlString(value) {
  return JSON.stringify(value);
}

function formatCommandOutput(result) {
  return [result.stderr, result.stdout].filter(Boolean).join('\n').trim();
}

function fail(message) {
  console.error(`refresh-cv: ${message}`);
  process.exit(1);
}
