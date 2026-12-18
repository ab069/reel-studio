"""One-command Shorts assembler: script.md + clips/ -> final.mp4 (1080x1920, 30 fps, H.264/AAC, -14 LUFS).

Usage: python pipeline.py <project_dir> [--music FILE] [--voice am_michael] [--speed 1.2]
"""
import argparse, csv, json, math, os, re, subprocess, sys
import cv2, numpy as np
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

HERE = Path(__file__).resolve().parent
ROOT = HERE
MODELS = Path(os.environ.get("KOKORO_MODELS", HERE.parent / "models"))
W, H, FPS, SHOT = 1080, 1920, 30, 1.7
VIDEO_EXT, IMAGE_EXT = {".mp4", ".mov", ".webm", ".mkv"}, {".png", ".jpg", ".jpeg", ".webp"}
MOVES = {"push", "reveal", "pull", "pan_l", "pan_r", "static", "auto"}
# auto: push on every other shot, the rest pulls/pans/one static -> 50% push, 15% pull, 30% pan, 5% static, no repeats
AUTO = [m for o in "pan_r pull pan_l static pan_r pull pan_l pan_r pull pan_l".split() for m in ("push", o)]
# transition -> (frames, axis 0=vertical 1=horizontal, peak motion blur px); flash is 2 frames whitened
TRANS = {"cut": (0, 0, 0), "swoop": (7, 0, 100), "whip": (4, 1, 270), "flash": (2, 0, 0)}
GRADE = "eq=contrast=1.12:brightness=-0.06:saturation=1.15:gamma=0.88,unsharp=5:5:0.9:5:5:0"


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        sys.exit(f"command failed: {' '.join(map(str, cmd))}\n{r.stderr[-3000:]}")
    return r


def duration(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).stdout)


def parse_script(path):
    """script.md: '# VO' section (spoken text) and '# CALLOUTS' section ('- CALLOUT TEXT | trigger word [| x%,y%]').
    The optional x%,y% puts the callout's centre there (e.g. '| 30,40' = 30% across, 40% down), beside its object."""
    sections, cur = {}, None
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"#+\s*(\w+)", line)
        if m:
            cur = m.group(1).upper()
            sections[cur] = []
        elif cur:
            sections[cur].append(line)
    vo = " ".join(" ".join(sections.get("VO", [])).split())
    callouts = []
    for line in sections.get("CALLOUTS", []):
        if line.strip().startswith("-") and "|" in line:
            text, trig, *pos = line.strip()[1:].split("|")
            pos = tuple(float(v) for v in pos[0].split(",")) if pos and pos[0].strip() else None
            assert pos is None or (len(pos) == 2 and all(0 <= v <= 100 for v in pos)), f"callout position: {line}"
            callouts.append((text.strip().upper(), trig.strip().lower(), pos))
    assert vo, f"{path}: no '# VO' text"
    return vo, callouts


# Local narration
def tts(text, out_wav, voice, speed):
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
    # one call per sentence: Kokoro "rushes" long inputs; 80 ms joins keep pauses well under the spec's 0.5 s
    parts, sr = [], 24000
    for s in re.split(r"(?<=[.!?])\s+", text):
        audio, sr = k.create(s, voice=voice, speed=speed, lang="en-us")
        parts += [audio, np.zeros(int(sr * 0.08), dtype=audio.dtype)]
    sf.write(out_wav, np.concatenate(parts), sr)


# ---------- 2. word timestamps ----------
def words_of(wav):
    from faster_whisper import WhisperModel
    import numpy as np
    m = WhisperModel("small.en", device="cpu", compute_type="int8")
    # decode with ffmpeg, not faster-whisper's PyAV path (breaks on newer PyAV: 'metadata_errors')
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    segs, _ = m.transcribe(np.frombuffer(pcm, np.int16).astype(np.float32) / 32768, word_timestamps=True, language="en")
    return [{"w": w.word.strip(), "s": w.start, "e": w.end} for seg in segs for w in seg.words]


def norm(w):
    return re.sub(r"[^\w']", "", w.lower())


