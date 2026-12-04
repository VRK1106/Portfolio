import json
import re
from html import unescape
from html.parser import HTMLParser
from pathlib import Path

import pytest

import freeze
from app import LEGACY_PAGES, app
from data import portfolio_data
from tests.conftest import leaks

PROJECT_IDS = [p["id"] for p in portfolio_data["projects"]]


@pytest.fixture(scope="module")
def client():
    return app.test_client()


@pytest.mark.parametrize("path", ["/", "/404.html", "/sitemap.xml", "/robots.txt"] + [f"/project/{i}/" for i in PROJECT_IDS])
def test_routes_ok(client, path):
    assert client.get(path).status_code == 200


@pytest.mark.parametrize("page,layer", LEGACY_PAGES.items())
def test_legacy_redirects(client, page, layer):
    body = client.get(f"/{page}/").get_data(as_text=True)
    assert f"#{layer}" in body


def test_404(client):
    assert client.get("/nope/").status_code == 404
    assert client.get("/project/nope/").status_code == 404


def test_sitemap_lists_all_projects(client):
    xml = client.get("/sitemap.xml").get_data(as_text=True)
    for pid in PROJECT_IDS:
        assert f"/project/{pid}/" in xml


def test_robots(client):
    body = client.get("/robots.txt").get_data(as_text=True)
    assert "User-agent: *" in body and "/sitemap.xml" in body


def _visible(html):
    """Page markup without the embedded site-data JSON, which lists every project."""
    return re.sub(r'<script type="application/json" id="site-data">.*?</script>', "", html, flags=re.S)


def test_project_status_rendering(client):
    live = _visible(client.get("/project/shellsense/").get_data(as_text=True))
    assert "<dd class=\"warn\">Live</dd>" in live
    for p in portfolio_data["projects"]:
        if p["status"] == "[LIVE]":
            continue
        page = _visible(client.get(f"/project/{p['id']}/").get_data(as_text=True))
        label = p["status"].strip("[]").title()
        assert f"<dd class=\"warn\">{label}</dd>" in page and "<dd class=\"warn\">Live</dd>" not in page


def test_renamed_project_forwards(client):
    body = client.get("/project/optislot/").get_data(as_text=True)
    assert "/project/yardlogic/" in body


def test_site_data_json_clean(client, private_values):
    html = client.get("/").get_data(as_text=True)
    raw = re.search(r'<script type="application/json" id="site-data">(.*?)</script>', html, re.S).group(1)
    payload = json.loads(raw)
    assert payload["data"]["projects"]
    assert not leaks(raw, private_values)


class _Refs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k in ("href", "src") and v:
                self.refs.append(v)


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    dest = tmp_path_factory.mktemp("build")
    old = app.config["FREEZER_DESTINATION"]
    app.config["FREEZER_DESTINATION"] = str(dest)
    try:
        freeze.freezer.freeze()
    finally:
        app.config["FREEZER_DESTINATION"] = old
    return dest


def test_build_files_exist(built):
    expected = ["index.html", "404.html", "sitemap.xml", "robots.txt"]
    expected += [f"project/{i}/index.html" for i in PROJECT_IDS]
    expected += [f"{p}/index.html" for p in LEGACY_PAGES]
    for rel in expected:
        assert (built / rel).is_file(), rel


def test_build_internal_refs_resolve(built):
    for page in built.rglob("*.html"):
        parser = _Refs()
        parser.feed(page.read_text(encoding="utf-8"))
        for ref in parser.refs:
            if re.match(r"^(https?:|mailto:|tel:|data:|#|//)", ref):
                continue
            target = ref.split("#")[0].split("?")[0]
            if not target:
                continue
            path = built / target.lstrip("/") if target.startswith("/") else page.parent / target
            if path.is_dir():
                path = path / "index.html"
            assert path.is_file(), f"{page.relative_to(built)} -> {ref}"


def test_build_has_no_private_values(built, private_values):
    for f in built.rglob("*"):
        if f.is_file() and f.suffix in {".html", ".js", ".css", ".xml", ".txt", ".json"}:
            assert not leaks(f.read_text(encoding="utf-8", errors="ignore"), private_values), f.name


