"""render_units.py PROJECT_DIR [--units U01,U02] [--check]

Renders 2D stick-figure unit scenes to PROJECT_DIR/clips/Uxx.mp4 (1080x1920/30), the
same per-unit clips pipeline/pipeline.py assembles. One headless Chrome serves ALL
units: per unit it injects shorts/<slug>/scenes/Uxx.js (which sets window.SCENE =
{dur, build, seek}) into harness.html and screenshots frame by frame.

--check runs the built-in demo scene to a scratch file and asserts the output
(self-test, no project needed).
"""
import asyncio, base64, glob, json, os, subprocess, sys, tempfile, shutil, time, urllib.request
import websockets
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = (os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium")
          or (r"C:\Program Files\Google\Chrome\Application\chrome.exe" if os.name=="nt"
              else "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
FPS, W, H = 30, 1080, 1920

DEMO_SCENE = """
window.SCENE = {
  dur: 1.0,
  build(svg, V2) {
    V2.addSet(svg, { look: 'day' });
    const vd = V2.P.vaultDoor(svg, 430, { dials: 2, clock: true });
    return { you: V2.addRig(svg, 'you', 'you'), guard: V2.addRig(svg, 'guard', 'guard'),
             cop: V2.addRig(svg, 'thief_cop', 'cop'), sparky: V2.addRig(svg, 'thief_sparky', 'sparky'), vd };
  },
  seek(t, c) {
    c.vd.dialL(t * 90); c.vd.dialR(-t * 120); c.vd.clockNeedle(30);
    c.you.pose({ x: 150, armR: V2.track([[0, 0], [0.8, -140]], t) });
    c.guard.pose({ x: 930 });
    c.cop.pose({ x: 640, gait: V2.gait(t), flip: true });
    c.sparky.pose({ x: 800 });
  },
};
"""

async def cdp_session():
    profile = tempfile.mkdtemp(prefix='v2d-chrome-')
    proc = subprocess.Popen([CHROME, '--headless=new', '--remote-debugging-port=0',
        f'--user-data-dir={profile}', f'--window-size={W},{H}', '--hide-scrollbars',
        '--force-device-scale-factor=1', '--no-first-run', '--disable-gpu', 'about:blank'])
    for _ in range(60):
        try:
            PORT = int((Path(profile) / 'DevToolsActivePort').read_text().splitlines()[0])
            tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json'))
            if tabs: break
        except Exception: time.sleep(0.5)
    else:
        proc.kill(); raise RuntimeError('chrome CDP never came up')
    ws_url = next(t['webSocketDebuggerUrl'] for t in tabs if t['type'] == 'page')
    return proc, profile, ws_url

async def render_project(project, only=None, check=False):
    units = []
    if check:
        out_dir = tempfile.mkdtemp(prefix='v2d-check-')
        units = [('U00', DEMO_SCENE, os.path.join(out_dir, 'U00.mp4'))]
    else:
        scene_dir = os.path.join(project, 'scenes')
        clips_dir = os.path.join(project, 'clips'); os.makedirs(clips_dir, exist_ok=True)
        for f in sorted(glob.glob(os.path.join(scene_dir, 'U*.js'))):
            uid = os.path.splitext(os.path.basename(f))[0]
            if only and uid not in only: continue
            units.append((uid, open(f, encoding='utf-8').read(), os.path.join(clips_dir, f'{uid}.mp4')))
        assert units, f'no scenes matched in {scene_dir}'

    proc, profile, ws_url = await cdp_session()
    done = []
    try:
        async with websockets.connect(ws_url, max_size=50*1024*1024) as ws:
            mid = 0
            async def cmd(method, **params):
                nonlocal mid; mid += 1
                await ws.send(json.dumps({'id': mid, 'method': method, 'params': params}))
                while True:
                    m = json.loads(await ws.recv())
                    if m.get('id') == mid:
                        assert 'error' not in m, m; return m['result']
            await cmd('Page.enable')
            await cmd('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=1, mobile=False)
            url = (Path(HERE) / 'harness.html').as_uri()
            await cmd('Page.navigate', url=url)
            await asyncio.sleep(1.2)

            for uid, src, out in units:
                r = await cmd('Runtime.evaluate', expression=f'window.loadScene({json.dumps(src)})',
                              returnByValue=True)
                assert 'exceptionDetails' not in r, f'{uid}: scene failed to load: {r}'
                dur = r['result']['value']
                n = int(round(dur * FPS))
                ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', str(FPS),
                    '-i', '-', '-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', str(FPS), out],
                    stdin=subprocess.PIPE)
                for f in range(n):
                    ev = await cmd('Runtime.evaluate', expression=f'window.seek({f / FPS})')
                    assert 'exceptionDetails' not in ev, f'{uid}: seek({f/FPS}) threw'
                    if f % 10 == 0:  # geometry asserts: grounding, caption band, overlaps
                        gv = await cmd('Runtime.evaluate', expression=f'window.checkGeometry({f / FPS})')
                        assert 'exceptionDetails' not in gv, \
                            f"{uid}: {gv.get('exceptionDetails', {}).get('exception', {}).get('description', gv)}"
                    shot = await cmd('Page.captureScreenshot', format='png')
                    ff.stdin.write(base64.b64decode(shot['data']))
                ff.stdin.close(); assert ff.wait() == 0, f'{uid}: ffmpeg encode failed'
                done.append((uid, out, n))
                print(f'  {uid}: {dur:.2f}s ({n} frames) -> {out}', flush=True)
    finally:
        proc.kill(); shutil.rmtree(profile, ignore_errors=True)

    if check:  # assert the demo clip is real
        uid, out, n = done[0]
        probe = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v',
            '-show_entries', 'stream=nb_read_packets,width,height', '-of', 'json', out],
            capture_output=True, text=True)
        st = json.loads(probe.stdout)['streams'][0]
        assert (int(st['width']), int(st['height'])) == (W, H), st
        assert int(st['nb_read_packets']) == n, (st, n)
        print(f'CHECK PASS: demo unit {n} frames {st["width"]}x{st["height"]}')
    return done

if __name__ == '__main__':
    args = sys.argv[1:]
    check = '--check' in args
    if check: args.remove('--check')
    only = None
    if '--units' in args:
        i = args.index('--units'); only = set(args[i+1].split(',')); del args[i:i+2]
    project = args[0] if args else None
    assert check or project, __doc__
    asyncio.run(render_project(project, only, check))
