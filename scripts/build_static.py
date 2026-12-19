from pathlib import Path
import shutil


ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

if DIST.exists():
    shutil.rmtree(DIST)
DIST.mkdir(parents=True)

shutil.copyfile(ROOT / "templates" / "index.html", DIST / "index.html")
shutil.copyfile(ROOT / "templates" / "index.html", DIST / "404.html")
shutil.copytree(ROOT / "static", DIST / "static")
(DIST / ".nojekyll").write_text("", encoding="utf-8")

print(f"Static site created at {DIST}")
