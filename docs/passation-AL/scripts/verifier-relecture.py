#!/usr/bin/env python3
"""Vérifie que relecture-humaine.md couvre chaque fichier modifié par la mission AL.

Un fichier est couvert s'il est cité avec son chemin complet, ou écarté par un motif de la section « Fichiers écartés,
par règle ». Échoue aussi si un chemin cité n'a pas été modifié. Usage : python3 -I verifier-relecture.py
"""
import pathlib
import re
import subprocess
import sys

BASE = "9dc17e226"
here = pathlib.Path(__file__).resolve().parent
root = here.parents[2]
page = (here.parent / "relecture-humaine.md").read_text(encoding="utf-8")
listed_part, rules_part = page.split("## Fichiers écartés, par règle")


def regex(glob):
    out = re.escape(glob).replace(r"/\*\*/", "/(?:.*/)?").replace(r"\*\*", ".*").replace(r"\*", "[^/]*")
    return re.compile(out + r"\Z")


rules = [regex(g) for g in re.findall(r"^\| `([^`]+)` \|", rules_part, re.M)]
listed = {p for p in re.findall(r"`([^`\n]+)`", listed_part) if "/" in p and (root / p).is_file()}
changed = subprocess.run(
    ["git", "-C", str(root), "diff", "--name-only", BASE + "...HEAD"], check=True, capture_output=True, text=True
).stdout.split("\n")
changed = {p for p in changed if p}
missing = sorted(p for p in changed - listed if not any(r.match(p) for r in rules))
foreign = sorted(listed - changed)
for p in missing:
    print("ni cité ni écarté :", p)
for p in foreign:
    print("cité mais non modifié :", p)
print(f"{len(changed)} fichiers modifiés, {len(listed & changed)} cités, {len(changed - listed)} écartés ou manquants")
sys.exit(1 if missing or foreign else 0)
