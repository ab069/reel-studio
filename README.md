# Reel Studio

Create an animated short from a conversation, a script or a few reference videos. One clone includes the drawing tools, five working starters and a library of 163 visual styles.

![Five starter frames from Reel Studio](docs/starters.png)

## Say “go”

Install [Node.js 22 or newer](https://nodejs.org/) with npm. Clone once.

```sh
git clone https://github.com/ab069/reel-studio.git
cd reel-studio
```

**With Codex or Claude Code**, open the cloned folder and type **go** in chat. The agent asks what you want to make, studies your samples, writes an original script and draws the scenes. You can also start with a specific request.

> Go. Make a 20-second vertical cartoon about a parcel that floats away. Here are two sample videos. Study their pacing and camera work, then make a new story with music.

**Without an AI agent**, double-click `go.cmd` on Windows or run the menu below. The first run needs internet for npm packages. The local starters need no API key, paid service, browser or Python.

```sh
node go.cjs
```

Choose a style, add optional local videos, enter your title and captions, then choose a render size. Press Enter for defaults. The four character starters have fixed actions. Use the explainer for a script on any topic. A coding agent can draw entirely new scenes. To see a complete example with no questions, run `node go.cjs demo`.

## Pick a starting point

| Starter | What happens |
| --- | --- |
| `story` | A courier gets a suspicious package back from a cat. |
| `match` | A bird asks which star matches its striped example. |
| `count` | Power up a workshop one bolt at a time. |
| `puzzle` | Compare two dots and watch the surrounding shapes disappear. |
| `explainer` | Turn each line of your script into a new animated card. |

Reference videos stay local. The studio checks each file and saves a grid of frames. It uses framing, color and the amount of visual change to choose defaults. An agent can also study the storytelling and write custom scenes. Keep samples under `samples/` or outside the clone. Your original files are never edited.

## Find your movie

The terminal prints the exact output path. Each run creates a fresh folder inside `projects/ID/`. It contains `video.mp4`, `cover.png`, `captions.srt`, `posting.txt`, the brief, a proof sheet, decoded frames and a technical report. Watch the movie and listen to the sound before sharing. Nothing posts automatically.

| Choice | Output |
| --- | --- |
| `draft` | 360 × 640 at 24 fps for a quick review |
| `hd` | 720 × 1280 at 30 fps |
| `full` | 1080 × 1920 at 30 fps |
| `smooth` | 1080 × 1920 at 60 fps |

Wide videos reverse the dimensions. The default soundtrack is synthesized locally. Choose `voice` for an English narrated draft using Python 3.12 and separately downloaded model files, or add your own `voice.wav` before rendering.

## Go further

* [How the production system works](docs/architecture.md) covers reference analysis, scripting, drawing, acting, sound and review.
* [Commands and advanced tools](docs/advanced.md) covers custom animation, speech, editing existing clips, the SVG renderer and the bundled HTML video engine. The 163 style guides support agent-authored scenes and have additional setup requirements.
* [Credits and versions](NOTICE.md) lists bundled projects and dependencies. Reel Studio code is [MIT licensed](LICENSE). You may make and publish videos using the starters. [Character rights remain reserved](CHARACTERS.md).
