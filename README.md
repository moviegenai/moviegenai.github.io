# THE SILENCE

*She can only hear you in the quiet.*

A MovieGen AI horror film in seven chapters that plays in the browser, live at **https://moviegenai.github.io**.

- Plays like a movie: a studio ident, a rating card, letterbox bars, chapter title cards and subtitles, then end credits and a poster.
- It is photographic throughout. The corridors are real abandoned buildings, the woman at the far end is a photograph, and the attic box holds real nineteenth-century spirit photographs by William H. Mumler.
- Sound is the mechanic. Hold the hum button, or space, to keep her still. When the house goes quiet, she moves.
- The story turns twice: Agnes is alive in the wall, and the woman took every one of the photographs. The narrator is not who you think.
- Traps:
  - a subtitle that rewrites itself while you read it
  - a fake "audio signal lost" screen
  - a second cursor that follows yours
  - a scare on a random calm line
  - the end credits get interrupted
  - pausing, muting and skipping all count against you
- Every sound is generated live with the Web Audio API. There are no audio files.
- Controls: space pauses (or hums when asked), → skips, and the timeline jumps to a chapter.
- A small cross and ॐ नमः शिवाय stay in the top-left corner of every page, above everything.

Plain static HTML, CSS and JavaScript. Nothing to build.

## Run locally

```sh
npx http-server -p 8080 .
```

Open http://localhost:8080. You must serve the folder, because ES modules don't load from `file://`.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Gate, hero and the seven chapters of the script |
| `css/style.css` | All styling and CSS animation |
| `js/main.js` | The director: timeline, photographic corridor, the ghost, humming, scares and traps |
| `js/audio.js` | Procedural sound engine: drone, heartbeat, lullaby, radio static, camera flash, dead air |
| `assets/img/` | Photographs supplied by the production |
| `assets/img/cc/` | Creative Commons and public-domain photographs. See [CREDITS.md](CREDITS.md) |
