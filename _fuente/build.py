"""Compila las páginas estáticas (SSG) de Gaby Bravo llamando al constructor compartido en Node (build.js).
   Uso: python3 _fuente/build.py  o  node _fuente/build.js"""
import os, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
res = subprocess.run(["node", os.path.join(here, "build.js")], check=False)
sys.exit(res.returncode)
