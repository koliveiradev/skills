import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  CLI_FLOOR,
  cliSpec,
  invocation,
  isBelowFloor,
  isExactVersion,
  isPluginBundle,
  npmFolder,
  pluginVersion,
  withCwd,
} from "../skills/motionscript/scripts/cli.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const manifest = (version, name = "motionscript") => () => ({ name, version });

describe("isPluginBundle", () => {
  test("a plugin cache outside the project is a bundle", () => {
    assert.equal(isPluginBundle("/u/me/.claude/plugins/cache/motionscript/motionscript/1.3.0", "/u/me/work/film"), true);
  });
  test("a plugin cache under the working folder, behind a dot folder, is a bundle", () => {
    assert.equal(isPluginBundle("/u/me/.claude/plugins/cache/motionscript/motionscript/1.3.0", "/u/me"), true);
  });
  test("a skill installed into a dot folder is not", () => {
    assert.equal(isPluginBundle("/u/me/.claude", "/u/me/work/film"), false);
    assert.equal(isPluginBundle("/u/me/work/film/.agents", "/u/me/work/film"), false);
  });
  test("a checkout the agent works inside is not", () => {
    assert.equal(isPluginBundle("/u/me/src/skills", "/u/me/src/skills/tmp/run"), false);
    assert.equal(isPluginBundle("/u/me/src/skills", "/u/me/src/skills"), false);
  });
  test("a checkout inside the working folder without a dot folder is not", () => {
    assert.equal(isPluginBundle("/u/me/work/vendor/skills", "/u/me/work"), false);
  });
});

describe("versions", () => {
  test("exact versions only", () => {
    for (const ok of ["1.3.0", "1.3.0-alpha.1", "12.0.4+build.7"]) assert.equal(isExactVersion(ok), true, ok);
    for (const bad of ["^1.3.0", "1.3", "latest", "01.3.0", "1.3.0-01", "", undefined]) {
      assert.equal(isExactVersion(bad), false, String(bad));
    }
  });
  test("the floor compares release numbers, so a prerelease of the floor passes", () => {
    assert.equal(isBelowFloor("1.2.9"), true);
    assert.equal(isBelowFloor("0.1.0-alpha.8"), true);
    assert.equal(isBelowFloor(CLI_FLOOR), false);
    assert.equal(isBelowFloor(`${CLI_FLOOR}-alpha.0`), false);
    assert.equal(isBelowFloor("2.0.0"), false);
  });
});

describe("pluginVersion", () => {
  const bundle = "/u/me/.claude/plugins/cache/motionscript/motionscript/1.3.0";
  const work = "/u/me/work/film";
  test("a bundle runs the release its manifest pins", () => {
    assert.equal(pluginVersion(bundle, work, manifest("1.3.0")), "1.3.0");
  });
  test("a standalone skill has no pin", () => {
    assert.equal(pluginVersion("/u/me/.claude", work, manifest("1.3.0")), undefined);
    assert.equal(pluginVersion(bundle, work, () => undefined), undefined);
  });
  test("a wrong name, a range or an old release is refused", () => {
    assert.throws(() => pluginVersion(bundle, work, manifest("1.3.0", "other")), /Invalid motionscript plugin manifest/);
    assert.throws(() => pluginVersion(bundle, work, manifest("^1.3.0")), /Invalid motionscript plugin manifest/);
    assert.throws(() => pluginVersion(bundle, work, manifest("1.2.0")), /1\.3\.0 or newer/);
  });
  test("this repository's own manifest is a valid pin", () => {
    const own = JSON.parse(readFileSync(join(repo, ".claude-plugin", "plugin.json"), "utf8"));
    assert.equal(pluginVersion(bundle, work, () => own), own.version);
  });
});

