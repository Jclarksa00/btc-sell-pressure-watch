#!/usr/bin/env python3
"""Build index.html from src/shell.html + src/app.js. Run: python3 tools/build.py && python3 tools/validate.py

Adds a Content-Security-Policy whose script-src allows only the page's own inline scripts (by SHA-256 hash),
the pinned Supabase library and Cloudflare Turnstile. Any injected script is refused by the browser."""
import base64, hashlib, re
from pathlib import Path
root = Path(__file__).resolve().parent.parent
shell = (root / "src/shell.html").read_text()
app = (root / "src/app.js").read_text()
assert shell.count("{{SCRIPT}}") == 1, "shell.html must contain exactly one {{SCRIPT}} marker"
assert shell.count("{{CSP}}") == 1, "shell.html must contain exactly one {{CSP}} marker"
html = shell.replace("{{SCRIPT}}", app)
hashes = []
for body in re.findall(r"<script>(.*?)</script>", html, flags=re.S):
    hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(body.encode()).digest()).decode() + "'")
csp = "; ".join([
    "default-src 'self'",
    "script-src 'self' " + " ".join(hashes) + " https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/ https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https: wss:",
    "frame-src https://challenges.cloudflare.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
])
html = html.replace("{{CSP}}", f'<meta http-equiv="Content-Security-Policy" content="{csp}">')
(root / "index.html").write_text(html)
print(f"built index.html ({len(hashes)} inline scripts pinned)")
