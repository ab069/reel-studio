"""Download the optional local voice engine weights and verify before use."""
import hashlib
import os
from pathlib import Path
from urllib.request import urlopen
from tempfile import NamedTemporaryFile

BASE = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
FILES = {
    'kokoro-v1.0.onnx': '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5',
    'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}

def verify(path, digest):
    with path.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != digest:
            raise ValueError(f'Unexpected SHA-256 for {path}. Check the model release.')

def main():
    directory = Path(os.environ.get('KOKORO_MODELS', Path(__file__).resolve().parents[1] / 'models'))
    directory.mkdir(exist_ok=True, parents=True)
    for name, digest in FILES.items():
        dest = directory / name
        if dest.exists():
            verify(dest, digest)
        else:
            print(f'Downloading {name}', flush=True)
            with NamedTemporaryFile(dir=directory, delete=False) as f:
                temp = Path(f.name)
                try:
                    with urlopen(BASE + name, timeout=120) as response:
                        while block := response.read(1024 * 1024):
                            f.write(block)
                    f.close()
                    verify(temp, digest)
                    temp.replace(dest)
                finally:
                    f.close()
                    temp.unlink(missing_ok=True)
        print(f'Verified {name}')

if __name__ == '__main__':
    main()
