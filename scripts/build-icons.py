#!/usr/bin/env python3
"""Package an original PNG into standard macOS ICNS representations."""
from pathlib import Path
import struct
import subprocess
import tempfile
root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='unsaddled-icons-') as tmp:
    chunks = []
    for size, kind in [(16,b'icp4'),(32,b'icp5'),(64,b'icp6'),(128,b'ic07'),(256,b'ic08'),(512,b'ic09'),(1024,b'ic10'),(32,b'ic11'),(64,b'ic12'),(256,b'ic13'),(512,b'ic14')]:
        target = Path(tmp)/f'{size}.png'
        subprocess.run(['sips','-z',str(size),str(size),str(root/'assets/icon-macos.png'),'--out',str(target)],check=True,stdout=subprocess.DEVNULL)
        data = target.read_bytes()
        chunks.append(kind + struct.pack('>I',len(data)+8) + data)
    data = b''.join(chunks)
    (root/'assets/Unsaddled.icns').write_bytes(b'icns'+struct.pack('>I',len(data)+8)+data)
