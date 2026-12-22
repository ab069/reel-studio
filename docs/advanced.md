# Commands and advanced tools

Run commands from the clone root. Replace `ID` with the exact project identifier printed by the studio, including its capitalization. Use quoted paths if they contain spaces.

## Start a film

```sh
node go.cjs doctor
node go.cjs analyze "samples/opening.mp4" "samples/ending.mov"
node go.cjs new story --title "Air mail" --duration 16 --format vertical
node go.cjs proof ID
node go.cjs render ID --quality draft
node go.cjs render ID --quality full
```

You can also do everything in one command. Use `--sample` once per local video, up to six. Inputs may be MP4, MOV, WebM, MKV or AVI files. A video link should be reviewed with a browser-capable agent or replaced with a local copy you have permission to use.

```sh
node go.cjs new explainer --sample "samples/opening.mp4" --title "Paper planes" --lines "Fold both wings evenly.|Aim just above the horizon.|Launch gently." --quality hd
```

The starter writes an editable `projects/ID/brief.json` and a proof. Omitting `--quality` stops there. For a custom story, copy [scene.cjs](../examples/scene.cjs) to `projects/ID/scene.cjs`, adapt the captions and run the following commands. The flag opts into executing that file.

```sh
node go.cjs proof ID --custom
node go.cjs render ID --custom --quality full
```

The checker prints a repeatable command like `node go.cjs check story-ABC123/full-AbC123`. Each delivery keeps a copy of the brief and a review grid from the actual MP4. Retain your scene code and voice recording with the project for future edits.

## AI video clips

