"""List every unfinished placeholder. Run before deploying:  python tools/todo_report.py

Placeholders are strings starting with "TODO:" in profile/master_profile.json, plus missing asset
files (the CV and project screenshots). Exit code 1 while anything is open.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from data import portfolio_data  # noqa: E402


def todo_strings(node, path=""):
    if isinstance(node, str):
        if node.startswith("TODO:"):
            yield path, node
    elif isinstance(node, dict):
        for key, value in node.items():
            yield from todo_strings(value, f"{path}.{key}" if path else key)
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from todo_strings(value, f"{path}[{i}]")


def missing_files():
    static = ROOT / "static"
    if not (static / "Reshekumar_V_CV.pdf").is_file():
        yield "static/Reshekumar_V_CV.pdf", "CV not dropped in yet"
    for p in portfolio_data["projects"]:
        if p.get("featured") and not (static / "img" / f"{p['id']}.webp").is_file():
            yield f"static/img/{p['id']}.webp", "screenshot missing (placeholder shown)"


def main():
    rows = list(todo_strings(portfolio_data)) + list(missing_files())
    for where, what in rows:
        print(f"{where}: {what}")
    print(f"\n{len(rows)} open item(s)")
    return 1 if rows else 0


if __name__ == "__main__":
    sys.exit(main())
