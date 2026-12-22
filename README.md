# HOLLOWMERE

*She hums when the lights go out.*

A MovieGen AI horror film in seven chapters that plays in the browser, live at **https://moviegenai.github.io**.

- Plays like a movie: a studio ident, a rating card, a push-in on the house, letterbox bars, chapter title cards and subtitles, then end credits and a poster.
- A 3D hallway (three.js) that the camera walks down as the story plays. She moves closer only when the lights go out.
- Interactive beats pause the film: knock on the wall, strike a match in the blackout, turn around or don't.
- A flashlight follows your cursor. Eyes in the dark flee from its beam. There are jump scares and an optional narrator voice.
- Every sound is generated live with the Web Audio API. There are no audio files.
- Controls: space pauses, → skips, and the timeline jumps to a chapter.

Plain static HTML, CSS and JavaScript. Nothing to build.

## Run locally

```sh
npx http-server -p 8080 .
```

Open http://localhost:8080. You must serve the folder, because ES modules don't load from `file://`.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Gate, hero and the seven chapters of the story |
| `css/style.css` | All styling and CSS animation |
| `js/main.js` | Gate, flashlight, story reveals, scares, eyes and HUD |
| `js/scene.js` | three.js hallway, procedural textures and the figure |
| `js/audio.js` | Procedural sound engine |
