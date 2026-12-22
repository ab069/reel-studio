# How the videos are made

The production starts with a timed script. Every scene can be drawn at a specific second, so the artist can inspect a key moment before spending time on the entire film.

```mermaid
flowchart TD
  A[Brief and optional samples] --> B[Probe files and inspect frames]
  B --> C[Original script and shot timings]
  C --> D[Canvas characters and scenes]
  C --> E[HTML scene from a style guide]
  C --> F[SVG shots or supplied clips]
  D --> G[Proof sheet and revisions]
  E --> H[Browser preview and render]
  F --> I[Voice timing and shot assembly]
  G --> J[Score, narration and FFmpeg encode]
  H --> K[Review picture and sound]
  I --> K
  J --> K
  K --> L[Local delivery]
```

## What came from the productions

The compact studio brings several workflows into one folder. The local cartoons were drawn with JavaScript and encoded using FFmpeg. The separate HTML engine offers another way to build a scene from a style description. No private episode archive or previous Git history is needed.

| Production technique | Reusable source | Direction |
| --- | --- | --- |
| Stick-figure stories | [Cast](../src/rigs/cast.cjs) | Pose characters from the feet up. Keep contacts stable, offset the tail and scarf, and let a glance precede a reach. |
| Acting and dialogue | [Pip and Vale](../src/rigs/acting.cjs) | Look, react, then move. See [the acting guide](acting.md). |
| Bird lessons | [Bird](../src/rigs/bird.cjs) | Animate the bill, crest and wings separately. Freeze the targets while the viewer chooses. |
| Workshop lessons | [Worker](../src/rigs/worker.cjs) | Combine boots, arms, head and hat around a fixed pelvis. Place one new object on each count. |
| Perception experiments | [Station](../src/rigs/station.cjs) | Use the same drawing call for both test objects. Vary only the surroundings, then remove them for the reveal. |
| Longer narrated edits | [Assembly](../production/pipeline.py) | Time shots to the voice, add callouts on matching words and mix music, effects and dialogue in separate passes. |
| Shot-by-shot animation | [SVG rig](../production/vector2d/rig.js) | Draw one self-contained unit per shot and assemble only after checking its geometry. |
| HTML, SVG and WebGL | [Bundled engine](../vendor/lumreels/) | Pick a written style guide, author an original scene and render it in a headless browser. |

The original production also supported generated footage from external services. This public workflow accepts cleared clips directly. It contains no account bindings, upload sessions, paid generation calls in the local pipeline or private media library.

## Plan with evidence

[Media analysis](../src/media.cjs) reads stream geometry, rotation, frame rate, codecs and duration with FFprobe. FFmpeg decodes eight distributed frames per sample. A coarse RGB histogram suggests an accent. Mean absolute color changes between sampled frames give a rough pace estimate. A fast-changing reference suggests shorter beats. The metric can miss fast cuts, so inspect the timestamped sheet and scrub the source before describing exact edits. The analyzer has no speech or story recognition.

Use [the brief](../src/brief.cjs) to set the title, format, integer duration in seconds, accent, preferred library style and an ordered list of beats. Each beat has an `at` time in seconds and a `caption`. The first begins at zero. Each must last at least 0.75 seconds, including the last. Give a spoken sentence enough time to finish. Allow silence before a puzzle answer. Recheck that the words describe what is visible.

## Draw a scene

Start with [the floating parcel](../examples/scene.cjs). Copy it into your new project folder as `scene.cjs` and use `--custom` for both proof and render. A custom file is executable Node code, so only use code you wrote or reviewed. Ordinary reference analysis reads media only.

The renderer calls the exported function for every frame. `g` is the Canvas context, `t` is time in seconds, `p` goes from 0 to 1 across the film, `i` is the current beat index, `u` is progress within that beat, `beat` contains the current line and `b` is the full brief. The function also receives shape helpers and rig factories. See [the scene functions](../src/scenes.cjs).

Use the shared 540 × 960 stage. The rounded scene window spans x 14–526 and y 234–682. Keep important action inside x 35–500 and y 260–650. In wide format the stage moves to the right of the caption column. Draw positions as functions of time. A proof, a retake and a final render should agree at a given timestamp. Use arcs for jumps, a fixed floor for feet and a clear change of expression on the reveal.

For a series, give every episode its own project and script. Reuse the rig, then vary the setting, character goal, action and ending. Review a few frames across consecutive episodes to catch repeated compositions. Keep any publishing metadata and feedback in the project folder.

## Finish with two reviews

[Rendering](../src/render.cjs) stores a proof before encoding. The generated score uses pitched bell notes and a bass accent aligned to caption changes. A local voice track lowers the music just before each line and opens the speaker's mouth. The mix is levelled towards -16 LUFS; very short films can land one or two LU quieter. The same cue timings supply the SRT. Canvas sends raw frames to FFmpeg, which produces H.264 video and stereo AAC. A new version is created for each successful render.

The checker measures dimensions, frame count, pixel format, codecs, duration and audio length. It decodes the full export, measures a mono peak and samples decoded frames for blank or static scenes. A failed build stays in a hidden `.building-` directory. A successful build has `checks.json` and `review.png`. Automated checks cannot verify the plot, every transition, pronunciation or perceived loudness. Watch at phone size, listen with headphones and check the ending before sharing.
