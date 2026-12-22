"""Make a synced original voice track from the supplied English captions.

--fit moves the beats to follow the recorded lines, so gaps sound like people talking.
A beat may set "gap", the silence in seconds before its line. The default is 0.35.
"""
from pathlib import Path
import math, os, re, json
import numpy as np

VOICES={'pip':'am_michael','vale':'am_adam'}

def retime(b,seconds,tail=1.6):
    """Place each beat after the previous line. seconds has None for a silent beat, which keeps its length."""
    beats=b['beats'];old=[x['at'] for x in beats]+[b['duration']];t=0
    for i,(x,s) in enumerate(zip(beats,seconds)):
        if i:t+=x.get('gap',.35)
        x['at']=round(t,3)
        t+=max(.75,old[i+1]-old[i] if s is None else s)
    b['duration']=max(8,math.ceil(t+tail))
    for fx in b.get('sfx',[]):
        i=max(j for j in range(len(beats)) if old[j]<=fx['at'])
        fx['at']=round(min(beats[i]['at']+fx['at']-old[i],b['duration']-.1),3)

def narrate(p,b,fit=False):
    dest=p/'voice.wav'
    if dest.exists():raise ValueError('voice.wav exists. Keep the recording or move it before regenerating.')
    cues=[]
    for i,item in enumerate(b['beats']):
        words=re.sub(r'\[[^\]]*\]','',item['caption']).strip()
        if words:cues.append((i,VOICES.get(item.get('who'),'af_heart'),words))
    if not cues:raise ValueError('Add spoken captions. [Sound effects] stay silent.')
    from kokoro_onnx import Kokoro
    import soundfile as sf
    import hashlib
    modeldir=Path(os.environ.get('KOKORO_MODELS',Path(__file__).resolve().parents[1]/'models'))
    model=None
    cache=p/'work/lines'
    cache.mkdir(parents=True,exist_ok=True)
    sr=24000
    takes={}
    for i,voice,words in cues:
        speed=.96 if voice=='af_heart' else 1.06
        key=hashlib.sha256((f'{voice}_{speed}_'+words).encode()).hexdigest()[:20]
        path=cache/(key+'.wav')
        if not path.exists():
            if model is None:model=Kokoro(str(modeldir/'kokoro-v1.0.onnx'),str(modeldir/'voices-v1.0.bin'))
            samples,rate=model.create(words,voice=voice,speed=speed,lang='en-us')
            active=np.flatnonzero(np.abs(samples)>.01)
            if not len(active):raise ValueError(f'No speech produced for line {i+1}')
            samples=samples[max(0,active[0]-round(.04*rate)):active[-1]+round(.06*rate)]
            sf.write(path,samples,rate)
        data,rate=sf.read(path)
        if rate!=sr:raise ValueError('Expected 24 kHz Kokoro audio')
        # Even loudness between speakers, without clipping.
        takes[i]=data*min(.115/np.sqrt(np.mean(data**2)),.9/max(abs(data)))
    if fit:
        retime(b,[len(takes[i])/sr if i in takes else None for i in range(len(b['beats']))])
        if b['duration']>300:raise ValueError('The spoken film is over 300 seconds. Shorten the script.')
    wav=np.zeros(round(b['duration']*sr),dtype=float)
    ends=[x['at'] for x in b['beats'][1:]]+[b['duration']]
    for i,data in takes.items():
        a=b['beats'][i]['at']
        if len(data)>round((ends[i]-a)*sr):
            raise ValueError(f'Line at {a}s needs {len(data)/sr:.2f}s. Shorten the caption, extend its beat or use --fit.')
        n=round(a*sr)
        wav[n:n+len(data)]=data[:len(wav)-n]
    with dest.open('xb') as f: sf.write(f,wav,sr,format='WAV')
    if fit:(p/'brief.json').write_text(json.dumps(b,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print('Created voice.wav. Preview and listen before building.')

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project', type=Path)
    parser.add_argument('--fit', action='store_true')
    args = parser.parse_args()
    narrate(args.project, json.loads((args.project/'brief.json').read_text(encoding='utf-8-sig')), args.fit)
