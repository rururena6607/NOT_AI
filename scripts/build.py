#!/usr/bin/env python3
"""portfolio/ 以下のファイルを集めて、公開用サイトを _site/ に組み立てる。

使い方:
    python3 scripts/build.py            # _site/ を生成
    python3 -m http.server -d _site     # http://localhost:8000 で確認

外部ライブラリは不要（Python 3.9 以上の標準ライブラリのみ）。
"""
from __future__ import annotations

import json
import re
import shutil
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORTFOLIO = ROOT / "portfolio"
SITE_SRC = ROOT / "site"
EVALUATION = ROOT / "evaluation"
OUT = ROOT / "_site"

# サイトに載せる拡張子と種類
KINDS = {
    ".md": "markdown",
    ".markdown": "markdown",
    ".txt": "text",
    ".html": "html",
    ".htm": "html",
    ".pdf": "pdf",
    ".png": "image",
    ".jpg": "image",
    ".jpeg": "image",
    ".gif": "image",
    ".webp": "image",
    ".svg": "image",
    ".docx": "file",
    ".pptx": "file",
    ".xlsx": "file",
    ".json": "file",
}

ROW_RE = re.compile(r"^\|\s*([MC]\d+)\s*\|(.*)\|\s*$")
MARKS = {"◯": "◯", "○": "◯", "〇": "◯", "△": "△", "▲": "△", "✕": "✕", "×": "✕", "x": "✕", "X": "✕", "—": "—", "-": "—", "ー": "—", "－": "—"}


def normalize_mark(cell: str) -> str:
    cell = cell.strip()
    if cell.startswith("対象外"):
        return "—"
    return MARKS.get(cell[:1], "") if cell else ""


def parse_evaluation(body: str) -> dict:
    """評価シートの表（| M1 | 項目 | 評価 | メモ | スクショ |）を読む。"""
    rows = {}
    in_comment = False
    for line in body.splitlines():
        if "<!--" in line:
            in_comment = "-->" not in line
            continue
        if in_comment:
            in_comment = "-->" not in line
            continue
        m = ROW_RE.match(line.strip())
        if not m or m.group(1) in rows:
            continue
        cells = [c.strip() for c in m.group(2).split("|")]
        cells += [""] * (4 - len(cells))
        label, result, memo = cells[0], cells[1], cells[2]
        count = re.search(r"(\d+)\s*回", result) or re.search(r"(\d+)", result)
        rows[m.group(1)] = {
            "label": label,
            "mark": normalize_mark(result),
            "count": int(count.group(1)) if count and m.group(1) in ("M4", "M5") else None,
            "memo": memo,
        }
    return rows


DATE_RE = re.compile(r"(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})")
JST = timezone(timedelta(hours=9))


def parse_front_matter(text: str) -> tuple[dict, str]:
    """先頭の --- で囲まれた key: value を読む（簡易版 YAML）。"""
    meta: dict = {}
    if not text.startswith("---"):
        return meta, text
    lines = text.splitlines()
    for i in range(1, len(lines)):
        line = lines[i]
        if line.strip() == "---":
            return meta, "\n".join(lines[i + 1 :])
        if ":" in line:
            key, value = line.split(":", 1)
            value = value.strip().strip('"').strip("'")
            if value.startswith("[") and value.endswith("]"):
                value = [v.strip().strip('"').strip("'") for v in value[1:-1].split(",") if v.strip()]
            meta[key.strip()] = value
    return {}, text  # 閉じていなければ front matter として扱わない


def first_heading(text: str) -> str | None:
    for line in text.splitlines():
        m = re.match(r"^#\s+(.+)", line)
        if m:
            return m.group(1).strip()
    return None


def summary_of(body: str, limit: int = 120) -> str:
    for line in body.splitlines():
        s = line.strip()
        if not s or s.startswith(("#", "---", "|", "```", ">", "<!--")):
            continue
        s = re.sub(r"[*_`\[\]]", "", s)
        return s[:limit] + ("…" if len(s) > limit else "")
    return ""