describe("cliSpec", () => {
  test("a plugin pin wins, whatever the environment says", () => {
    assert.equal(cliSpec({ version: "1.3.0", env: { MOTIONSCRIPT_CLI_VERSION: "9.9.9" } }), "@motionscript/cli@1.3.0");
  });
  test("standalone takes the newest release at or above the floor", () => {
    assert.equal(cliSpec({ version: null, env: {} }), `@motionscript/cli@>=${CLI_FLOOR}`);
  });
  test("standalone may pick an exact release", () => {
    assert.equal(cliSpec({ version: null, env: { MOTIONSCRIPT_CLI_VERSION: "1.4.2" } }), "@motionscript/cli@1.4.2");
    assert.equal(
      cliSpec({ version: null, env: { MOTIONSCRIPT_CLI_VERSION: "1.3.0-alpha.2" } }),
      "@motionscript/cli@1.3.0-alpha.2",
    );
  });
  test("latest, ranges and releases below the floor are refused", () => {
    for (const bad of ["latest", "^1.3.0", "1.2.0", "0.1.0-alpha.8"]) {
      assert.throws(() => cliSpec({ version: null, env: { MOTIONSCRIPT_CLI_VERSION: bad } }), /exact release/, bad);
    }
  });
});

describe("withCwd", () => {
  const cwd = resolve("/u/me/work/film");
  test("a command gets the caller's folder", () => {
    assert.deepEqual(withCwd(["check", "--json"], cwd), ["check", "--json", "--cwd", cwd]);
  });
  test("a relative --cwd is made absolute against the caller's folder", () => {
    assert.deepEqual(withCwd(["still", "--cwd", "intro", "--at", "0"], cwd), [
      "still",
      "--cwd",
      join(cwd, "intro"),
      "--at",
      "0",
    ]);
    assert.deepEqual(withCwd(["render", "--cwd=../other"], cwd), ["render", `--cwd=${resolve(cwd, "../other")}`]);
  });
  test("an absolute --cwd is kept", () => {
    assert.deepEqual(withCwd(["check", "--cwd", "/elsewhere"], cwd), ["check", "--cwd", resolve("/elsewhere")]);
  });
  test("it goes before a -- terminator", () => {
    assert.deepEqual(withCwd(["check", "--", "--cwd"], cwd), ["check", "--cwd", cwd, "--", "--cwd"]);
  });
  test("no command, no --cwd", () => {
    assert.deepEqual(withCwd([], cwd), []);
    assert.deepEqual(withCwd(["--version"], cwd), ["--version"]);
  });
});

describe("npmFolder", () => {
  const folder = (uid, mode) => () => ({ isDirectory: () => true, uid, mode });
  test("a private home folder the caller owns", () => {
    assert.equal(npmFolder("/u/me", folder(501, 0o40755), 501), "/u/me");
  });
  test("refuses another account's or a shared-writable folder", () => {
    assert.throws(() => npmFolder("/u/me", folder(0, 0o40755), 501), /another account/);
    assert.throws(() => npmFolder("/u/me", folder(501, 0o40777), 501), /another account/);
  });
  test("refuses a missing or relative home", () => {
    assert.throws(() => npmFolder("/u/me", () => undefined, 501), /home folder/);
    assert.throws(() => npmFolder("me", folder(501, 0o40755), 501), /home folder/);
    assert.throws(() => npmFolder("", folder(501, 0o40755), 501), /home folder/);
  });
  test("skips ownership where there are no uids (Windows)", () => {
    assert.equal(npmFolder("/u/me", folder(0, 0o40777), null), "/u/me");
  });
});

