# video.json: the project document

`video.json` is an engine `ProjectDocument`: plain JSON, read by the CLI, by the app's import, and by `@motionscript/server` in code. `motionscript nodes --json` is the authority on which node types, props and commands exist. This page covers how the pieces fit together.

## The project

```jsonc
{
  "kind": "project",
  "formatVersion": 1,          // keep what init wrote
  "name": "Hello",
  "fps": 30,                   // init sets it; 60 when absent
  "viewport": { "width": 1920, "height": 1080 },
  "theme": { "colors": { "bg": "#0d0f15", "ink": "#f4f6ff", "accent": "#e8617c" } },
  "tracks": [ /* Track, back to front */ ]
}
```

A **track** is `{ id, name?, startAt?, duration, clip }`:

- `id` is unique.
- `startAt` is in project seconds and defaults to 0.
- `duration` is **required**. Longer than the clip holds its last frame, shorter cuts it.
- Array order is paint order: the first track is at the back. There is no `z`.
- The video's length is the furthest track end, not the sum of the tracks.
- Scenes in sequence are tracks whose `startAt` follows the previous `startAt + duration`.
- A cross-dissolve is two overlapping tracks whose clips fade themselves.

A **clip** is one of three kinds:

| `kind` | Holds | Use |
| --- | --- | --- |
| `composition` | `nodes` (each may have `startAt`/`endAt`), `commands`, `variables?`, `theme?`, `duration?` | Almost everything |
| `still` | `nodes`, `variables?`, `theme?` | A backdrop or overlay that never moves |
| `audio` | an `audioBus` tree of `sound` nodes, plus `commands` | A music bed with no picture |

A composition's `duration` defaults to the last moment anything happens. Set it when the end should hold, and keep it equal to the track's `duration`.

## Nodes

Nodes are flat rows, not a nested tree:

```jsonc
{ "id": "title", "type": "text", "key": "title", "parentId": null, "layerOrder": 1,
  "props": { "text": "Hello", "fontSize": 160 }, "startAt": 0, "endAt": 6 }
```

- **The root** is the one row with `"id": ""`, `"type": "canvas2d"` and `"parentId": null`. Its props are the frame: background `fill`, `flow`, `padding`. Commands with `"targetId": null` act on it (`zoomTo` on the root is a camera push).
- `parentId` names a parent's `id`. `null` puts a row under the root.
- `layerOrder` orders siblings: higher paints in front, and it also sets the order inside a `flow` parent.
- `props` is **sparse**: write only what differs from the type's default (`nodes <type> --json` lists them).
- `startAt`/`endAt` (seconds on the clip) is when a node is on screen. Absent means the whole clip. This is a field of the node, not a command. A child never outlives its parent.
- `key` is optional. It is the name an expression reads the node by (`"=[title.x]"`), unique in the clip.

**Coordinates.** `x`/`y` are logical pixels from the **parent's centre, y up**: `y: -300` is below the middle. A node is placed by its centre. Inside a coordinate system (`axes2d`, `numberPlane`, `numberLine`, `polarPlane`, `axes3d`), a child's `x`/`y`(/`z`) are graph units.

