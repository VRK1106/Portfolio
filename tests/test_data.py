import json

from data import PROFILE_DIR, ROLES, load_resume_data, portfolio_data
from tests.conftest import leaks

PROJECTS = portfolio_data["projects"]
REQUIRED = ["id", "visual", "name", "type", "status", "mission", "tech_stack", "description", "details"]
STATUSES = {"[LIVE]", "[IN DEVELOPMENT]"}
VISUALS = {"palette", "rag", "voice", "network", "parking", "agent"}
RESUME = load_resume_data()["resume"]


def test_project_required_fields():
    for p in PROJECTS:
        for field in REQUIRED:
            assert p.get(field), f"{p.get('id')} missing {field}"


def test_unique_ids():
    ids = [p["id"] for p in PROJECTS]
    assert len(ids) == len(set(ids))


def test_statuses_and_only_shellsense_live():
    assert {p["status"] for p in PROJECTS} <= STATUSES
    assert [p["id"] for p in PROJECTS if p["status"] == "[LIVE]"] == ["shellsense"]


def test_repo_is_none_or_github():
    for p in PROJECTS:
        repo = p.get("repo")
        assert repo is None or repo.startswith("https://github.com/"), p["id"]


def test_visuals():
    assert {p["visual"] for p in PROJECTS} <= VISUALS


def test_skill_levels():
    for group in portfolio_data["skills"].values():
        for skill in group:
            assert 0 <= skill["level"] <= 100, skill


def test_resume_project_ids_exist():
    assert set(RESUME["projects"]) <= {p["id"] for p in PROJECTS}


def test_roles_valid_everywhere():
    entries = list(RESUME["projects"].values()) + RESUME["skills"] + RESUME["experience"]
    for entry in entries:
        assert entry["roles"] and set(entry["roles"]) <= set(ROLES), entry


def test_each_role_has_project_and_skill_group():
    for role in ROLES:
        assert any(role in p["roles"] for p in RESUME["projects"].values()), role
        assert any(role in g["roles"] for g in RESUME["skills"]), role


def test_public_data_has_no_private_values(private_values):
    text = json.dumps(portfolio_data)
    assert not leaks(text, private_values)


def test_private_example_keys():
    example = json.loads((PROFILE_DIR / "private.example.json").read_text(encoding="utf-8"))
    assert set(example) == {"phone", "cgpa", "location"}
    assert not any(example.values())
