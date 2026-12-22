"""Smoke-test the actual HTML and CSS in headless Chrome with local storage doubles."""
from pathlib import Path
import shutil
import subprocess
import tempfile

chrome = shutil.which("google-chrome") or shutil.which("chromium")
mock = """
<script>
const data = {};
chrome.storage = {local:{
  async get(defaults){return {...defaults,...data}},
  async set(patch){Object.assign(data,patch)}
},onChanged:{addListener(){}}};
chrome.tabs = {query: async()=>[]};
</script>
"""
probe = """
<script>
window.addEventListener("load", () => {
  const popup = document.body.classList.contains("popup");
  const pages = popup ? [document.body] : [...document.querySelectorAll("article")];
  for (const page of pages) {
    if (!popup) {
      for (const p of pages) p.hidden = p !== page;
    }
    if (document.documentElement.scrollWidth > innerWidth ||
        (popup && document.body.offsetHeight > 600) ||
        !document.querySelector("#enabled").offsetWidth ||
        !page.offsetHeight) return;
  }
  document.title = "Layout passed";
});
</script>
"""
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp) / "extension"
    shutil.copytree("extension", root)
    for name, widths in [("popup", [380]), ("options", [360, 768, 1280])]:
        path = root / (name + ".html")
        html = path.read_text().replace("<head>", "<head>" + mock)
        path.write_text(html.replace("</body>", probe + "</body>"))
        for width in widths:
            output = subprocess.run([
                chrome, "--headless", "--disable-gpu", "--no-first-run",
                f"--user-data-dir={tmp}/profile", f"--window-size={width},900",
                "--dump-dom", path.as_uri()
            ], capture_output=True, text=True, timeout=30, check=True)
            if "<title>Layout passed</title>" not in output.stdout:
                raise RuntimeError(f"{name} failed at {width}px: {output.stderr[-500:]}")
            print(f"PASS {name} at {width}px")