**Size.** `width`/`height` take a number, `"fill"` (the parent's content box) or `"hug"` (the content). Text hugs by default. `fontSize: "autofit"` fits text to its box.

**Layout.** A parent with `flow` lays out its children:

- `flow` is `freeform` (the default, everything centred) or `horizontal`/`vertical`.
- `gap`, `padding` and `align` (`{ "x": -1..1, "y": -1..1 }`) shape the layout.
- `cornerRadius` rounds a rect.
- Children of a flow parent are placed by the flow. Animate the parent's `layoutTo` or a child's own size.

## Paint

- **Colours:** `"#rrggbb"`, a CSS name, a theme token from `theme.colors` (`"accent"`), or any of these with alpha (`"white/20"`, `"accent/50"`).
- **`fill`:** a colour, or a list of fill layers:
  - `{ "type": "linear-gradient", "colors": ["#6990dd", "#e8617c"] }`, also `radial-gradient` and `conic-gradient`.
  - `{ "type": "image", "src": "photo.jpg", "fit": "fill" }`.
  - `{ "type": "video", "src": "clip.mp4", "fit": "fill", "playing": true }`.
  - A picture is a fill on a `rect`.
- **`stroke`:** `{ "weight": 3, "fill": "accent" }`. It may also take `dash`, `align`, `profile` and `brush`.
- **`shadow`:** `{ "blur": 10, "color": "black/50" }`.
- **`effects`:** a list such as `[{ "type": "blur", "radius": 6 }]`.
- `opacity`, `rotation` (degrees), `scale`, and `blend` on any node.
- A shape with no `fill` and no `stroke` draws nothing, and so does text with no `fill`.

**Assets.** A relative `src` is read from `public/`: `"photo.jpg"` is `public/photo.jpg`. `check` reports a missing file. Use only media the person supplied or has rights to. Never hotlink a URL.

## Text and fonts

`text` (one style), `richtext` (styled runs) and `number` (a counter driven by `countTo`) take `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `letterSpacing`, `lineHeight`, `textAlign` and `fill`.

- **The engine never uses system fonts.** The CLI ships **Inter** (400, 500, 700) and **JetBrains Mono** (400, 700). Text with no `fontFamily` is set in Inter.
- **Any other family is a file in `public/fonts/`**, named `<Family>-<Weight>.ttf` (or `.otf`, `.woff2`). `Lora-Bold.ttf` declares `Lora` at 700, and `PlayfairDisplay-400.ttf` declares `PlayfairDisplay` at 400. Use only fonts the person supplied or that are licensed for it (Google Fonts are OFL).
- **`code` nodes default to "Fira Mono", which is not bundled.** Set `"fontFamily": "JetBrains Mono"` on them.
- `check --json` warns on every family the project does not declare, with its fix. Follow it rather than swapping in a family you assume exists.
- A label written between dollar signs is typeset as maths.

## Commands

```jsonc
{ "id": "title-in", "type": "fadeTo", "targetId": "title", "at": 0.3, "duration": 1,
  "easing": { "kind": "out", "args": "cubic" }, "args": { "opacity": 1 } }
```

- `at` and `duration` are seconds on the clip, never frames. A missing or 0 `duration` applies the change at once.
- **Sequence:** the next `at` equals the previous `at + duration`.
- **Together:** two commands share an `at`.
- **Wait:** leave a gap. There is no sequence, parallel or wait command.
- `targetId` is a node id, `null` for the root, or a variable id for `variableTo`/`variableSet`.
- **`args` names what changes**, and the command lists its argument names (`nodes <type> --json`):

  | Command | Args |
  | --- | --- |
  | `moveTo` | `x`, `y` (or `path`, `target`) |
  | `fadeTo` | `opacity` |
  | `scaleTo` | `scale` |
  | `rotateTo` | `rotation` |
  | `layoutTo` | `width`, `height`, `padding` |
  | `progressTo` | `start`, `end`: draws an outline on |
  | `fillTo` / `strokeTo` / `shadowTo` / `effectTo` | `fill` / `stroke` / `shadow` / `effects` |
  | `countTo` | `value` |
  | `append` / `prepend` | `text` |
  | `pulse` / `wiggle` / `flash` | Draw the eye, then leave the node as it was |
  | `zoomTo`, `panTo`, `headingTo` | Cameras |
  | `scrollTo` | `parallax` |

  An argument the command does not list is dropped.
- **Never `to` or `set`** (SKILL.md, Rules). A kit node's own commands (`morphTo`, `rangeTo`, `writeTo`, `partFillTo`, `spotlightSeries`, `orbitTo`…) are named commands too.
- **`easing`** is `{ "kind": "linear" | "in" | "out" | "inOut", "args"?: family }`.
  - The families are `sine`, `quad` (the default), `cubic`, `quart`, `quint`, `expo`, `circ`, `back`, `elastic` and `bounce`.
  - `{ "kind": "custom", "args": [{ "x": 0, "y": 0 }, …, { "x": 1, "y": 1 }] }` is a curve.
  - Without `easing` a command is linear. `out` cubic suits an entrance, `inOut` a move.
- **`loop`** is `{ "count": 2, "direction": "alternate" }`. `count` is the number of repeats after the first pass, and `null` repeats to the clip's end. It is a field of the command, not an arg.

## Variables and expressions

A variable is a named value: `"variables": [{ "id": "t", "value": 0 }]`. A prop bound to it with a string starting with `=` follows it, as in `"opacity": "=[t]"` or `"x": "=[t] * 400 - 200"`. A `variableTo` command (`targetId: "t"`, `args: { "value": 1 }`) then drives every node bound to it. A prop can also read another node's prop: `"=[card.x]"` follows the `x` of the node keyed `card`. Use expressions in props only. A formula inside a command's `args` fails the build.

## The kits' parts

Graphs, formulas, charts and 3D are built from parts, and each part has a fixed place. `check` may not catch a part in the wrong place, so follow these rules and look at a still.

**Graphs:**

- A coordinate system (`axes2d`, `numberPlane`, `numberLine`, `polarPlane`) is the container. A `functionPlot` is its child.
- `tangentLine`, `plotPoint` and `dropLines` that follow one curve go inside that plot.
- A `curveArea` or `riemannSum` goes in the coordinate system beside the plots, and names its plot's id in `on`.
- Commands:
  - `rangeTo` pans and zooms the axes.
  - `morphTo` changes an equation.
  - `transformTo` (a 2×2 matrix) and `warpTo` move a `numberPlane` and everything on it.
- A point that travels along a curve is a variable driven by `variableTo`, with its fields bound to it.
- Fields and paths:
  - `vectorField` and `streamLines` draw `(-y, x)`-style fields, and `flowTo` sets the stream lines flowing.
  - `tracedPath` trails a point.
  - A `camera` with `follow` keeps a node in view.

**Paints on kit nodes.** Each kit node takes only the paints it draws:

- A plot, tangent or arrow is a `stroke` with no `fill`.
- An area is a `fill` with no `stroke`.
- A field has one `stroke` for all its arrows.

**3D:**

- `axes3d` is its own viewport: put it straight on the stage, never inside `canvas3d`. `surfacePlot3d`, `curvePlot3d`, `vectorArrow3d` and `plotPoint3d` go in it. Graph z is up.
- Frame the scene with the viewport's `orbitTo`. 3D nodes use `moveTo` (x, y, z), `rotateTo` and `scaleTo`. A curve is drawn on with `progressTo`.
- How a 3D scene looks is data on its viewport (`canvas3d`, `axes3d`): `lights`, `fog`, `environment`, `exposure`, `shadows` and `post`. These animate with `lightTo`, `fogTo`, `environmentTo`, `exposureTo` and `postTo`.
- 3D shapes that touch never share a face, or both flicker in stripes. Inset a box flush with another, and lift anything laid on a surface by the camera distance ÷ 2000.

**Formulas and lines:**

- Any piece of a `latex` node's source names a part (`x^2`). `partFillTo` paints it and `writeTo` writes the formula on. A formula has no `progressTo`.
- A stroke's `brush` (`rough`, `nib`, `stamp`, `bristle`, `wash`) and `profile` (`taper`, `leaf`) make a line look drawn. Use one brush through a whole video. Keep charts and diagrams plain.

**Charts:**

- There are five chart types: `lineChart`, `barChart`, `pieChart`, `radarChart` and `radialChart`. Each takes:
  - `data`, a list of rows.
  - `categoryField` (or `xField`).
  - `series` or `valueField`.
- The whole look is `style`: series fills, backgrounds, grid strokes, a text style per run of text, and `legend`.
- Reveal a chart with `enter`. Point at part of it with `spotlightSeries`, `spotlightCategory`, `selectSlice` or `selectRing`, never by redrawing it.

**Depth:** a `parallax` holds layers from back (first) to front (last). `scrollTo` slides them at speeds from `farSpeed` to `nearSpeed`.

**Code:** the `code` node shows highlighted source. Read its fields and commands with `nodes code --json`.

## A complete example: a six-second title card

```json
{
  "kind": "project",
  "formatVersion": 1,
  "name": "Hello",
  "fps": 30,
  "viewport": { "width": 1920, "height": 1080 },
  "theme": { "colors": { "bg": "#0d0f15", "ink": "#f4f6ff", "accent": "#e8617c" } },
  "tracks": [
    {
      "id": "title-card",
      "startAt": 0,
      "duration": 6,
      "clip": {
        "kind": "composition",
        "duration": 6,
        "nodes": [
          { "id": "", "type": "canvas2d", "parentId": null, "layerOrder": 0, "props": { "fill": "bg" } },
          { "id": "title", "type": "text", "parentId": null, "layerOrder": 1,
            "props": { "text": "Hello", "fontFamily": "Inter", "fontSize": 160, "fontWeight": 700,
                       "fill": "ink", "opacity": 0, "y": -40 } },
          { "id": "rule", "type": "rect", "parentId": null, "layerOrder": 2,
            "props": { "width": 0, "height": 8, "y": -140, "fill": "accent" } }
        ],
        "commands": [
          { "id": "title-fade", "type": "fadeTo", "targetId": "title", "at": 0.3, "duration": 1,
            "easing": { "kind": "out", "args": "cubic" }, "args": { "opacity": 1 } },
          { "id": "title-rise", "type": "moveTo", "targetId": "title", "at": 0.3, "duration": 1,
            "easing": { "kind": "out", "args": "cubic" }, "args": { "y": 0 } },
          { "id": "rule-draw", "type": "layoutTo", "targetId": "rule", "at": 1.4, "duration": 0.8,
            "easing": { "kind": "inOut", "args": "cubic" }, "args": { "width": 360 } }
        ]
      }
    }
  ]
}
```

The title rises 40 px as it fades in, which counts as one entrance. The rule draws only after the title lands, and the frame then holds for 3.8 s. If `check` reports `Inter` as undeclared, apply its fix.
