"""python production/hear.py projects/ID/EXPORT : transcribe the finished film and list words that differ from the script."""
import difflib, json, re, subprocess as sp, sys
from pathlib import Path
import numpy as np

def words(s):
    return re.sub(r"[^a-z0-9' ]", ' ', s.lower().replace('\u2019', "'").replace('-', ' ')).split()

def differences(script, heard):
    a, b = words(script), words(heard)
    m = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return m.ratio(), [(' '.join(a[i:j]), ' '.join(b[k:l])) for op, i, j, k, l in m.get_opcodes() if op != 'equal']

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    folder = Path(sys.argv[1])
    brief = json.loads((folder / 'brief.json').read_text(encoding='utf-8-sig'))
    script = ' '.join(re.sub(r'\[[^\]]*\]', '', b['caption']) for b in brief['beats'])
    from faster_whisper import WhisperModel
    pcm = sp.check_output(['ffmpeg', '-v', 'error', '-i', str(folder / 'video.mp4'), '-vn', '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'])
    model = WhisperModel('base.en', device='cpu', compute_type='int8', cpu_threads=4)
    heard = ' '.join(s.text for s in model.transcribe(np.frombuffer(pcm, '<f4').copy(), beam_size=3)[0])
    ratio, odd = differences(script, heard)
    print(f'{ratio:.0%} match')
    for a, b in odd: print(f'  script "{a}"  heard "{b}"')
    sys.exit(ratio < .9)
