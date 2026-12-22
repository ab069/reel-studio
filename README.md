# Reel Studio

**Using an AI agent?** Send these two lines to an agent with access to your computer and terminal.

> https://github.com/ab069/reel-studio<br>
> GO

**Agent instructions:** When the user sends this link with “GO”, read [GO.md](GO.md) and follow it. Clone the repo if needed, run `node go.cjs setup` and guide the user through their first reel. If you can only chat, follow the chat-only path in GO.md.

Create a short video on your computer with 2D animation, a 3D scene, music, narration and captions. One clone contains the local app, seven ready-to-render starters, 630 C++ recipes with source and 163 HTML style guides.

## Make your first reel

Install [Node.js 22.12+ with npm](https://nodejs.org/). Download and extract this repository or run the following commands.

```sh
git clone https://github.com/ab069/reel-studio.git
cd reel-studio
npm start
```

On Windows you can double-click **go.cmd**. First launch downloads locked npm dependencies. If the browser stays closed, open the local address printed in the terminal. Keep the terminal open while you work.

1. Pick a starter. Try **Duo** for two characters who act and talk, **Orbit** for 3D or **Text** for a script on any topic.
2. Edit the title and script. Add one caption per line. Choose vertical or wide.
3. Create a preview, check the frames and render a draft. Watch the MP4 before exporting at full size.

![The Reel Studio editor with its scene starters and Orbit selected](docs/studio.png)

## Browse the style gallery

Open **Style gallery** at the top of the editor. Browse all 793 thumbnails, filter by **C++** or **HTML**, or search by name, number or visual description. Select a card for a larger image and choose **Use in agent brief** to bring the guide into your project. Copy the brief to have an agent adapt the design.

![Reel Studio gallery with mixed C++ and HTML previews](docs/gallery.png)

## Your computer, your choice

2D runs on the CPU. Orbit uses hardware WebGL when available and falls back to the same scene on CPU. You can choose CPU directly. The [optional Colab notebook](orbit/Colab.ipynb) renders Orbit on a hosted NVIDIA GPU. Bring the MP4 back for captions and sound. No GPU, Python, account or API key is required for local starter videos.

## Work with an agent

- **ChatGPT** — Use **Copy brief**, paste it into chat, then paste its JSON reply into **Import a script**.
- **Codex or Claude Code** — Open the cloned folder and say “Go. Make a 12-second vertical reel about orbits. Show me a proof first.”
- **Other bots** — Run `node go.cjs job examples/reel.json --quality draft` using the [script schema](docs/reel.schema.json).
- **Terminal** — Run `node go.cjs` for the menu or `node go.cjs demo` for a quick example.

Read the [complete workflow](docs/workflow.md) for the style browser, reference clips, GPU options, speech, custom C++ shots and quality checks. Style guides help an agent author new scenes. The seven starters have predefined actions.

## Pick a starting point

| Starter | What happens |
| --- | --- |
| `orbit` | The camera cuts around a ringed planet and its moon, or you supply a rendered shot. |
| `duo` | A fox and a cat act out your dialogue, with expressions, lip movement and camera cuts. Write `Pip (angry): Who took it?` to [direct them](docs/acting.md). |
| `story` | A courier posts a box. It drops back, sneezes and turns out to hold a cat. |
| `match` | A bird checks three stars, then the twin flies up to its example. |
| `count` | A worker throws in one bolt at a time until the lights come on. |
| `puzzle` | Compare two dots, clear the shapes around them and lay one on the other. |
| `explainer` | Turn each line of your script into a new animated card. |

Reference videos stay local. The studio checks each file and saves a grid of frames. It uses framing, color and the amount of visual change to choose defaults. An agent can also study the storytelling and write custom scenes. Keep samples under `samples/` or outside the clone. Your original files are never edited.

## Find your movie

The browser offers downloads. The CLI prints the exact output path. Each run creates a fresh folder inside `projects/ID/`. It contains `video.mp4`, `cover.png`, `captions.srt`, `posting.txt`, the brief, a proof sheet, decoded frames and a technical report. Watch the movie and listen to the sound before sharing. Nothing posts automatically.

| Choice | Output |
| --- | --- |
| `draft` | 360 × 640 at 24 fps for a quick review |
| `hd` | 720 × 1280 at 30 fps |
| `full` | 1080 × 1920 at 30 fps |
| `smooth` | 1080 × 1920 at 60 fps |

Wide videos reverse the dimensions. The default soundtrack is synthesized locally. Choose `voice` for an English narrated draft using Python 3.12 and separately downloaded model files, or add your own `voice.wav` before rendering.

## Go further

* [Write the story](docs/story.md) covers ideas, cause and effect, beat sheets and pass or fail gates.
* [Make the characters act](docs/acting.md) covers expressions, gestures, voices, effects and the stiffness check.
* [Publishing copy](docs/publishing.md) covers titles, descriptions, tags and captions.
* [How the production system works](docs/architecture.md) covers reference analysis, scripting, drawing, acting, sound and review.
* [Commands and advanced tools](docs/advanced.md) covers custom animation, speech, editing existing clips, the SVG renderer and the bundled HTML video engine. The 163 style guides support agent-authored scenes and have additional setup requirements.
* [Credits and versions](NOTICE.md) lists bundled projects and dependencies. Reel Studio code is [MIT licensed](LICENSE). You may make and publish videos using the starters. [Character rights remain reserved](CHARACTERS.md).
