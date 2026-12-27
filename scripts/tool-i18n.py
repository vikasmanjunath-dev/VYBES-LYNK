#!/usr/bin/env python3
"""Adds `key|en|hi|kn` lines from stdin to src/lib/i18nTools.ts."""
import json, pathlib, sys
p = pathlib.Path(__file__).resolve().parent.parent / 'src/lib/i18nTools.ts'
q = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
rows = [l.rstrip('\n').split('|') for l in sys.stdin if l.strip()]
assert all(len(r) == 4 for r in rows), [r for r in rows if len(r) != 4]
text = p.read_text()
dup = [r[0] for r in rows if f"\n  {r[0]}: [" in text]
assert not dup, dup
p.write_text(text.replace('} as const;', ''.join(f"  {r[0]}: [{q(r[1])}, {q(r[2])}, {q(r[3])}],\n" for r in rows) + '} as const;'))
