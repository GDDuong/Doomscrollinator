"""Create a release preview from the extension and its versioned changelog."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

root = Path("extension")
version = json.loads((root / "manifest.json").read_text(encoding="utf-8"))["version"]
tag = "v" + version
if not re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", tag):
    sys.exit("Expected a three-part manifest version")
if len(sys.argv) > 1 and sys.argv[1] and sys.argv[1] != tag:
    sys.exit(f"Tag does not match manifest version {tag}")

sections = re.split(r"^## ", Path("CHANGELOG.md").read_text(encoding="utf-8"), flags=re.M)[1:]
matches = []
for section in sections:
    heading, _, body = section.partition("\n")
    title = re.fullmatch(rf"(?:{re.escape(tag)}|\[{re.escape(tag)}\]\([^)]+\)) · (.+)", heading)
    if title:
        matches.append((title[1].strip(), body.strip()))
if len(matches) != 1:
    sys.exit(f"Expected one CHANGELOG.md heading like '## {tag} · Funny title'")
subtitle, body = matches[0]
if not subtitle or not re.search(r"^### .+", body, re.M) or not re.search(r"^- .+", body, re.M):
    sys.exit("Include a title, a change heading and bullet points in the release notes")

out = Path("dist")
out.mkdir(exist_ok=True)
archive = out / f"Doomscrollinator-{tag}.zip"
files = {}
for path in sorted(root.rglob("*")):
    name = path.relative_to(root)
    if path.is_symlink() or any(part.startswith(".") for part in name.parts):
        sys.exit(f"Unexpected hidden file or symlink in extension: {name}")
    if path.is_file():
        files[name.as_posix()] = path.read_bytes()
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name, data in files.items():
        z.writestr(name, data)
with zipfile.ZipFile(archive) as z:
    if z.testzip() or set(z.namelist()) != set(files) or "manifest.json" not in z.namelist():
        sys.exit("ZIP verification failed")
    for name, data in files.items():
        if z.read(name) != data:
            sys.exit(f"ZIP content mismatch: {name}")

digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(out / "SHA256SUMS").write_text(f"{digest}  {archive.name}\n")
(out / "title.txt").write_text(f"{tag} · {subtitle}\n", encoding="utf-8")
(out / "notes.md").write_text(f"""{body}

### Install or update

Download **{archive.name}** and extract it. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.

To update, replace the files in the existing folder and click **Reload** on the extension card. Refresh your video tabs.

SHA-256  `{digest}`
""", encoding="utf-8")
print(tag, subtitle, archive.name, digest)
