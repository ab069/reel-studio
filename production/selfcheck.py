"""Fast checks for shot planning and caption/callout logic (no rendering). Run: python selfcheck.py"""
import pathlib, tempfile, subprocess
import numpy as np
import pipeline as p

HERE = pathlib.Path(__file__).parent
tmp = tempfile.TemporaryDirectory()
d = pathlib.Path(tmp.name)
(d / "clips").mkdir()
subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=blue:s=96x160:d=8','-c:v','libx264',str(d/'clips/01.mp4')], check=True)
subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=red:s=96x160','-frames:v','1',str(d/'clips/03.png')], check=True)

# auto mode: 8 s video -> 5 pieces + 1 still = 6 pieces; 10 s wants 6 shots of ~1.67 s, in order, each piece once
s = p.plan_shots(d / "clips", 10.0)
assert [f.name for f, *_ in s] == ["01.mp4"] * 5 + ["03.png"] and abs(sum(L for _, _, L, *_ in s) - 10) < 1e-6, s

# cuts.csv mode: authored lengths kept, cycles, last shot trimmed so the total is exact
(d / "cuts.csv").write_text("clip,in,out\n01.mp4,1.0,2.5\n03.png,0,2\n")
s = p.plan_shots(d / "clips", 5.0)
assert [round(L, 2) for _, _, L, *_ in s] == [1.5, 2.0, 1.5], s
assert [x[3:] for x in s] == [("auto", "cut")] * 3, s

# optional move/trans columns
(d / "cuts.csv").write_text("clip,in,out,move,trans\n01.mp4,0,1,pull\n03.png,0,2,pan_l,swoop\n")
assert [x[3:] for x in p.plan_shots(d / "clips", 3.0)] == [("pull", "cut"), ("pan_l", "swoop")]

# camera moves: eased push 1.00 -> 1.10 (slow at both ends), pull 1.15 -> 1.00, pans never show the frame edge
z = [p.camera("push", i, 45)[0] for i in range(45)]
assert abs(z[0] - 1) < 1e-9 and abs(z[-1] - 1.10) < 1e-9 and z[1] - z[0] < (z[23] - z[22]) / 5, z
assert abs(p.camera("pull", 0, 45)[0] - 1.15) < 1e-9 and abs(p.camera("pull", 44, 45)[0] - 1) < 1e-9
for n in (20, 45, 90):
    for i in range(n):
        zz, ox = p.camera("pan_r", i, n)
        assert abs(ox) <= (zz - 1) * p.W / 2, (n, i, zz, ox)
    spd = (p.camera("pan_r", 0, n)[1] - p.camera("pan_r", n - 1, n)[1]) / p.H / (n / p.FPS) * 100
    assert 2.5 < spd <= 4.6, (n, spd)  # ~3-6 %H/s on beats <= 2.6 s
from collections import Counter
assert Counter(p.AUTO) == Counter(push=10, pull=3, pan_l=3, pan_r=3, static=1), Counter(p.AUTO)
assert all(a != b for a, b in zip(p.AUTO, p.AUTO[1:] + p.AUTO[:1]))

# transitions: frame counts per spec, split across the cut (cut at the blur peak), never adding time
assert {k: p.split(k) for k in p.TRANS} == {"cut": (0, 0), "swoop": (3, 4), "whip": (2, 2), "flash": (1, 1)}
c = p.trans_curve("swoop")
assert len(c) == 7 and all(a < b for (a, _), (b, _) in zip(c, c[1:])) and round(max(bl for _, bl in c)) == 100
a, b = np.zeros((p.H, p.W, 3), np.uint8), np.full((p.H, p.W, 3), 200, np.uint8)
f = p.compose("whip", a, b, 0.25, 0, 1)
assert f.shape == a.shape and f[0, p.W * 3 // 4 - 2, 0] == 0 and f[0, p.W * 3 // 4 + 2, 0] == 200

# callout position field (optional, backward compatible) + pop tags
sc = d / "script.md"
sc.write_text("# VO\nhi there\n# CALLOUTS\n- GUARD | guard\n- HOOK | hook | 30,40\n")
assert p.parse_script(sc)[1] == [("GUARD", "guard", None), ("HOOK", "hook", (30.0, 40.0))]

# captions: max 4 words, break on punctuation; callout trigger glued across tokens ("U-lock" vs "U lock")
w = [{"w": t, "s": i * 0.3, "e": i * 0.3 + 0.25} for i, t in enumerate("So you buy a thick U lock. Now it holds.".split())]
assert [len(c) for c in p.chunks(w)] == [4, 3, 3], [len(c) for c in p.chunks(w)]
ok, missed = p.write_ass(w, [("U-LOCK", "u-lock"), ("NOPE", "grinder")], d / "c.ass", 5.0)
assert (ok, missed) == (1, ["grinder"]), (ok, missed)
ass = (d / "c.ass").read_text()
assert "\\fscx0\\fscy0\\t(0,67,\\fscx115\\fscy115)\\t(67,133,\\fscx100\\fscy100)\\t(1400,1500,\\fscx0" in ass, ass
p.write_ass(w, [("HOOK", "lock", (30, 40))], d / "c.ass", 5.0)
assert "\\pos(324,768)" in (d / "c.ass").read_text()
print("selfcheck OK")
