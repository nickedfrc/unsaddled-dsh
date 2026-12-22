from pathlib import Path
import tarfile,sys
root=Path(__file__).resolve().parents[1]
with tarfile.open(sys.argv[1]) as archive:
 archive.extractall(root,filter='data')
