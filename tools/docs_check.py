#!/usr/bin/env python3
"""Mechanical doc checks, stdlib only. Run from the repo root.
  python3 tools/docs_check.py            errors fail (exit 1), warnings advise
  python3 tools/docs_check.py --strict   warnings fail too
  python3 tools/docs_check.py --stale    also list docs older than their sources (docs/DOC_MAP.yml, by file mtime)
Gates: G1 links and anchors, G2 IDs, G3 header block, G4 Mermaid shape (not rendered), G6 copied counts,
G8 claim words, G9 secrets."""
import glob, json, os, re, subprocess, sys
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FLAGS = {"--strict", "--stale"}

TOP = ("README.md", "DECISIONS.md", "RUNBOOK.md")
NO_HEADER = ("docs/reference/", "docs/audit-evidence/", "docs/reports/", "docs/INDEX.md")
# files that are allowed to state test counts: the source of truth and dated records
COUNTS_OK = ("docs/STATE.md", "docs/reports/", "docs/reference/", "docs/NOT_MEASURED.md", "docs/HANDOFF.md")
LINK = re.compile(r"""\[[^\]]*\]\(\s*(<[^>]*>|[^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)""")
REF_DEF = re.compile(r"^\s{0,3}\[[^\]^]+\]:\s+(<[^>]*>|\S+)")
NPM = re.compile(r"\bnpm run ([A-Za-z0-9:_-]+)")
CITED = re.compile(r"`((?:src|e2e|supabase|scripts|android|public|docs|tools)/[A-Za-z0-9_./-]+)`")
PLACEHOLDER = re.compile(r"NN|XPage|_THING|\.\.\.|YYYY")
DB_NAME = re.compile(r"`public\.([a-z_][a-z0-9_]*)")
ENV = re.compile(r"\bVITE_[A-Z0-9_]*[A-Z0-9]\b")
FENCE = re.compile(r"^\s{0,3}(```+|~~~+)\s*(\w*)")
SECRET = re.compile(r"(eyJ[A-Za-z0-9_-]{30,}|sk_live_\w+|AIza[0-9A-Za-z_-]{30}|service_role\s*[:=]\s*\S{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|\bgh[pousr]_[A-Za-z0-9]{36}|\bAKIA[0-9A-Z]{16}\b|\bpostgres(?:ql)?://[^\s:/@]+:[^\s@\[\]<>{}$*]{6,}@)")
VAGUE = re.compile(r"\b(production[- ]ready|state[- ]of[- ]the[- ]art|bulletproof|unhackable)\b", re.I)
COUNT = re.compile(r"\b(?:\d{3,} (?:unit )?tests|\d+ tests in \d+ files)\b", re.I)
MERMAID = ("flowchart", "graph", "sequenceDiagram", "erDiagram", "stateDiagram", "gantt", "classDiagram", "journey", "pie", "mindmap", "timeline")
HEADER = ("Version:", "Owner:", "Classification:", "Current as of:")
US_DEF = re.compile(r"^- \*\*(US-[A-Z]+-\d+)\*\*", re.M)
US_REF = re.compile(r"\b(US-[A-Z]+)-(\d+)(?:\.\.(\d+))?")
ROW_DEF = re.compile(r"^\| ((?:CL|TR)-\d+) \|", re.M)
ROW_REF = re.compile(r"\b(?:CL|TR)-\d{2}\b")


def read(path):
    with open(path, encoding="utf-8", errors="replace") as fh:
        return fh.read()


def split_code(text):
    """Returns (prose lines as (number, line), fenced blocks as (number, language, body))."""
    prose, blocks, open_, lang, start, body = [], [], None, "", 0, []
    for n, line in enumerate(text.splitlines(), 1):
        m = FENCE.match(line)
        if open_:
            if m and m.group(1)[0] == open_[0] and len(m.group(1)) >= len(open_) and not m.group(2):
                blocks.append((start, lang, "\n".join(body)))
                open_ = None
            else:
                body.append(line)
        elif m:
            open_, lang, start, body = m.group(1), m.group(2), n, []
        else:
            prose.append((n, line))
    if open_:
        blocks.append((start, None, ""))
    return prose, blocks


