# Troubleshooting

Start with `motionscript doctor --json`. Each problem it reports carries a `fix` written for this machine's OS. Pass that fix on as it is, and run nothing that installs system software (`brew`, `apt`, `winget`, `sudo`, drivers) without the person's go-ahead.

## Running the CLI

- **Always through the launcher**, `node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" …`:
  - It runs `npx` from the home folder and passes the project as `--cwd`. A project's `package.json`, `node_modules` or `.npmrc` therefore never chooses which CLI runs or which registry it comes from.
  - A registry or proxy setting belongs in the person's own `~/.npmrc` or environment, not in a project.
- **Which release:**
  - **Plugin install:** runs exactly the CLI release in the plugin's manifest. It updates with the plugin: `claude plugin marketplace update motionscript`, then `claude plugin update motionscript@motionscript`.
  - **Standalone skill install** (`npx skills add`): runs the newest release. `MOTIONSCRIPT_CLI_VERSION=<exact version>` pins one.
  - **Maintainers only:** `MOTIONSCRIPT_CLI_BIN=<absolute path to a built bin.js>` runs a local build of the CLI instead of npm's. Never set it on someone else's behalf.
- **The first run is slow.** npx downloads the CLI, the engine and the native renderer for this platform, then reuses them from npm's cache. Say so rather than retrying.
- **`ETARGET` / `No matching version`:** the pinned release is not on the registry the person's npm uses. Check the network and their `~/.npmrc` registry, or update the plugin.
- **"…belongs to another account or other accounts can write it":** the launcher refuses a shared or foreign home folder, because npm would read settings from it. Run as the folder's owner.
- **`Cannot find npx-cli.js` (Windows):** Node was installed without npm. Reinstall Node.js from nodejs.org.

## The machine

- **GPU:** rendering uses wgpu natively: Metal on macOS, Vulkan or DirectX on Windows and Linux.
  - A Linux machine with no GPU can use the software adapter (lavapipe, Mesa's Vulkan driver), and Windows has WARP.
  - macOS has no software adapter, so a Mac session without GPU access (some CI runners and remote shells) cannot render. Say so and stop.
- **ffmpeg** encodes video and decodes video clips and audio. Stills don't need it, but `render` and any video fill do. doctor finds it and checks ffprobe and the encoders. If it is missing, pass on the fix, for example `brew install ffmpeg` (macOS), `sudo apt-get install ffmpeg` (Debian, Ubuntu) or `winget install ffmpeg` (Windows), and ask first.
- **Linux audio** needs libpipewire for mixing sound into a render. Stills work without it. doctor names the package.

## `check` issues

| Issue | What to do |
| --- | --- |
| Unknown node type | A typo, or a type no kit provides. Pick one from `nodes --json`. |
| Unknown command or argument for a type | Read `nodes <type> --json`. Arguments a command does not list are dropped. |
| `to` / `set` used | Replace it with the named command for that value (SKILL.md, Rules). If none exists, say so and keep it. |
| Missing asset | Put the file in `public/` or fix the `src`, which is relative to `public/`. Never fetch media the person did not supply. |
| Undeclared font | Use Inter or JetBrains Mono (bundled), or put `<Family>-<Weight>.ttf` in `public/fonts/`. Don't substitute a family you assume is installed: the engine never uses system fonts. |
| Expression in command `args` | Expressions live in props. Drive a variable with `variableTo` and bind the prop to it. |
| Parent missing, parent cycle, duplicate id or key | Every `parentId` names an existing row, ids are unique per clip, and each `key` is unique per clip. |
| Track without `duration` | Every track needs one. Keep a composition's own `duration` equal to it. |

## Stills look wrong

- **Nothing shows:**
  - Text needs a `fill`, and a shape needs a `fill` or a `stroke`.
  - Something starting at `opacity: 0` needs a `fadeTo`.
  - A node is visible only between its `startAt` and `endAt`, inside its parent's span.
- **Off screen, or moving the wrong way:** `y` points **up** from the parent's centre. Inside axes, `x`/`y` are graph units, not pixels.
- **Everything moves at once:** commands that share an `at` run together. Sequence them with `at = previous at + duration`.
- **A move snaps instead of easing:** the command has no `duration`, or the prop is not one a tween can interpolate (strings and booleans switch at the end).
- **3D surfaces flicker in stripes:** two faces touch. Inset one, or lift it by the camera distance ÷ 2000.
- **A chart or kit node draws as a bare rectangle (code mode):** the project holds two copies of `@motionscript/core`. Reinstall so every `@motionscript/*` package is the same version.

## The app

- **`open` finds no editor:** the app is not installed. Stay headless.
- **"Sign in or open a workspace in Motionscript first":** the app is running but not `ready`. Ask the person to do that, then run `open` again.
- **A plan limit or a refused node type:** pass on the app's message. Don't work around it.
- **No `…motionscript-studio-scene__…` tools:**
  - The relays list no tools while the app is closed.
  - Once it runs, the tools appear after the next refresh, or after reconnecting the servers in `/mcp`.
  - A standalone skill install (`npx skills add`) has no MCP servers. Install the plugin, or connect them from the app's Settings → Agents.
