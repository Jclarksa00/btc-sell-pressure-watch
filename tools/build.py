#!/usr/bin/env python3
"""Build index.html from src/shell.html + src/app.js. Run: python3 tools/build.py && python3 tools/validate.py"""
from pathlib import Path
root = Path(__file__).resolve().parent.parent
shell = (root / "src/shell.html").read_text()
app = (root / "src/app.js").read_text()
assert shell.count("{{SCRIPT}}") == 1, "shell.html must contain exactly one {{SCRIPT}} marker"
(root / "index.html").write_text(shell.replace("{{SCRIPT}}", app))
print("built index.html")