# ---------- 3. visual track ----------
def plan_shots(clips_dir, total):
    """Return [(file, in, length, move, trans)] covering `total` seconds. trans is the transition INTO the shot."""
    files = sorted((p for p in clips_dir.iterdir() if p.suffix.lower() in VIDEO_EXT | IMAGE_EXT),
                   key=lambda p: [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", p.name)])
    assert files, f"no clips in {clips_dir}"
    cuts = clips_dir.parent / "cuts.csv"
    if cuts.exists():  # authored lengths are kept; last shot trimmed to the VO, or the list cycles if it's too short
        rows = [r for r in csv.reader(cuts.open()) if r and r[0].strip().lower() != "clip"]
        col = lambda r, i, d: r[i].strip().lower() if len(r) > i and r[i].strip() else d
        pieces = [(clips_dir / r[0].strip(), float(r[1]), float(r[2]) - float(r[1]), col(r, 3, "auto"), col(r, 4, "cut"))
                  for r in rows]
        for f, a, L, mv, tr in pieces:
            assert f.exists() and L > 0, f"cuts.csv: bad row {f.name},{a},{a + L}"
            assert mv in MOVES and tr in TRANS, f"cuts.csv: bad move/trans '{mv}'/'{tr}' ({f.name}); move: {sorted(MOVES)}, trans: {list(TRANS)}"
        # back-to-back shots from the same video play on continuously: a gap between them reads as dropped frames
        for k in range(1, len(pieces)):
            (pf, pa, pL, *_), (f, a, L, *rest) = pieces[k - 1], pieces[k]
            if f == pf and f.suffix.lower() in VIDEO_EXT:
                pieces[k] = (f, pa + pL, L, *rest)
        pick, t, i = [], 0.0, 0
        while t < total:
            pick.append(pieces[i % len(pieces)]); t += pieces[i % len(pieces)][2]; i += 1
        if i > len(pieces):
            print(f"   WARNING: cuts.csv covers {sum(p[2] for p in pieces):.1f}s < {total:.1f}s; repeating from the top")
        f, a, L, *rest = pick[-1]
        pick[-1] = (f, a, L - (t - total), *rest)
        return pick
    pieces = []  # auto: split each video evenly into ~1.7 s pieces; a still is one piece
    for f in files:
        if f.suffix.lower() in IMAGE_EXT:
            pieces.append((f, 0.0, SHOT))
            continue
        d = duration(f)
        n = max(1, round(d / SHOT))
        pieces += [(f, i * d / n, d / n) for i in range(n)]
    # pick n pieces evenly spaced over the list (keeps story order). Short on footage: fewer, longer shots, never repeats
    n = min(max(1, round(total / SHOT)), len(pieces))
    if n < round(total / SHOT):
        print(f"   WARNING: not enough footage for {SHOT}s shots; using {n} shots of {total / n:.2f}s")
    pick = [pieces[math.floor(i * len(pieces) / n)] for i in range(n)]
    L = total / n
    return [(f, a, L, "auto", "cut") for f, a, *_ in pick]


def ease(t):  # ease-in-out sine, 0..1 -> 0..1
    return 0.5 - 0.5 * math.cos(math.pi * min(1.0, max(0.0, t)))


def camera(move, i, n):
    """(zoom, x offset px) of frame i of an n-frame shot. Pans keep zoom >= 1 + travel/W so the edge never shows."""
    t = i / max(1, n - 1)
    if move in ("push", "reveal"):
        return 1 + (0.10 if move == "push" else 0.20) * ease(t), 0.0
    if move == "pull":
        return 1.15 - 0.15 * (1 - (1 - t) ** 3), 0.0  # ease-out cubic
    if move in ("pan_l", "pan_r"):
        travel = min(0.045 * H * n / FPS, 0.14 * W)  # 4.5 %H/s, capped so long shots don't crop in too far
        return 1.01 + travel / W, (ease(t) - 0.5) * travel * (1 if move == "pan_l" else -1)  # pan_l: camera moves left
    return 1.0, 0.0


def probe(f):
    j = json.loads(run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height,r_frame_rate:format=duration", "-of", "json", str(f)]).stdout)
    st = j["streams"][0]; num, den = st["r_frame_rate"].split("/")
    return st["width"], st["height"], float(num) / float(den), float(j["format"]["duration"])


def source(f, start, n):
    """n BGR frames of f from `start` at FPS (a still repeats). Big sources are shrunk to just cover WxH, so the
    float warp below only ever magnifies (no aliasing, no zoompan integer-offset shimmer)."""
    if f.suffix.lower() in IMAGE_EXT:
        img = cv2.imread(str(f), cv2.IMREAD_COLOR)
        assert img is not None, f"can't read {f}"
        c = max(W / img.shape[1], H / img.shape[0])
        if c < 1:
            img = cv2.resize(img, (math.ceil(img.shape[1] * c), math.ceil(img.shape[0] * c)), interpolation=cv2.INTER_AREA)
        for _ in range(n):
            yield img
        return
    w, h, fps, d = probe(f)
    start = max(0.0, min(start, d - n / FPS))
    vf, c = [], max(W / w, H / h)
    if c < 1:
        w, h = math.ceil(w * c / 2) * 2, math.ceil(h * c / 2) * 2
        vf.append(f"scale={w}:{h}:flags=area")
    vf += [f"fps={FPS}", f"tpad=stop_mode=clone:stop_duration={n / FPS}"]  # clip shorter than the shot: hold the last frame
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{start:.3f}", "-i", str(f), "-vf", ",".join(vf), "-frames:v",
                          str(n), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    try:
        for _ in range(n):
            buf = p.stdout.read(w * h * 3)
            assert len(buf) == w * h * 3, f"{f.name}: decode ended early"
            yield np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    finally:
        p.kill(); p.wait()


def to_fps(f, cache):
    """24/25/60 fps source -> motion-interpolated 30 fps copy (cached), instead of duplicating every 4th frame."""
    if f.suffix.lower() not in VIDEO_EXT or abs(probe(f)[2] - FPS) < 0.01:
        return f
    out = cache / f"{f.stem}_{int(f.stat().st_mtime)}.mp4"
    if not out.exists():
        tmp = out.with_suffix(".tmp.mp4")
        run(["ffmpeg", "-y", "-i", str(f), "-vf", f"minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1",
             "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "10", "-g", "15", str(tmp)])
        tmp.replace(out)
    return out


def warp(img, zoom, ox):
    h, w = img.shape[:2]
    s = max(W / w, H / h) * zoom
    M = np.float32([[s, 0, W / 2 + ox - s * w / 2], [0, s, H / 2 - s * h / 2]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


def trans_curve(kind):
    """per-frame strip offset p (0..1 of the frame) and blur px; frames with p < 0.5 are the outgoing shot's tail."""
    T, _, peak = TRANS[kind]
    p = [ease(k / (T + 1)) for k in range(T + 2)]
    v = [(p[k + 1] - p[k - 1]) / 2 for k in range(1, T + 1)]
    return [(p[k], peak * v[k - 1] / max(v)) for k in range(1, T + 1)]


def split(kind):
    """(frames in the outgoing shot's tail, frames in the incoming shot's head); they sum to the transition length."""
    if kind == "flash":
        return 1, 1
    c = trans_curve(kind) if TRANS[kind][0] else []
    tail = sum(round(p, 6) < 0.5 for p, _ in c)
    return tail, len(c) - tail


def compose(kind, a, b, p, blur, sign):
    """frame of a camera fly from a to b: both laid side by side, offset p of the frame, directional motion blur."""
    axis = TRANS[kind][1]
    D = a.shape[axis]; o = round(p * D)
    if sign < 0:
        a, b, o = b, a, D - o  # mirrored: b enters from the other side
    img = np.concatenate((a[o:], b[:o])) if axis == 0 else np.concatenate((a[:, o:], b[:, :o]), 1)
    k = int(round(blur))
    return cv2.blur(img, (k, 1) if axis else (1, k)) if k > 1 else img


def whiten(img):  # flash frame: 70% toward white
    return cv2.addWeighted(img, 0.3, np.full_like(img, 255), 0.7, 0)


def render_shot(job, prev=None, nxt=None):
    """job: dict(f, start, n, move, zoom, trans_in, trans_out, sign_in, sign_out, out); prev/nxt: neighbour jobs."""
    f, n = job["f"], job["n"]
    head = split(job["trans_in"])[1] if prev else 0
    tail = split(job["trans_out"])[0] if nxt else 0
    head, tail = min(head, n // 2), min(tail, n // 2)

    def frame(j, img, i):  # job j's camera on its source frame i
        z, ox = camera(j["move"], i, j["n"])
        return warp(img, z * j["zoom"], ox)

    def edge(j, last):  # neighbour's last/first frame (held still behind the blur)
        img = next(source(j["f"], j["start"] + (j["n"] - 1) / FPS if last else j["start"], 1))
        return frame(j, img, j["n"] - 1 if last else 0)

    fly = lambda kind: TRANS[kind][0] and kind != "flash"
    pa = edge(prev, True) if head and fly(job["trans_in"]) else None
    nb = edge(nxt, False) if tail and fly(job["trans_out"]) else None
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r",
                            str(FPS), "-i", "-", "-vf", "setsar=1,format=yuv420p", "-an", "-c:v", "libx264", "-preset",
                            "veryfast", "-crf", "16", str(job["out"])], stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    for i, img in enumerate(source(f, job["start"], n)):
        out = frame(job, img, i)
        if i < head:
            if pa is None:
                out = whiten(out)
            else:
                c = trans_curve(job["trans_in"])
                p, bl = c[len(c) - head + i]
                out = compose(job["trans_in"], pa, out, p, bl, job["sign_in"])
        elif i >= n - tail:
            k = i - (n - tail)
            out = whiten(out) if nb is None else compose(job["trans_out"], out, nb, *trans_curve(job["trans_out"])[k], job["sign_out"])
        enc.stdin.write(np.ascontiguousarray(out).tobytes())
    _, err = enc.communicate()
    assert enc.returncode == 0, err.decode()[-2000:]
    return n


# ---------- 4+5. captions + callouts (ASS) ----------
def ts(t):
    cs = max(0, round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def chunks(words):
    """1-4 words per chunk; break after punctuation or a pause > 0.25 s."""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        if len(cur) == 4 or not nxt or re.search(r"[.,!?;:]$", w["w"]) or nxt["s"] - w["e"] > 0.25:
            out.append(cur); cur = []
    return out


def pop(dur_ms):
    """ASS tags: scale 0 -> 115 -> 100 % over 4 frames (no fade), then 100 -> 0 % over the last 3 frames."""
    f = 1000 / FPS
    return (f"\\an5\\fscx0\\fscy0\\t(0,{2*f:.0f},\\fscx115\\fscy115)\\t({2*f:.0f},{4*f:.0f},\\fscx100\\fscy100)"
            f"\\t({dur_ms - 3*f:.0f},{dur_ms},\\fscx0\\fscy0)")


def write_ass(words, callouts, out, end):
    cap_y, call_y = round(H * 0.72), round(H * 0.72) - 70
    lines = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 2", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        # white bold, soft dark shadow (translucent outline + offset shadow, blurred per event), no box
        "Style: Cap,Poppins,100,&H00FFFFFF,&H00FFFFFF,&H90000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,4,5,60,60,0,1",
        # red #E0262C (ASS is &HAABBGGRR), thick white stroke
        "Style: Call,Poppins Black,112,&H002C26E0,&H002C26E0,&H00FFFFFF,&H64000000,-1,0,0,0,100,100,2,0,1,9,3,2,40,40,0,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    cs = chunks(words)
    for i, c in enumerate(cs):
        e = cs[i + 1][0]["s"] if i + 1 < len(cs) else min(end, c[-1]["e"] + 0.6)
        if e - c[-1]["e"] > 0.6:
            e = c[-1]["e"] + 0.6  # don't hold a caption through a long pause
        text = " ".join(norm(w["w"]) for w in c)
        lines.append(f"Dialogue: 0,{ts(c[0]['s'])},{ts(e)},Cap,,0,0,0,,{{\\pos({W//2},{cap_y})\\blur4}}{text}")
    toks, pos, missed, hits = [norm(w["w"]) for w in words], 0, [], []
    for text, trig, *at in callouts:
        tt = norm(trig.replace(" ", ""))  # compare glued text so "u-lock" matches whisper's "U lock" / "U-lock"
        hit = next((i for i in range(pos, len(toks)) if any("".join(toks[i:j]) == tt for j in range(i + 1, i + 5))), None)
        if hit is None:
            missed.append(trig); continue
        pos = hit + 1
        hits.append((words[hit]["s"], text, at[0] if at else None))
    for k, (s, text, at) in enumerate(hits):  # 1.5 s each, cut short so two callouts never share the screen
        e = min(s + 1.5, hits[k + 1][0] - 0.05) if k + 1 < len(hits) else s + 1.5
        x, y = (round(at[0] * W / 100), round(at[1] * H / 100)) if at else (W // 2, call_y - 56)
        lines.append(f"Dialogue: 1,{ts(s)},{ts(e)},Call,,0,0,0,,{{{pop(round((e - s) * 1000))}\\pos({x},{y})}}{text}")
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return len(callouts) - len(missed), missed


# ---------- 6. mix + master ----------
def sfx_inputs(proj):
    """Optional <proj>/sfx.csv rows: time,file,gain_db (file relative to the project or production/assets/sfx)."""
    f = proj / "sfx.csv"
    if not f.exists():
        return []
    rows = [r for r in csv.reader(f.open()) if r and r[0].strip().lower() != "time"]
    out = []
    for t, name, g in rows:
        p = next((c for c in (proj / name.strip(), ROOT / "assets/sfx" / name.strip()) if c.exists()), None)
        assert p, f"sfx.csv: file not found: {name}"
        out.append((float(t), p, float(g)))
    return out


def master(proj, work, vo, music, total):
    mix = work / "mix.wav"
    # VO and bed normalised separately; bed -26 LUFS: ~10 dB under speech (measured speech-active RMS), then two-pass loudnorm to -14 LUFS
    fx = sfx_inputs(proj)  # each SFX: delayed to its time, gain in dB, summed with VO + bed (no normalising)
    fx_in = sum([["-i", str(p)] for _, p, _ in fx], [])
    fx_fc = "".join(f"[{i+2}:a]aresample=48000,aformat=channel_layouts=stereo,volume={g}dB,adelay={round(t*1000)}:all=1[s{i}];"
                    for i, (t, _, g) in enumerate(fx))
    fx_mix = "".join(f"[s{i}]" for i in range(len(fx)))
    run(["ffmpeg", "-y", "-i", str(vo), "-stream_loop", "-1", "-i", str(music), *fx_in, "-filter_complex",
         f"[0:a]aresample=48000,loudnorm=I=-16:TP=-2,apad[v];[1:a]aresample=48000,loudnorm=I=-26:TP=-9,"
         f"afade=t=out:st={total-1.5:.2f}:d=1.5[m];{fx_fc}[v][m]{fx_mix}amix=inputs={2+len(fx)}:normalize=0:duration=first,aresample=48000",
         "-t", f"{total:.3f}", "-ac", "2", "-ar", "48000", str(mix)])
    st = run(["ffmpeg", "-i", str(mix), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]).stderr
    m = json.loads(st[st.rindex("{"):st.rindex("}") + 1])
    return (f"loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
            f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}"), mix


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--music", required=True, help="local music bed")
    ap.add_argument("--voice", default="am_michael")
    ap.add_argument("--speed", type=float, default=1.25)  # 1.2 measured 205 wpm (audit: target 211-228); 1.25 ~ 214 wpm
    ap.add_argument("--fresh", action="store_true", help="re-run TTS + transcription even if cached")
    ap.add_argument("--no-grade", action="store_true", help="skip the darker/punchier global grade + ink sharpening")
    a = ap.parse_args()
    proj = Path(a.project).resolve()
    work = proj / "work"; (work / "shots").mkdir(parents=True, exist_ok=True)
    music = Path(a.music).resolve()
    if not music.is_file(): ap.error("Supply an existing soundtrack with --music")

    text, callouts = parse_script(proj / "script.md")
    vo, wj = work / "vo.wav", work / "words.json"
    if a.fresh or not vo.exists():
        print("1/6 TTS ..."); tts(text, vo, a.voice, a.speed); wj.unlink(missing_ok=True)
    if not wj.exists():
        print("2/6 transcribe ..."); wj.write_text(json.dumps(words_of(vo), indent=0))
    words = json.loads(wj.read_text())
    vo_len = duration(vo)
    total = round((vo_len + 0.8) * FPS) / FPS  # speech ends ~1 s before the loop point
    print(f"   VO {vo_len:.2f}s, {len(words)} words, {len(words) / vo_len * 60:.0f} wpm")

    print("3/6 shots ...")
    shots = plan_shots(proj / "clips", total)
    (work / "fps30").mkdir(exist_ok=True)
    with ThreadPoolExecutor(os.cpu_count() or 1) as ex:  # minterpolate is single-threaded: one clip per core
        uniq = sorted({x[0] for x in shots})
        src = dict(zip(uniq, ex.map(lambda f: to_fps(f, work / "fps30"), uniq)))
    jobs, frames, run_pos = [], 0, 0
    for i, (f, s, L, mv, tr) in enumerate(shots):
        # snap each cut to the frame grid so the concat lands exactly on `total`
        end = total * (i + 1) / len(shots) if not (proj / "cuts.csv").exists() else frames / FPS + L
        n = round((total if i == len(shots) - 1 else end) * FPS) - frames  # last cut exactly on total (float drift)
        frames += n
        # a same-clip continuation alternates a 1.2x punch-in so the cut still reads as a new shot (no time jump)
        run_pos = run_pos + 1 if i and shots[i - 1][0] == f and f.suffix.lower() in VIDEO_EXT else 0
        if f.suffix.lower() in VIDEO_EXT:  # slide back now so a neighbour's held edge frame matches this shot
            s = max(0.0, min(s, probe(src[f])[3] - n / FPS))
        jobs.append(dict(f=src[f], start=s, n=n, out=work / "shots" / f"{i:03d}.mp4", zoom=1.2 if run_pos % 2 else 1.0,
                         move=AUTO[i % len(AUTO)] if mv == "auto" else mv, trans_in=tr if i else "cut", sign_in=1 - 2 * (i % 2)))
    for j, nx in zip(jobs, jobs[1:] + [None]):
        j["trans_out"], j["sign_out"] = (nx["trans_in"], nx["sign_in"]) if nx else ("cut", 1)
    with ThreadPoolExecutor(os.cpu_count() // 2 or 1) as ex:
        list(ex.map(lambda k: render_shot(jobs[k], jobs[k - 1] if k else None, jobs[k + 1] if k + 1 < len(jobs) else None),
                    range(len(jobs))))
    assert sum(j["n"] for j in jobs) == round(total * FPS), "shot frames must add up to the VO-synced total"
    lst = [f"file 'shots/{j['out'].name}'" for j in jobs]
    (work / "shots.txt").write_text("\n".join(lst) + "\n")

    print("4-5/6 captions + callouts ...")
    ok, missed = write_ass(words, callouts, work / "captions.ass", total)
    if missed:
        print(f"   WARNING: callout trigger(s) not found in transcript: {missed}")

    print("6/6 mix + render ...")
    ln, mix = master(proj, work, vo, music, total)
    fonts = os.path.relpath(HERE.parent / "fonts", work).replace("\\", "/")
    # master the audio to its own 48 kHz file first: filtering it inside the video mux lost ~60% of the samples
    mastered = work / "master.wav"
    run(["ffmpeg", "-y", "-i", str(mix), "-af", f"{ln},aresample=48000", "-ar", "48000", "-ac", "2", str(mastered)])
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", "shots.txt", "-i", str(mastered), "-filter_complex",
         f"[0:v]{'' if a.no_grade else GRADE + ','}subtitles=captions.ass:fontsdir={fonts}[v]", "-map", "[v]", "-map", "1:a",
         "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", str(FPS),
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", str(proj / "final.mp4")], cwd=work)
    # self-check: decoded audio must cover the video (the old bug shipped 44 s of audio in a 109 s file)
    got = len(subprocess.run(["ffmpeg", "-v", "error", "-i", str(proj / "final.mp4"), "-vn", "-ac", "1", "-ar", "1000",
                              "-f", "s16le", "-"], capture_output=True, check=True).stdout) / 2 / 1000
    assert abs(got - total) < 0.2, f"final.mp4 audio decodes to {got:.2f}s, expected {total:.2f}s"
    print(f"done: {proj / 'final.mp4'}  ({len(shots)} shots, {ok}/{len(callouts)} callouts, {total:.2f}s)")


if __name__ == "__main__":
    main()