def anchors(text):
    """GitHub-style heading slugs."""
    seen, out = {}, set()
    for _, line in split_code(text)[0]:
        m = re.match(r"#{1,6}\s+(.*?)\s*#*$", line)
        if not m:
            continue
        s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", m.group(1)).replace("`", "").lower()
        s = re.sub(r"[^\w\- ]", "", s).replace(" ", "-")
        k = seen.get(s, 0)
        seen[s] = k + 1
        out.add(s if not k else f"{s}-{k}")
    return out


def exists_exact(root, full):
    """Like os.path.exists but case-sensitive, so macOS agrees with Linux and GitHub."""
    if not os.path.exists(full):
        return False
    here = root
    for part in os.path.relpath(full, root).split(os.sep):
        if part not in (".", "..") and part not in os.listdir(here):
            return False
        here = os.path.join(here, part)
    return True


def ignored(root, path):
    """Git-ignored files (local-only, e.g. deploy.env) may be cited: they are absent in CI by design."""
    return subprocess.run(["git", "-C", root, "check-ignore", "-q", path], capture_output=True).returncode == 0


def repo_facts(root):
    """npm scripts, database names and env names the docs may cite. None means: nothing to compare with."""
    pkg = os.path.join(root, "package.json")
    scripts = set(json.loads(read(pkg)).get("scripts", {})) if os.path.isfile(pkg) else None
    sql = "".join(read(os.path.join(root, p)) for p in glob.glob("supabase/migrations/*.sql", root_dir=root))
    db = set(re.findall(r"\bpublic\.([a-z_][a-z0-9_]*)", sql, re.I)) if sql else None
    code = [p for g in ("src/**/*.ts*", "scripts/**/*", "*.ts", ".env.example", "supabase/functions/**/*.ts")
            for p in glob.glob(g, root_dir=root, recursive=True, include_hidden=True)]
    env = set(ENV.findall("".join(read(os.path.join(root, p)) for p in code if os.path.isfile(os.path.join(root, p))))) if code else None
    return scripts, db, env


def check(root=ROOT):
    """All findings as (level, gate, place, message)."""
    found, files = [], []
    for t in TOP:
        if os.path.isfile(os.path.join(root, t)):
            files.append(t)
    for p in glob.glob("docs/**/*.md", root_dir=root, recursive=True):
        if not p.startswith("docs/audit-evidence"):
            files.append(p)
    texts = {f: read(os.path.join(root, f)) for f in sorted(files)}
    add = lambda level, gate, place, msg: found.append((level, gate, place, msg))
    if not any(f.startswith("docs/") for f in texts):
        add("ERROR", "G0", "docs/", "no documents found")
    scripts, db, env = repo_facts(root)
    for f in glob.glob("*.md", root_dir=root):
        if f not in texts and SECRET.search(read(os.path.join(root, f))):
            add("ERROR", "G9", f, "possible secret")
    defined = {}
    for f, text in texts.items():
        for i in US_DEF.findall(text) + ROW_DEF.findall(text):
            if i in defined:
                add("ERROR", "G2", f, f"duplicate ID {i}, first in {defined[i]}")
            defined.setdefault(i, f)
    for f, text in texts.items():
        prose, blocks = split_code(text)
        for n, line in prose:
            at = f"{f}:{n}"
            bare = re.sub(r"`[^`]*`", "", line)
            for target in LINK.findall(bare) + REF_DEF.findall(bare):
                target = target.strip("<>")
                if re.match(r"(https?:|mailto:)", target):
                    continue
                path, _, frag = (unquote(x) for x in target.partition("#"))
                full = os.path.normpath(os.path.join(root, os.path.dirname(f), path)) if path else os.path.join(root, f)
                if not exists_exact(root, full):
                    add("ERROR", "G1", at, f"broken link {target}")
                elif frag and full.endswith(".md") and frag.lower() not in anchors(read(full)):
                    add("ERROR", "G1", at, f"missing anchor {target}")
            for name in NPM.findall(line):
                if scripts is not None and name not in scripts:
                    add("ERROR", "G5", at, f"no npm script {name}")
            for cited in CITED.findall(line):
                cited = cited.rstrip("/.")
                full = os.path.join(root, cited)
                if not PLACEHOLDER.search(cited) and not exists_exact(root, full) and not glob.glob(full + ".*") and not ignored(root, cited):
                    add("ERROR", "G7", at, f"cited path does not exist: {cited}")
            for name in DB_NAME.findall(line):
                if db is not None and name not in db:
                    add("ERROR", "G7", at, f"not in migrations: public.{name}")
            for name in ENV.findall(line):
                if env is not None and name not in env:
                    add("ERROR", "G7", at, f"not used anywhere: {name}")
            for prefix, a, b in US_REF.findall(line):
                for i in range(int(a), int(b or a) + 1):
                    if defined and f"{prefix}-{i}" not in defined:
                        add("ERROR", "G2", at, f"undefined ID {prefix}-{i}")
            for i in ROW_REF.findall(line):
                if i not in defined and "Next free" not in line:
                    add("ERROR", "G2", at, f"undefined ID {i}")
            if VAGUE.search(bare):
                add("WARN", "G8", at, "claim word without evidence")
            if COUNT.search(line) and not f.startswith(COUNTS_OK):
                add("WARN", "G6", at, "test count copied outside docs/STATE.md")
        for n, lang, body in blocks:
            if lang is None:
                add("ERROR", "G4", f"{f}:{n}", "code fence is never closed")
            if lang == "mermaid":
                first = (body.strip().split() or [""])[0]
                if not first.startswith(MERMAID) or any(body.count(a) != body.count(b) for a, b in ("[]", "()", "{}") if first != "erDiagram"):
                    add("ERROR", "G4", f"{f}:{n}", "Mermaid block has unknown type or unbalanced brackets")
        if f.startswith("docs/") and not f.startswith(NO_HEADER):
            head = text.splitlines()[:14]
            for h in HEADER:
                if not any(l.startswith(h) for l in head):
                    add("WARN", "G3", f, f"missing header {h}")
            for a, b in zip(head, head[1:]):
                if a.startswith(HEADER[:3] + ("Source of truth:",)) and b.strip() and not a.endswith(("\\", "  ")):
                    add("WARN", "G3", f, "header lines render as one paragraph (no hard break)")
                    break
            if "## Document control" not in text:
                add("WARN", "G3", f, "missing Document control")
        if SECRET.search(text):
            add("ERROR", "G9", f, "possible secret")
    return found, len(texts)


def changed_at(root):
    """Last commit time of a clean tracked file; mtime for dirty, untracked or non-git files."""
    def git(*args):
        r = subprocess.run(["git", "-C", root, *args], capture_output=True, text=True)
        return r.stdout if r.returncode == 0 else None
    dirty = {l[3:] for l in (git("status", "--porcelain", "-uall") or "").splitlines()}
    def when(path):
        out = None if path in dirty else git("log", "-1", "--format=%ct", "--", path)
        return float(out) if out and out.strip() else os.path.getmtime(os.path.join(root, path))
    return when


def stale(root=ROOT):
    """(doc, latest newer source, count), plus (glob, None, 0) for DOC_MAP entries that match nothing."""
    out, path = [], os.path.join(root, "docs/DOC_MAP.yml")
    if not os.path.isfile(path):
        return out
    when = changed_at(root)
    for line in read(path).splitlines():
        m = re.match(r"([^#\s][^:]*):\s*\[(.*)\]\s*$", line)
        if not m:
            continue
        docs, sources = glob.glob(m.group(1).strip(), root_dir=root), []
        if not docs:
            out.append((m.group(1).strip(), None, 0))
        for g in (x.strip() for x in m.group(2).split(",")):
            hits = glob.glob(g, root_dir=root, recursive=True)
            if not hits:
                out.append((g, None, 0))
            sources += hits
        for doc in docs:
            newer = [x for x in sources if x != doc and when(x) > when(doc)]
            if newer:
                out.append((doc, max(newer, key=when), len(newer)))
    return out


def main(argv):
    unknown = [a for a in argv if a not in FLAGS]
    if unknown:
        print(f"unknown argument: {' '.join(unknown)}. Use {' '.join(sorted(FLAGS))}", file=sys.stderr)
        return 2
    found, n = check()
    for level, gate, place, msg in found:
        print(f"{level} {gate} {place} {msg}")
    if "--stale" in argv:
        for doc, src, k in stale():
            print(f"STALE {doc}: {k} newer source(s), latest {src}" if src else f"STALE map entry matches nothing: {doc}")
    errors = sum(x[0] == "ERROR" for x in found)
    warnings = len(found) - errors
    print(f"files={n} errors={errors} warnings={warnings}")
    return 1 if errors or ("--strict" in argv and warnings) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