These commands use [fal.ai](https://fal.ai). Planning is free and sends nothing. `--go` spends money, so check the plan first. Set `FAL_KEY` in your local environment, and copy the model ID and price per clip from the model page. `maxCost` is your cap for the whole run, based on the price you typed.

```sh
node go.cjs character add noora "indigo headscarf, brown gloves, leather satchel"
node go.cjs storyboard board.json
node go.cjs storyboard board.json --go
node go.cjs clip-get MODEL REQUEST_ID
```

A `board.json` looks like this. A single clip uses the same fields with `prompt` and `clips` in place of `shots`.

```json
{ "model": "owner/model", "unitPrice": 0.5, "maxCost": 1, "style": "painterly anime",
  "shots": [{ "prompt": "she crosses a bridge", "cast": ["noora"] }, { "prompt": "she looks back", "cast": ["noora"] }] }
```

`clip-get` waits for a clip and prints its video link. Request IDs are kept in `projects/clips-ledger.jsonl`. Characters are text descriptions, so faces can differ between shots.

## Add speech

Drop a synchronized WAV in `projects/ID/voice.wav`, or install Python 3.12 and ask for English narration.

```sh
node go.cjs voice ID
node go.cjs render ID --quality full
```

The first command creates a local `.venv`, installs [voice packages](../production/voice-requirements.txt), downloads the two Kokoro files from their release and verifies SHA-256 hashes. Allow several hundred MB for models and libraries. No recording is uploaded. Set `REEL_PYTHON` to an existing Python executable with those packages to skip environment setup. Set `KOKORO_MODELS` for existing model files. Lines without a speaker use `af_heart`. Pip and Vale have their own voices. Add `--fit` to move the beats to follow the speech. See [acting](acting.md). Put silent directions inside square brackets. Shorten any line that runs past its beat. Move the existing WAV before regenerating speech after a script edit.

## Use the HTML studio or design a custom style

Install Chrome and make FFmpeg and FFprobe available on PATH for this optional route. No extra clone is required. The first launch installs the included engine's locked npm dependencies. The browser studio runs on the loopback interface. Stop it with Ctrl+C.

```sh
node go.cjs studio
```

For a coding agent, start from a local project as above. Search for a style with a keyword and pass the three-digit style number. An omitted style number uses the preferred style in the brief.

```sh
node go.cjs styles paper
node go.cjs design ID 011
```

This writes a **manual design job** from the script and dimensions. It prints a job identifier and the path to `PROMPT.md`. Some engine instructions and CLI messages are in Vietnamese. The command selects English style guidance. No automatic text model, account or paid API is required to create the job.

1. Have your coding agent read the job prompt, `projects/ID/brief.json`, the sample sheets and `vendor/lumreels/templates/guidance-en/011.md` for style 011. Follow the job's actual dimensions and duration. Write an original shot-by-shot `brief.json` in the job directory, `scene/index.html` and `scene/audio.json`. Use local assets. Set `voice` to `null` for a music-only track. Optional online providers require a separate decision.
2. Use the included runtime's `VideoScene.define` bridge. Draw every visual at the supplied time, with no timers. Match the composition metadata on the root element. Check that the art, captions and safe areas work at the selected ratio.
3. In `vendor/lumreels` run `node cli.mjs render JOB --quality draft` with the actual job identifier. Inspect the preview and play the output. Correct issues and use `node cli.mjs render JOB --quality delivery` for a finished cut. Use `node cli.mjs audio JOB` to revise the mix separately.
4. Files live under `vendor/lumreels/jobs/JOB/`, outside Git. This route uses the engine's own output layout. Run the root command `node go.cjs analyze "path/to/out.mp4"` to inspect the final picture and stream data.

The [full engine reference](../vendor/lumreels/README.md) also covers optional footage editing, long-video extraction, the API and MCP. Skip the upstream clone, installer and updater. Always launch from this checkout. Editing and speech models need additional downloads. Use authorized source footage and keep any keys in ignored local environment files.

## Assemble individual clips and stills

The [Python assembler](../production/pipeline.py) uses local Kokoro speech, faster-whisper word timings, OpenCV camera moves, transitions, caption rendering and two-pass FFmpeg audio normalization. It targets 1080 × 1920 at 30 fps. Use Python 3.12 with a virtual environment and a recent FFmpeg build with libass, libx264 and FFprobe on PATH.

```sh
python -m pip install -r production/requirements.txt
python production/models.py
python production/selfcheck.py
```

Create `projects/film/clips/` with your cleared video or image files in story order. Create `projects/film/script.md` as follows.

```md
# VO
A parcel moved on its own. Then it sneezed.

# CALLOUTS
- SURPRISE | sneezed | 50,30
```

Use an authorized music bed. The first transcription downloads the small English speech recognition model.

```sh
python production/pipeline.py projects/film --music samples/music.wav
node go.cjs analyze projects/film/final.mp4
```

The optional `cuts.csv` header is `clip,in,out,move,trans`. Times are seconds. Moves include `push`, `pull`, `pan_l`, `pan_r` and `static`. Transitions include `cut`, `swoop`, `whip` and `flash`. For effects put `time,file,gain_db` in `sfx.csv` and use filenames from [the sound library](../production/assets/sfx/LICENSES.md). Use `--fresh` after a script or voice change. For a new version copy your inputs to a fresh project because the assembler rewrites `final.mp4`.

## Draw SVG units

For a shot-by-shot sequence use Chrome with `CHROME_PATH` if necessary. Test the renderer with `python production/vector2d/render_units.py --check`. The self-test defines a sample scene in [render_units.py](../production/vector2d/render_units.py). Author your own `projects/film/scenes/U01.js` with this structure.

```js
window.SCENE = {
  dur: 4,
  build(svg, V2) {
    V2.addSet(svg, { look: 'day' })
    return { actor: V2.addRig(svg, 'you', 'you'), V2 }
  },
  seek(t, { actor, V2 }) {
    actor.pose({ x: 350, armR: V2.track([[0, 0], [0.8, -110]], t) })
  }
}
```

Run `python production/vector2d/render_units.py projects/film` to write shots to `clips/`, or add `--units U01,U02` for retakes. Only run trusted scene code. Feed the resulting clips into the assembler.

## Check the installation

Run `node go.cjs doctor` then `npm test`. The tests draw and seek every starter, validate timing, encode a custom scene, reanalyze it and check failure cases.

* If your package registry blocks installation, use your approved npm registry and retry `npm ci --include=optional --ignore-scripts`. The lockfiles use public npm packages.
* The local renderer prefers system media tools and falls back to platform npm builds. Set `FFMPEG_PATH` and `FFPROBE_PATH` to executable paths on unsupported systems. Update your media tools before opening untrusted files.
* If the style library fails after an interrupted install, run `npm ci --ignore-scripts` then `node engine/setup.mjs` inside `vendor/lumreels`.
* The default typefaces cover Latin text. Check glyphs before rendering other writing systems. Replace the font with one you may use if needed.
