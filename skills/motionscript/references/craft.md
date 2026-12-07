# Craft: one thing at a time

These rules apply to every video, short or deck you make with Motionscript, whoever makes it. They are the same rules Motionscript's own templates are held to. The numbers are working numbers; the rules behind them are firm.

## Rules

1. **One thing at a time.** Show one idea, and one picture that shows it, at any moment. A frame that needs "and" is two beats. Three steps are three beats, one after another, not three columns.
2. **A track is a picture, not a beat.** Each track's clip is a fresh timeline that starts its nodes over.
   - Start a new track only when the picture changes: a different chart or layout, or a cut to somewhere else.
   - While the picture stays (the same plot, map, chart, diagram or background), the next beat goes on the same clip, later on its timeline: a `morphTo`, a camera move or the next formula placed after the last command. Never rebuild the same nodes on a new track just to run one command.
   - A video of a minute or two is a handful of tracks, not ten.
3. **No more text than one short sentence.** About eight words, set large.
   - Nothing sits beside it: no kicker, caption, footnote, chapter slug, page number or source line, and no second figure.
   - A number on its own counts as the sentence.
   - A word or two inside the picture is allowed only where the picture cannot be read without it.
   - A label that belongs to one beat is on screen for that beat only. Give it `startAt`/`endAt` and fade it out as it leaves.
4. **The narration explains, the frame shows.** Write what will be said over each beat first, at about 2.5 words a second, and keep it out of the frame. The sentence on screen is the one thing to remember, not the script.
5. **Slow, with pauses.** One thing moves at a time.
   - An entrance takes about a second.
   - Nothing starts until the last move has landed.
   - The beat then holds still for a third of its length or more.
   - A beat runs five to eight seconds, and nothing is on screen for less than two.
6. **Format first.** Know where it will be watched before laying anything out, and ask if nobody said.
   - Landscape is 1920×1080.
   - A short for YouTube Shorts or TikTok is 1080×1920. The platform draws over the top 250 px, the bottom 380 px and the right 130 px, so the sentence and the picture stay inside the rest.
7. **Cut before shrinking.** When it does not fit the length, leave a point out. Never make the type smaller, the beats shorter or the frame fuller to keep one in.

## Plan before writing JSON

1. List the beats: for each, the narration line, the one thing on screen, and its length. Length is narration words ÷ 2.5, plus the entrance, plus a hold, and at least 5 s.
2. Group the beats into pictures. Consecutive beats on the same picture share one track.
3. For each beat, write its moves as commands. The entrance sits at the beat's start. A second move begins only after the first's `at + duration`. The last move lands with at least a third of the beat left.
4. Write `video.json`, then check it and look at the stills.

A worked beat: "Revenue doubled in a year" is 6 words, about 2.4 s of speech. The bar chart enters with `enter` from 0 s to 1 s. Then `spotlightCategory` on the last year runs from 1.4 s to 2.2 s. The beat holds until 6 s. The next beat is the same chart, so it goes on the same track from 6 s.

## Motion

- **Entrances:** an `out` ease (cubic or quart). A move across the frame uses `inOut`. Linear suits only a constant drift, or a `countTo` meant to read like a meter.
- **One entrance is one gesture.** A fade and a short rise sharing an `at` count as one move. Two different things arriving together do not.
- **Draw the eye** to something already on screen with `pulse`, `wiggle`, `flash` or a chart's spotlight. Don't move it.
- **Leave the end alone.** The last move lands a second or more before the clip ends. A drift running into the cut is not a move.
- **Cuts between tracks are hard by default.** For a dissolve, overlap two tracks by about half a second and fade the outgoing clip's root (`fadeTo` on `targetId: null`) or its nodes.

## Before calling it done

- Read each beat's text aloud. Is it one short sentence, and would the beat still work with the sound off?
- Name each beat's one thing in three words. A beat that needs more is two beats.
- Read the track list. If a track opens on the picture the last one left, it is the same picture, and its beats belong on that track's timeline.
- Look at stills at each beat's landing. If you rendered, watch it at full speed: can every beat be taken in on one viewing?
- A deck follows the same rules, with a slide per beat: one idea and one sentence. What the speaker says is not on the slide.
