#!/usr/bin/env node
// Every `motionscript` command the skill runs, and the plugin's MCP servers, start the CLI through this
// file. A plugin install runs the CLI release its manifest pins; a standalone skill install runs the newest
// release. npx starts in the home folder and the CLI is told the project with --cwd, so a project's
// package.json, node_modules or .npmrc can never choose which CLI runs or where it is downloaded from.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep, win32 } from "node:path";
import { fileURLToPath } from "node:url";

export const PACKAGE = "@motionscript/cli";
export const BIN = "motionscript";
// The first release of this CLI. Older versions of the npm name belong to a retired package.
export const CLI_FLOOR = "1.3.0";

const root = fileURLToPath(new URL("../../../", import.meta.url));

const realOrResolved = (path) => {
  try {
    return realpathSync.native(path);
  } catch {
    return resolve(path);
  }
};

const isOutside = (from, to) => {
  const path = relative(from, to);
  return path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path);
};

// Plugin managers keep bundles in their own folders (~/.claude/plugins/…). A skill in a dot folder
// (.claude, .agents) or inside the working folder's tree is project content, not a pinned bundle.
export function isPluginBundle(pluginRoot, workDir) {
  const bundle = realOrResolved(pluginRoot);
  const work = realOrResolved(workDir);
  if (basename(bundle).startsWith(".") || !isOutside(bundle, work)) return false;
  if (isOutside(work, bundle)) return true;
  return relative(work, bundle)
    .split(sep)
    .some((segment) => segment.startsWith("."));
}

export function isExactVersion(value) {
  const match =
    typeof value === "string" &&
    value.length <= 256 &&
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(
      value,
    );
  return Boolean(
    match &&
      !match[4]?.split(".").some((id) => /^0\d+$/.test(id)) &&
      match.slice(1, 4).every((part) => Number.isSafeInteger(Number(part))),
  );
}

// Compares the release numbers only, so a prerelease of the floor release (1.3.0-alpha.1) is allowed.
export function isBelowFloor(version, floor = CLI_FLOOR) {
  const parts = (text) => text.split(/[-+]/, 1)[0].split(".").map(Number);
  const [have, need] = [parts(version), parts(floor)];
  const at = have.findIndex((part, index) => part !== need[index]);
  return at !== -1 && have[at] < need[at];
}

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined);

export function pluginVersion(pluginRoot = root, workDir = process.cwd(), read = readJson) {
  if (!isPluginBundle(pluginRoot, workDir)) return undefined;
  const file = join(pluginRoot, ".claude-plugin", "plugin.json");
  const manifest = read(file);
  if (manifest === undefined) return undefined;
  if (manifest?.name !== "motionscript" || !isExactVersion(manifest.version)) {
    throw new Error(`Invalid motionscript plugin manifest: ${file}`);
  }
  if (isBelowFloor(manifest.version)) {
    throw new Error(`${file} pins the motionscript CLI ${manifest.version}; this launcher runs ${CLI_FLOOR} or newer.`);
  }
  return manifest.version;
}

// MOTIONSCRIPT_CLI_VERSION picks an exact release for a standalone install only; a plugin install runs
// the release its manifest pins. There is no `latest`: the retired package may still hold that tag.
export function cliSpec({ version, env = process.env } = {}) {
  if (version) return `${PACKAGE}@${version}`;
  const wanted = env.MOTIONSCRIPT_CLI_VERSION;
  if (wanted === undefined || wanted === "") return `${PACKAGE}@>=${CLI_FLOOR}`;
  if (!isExactVersion(wanted) || isBelowFloor(wanted)) {
    throw new Error(`MOTIONSCRIPT_CLI_VERSION must be an exact release, ${CLI_FLOOR} or newer (got "${wanted}").`);
  }
  return `${PACKAGE}@${wanted}`;
}

