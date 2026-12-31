"""Todas las especies: cada archivo f*.py apunta las suyas."""
import glob, os, importlib
from planes import TODO
for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'f[0-9][0-9]_*.py'))): importlib.import_module(os.path.basename(f)[:-3])
