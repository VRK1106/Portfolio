import re

import pytest
from pypdf import PdfReader

from data import ROLES, load_resume_data, portfolio_data
from tools.make_resume import build_story, render

DATA = load_resume_data()


def _text(path):
    reader = PdfReader(path)
    return reader, "\n".join(p.extract_text() for p in reader.pages)


@pytest.mark.parametrize("role", ROLES)
def test_resume_renders_one_page(role, tmp_path):
    reader, text = _text(render(role, tmp_path / f"{role}.pdf", DATA))
    assert len(reader.pages) == 1
    assert portfolio_data["name"] in text
    for heading in ("SUMMARY", "EDUCATION", "SKILLS", "PROJECTS"):
        assert heading in text


@pytest.mark.parametrize("role", ROLES)
def test_resume_only_includes_role_projects(role, tmp_path):
    _, text = _text(render(role, tmp_path / "r.pdf", DATA))
    names = {p["id"]: p["name"] for p in portfolio_data["projects"]}
    for pid, pr in DATA["resume"]["projects"].items():
        assert (names[pid] in text) == (role in pr["roles"]), (role, pid)


def test_resume_includes_private_details(tmp_path):
    _, text = _text(render("backend", tmp_path / "r.pdf", DATA))
    digits = re.sub(r"\D", "", text)
    assert re.sub(r"\D", "", DATA["private"]["phone"]) in digits
    assert f"CGPA {DATA['private']['cgpa']}" in text


def test_resume_without_private_omits_it():
    story = build_story("backend", {**DATA, "private": {}})
    text = " ".join(getattr(f, "text", "") for f in story)
    assert "CGPA" not in text


def test_unknown_role_rejected():
    with pytest.raises(ValueError):
        build_story("nope", DATA)