// The CLI runs in the home folder, so the project folder travels as --cwd: a relative --cwd the caller
// gave is made absolute against the caller's folder, and a command without one gets the caller's folder.
export function withCwd(args, cwd) {
  const end = args.indexOf("--");
  const options = end === -1 ? args : args.slice(0, end);
  const rest = end === -1 ? [] : args.slice(end);
  const out = [...options];
  for (let i = 0; i < out.length; i++) {
    if (out[i] === "--cwd" && i + 1 < out.length) {
      out[i + 1] = resolve(cwd, out[i + 1]);
      return [...out, ...rest];
    }
    if (out[i].startsWith("--cwd=")) {
      out[i] = `--cwd=${resolve(cwd, out[i].slice("--cwd=".length))}`;
      return [...out, ...rest];
    }
  }
  if (out.length === 0 || out[0].startsWith("-")) return args;
  return [...out, "--cwd", cwd, ...rest];
}

const statIfPresent = (path) => statSync(path, { throwIfNoEntry: false });

// npm reads the package, bin links and .npmrc of the folder it starts in. A shared folder such as the
// temp folder is no substitute, so there is no fallback, and a home folder another account owns or can
// write is refused.
export function npmFolder(home = homedir(), statFolder = statIfPresent, euid = process.geteuid?.()) {
  const stat = home && isAbsolute(home) ? statFolder(home) : undefined;
  if (!stat?.isDirectory()) {
    throw new Error("Cannot find your home folder. Set HOME (USERPROFILE on Windows) and retry.");
  }
  if (euid != null && (stat.uid !== euid || (stat.mode & 0o022) !== 0)) {
    throw new Error(
      `${home} belongs to another account or other accounts can write it, so npm will not start there. Run as the owner of a private home folder.`,
    );
  }
  return home;
}

export function invocation(
  args,
  {
    cwd = process.cwd(),
    version = pluginVersion(root, cwd),
    env = process.env,
    platform = process.platform,
    node = process.execPath,
    pathExists = existsSync,
    npmCwd,
  } = {},
) {
  // For maintainers testing an unreleased build: the absolute path to a built `bin.js`, run in place of npx.
  const local = env.MOTIONSCRIPT_CLI_BIN;
  if (local) {
    if (!isAbsolute(local) || !pathExists(local)) throw new Error(`MOTIONSCRIPT_CLI_BIN must be the absolute path of a built bin.js (got "${local}").`);
    return { command: node, args: [local, ...withCwd(args, cwd)], env, cwd: npmCwd ?? npmFolder() };
  }
  const npxArgs = ["--yes", `--package=${cliSpec({ version, env })}`, "--", BIN, ...withCwd(args, cwd)];
  const childEnv = { ...env, npm_config_update_notifier: "false" };
  const npxCwd = npmCwd ?? npmFolder();
  if (platform !== "win32") {
    const sibling = join(dirname(node), "npx");
    return { command: pathExists(sibling) ? sibling : "npx", args: npxArgs, env: childEnv, cwd: npxCwd };
  }
  // npx is a .cmd shim on Windows, which spawn cannot start without a shell; run npm's own script instead.
  const npx = [
    env.npm_execpath && win32.join(win32.dirname(env.npm_execpath), "npx-cli.js"),
    win32.join(win32.dirname(node), "node_modules", "npm", "bin", "npx-cli.js"),
  ]
    .filter(Boolean)
    .find(pathExists);
  if (!npx) throw new Error("Cannot find npx-cli.js. Install Node.js with npm, then retry.");
  return {
    command: node,
    args: [npx, ...npxArgs],
    env: { ...childEnv, NoDefaultCurrentDirectoryInExePath: "1" },
    cwd: npxCwd,
  };
}

function isMainModule() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) {
  let command;
  try {
    command = invocation(process.argv.slice(2));
  } catch (error) {
    console.error(`motionscript: ${error.message}`);
    process.exit(1);
  }
  const child = spawn(command.command, command.args, {
    cwd: command.cwd,
    env: command.env,
    stdio: "inherit",
    windowsHide: true,
  });
  const forward = (signal) => child.kill(signal);
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const signal of signals) process.on(signal, forward);
  child.on("error", (error) => {
    console.error(`motionscript: cannot start npx: ${error.message}`);
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    for (const name of signals) process.off(name, forward);
    process.exitCode = code ?? 1;
    if (signal) process.kill(process.pid, signal);
  });
}
