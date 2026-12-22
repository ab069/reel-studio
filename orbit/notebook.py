"""Refresh the standalone notebook after editing the shared scene."""
import json
from pathlib import Path
here = Path(__file__).parent
cells = []
def cell(source, kind="code"):
    extra = dict(outputs=[], execution_count=None) if kind=="code" else {}
    cells.append(dict(cell_type=kind, metadata={}, source=source.splitlines(True), **extra))

cell("""# Reel Studio · Orbit on CUDA
Choose **Runtime → Change runtime type → GPU**. Match the local project's frame, duration and quality below. Run all cells. The notebook includes the scene source. It needs no tokens, Drive access, recordings or project uploads.

Download the silent MP4. In Reel Studio select Orbit, match the settings and attach it as **Full-frame 3D shot**. Preview and render locally to add titles, narration and captions. If no GPU is available, use the local CPU option.""","markdown")
cell("""import subprocess as sp, shutil, pathlib, json
frame = "vertical" #@param ["vertical","wide"]
seconds = 12 #@param {type:"integer"}
quality = "draft" #@param ["draft","hd","full","smooth"]
assert type(seconds) is int and 8 <= seconds <= 300
assert frame in ("vertical","wide")
w,h,fps = dict(draft=(360,640,24),hd=(720,1280,30),full=(1080,1920,30),smooth=(1080,1920,60))[quality]
if frame == "wide": w,h = h,w
for tool in ["nvidia-smi","nvcc","ffmpeg","ffprobe"]:
    if not shutil.which(tool): raise RuntimeError(f"{tool} unavailable. Select a GPU runtime or render locally.")
sp.run(["nvidia-smi","-L"],check=True)
print(w,h,fps,seconds)""")
for file in ["planet.inc","render.cu"]:
    cell("%%writefile "+file+"\n"+(here/file).read_text())
cell("""sp.run(["nvcc","-O3","-arch=native","render.cu","-o","orbit-render"],check=True)
name = "scene.mp4"
with sp.Popen(["./orbit-render",str(w),str(h),str(fps),str(fps*seconds)],stdout=sp.PIPE) as render:
    try:
        sp.run(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgba","-s",f"{w}x{h}","-r",str(fps),"-i","pipe:0","-an","-c:v","libx264","-crf","15","-pix_fmt","yuv420p","-movflags","+faststart",name],stdin=render.stdout,check=True)
    finally:
        render.stdout.close()
    if render.wait(): raise RuntimeError("GPU render failed")
info=json.loads(sp.check_output(["ffprobe","-v","error","-show_streams","-of","json",name]))["streams"][0]
assert (info["width"],info["height"],int(info["nb_frames"])) == (w,h,fps*seconds)
sp.run(["ffmpeg","-v","error","-xerror","-i",name,"-f","null","-"],check=True)
from google.colab import files
files.download(name)""")
(here/"Colab.ipynb").write_text(json.dumps(dict(nbformat=4,nbformat_minor=4,metadata={"accelerator":"GPU","kernelspec":{"name":"python3","display_name":"Python 3"}},cells=cells),indent=1),newline="\n")

