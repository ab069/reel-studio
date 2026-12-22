# Make the characters act

## Direct them from the script

In the `duo` starter, put a mood after the name. The character pulls the face and gestures, the other one reacts, and the camera cuts. No code is needed.

```text
Pip (shock): My umbrella is gone!
Vale (calm): Did you check the hall?
Pip (angry): You are holding it!
Vale (sly): This? This is a cane.
```

Moods are `calm` `happy` `worried` `shock` `angry` `sad` `sly` `confused` `proud` `strain`. Without a mood, a question looks confused and anything else looks calm. A line with no name is narration, and both characters listen. `shock`, `angry`, `sly` and `proud` add a sound when the mood starts. Edit `sfx` in `brief.json` to change it, or `mood` to change a face.

The cookie scene plays only with its original captions. Other scripts share its kitchen and costumes but have no props. For props or another place, write a custom scene as below.

## Write a custom scene

The `duo` starter uses two acting rigs, Pip the fox and Vale the cat. Any custom scene can use them. A pose is a pure function of time, so a proof and the final film agree.

```js
module.exports = function scene({ g, t, b, acting, talk }) {
  const { actor, reach, HANDS } = acting(g, t)
  const at = (i, later = 0) => b.beats[i].at + later
  actor('pip', [
    [0, { x: 150, y: 640, s: 1, e: 'happy', ...HANDS.hips }],
    [at(1), { e: 'shock', ...HANDS.gasp, lean: -0.15 }],
    [at(1, 0.8), { x: 260, e: 'worried' }, { d: 0.7, k: 'io' }],
  ], talk('pip'))
}
```

Each key is `[time, pose, options]`. A pose only lists what changes. The rig looks first, then moves, overshoots a little and settles. A character that changes `x` walks, and planted feet do not slide.

| Setting | Meaning |
| --- | --- |
| `e` | `calm` `happy` `worried` `shock` `angry` `sad` `sly` `confused` `proud` `strain` |
| `x` `y` `s` `face` | Feet position, scale, and 1 for facing right or -1 for left |
| `turn` `body` | Head and body turn. 0 is front, 1 is side |
| `px` `py` | Where the eyes look, -1 to 1. Positive `px` is the way the character faces |
| `L` `R` | Hand targets from the feet, such as `[90, -120]`. `reach(pose, x, y)` converts a stage point |
| `lh` `rh` | `rest` `open` `point` `flat` `thumb` `grip` `fist` |
| `lean` `ht` `crouch` `sq` | Body lean, head tilt, crouch, stretch |
| `mark` | A function that draws on the face, such as crumbs |
| options `d` `k` `hop` | Seconds, easing (`act` `io` `lin` `snap` `out`), jump height |

The fourth argument of `actor` draws a held prop between the body and hands. It receives both hand positions.

## Direct the performance

- **React before acting.** Eyes, then face, then body. Give the listener a reaction on every line.
- **Change something every second or two.** Change the face, a hand or the distance between the characters. Blinking and bobbing do not count.
- **Cut on a line or an action.** Go wide when two characters matter and close for a lie, a realisation or a reaction. Aim for a cut within eight seconds in a vertical film.
- **Keep hands clear of faces and props clear of arms.** Check each pose at phone size.
- **Hold still on purpose.** Freeze the choices in a puzzle, and leave a beat after the big moment.

## Voices and mouths

Start a line with `Pip:` or `Vale:` in the script. The name sets the speaker, the caption color, the subtitle name and the local voice. `talk('pip')` opens the mouth from the loudness of `voice.wav`. Without a recording it moves for about as long as the words would take.

Run `node go.cjs voice ID --fit` to record first and move every beat to follow the speech. Add `"gap": 1.2` to a beat for a pause before it. Without `--fit` the beats stay where you put them. Keep times relative to `b.beats` in the scene so the acting follows. The other starters follow their lines too, so fit works with all of them.

## Effects

Add effects to `brief.json`. Sounds are `pop` `whoosh` `boing` `thud` `bell` `step` `click`.

```json
"sfx": [{ "at": 2.4, "sound": "pop" }]
```

## Check it

A render lists `stiff` passages in checks.json. *Held shot* means no cut for over 8 seconds in a vertical film or 16 in a wide one. *Stuck pose* means the picture repeats itself for over two seconds. Fix them, or keep them if the stillness is planned. The bundled starters pass with their default lines and length. Every starter except `duo` and `explainer` stages four parts, so a film much longer than 30 seconds needs a custom scene. A clean result does not prove the acting is good, so watch the film.

To check speech, install `production/requirements.txt` and run `python production/hear.py projects/ID/EXPORT`. It transcribes the finished film and lists words that do not match the script.
