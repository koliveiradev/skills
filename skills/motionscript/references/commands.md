# The motionscript CLI

Run every command through the launcher (SKILL.md, "Running the CLI"), from the project folder, with `--json`. Stdout is then one JSON value, and progress and warnings go to stderr. Every command also takes `--cwd <dir>`. The launcher adds it for you, so pass it only to work on another folder. Relative paths in arguments are read against that folder.

Read the JSON, not only the exit code: a `check` with warnings succeeds, and the warnings still matter.

| Command | Does |
| --- | --- |
| `doctor` | Checks Node, the GPU adapter, ffmpeg and ffprobe with their encoders, and on Linux PipeWire. Reports the project's mode and the editors registered on this machine. Each problem carries a `fix`. |
| `init [dir] [--size 1920x1080] [--fps 30] [--name "Title"] [--code]` | Writes `video.json` (a one-track project with `formatVersion`), `public/` and `.gitignore`. `--code` also writes `package.json` pinned to this CLI's version and `src/project.ts`, and runs `npm install` (see Code mode). |
| `nodes [type]` | Lists every node type the project can use, with its commands. With a type, lists that type's props (kind and default) and commands. |
| `check [file]` | Validates the document against the node registry. Also reports missing `public/` files, undeclared fonts, and `to`/`set` commands. Each issue is `{ path, message, fix }`, where `path` points into the JSON. |
| `still [file] --at <list> [--out out/stills] [--scale 0.5]` | Validates, then renders one PNG per moment and prints the paths. |
| `render [file] [--out out/<name>.mp4] [--codec] [--quality high\|standard] [--scale]` | Validates, then renders the video. Needs ffmpeg. |
| `editors` | Lists registered editors: whether each is running, and when it is, its `/status` (`name`, `version`, `ready`, `workspace`, `project`). |
| `open [file]` | Hands the project to a running editor, which imports it as a new project and replies `{ projectId, name }`. If one is installed but not running, it launches it and waits up to 60 s. |
| `mcp --surface scene\|library` | A stdio MCP server that relays to the running editor's tools. The plugin starts it, so you never run it yourself. |

`file` defaults to `video.json` in the project folder.

## `--at`: which frames `still` draws

A comma-separated list:

- `first`, `mid` and `last` (with no `--at`, `still` draws all three).
- A time: `2.5s` or `2.5`.
- A **whole number, which is a frame index**: `--at 3` is frame 3, not 3 seconds. Always write seconds with `s`.

Pick the moments that matter: the first frame, each beat once its move has landed, and the last frame. Read every PNG it printed before you say it looks right.

## `render`

- **Output:** `mp4` (H.264 + AAC) by default. `--codec` picks another codec the container and the local ffmpeg can hold: `avc`, `hevc`, `av1` or `vp9`.
- **Quality:** `--quality high` raises the bitrate.
- **Draft:** `--scale 0.5` is a quick half-size preview.
- **Hardware:** frames are drawn at twice the output size and averaged down, and the machine's hardware encoder is used where it works.
- **Time:** a render takes a while. Tell the person it started, and report the output path when it ends.

## Project modes

- **Document mode (the default):** a folder with `video.json` and `public/`. The CLI's own engine renders it with every built-in node and the chart, code, math and geography kits. Nothing is installed in the folder.
- **Code mode:** the folder's `package.json` depends on `@motionscript/server`, and `src/project.ts` exports the project's own nodes. The CLI then loads the engine and that entry from the project's `node_modules` and warns when the versions differ from its own. Custom nodes are written with `@motionscript/sdk` (motionscript.dev/docs/custom-node). The app's `open` refuses custom node types, so a project meant for the app stays in document mode.

## Typical session

```bash
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" doctor --json
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" init hello --name "Hello" --json
cd hello
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" nodes text --json
# write video.json
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" check --json
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" still --at first,1.5s,last --json
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" render --json        # when asked or approved
node "${CLAUDE_SKILL_DIR}/scripts/cli.mjs" open --json          # when the route says so
```
