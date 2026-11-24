"""Build a role-tailored one-page resume PDF from profile/master_profile.json.

    python tools/make_resume.py backend            -> resume_out/Reshekumar_V_backend.pdf
    python tools/make_resume.py --all              -> one PDF per role
    python tools/make_resume.py ai-agent -o x.pdf

Phone, CGPA and location come from profile/private.json (gitignored). PDFs are gitignored too.
"""
import argparse
import sys
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from data import ROLES, load_resume_data, portfolio_data  # noqa: E402

OUT_DIR = Path(__file__).resolve().parent.parent / "resume_out"

BASE = ParagraphStyle("base", fontName="Helvetica", fontSize=8.5, leading=10.4)
NAME = ParagraphStyle("name", parent=BASE, fontName="Helvetica-Bold", fontSize=18, leading=21, alignment=1)
CONTACT = ParagraphStyle("contact", parent=BASE, fontSize=8.5, alignment=1, textColor=colors.HexColor("#333333"))
HEAD = ParagraphStyle("head", parent=BASE, fontName="Helvetica-Bold", fontSize=10, spaceBefore=4, textColor=colors.HexColor("#111111"))
BULLET = ParagraphStyle("bullet", parent=BASE, leftIndent=10, bulletIndent=2)


def _e(text):
    return escape(text or "")


def _row(left, right=""):
    """Bold title on the left, plain text on the right, as one line."""
    return Paragraph(f"<b>{_e(left)}</b>" + (f" &nbsp;|&nbsp; {_e(right)}" if right else ""), BASE)


def _select(items, role):
    return [i for i in items if role in i["roles"]]


def _contact_line(data):
    c, p = data["contact"], data["private"]
    parts = [p.get("location"), p.get("phone"), c.get("email"), c.get("linkedin_label"), c.get("github_label")]
    return " | ".join(_e(x) for x in parts if x)


def build_story(role, data):
    """The resume as reportlab flowables. Pure function of (role, data) so tests can inspect it."""
    if role not in ROLES:
        raise ValueError(f"unknown role {role!r}; choose from {', '.join(ROLES)}")
    r, p = data["resume"], data["private"]
    story = [Paragraph(_e(data["name"]), NAME), Paragraph(_contact_line(data), CONTACT)]

    def section(title):
        story.append(Paragraph(title.upper(), HEAD))
        story.append(HRFlowable(width="100%", thickness=0.6, color=colors.black, spaceAfter=3))

    def bullets(items):
        story.extend(Paragraph(_e(b), BULLET, bulletText="•") for b in items)

    section("Summary")
    story.append(Paragraph(_e(r["summary"]), BASE))

    section("Education")
    for e in r["education"]:
        cgpa = f" | CGPA {p['cgpa']}" if p.get("cgpa") else ""
        story.append(_row(e["school"], e["dates"]))
        story.append(Paragraph(_e(f"{e['degree']}, {e['location']}{cgpa}"), BASE))
        if e.get("coursework"):
            story.append(Paragraph("Coursework: " + _e(", ".join(e["coursework"])), BASE))

    skills = _select(r["skills"], role)
    if skills:
        section("Skills")
        for g in skills:
            story.append(Paragraph(f"<b>{_e(g['group'])}:</b> {_e(', '.join(g['items']))}", BASE))

    projects = [(pid, pr) for pid, pr in r["projects"].items() if role in pr["roles"]]
    if projects:
        section("Projects")
        names = {s["id"]: s["name"] for s in portfolio_data["projects"]}
        for pid, pr in projects:
            story.append(_row(names[pid], pr["dates"]))
            story.append(Paragraph(f"<i>{_e(pr['stack_line'])}</i>", BASE))
            bullets(pr["bullets"])

    for title, key in (("Experience", "experience"), ("Leadership", "leadership")):
        entries = _select(r[key], role)
        if entries:
            section(title)
            for x in entries:
                story.append(_row(x["role"], x["dates"]))
                story.append(Paragraph(_e(f"{x['org']}, {x['location']}"), BASE))
                bullets(x["bullets"])

    for title, key in (("Achievements", "achievements"), ("Certifications", "certifications")):
        entries = _select(r[key], role)
        if entries:
            section(title)
            bullets(x["text"] for x in entries)
    return story


def render(role, path, data=None):
    data = data or load_resume_data()
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(path), pagesize=A4, leftMargin=14 * mm, rightMargin=14 * mm, topMargin=9 * mm, bottomMargin=9 * mm,
        title=f"{data['name']} - Resume ({role})", author=data["name"],
    )
    doc.build(build_story(role, data))
    return path


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("role", nargs="?", choices=ROLES)
    ap.add_argument("--all", action="store_true", help="build every role")
    ap.add_argument("-o", "--out", help="output file (single role only)")
    args = ap.parse_args(argv)
    if bool(args.role) == args.all:
        ap.error("give a role or --all")
    for role in ROLES if args.all else [args.role]:
        out = args.out if args.out and not args.all else OUT_DIR / f"Reshekumar_V_{role}.pdf"
        print(render(role, out))


if __name__ == "__main__":
    main()
