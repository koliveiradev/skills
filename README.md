# Motionscript skills

These skills teach coding agents to make motion graphics and videos with [Motionscript](https://motionscript.dev): explainers, title cards, animated diagrams, charts, math and code animations, and vertical shorts. Ask your agent to "build this with motionscript". It writes the video as a JSON document, checks it, looks at stills, and renders an mp4 through the `motionscript` CLI ([`@motionscript/cli`](https://www.npmjs.com/package/@motionscript/cli)) with no GUI. The engine is open source (Apache-2.0) and downloads on first use through `npx`.

If [the Motionscript app](https://motionscript.dev) is installed, the agent can hand the finished project to it. The app is the desktop editor, and it is optional.

## Install

### Claude Code plugin (recommended)

```bash
claude plugin marketplace add motionscript-dev/skills
```

```bash
claude plugin install motionscript@motionscript
```

The plugin pins the CLI release it was written for. It also starts two small MCP relays, `motionscript-studio-scene` and `motionscript-studio-library`, which expose the app's live editing tools while the app is running and list nothing otherwise.

To update:

```bash
claude plugin marketplace update motionscript
```

```bash
claude plugin update motionscript@motionscript
```

### Any agent with skills (Claude Code, Codex, Cursor, Gemini CLI, …)

```bash
npx skills add motionscript-dev/skills
```

A standalone install runs the newest CLI release. Set `MOTIONSCRIPT_CLI_VERSION` to pin an exact one. It does not include the app relays; connect those from the app's Settings → Agents.

## What's inside

```
.claude-plugin/          plugin and marketplace manifests
.mcp.json                the app relays (motionscript mcp --surface scene|library)
skills/motionscript/
  SKILL.md               routing, the work loop, the rules
  references/            the video document, the CLI, craft, the app, troubleshooting
  scripts/cli.mjs        the launcher every command goes through
test/                    launcher tests (node --test)
```

### The launcher

`skills/motionscript/scripts/cli.mjs` has no dependencies. It runs `npx --yes --package=@motionscript/cli@<version> -- motionscript …`:

- **Version:** a plugin install uses the version in `.claude-plugin/plugin.json`. A standalone install uses the newest release at or above 1.3.0.
- **Working folder:** npx starts in the home folder, and the project travels as `--cwd`. A project's `package.json`, `node_modules` or `.npmrc` therefore never decides which CLI runs or which registry it comes from.
- **Windows:** the launcher starts npm's `npx-cli.js` with `node` directly, so no shell is involved.

## Safety

A project in Motionscript's code mode (`package.json` depending on `@motionscript/server`, plus `src/`) runs its own code when it is checked or rendered. The skill tells the agent to read a received project's `src/` before running anything on it. The skill also never installs system packages such as ffmpeg or GPU drivers on its own: it passes on `motionscript doctor`'s fix and asks first.

## Development

```bash
node --test
```

```bash
claude plugin validate .
```

The plugin's version equals the `@motionscript/cli` release it pins; bump both together. A change to the rules in `SKILL.md` or `references/craft.md` should match the rules the Motionscript app's own assistant follows.

## Licence

Apache-2.0. See [LICENSE](LICENSE).