def test_cv_buttons_only_when_file_exists(client, monkeypatch):
    import app as app_module
    monkeypatch.setattr(app_module, "CV_FILE", "style.css")
    html = client.get("/").get_data(as_text=True)
    assert "Download CV" in html and "Resume (PDF)" in html
    monkeypatch.setattr(app_module, "CV_FILE", "missing.pdf")
    html = client.get("/").get_data(as_text=True)
    assert "Download CV" not in html and "Resume (PDF)" not in html


def test_design_stage_projects_back_no_skill():
    from app import skill_usage
    unbuilt = {p["id"] for p in portfolio_data["projects"] if p["status"] == "[IN PROGRESS]"}
    assert not unbuilt & {p["id"] for used in skill_usage().values() for p in used}


def test_every_project_is_on_the_shelf(client):
    page = unescape(_visible(client.get("/").get_data(as_text=True)))
    assert "<details" not in page
    for p in portfolio_data["projects"]:
        assert page.count(f'id="stop-{p["id"]}"') == 1, p["id"]
        assert p["shelf"]["headline"] in page and f'/project/{p["id"]}/' in page, p["id"]


def test_project_without_shelf_data_joins_the_cluster(client, monkeypatch):
    projects = portfolio_data["projects"]
    bare = {k: v for k, v in projects[-1].items() if k != "shelf"} | {"id": "brand-new"}
    monkeypatch.setitem(portfolio_data, "projects", projects + [bare])
    response = client.get("/")
    assert response.status_code == 200
    page = _visible(response.get_data(as_text=True))
    assert page.index('class="stop stop-cluster"') < page.index('id="stop-brand-new"')


DEMOS = {
    "yardlogic": ("obj-gate", ["blob/86a3285/AIML_Assignment/app/agents/allocation.py"]),
    "reconcile-ai": ("obj-scale", ["blob/8b1a63a/src/guardrails.py"]),
    "placement-qa": ("obj-chest", ["blob/b39ecc4/src/scopes.py", "blob/b39ecc4/src/structured_query.py"]),
    "shellsense": ("obj-shell", ["blob/5919a08/src/shellsense/services/math_parser.py"]),
    "campity": ("obj-crates", ["blob/50f39d7/app.py"]),
}


@pytest.mark.parametrize("pid,art,links", [(k, *v) for k, v in DEMOS.items()])
def test_each_demo_has_art_and_is_pinned_to_its_source(client, pid, art, links):
    page = client.get("/").get_data(as_text=True)
    assert f'data-demo="{pid}"' in page and art in page
    repo = next(p["repo"] for p in portfolio_data["projects"] if p["id"] == pid)
    for link in links:
        assert f"{repo}/{link}" in page


@pytest.mark.parametrize("pid,art", [
    ("agent-pengu", "obj-helmet"), ("gdc-attendance", "obj-board"), ("campity", "obj-crates"),
    ("ai-learning-platform", "obj-buoy"), ("msme-underwriting", "obj-hull"),
])
def test_each_cluster_project_has_its_own_art(client, pid, art):
    page = _visible(client.get("/").get_data(as_text=True))
    card = page[page.index(f'id="stop-{pid}"'):]
    assert art in card[:card.index("<h3>")]


def test_cluster_panels_tell_roles_and_the_unbuilt_design(client):
    page = unescape(_visible(client.get("/").get_data(as_text=True)))
    projects = {p["id"]: p for p in portfolio_data["projects"]}
    for role, can in projects["gdc-attendance"]["shelf"]["roles"]:
        assert role in page and can in page
    assert projects["msme-underwriting"]["details"]["architecture"] in page


def test_campity_does_not_claim_a_queue_the_current_code_lacks(client):
    page = unescape(_visible(client.get("/project/campity/").get_data(as_text=True)))
    assert "first version" in page.lower() and "a priority queue puts" not in page


def test_secret_counter_placeholder_matches_the_secrets(client):
    core = Path("static/js/core.js").read_text(encoding="utf-8")
    block = core[core.index("const SECRETS = {"):core.index("function foundSecrets")]
    total = len(re.findall(r"^\s+\w+: \{ label:", block, re.M))
    assert total == 11
    assert f'<span id="secret-total">{total}</span>' in client.get("/").get_data(as_text=True)


def test_every_award_and_certificate_is_shown(client):
    page = unescape(_visible(client.get("/").get_data(as_text=True)))
    for a in portfolio_data["awards"]:
        assert a["detail"] in page, a["title"]
    for c in portfolio_data["certifications"]:
        assert c["course"] in page, c["title"]
