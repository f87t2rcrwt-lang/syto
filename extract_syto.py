#!/usr/bin/env python3
"""Parse the uploaded Syto source dump and write files into src/syto/."""
import re
import os

SRC = "/home/z/my-project/upload/Pasted Content_1796076495893.txt"
DST = "/home/z/my-project/src/syto"

# Map of which files to keep (runtime source) vs skip (config/scripts/docs/assets)
KEEP_PREFIXES = (
    "src/App.tsx",
    "src/components/",
    "src/data/",
    "src/lib/",
    "src/screens/",
    "src/state/",
    "src/styles.css",
)

SKIP_EXACT = {
    "src/main.tsx",  # Next.js handles rendering
}

def parse(text):
    """Yield (path, content) tuples from the dump."""
    lines = text.split("\n")
    i = 0
    # Skip the preamble until first '## `'
    while i < len(lines) and not lines[i].startswith("## `"):
        i += 1
    while i < len(lines):
        line = lines[i]
        m = re.match(r"^## `(.+?)`$", line)
        if not m:
            i += 1
            continue
        path = m.group(1)
        # Expect blank line then ```fence
        i += 1
        # skip blanks
        while i < len(lines) and lines[i].strip() == "":
            i += 1
        if i >= len(lines) or not lines[i].startswith("```"):
            # No code fence; skip
            continue
        # opening fence: ```lang
        i += 1
        content_lines = []
        while i < len(lines) and lines[i] != "```":
            content_lines.append(lines[i])
            i += 1
        # skip closing fence
        i += 1
        content = "\n".join(content_lines)
        yield path, content

def main():
    with open(SRC, "r", encoding="utf-8") as f:
        text = f.read()
    written = []
    skipped = []
    for path, content in parse(text):
        if path in SKIP_EXACT:
            skipped.append(path)
            continue
        if not path.startswith(KEEP_PREFIXES):
            skipped.append(path)
            continue
        # Map src/... -> src/syto/...
        rel = path[len("src/"):]
        out = os.path.join(DST, rel)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "w", encoding="utf-8") as f:
            f.write(content + "\n")
        written.append(out)
    print("WRITTEN:")
    for w in written:
        print("  ", w)
    print(f"\nTotal written: {len(written)}")
    print("\nSKIPPED:")
    for s in skipped:
        print("  ", s)

if __name__ == "__main__":
    main()
