#!/usr/bin/env python3
"""Validation suite. Run after every edit; a failure exits non-zero.
1. JavaScript syntax (node --check on the extracted app script)
2. Duplicate element IDs
3. IDs the script looks up that don't exist in the page
4. Every side-nav link has a matching panel, and every panel has a nav link
5. index.html is up to date with src/
"""
import re, subprocess, sys, tempfile, collections
from pathlib import Path
from bs4 import BeautifulSoup
root = Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text()
fail = []
shell = (root / "src/shell.html").read_text(); app = (root / "src/app.js").read_text()
import re as _re
if _re.sub(r'<meta http-equiv="Content-Security-Policy" content="[^"]*">', "{{CSP}}", html) != shell.replace("{{SCRIPT}}", app): fail.append("index.html is stale: run tools/build.py")
import base64 as _b, hashlib as _h
_csp = _re.search(r'Content-Security-Policy" content="([^"]*)"', html)
if not _csp: fail.append("missing Content-Security-Policy")
else:
    for _body in _re.findall(r"<script>(.*?)</script>", html, flags=_re.S):
        if "'sha256-" + _b.b64encode(_h.sha256(_body.encode()).digest()).decode() + "'" not in _csp.group(1): fail.append("inline script not covered by CSP hash")
js = re.findall(r"<script>(.*?)</script>", html, re.S)[-1]
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f: f.write(js)
r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
if r.returncode: fail.append("JS syntax: " + r.stderr.strip().splitlines()[-1])
soup = BeautifulSoup(html, "html.parser")
ids = [t["id"] for t in soup.find_all(id=True)]
dups = [k for k, v in collections.Counter(ids).items() if v > 1]
if dups: fail.append(f"duplicate ids: {dups}")
used = set(re.findall(r"\$\('([\w-]+)'\)", js)) | set(re.findall(r"getElementById\('([\w-]+)'\)", js)) | {"chip-" + x for x in re.findall(r"chip\('([\w-]+)'", js)}
dynamic = {"pm-msg", "pm-amsg", "pm-stake", "pm-preview", "pm-auth", "pm-del", "pz-left", "lc-clock", "lc-link", "lc-live", "ward-msg", "planf", "planreset", "pm-captcha", "ts-js", "lc-callmsg", "ul-h", "ul-msg"}
missing = sorted(u for u in used if u not in ids and u not in dynamic)
if missing: fail.append(f"ids used by script but missing: {missing}")
navs = {a["href"][1:] for a in soup.select("#nav a, #modes a")}
panels = {s["id"][2:] for s in soup.select("section.panel")}
if navs != panels: fail.append(f"nav/panel mismatch: nav-only {navs - panels}, panel-only {panels - navs}")
for page in ("privacy.html", "terms.html", "rules.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "og.png", "rich.json"):
    if not (root / page).exists(): fail.append(f"missing {page}")
if fail:
    print("VALIDATION FAILED"); [print(" -", x) for x in fail]; sys.exit(1)
print(f"validation passed: {len(ids)} ids, {len(panels)} panels, JS ok")