def date_of(path: Path, meta: dict) -> str | None:
    if meta.get("date"):
        m = DATE_RE.search(str(meta["date"]))
        if m:
            return "-".join(m.groups())
    for part in [path.name, *[p.name for p in path.parents]]:
        m = DATE_RE.search(part)
        if m:
            return "-".join(m.groups())
    return None


def collect(member_dir: Path, member_id: str) -> list[dict]:
    entries = []
    for path in sorted(member_dir.rglob("*")):
        if not path.is_file():
            continue
        rel_parts = path.relative_to(member_dir).parts
        if any(p.startswith((".", "_")) for p in rel_parts):
            continue  # .gitkeep や _下書き などは載せない
        if "shots" in rel_parts[:-1]:
            continue  # 評価シートから参照するスクショは一覧に出さない
        if path.name.lower() == "readme.md":
            continue
        kind = KINDS.get(path.suffix.lower())
        if not kind:
            continue

        meta: dict = {}
        title = None
        summary = ""
        evaluation = None
        if kind in ("markdown", "text"):
            text = path.read_text(encoding="utf-8", errors="replace")
            meta, body = parse_front_matter(text)
            title = meta.get("title") or (first_heading(body) if kind == "markdown" else None)
            summary = meta.get("summary") or summary_of(body)
            if kind == "markdown" and (meta.get("type") == "evaluation" or "eval" in rel_parts[:-1]):
                rows = parse_evaluation(body)
                if rows:
                    evaluation = {
                        "page": meta.get("page") or title or path.stem,
                        "url": meta.get("url", ""),
                        "browser": meta.get("browser", ""),
                        "rows": rows,
                    }

        tags = meta.get("tags") or []
        if isinstance(tags, str):
            tags = [t.strip() for t in tags.split(",") if t.strip()]

        entries.append(
            {
                "member": member_id,
                "path": "portfolio/" + path.relative_to(PORTFOLIO).as_posix(),
                "name": path.name,
                "kind": kind,
                "title": title or path.stem,
                "date": date_of(path, meta),
                "tool": meta.get("tool", ""),
                "summary": summary,
                "tags": tags,
                "size": path.stat().st_size,
                "evaluation": evaluation,
            }
        )
    # 新しい日付が上。日付なしは最後。
    entries.sort(key=lambda e: (e["date"] or "0000-00-00", e["name"]), reverse=True)
    return entries


def main() -> int:
    config = json.loads((PORTFOLIO / "members.json").read_text(encoding="utf-8"))

    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(SITE_SRC, OUT)
    shutil.copytree(PORTFOLIO, OUT / "portfolio")
    shutil.copytree(EVALUATION, OUT / "evaluation")

    docs = []
    for path in sorted(EVALUATION.glob("*.md")):
        meta, body = parse_front_matter(path.read_text(encoding="utf-8"))
        docs.append(
            {
                "member": None,
                "path": "evaluation/" + path.name,
                "name": path.name,
                "kind": "markdown",
                "title": meta.get("title") or first_heading(body) or path.stem,
                "date": None,
                "tool": "",
                "summary": meta.get("summary", ""),
                "tags": [],
                "evaluation": None,
            }
        )

    members = []
    total = 0
    for m in config["members"]:
        d = PORTFOLIO / m["id"]
        d.mkdir(exist_ok=True)
        entries = collect(d, m["id"])
        total += len(entries)
        members.append({**m, "entries": entries})
        print(f"  {m['name']:<6} ({m['id']}): {len(entries)} 件")

    manifest = {
        "team": config.get("team", ""),
        "course": config.get("course", ""),
        "generated_at": datetime.now(JST).isoformat(timespec="minutes"),
        "members": members,
        "docs": docs,
    }
    (OUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (OUT / ".nojekyll").touch()
    n_eval = sum(1 for m in members for e in m["entries"] if e["evaluation"])
    print(f"_site/ を生成しました（合計 {total} 件・うち評価シート {n_eval} 件）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