describe("invocation", () => {
  const cwd = resolve("/u/me/work/film");
  test("npx runs in the home folder with the pinned package and the project as --cwd", () => {
    const run = invocation(["check", "--json"], {
      cwd,
      version: "1.3.0",
      env: { PATH: "/usr/bin" },
      platform: "darwin",
      node: "/opt/node/bin/node",
      pathExists: () => false,
      npmCwd: "/u/me",
    });
    assert.equal(run.command, "npx");
    assert.equal(run.cwd, "/u/me");
    assert.deepEqual(run.args, [
      "--yes",
      "--package=@motionscript/cli@1.3.0",
      "--",
      "motionscript",
      "check",
      "--json",
      "--cwd",
      cwd,
    ]);
    assert.equal(run.env.PATH, "/usr/bin");
    assert.equal(run.env.npm_config_update_notifier, "false");
  });
  test("prefers the npx beside the running node", () => {
    const run = invocation(["doctor"], {
      cwd,
      version: null,
      env: {},
      platform: "linux",
      node: "/opt/node/bin/node",
      pathExists: (path) => path === join("/opt/node/bin", "npx"),
      npmCwd: "/u/me",
    });
    assert.equal(run.command, join("/opt/node/bin", "npx"));
    assert.equal(run.args[1], `--package=@motionscript/cli@>=${CLI_FLOOR}`);
  });
  test("Windows runs npm's npx-cli.js with node, no shell", () => {
    const node = "C:\\Program Files\\nodejs\\node.exe";
    const npx = "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npx-cli.js";
    const run = invocation(["mcp", "--surface", "scene"], {
      cwd: "C:\\Users\\me\\film",
      version: "1.3.0",
      env: {},
      platform: "win32",
      node,
      pathExists: (path) => path === npx,
      npmCwd: "C:\\Users\\me",
    });
    assert.equal(run.command, node);
    assert.equal(run.args[0], npx);
    assert.deepEqual(run.args.slice(1, 5), ["--yes", "--package=@motionscript/cli@1.3.0", "--", "motionscript"]);
    assert.equal(run.env.NoDefaultCurrentDirectoryInExePath, "1");
  });
  test("Windows without npm fails with a fix", () => {
    assert.throws(
      () =>
        invocation(["doctor"], {
          cwd: "C:\\Users\\me",
          version: "1.3.0",
          env: {},
          platform: "win32",
          node: "C:\\node\\node.exe",
          pathExists: () => false,
          npmCwd: "C:\\Users\\me",
        }),
      /npx-cli\.js/,
    );
  });
  test("MOTIONSCRIPT_CLI_BIN runs a local build instead of npx, still with --cwd", () => {
    const bin = "/src/motionscript/packages/cli/dist/bin.js";
    const run = invocation(["check", "--json"], {
      cwd: "/work/film",
      version: "1.3.0",
      env: { MOTIONSCRIPT_CLI_BIN: bin },
      node: "/usr/bin/node",
      pathExists: (path) => path === bin,
      npmCwd: "/home/me",
    });
    assert.equal(run.command, "/usr/bin/node");
    assert.deepEqual(run.args, [bin, "check", "--json", "--cwd", "/work/film"]);
  });
  test("MOTIONSCRIPT_CLI_BIN must be an absolute path that exists", () => {
    assert.throws(
      () => invocation(["doctor"], { cwd: "/w", env: { MOTIONSCRIPT_CLI_BIN: "dist/bin.js" }, pathExists: () => true, npmCwd: "/home/me" }),
      /absolute path/,
    );
  });
});

describe("plugin wiring", () => {
  test("every MCP server starts this launcher with a surface", () => {
    const config = JSON.parse(readFileSync(join(repo, ".mcp.json"), "utf8"));
    for (const [name, server] of Object.entries(config.mcpServers)) {
      assert.equal(server.command, "node", name);
      assert.equal(server.args[0], "${CLAUDE_PLUGIN_ROOT}/skills/motionscript/scripts/cli.mjs", name);
      assert.deepEqual(server.args.slice(1, 3), ["mcp", "--surface"], name);
      assert.equal(name, `motionscript-studio-${server.args[3]}`);
    }
  });
  test("the marketplace lists this plugin", () => {
    const market = JSON.parse(readFileSync(join(repo, ".claude-plugin", "marketplace.json"), "utf8"));
    assert.deepEqual(
      market.plugins.map((plugin) => [plugin.name, plugin.source]),
      [["motionscript", "./"]],
    );
  });
});
