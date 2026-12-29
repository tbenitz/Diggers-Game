"""Regenerate yoke.js with python3 build-yoke.py [path to the bob CLI]."""
from pathlib import Path
from tempfile import TemporaryDirectory
import struct
import subprocess
import sys
root = Path(__file__).resolve().parent
with TemporaryDirectory() as temp:
    stl = Path(temp) / 'yoke.stl'
    subprocess.run([sys.argv[1] if len(sys.argv)>1 else 'bob','eval','--out',str(stl),str(root/'yoke.pipe')],check=True)
    data = stl.read_bytes()[84:]
verts, indices = {}, []
for triangle in struct.iter_unpack('<12fH',data):
    for i in [3,6,9]:
        p = tuple(round(x*10000) for x in triangle[i:i+3])
        indices.append(verts.setdefault(p,len(verts)))
(root/'yoke.js').write_text(
    '// Generated from yoke.pipe by build-yoke.py. Units are tenths of a millimetre.\n'
    'export const vertex=['+','.join(str(x) for p in verts for x in p)+'];\n'
    'export const index=['+','.join(map(str,indices))+'];\n')
