"""Make a synced original voice track from the supplied English captions."""
from pathlib import Path
import os, re, json, subprocess as sp
import numpy as np

def narrate(p,b):
    dest=p/'voice.wav'
    if dest.exists():raise ValueError('voice.wav exists. Keep the recording or move it before regenerating.')
    cues=[]
    for item,nxt in zip(b['beats'],b['beats'][1:]+[{'at':36}]):
        words=re.sub(r'\[[^\]]*\]','',item['caption']).strip()
        if words:cues.append((item['at'],nxt['at'],words))
    if not cues:raise ValueError('Add spoken captions. [Sound effects] stay silent.')
    from kokoro_onnx import Kokoro
    import soundfile as sf
    import hashlib
    modeldir=Path(os.environ.get('KOKORO_MODELS',Path(__file__).resolve().parents[1]/'models'))
    model=None
    cache=p/'work/lines'
    cache.mkdir(parents=True,exist_ok=True)
    sr=24000
    wav=np.zeros(round(b["duration"]*sr),dtype=float)
    (p/'work/lines').mkdir(parents=True,exist_ok=True)
    for a,z,words in cues:
        key=hashlib.sha256(('af_heart_0.96_'+words).encode()).hexdigest()[:20]
        path=cache/(key+'.wav')
        if not path.exists():
            if model is None:model=Kokoro(str(modeldir/'kokoro-v1.0.onnx'),str(modeldir/'voices-v1.0.bin'))
            samples,rate=model.create(words,voice='af_heart',speed=.96,lang='en-us')
            active=np.flatnonzero(np.abs(samples)>.01)
            if not len(active):raise ValueError(f'No speech produced at {a}s')
            samples=samples[max(0,active[0]-round(.04*rate)):active[-1]+round(.06*rate)]
            sf.write(path,samples,rate)
        data,rate=sf.read(path)
        if rate!=sr:raise ValueError('Expected 24 kHz Kokoro audio')
        if len(data)>round((z-a)*sr):
            raise ValueError(f'Line at {a}s needs {len(data)/sr:.2f}s. Shorten the caption or extend its beat.')
        i=round(a*sr)
        wav[i:i+len(data)]=data*(.75/max(abs(data)))
    with dest.open('xb') as f: sf.write(f,wav,sr,format='WAV')
    print('Created voice.wav. Preview and listen before building.')

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project', type=Path)
    args = parser.parse_args()
    narrate(args.project, json.loads((args.project/'brief.json').read_text(encoding='utf-8-sig')))
