# The Motionscript app

The Motionscript app is the desktop editor for Motionscript documents: a timeline, an inspector, and the person's workspace and library. It is optional and is not open source. Call it "Motionscript", saying "the Motionscript app" where the engine or the CLI could be meant. Offer it as a better way to keep editing, never as a requirement. Everything in this skill works without it.

## How the CLI finds it

The app registers itself in a per-user file, `~/.motionscript/editors/<id>.json` (`MOTIONSCRIPT_HOME` moves the folder):

- **Ids:** a release is `dev.motionscript.studio`, and a development build is `dev.motionscript.studio.dev`.
- **The file** says how to launch the app. While the app runs, it also holds a `running` block with its local addresses.
- **Quitting** removes `running`, and a `running` block whose process is gone is stale.

`motionscript editors --json` (and `doctor`) report each registered editor. For one that is running, they also report its status:

- `ready` turns true once someone is signed in and a workspace is open.
- `workspace` and `project` say what is open.

Never read or edit these files yourself, and never use the token inside them: go through the CLI.

## Route 1: build here, then open in the app (the default)

Use this whenever the app is installed, unless the person is already working on a project in the app and asks for a change to it (Route 2).

1. **Build a new project folder headlessly:** init, nodes, `video.json`, check, stills. Keep to built-in and kit nodes (document mode). The app refuses custom node types and lists them.
2. **Hand it over** with `motionscript open --json`. The app imports the document, with the files it uses from `public/`, as a **new** project in the open workspace, and replies `{ projectId, name }`.
   - Tell the person it is open in the app, under that name.
   - If the app is installed but not running, `open` launches it and waits for it to start.
   - If the app is not `ready`, ask the person to sign in or open a workspace, then run `open` again.
3. **Pass on a refusal in the app's own words.** Examples: a plan limit such as the Free plan's one video, or a node type it does not know. Don't work around it.

Each `open` imports another copy, and nothing links the folder to the imported project afterwards. Further edits to `video.json` do not reach the app. Once the project is in the app, changes either go through Route 2 or the folder is opened again as a new project. Say which, and ask before importing a second copy.

Not rendering is fine on this route: the person can export from the app. Render here only if they ask for the file.

## Route 2: live edits in the project open in the app

The plugin starts two MCP servers, `motionscript-studio-scene` and `motionscript-studio-library`. They relay to whichever copy of the app is running and list no tools when none is.

- **Tool names:** from this plugin, the tools are `mcp__plugin_motionscript_motionscript-studio-scene__<tool>` and `mcp__plugin_motionscript_motionscript-studio-library__<tool>`. Connected by hand from the app's Settings → Agents, they are `mcp__motionscript-studio-scene__<tool>` and `mcp__motionscript-studio-library__<tool>`.
- **When the app starts or quits mid-session,** the servers announce the change and the tools appear or go. If they don't, the person can reconnect the servers from `/mcp` or start a new session.

Use the scene tools only when the person is working in the app and the request is about the project open there: "in the app", "this scene", "the open project", or a selection they made. Never edit an open project that has nothing to do with the request. When unsure, build a new project (Route 1) instead.

Working with the scene tools:

- **Start with `project_get`.** It names the scenes and reports what the person has selected, which is usually what they mean.
- **Work on `openSceneId` unless told otherwise.** An edit to another scene succeeds, invisibly, and that is the easiest mistake to make.
- **Read narrowly.** `scene_get` takes filters: `type`, `states` (only the commands that state a value) and `values`. An unfiltered read of a busy scene is thousands of tokens.
- **`node_types` lists types and their commands.** The same rules apply as in `video.json`: props are the starting state, animate with named commands, and never use `to`/`set`.
- **Prefer `node_set` for "change X to Y".** It writes the command that states the field, or the node's own props when none does. `command_set` is for one specific command.
- **Writes report what they applied.** Use `screenshot` only for questions that are really visual, never to confirm a value you just set.
- **Undo groups edits automatically.** Call `checkpoint` only to label a large change before you start it.
- **Keep replies short.** The person is watching the editor.

The library tools author **modules**, which are custom node types in the person's library in the app. Use them only when the person asks for a new component in the app.

## No app

Finish headlessly, then end with one line: the video can be opened and edited further in the Motionscript app, from motionscript.dev. Mention it once per conversation, not on every reply.
