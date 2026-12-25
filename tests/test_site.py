import json
import re
import shutil
import subprocess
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


def test_project_without_shelf_data_still_gets_a_stop(client, monkeypatch):
    projects = portfolio_data["projects"]
    bare = {k: v for k, v in projects[-1].items() if k != "shelf"} | {"id": "brand-new"}
    monkeypatch.setitem(portfolio_data, "projects", projects + [bare])
    response = client.get("/")
    assert response.status_code == 200
    page = response.get_data(as_text=True)
    assert 'id="stop-brand-new"' in page and "room:brand-new" not in page


SOURCES = {
    "yardlogic": ["blob/86a3285/AIML_Assignment/app/agents/allocation.py"],
    "reconcile-ai": ["blob/8b1a63a/src/guardrails.py"],
    "placement-qa": ["blob/b39ecc4/src/scopes.py", "blob/b39ecc4/src/structured_query.py"],
    "shellsense": [f"blob/5919a08/src/shellsense/services/{f}.py" for f in ("math_parser", "conversion_parser", "timer_service")],
    "campity": ["blob/50f39d7/app.py"],
    "ai-learning-platform": ["blob/8f1e1da/templates/exams.html"],
}


@pytest.mark.parametrize("pid", PROJECT_IDS)
def test_every_project_has_a_demo_and_a_room(client, pid):
    """On the iceberg and on its own page. The rules live in shelf-demos.js; the room only acts them out."""
    assert Path(f"static/js/3d/rooms/{pid}.js").exists()
    script = Path("static/js/shelf-demos.js").read_text(encoding="utf-8")
    assert re.search(rf"[\s']{re.escape(pid)}'?: mount", script), pid
    home, own = (client.get(path).get_data(as_text=True) for path in ("/", f"/project/{pid}/"))
    for page in (home, own):
        assert page.count(f'data-demo="{pid}"') == 1 and f'data-stage="room:{pid}"' in page


@pytest.mark.parametrize("pid,links", SOURCES.items())
def test_each_demo_is_pinned_to_its_source(client, pid, links):
    page = client.get("/").get_data(as_text=True)
    repo = next(p["repo"] for p in portfolio_data["projects"] if p["id"] == pid)
    for link in links:
        assert f"{repo}/{link}" in page


def test_every_demo_button_a_room_presses_exists():
    script = Path("static/js/shelf-demos.js").read_text(encoding="utf-8")
    for path in Path("static/js/3d/rooms").glob("*.js"):
        for action in re.findall(r"action: '([\w-]+)'", path.read_text(encoding="utf-8")):
            assert re.search(rf"['\"`]{re.escape(action)}['\"`]|\b{re.escape(action)}:", script), (path.name, action)


def test_panels_tell_roles_and_the_unbuilt_design(client):
    page = unescape(_visible(client.get("/").get_data(as_text=True)))
    projects = {p["id"]: p for p in portfolio_data["projects"]}
    for role, can in projects["gdc-attendance"]["shelf"]["roles"]:
        assert role in page and can in page
    assert projects["msme-underwriting"]["details"]["architecture"] in page


@pytest.mark.parametrize("project", portfolio_data["projects"], ids=PROJECT_IDS)
def test_project_page_shows_the_hook_and_the_uses_in_numbered_order(client, project):
    page = unescape(_visible(client.get(f"/project/{project['id']}/").get_data(as_text=True)))
    pitch = project["pitch"]
    for text in (pitch["hook"], pitch["need"], *(t for use in pitch["uses"] for t in use.values())):
        assert text in page, text
    assert re.findall(r'<h2><span class="mono dim">(\d\d)</span>', page) == ["01", "02", "03", "04", "05"]


def test_campity_does_not_claim_a_queue_the_current_code_lacks(client):
    page = unescape(_visible(client.get("/project/campity/").get_data(as_text=True)))
    assert "first version" in page.lower() and "a priority queue puts" not in page


def test_secret_counter_placeholder_matches_the_secrets(client):
    core = Path("static/js/core.js").read_text(encoding="utf-8")
    block = core[core.index("const SECRETS = {"):core.index("function foundSecrets")]
    total = len(re.findall(r"^\s+\w+: \{ label:", block, re.M))
    assert total == 13
    assert f'<span id="secret-total">{total}</span>' in client.get("/").get_data(as_text=True)


def test_every_award_and_certificate_is_shown(client):
    page = unescape(_visible(client.get("/").get_data(as_text=True)))
    for a in portfolio_data["awards"]:
        assert a["detail"] in page, a["title"]
    for c in portfolio_data["certifications"]:
        assert c["course"] in page, c["title"]


def test_iceberg_sits_behind_the_hero_and_the_projects(client):
    page = _visible(client.get("/").get_data(as_text=True))
    berg, home, work, stack = (page.index(m) for m in ('id="berg"', 'id="home"', 'id="work"', 'id="stack"'))
    assert berg < home < work < stack
    # Every project has a place in the ice, or the camera would have nowhere to go.
    scene = Path("static/js/3d/iceberg.js").read_text(encoding="utf-8")
    places = re.search(r"const PLACES = \{(.*?)\};", scene, re.S).group(1)
    assert set(re.findall(r"'([\w-]+)':", places)) == set(PROJECT_IDS)


def test_xray_steps_match_the_case_studies():
    """The X-ray pins one label per step of the project's flow."""
    for p in portfolio_data["projects"]:
        steps = re.search(r"steps: \[(\[.*?\])\],?\s*\n", Path(f"static/js/3d/rooms/{p['id']}.js").read_text(encoding="utf-8"), re.S)
        flow = p.get("case", {}).get("flow", [])
        assert (steps.group(1).count("[") if steps else 0) == len(flow), p["id"]


def _exports(path):
    text = path.read_text(encoding="utf-8")
    names = set(re.findall(r"^export (?:async )?(?:const|let|function|class) (\w+)", text, re.M))
    for group in re.findall(r"export\s*\{(.*?)\}", text, re.S):
        names |= {part.split(" as ")[-1].strip() for part in group.split(",") if part.strip()}
    return names


def test_every_3d_import_resolves(client):
    """There is no build step to catch a wrong name, and one would stop a whole scene."""
    root = Path("static/js/3d")
    three = _exports(Path("static/js/vendor/three.min.js"))
    kit = _exports(root / "kit.js") | (three if "export * from 'three'" in (root / "kit.js").read_text(encoding="utf-8") else set())
    imports = re.search(r'type="importmap">(.*?)</script>', client.get("/").get_data(as_text=True)).group(1)
    for path in root.rglob("*.js"):
        for names, source in re.findall(r"^import \{(.*?)\} from '(.*?)';", path.read_text(encoding="utf-8"), re.S | re.M):
            assert f'"{source}"' in imports, (path.name, source)
            known = three if source == "three" else kit if source == "3d/kit" else _exports(root.parent / f"{source}.js")
            wanted = {n.split(" as ")[0].strip() for n in names.split(",") if n.strip()}
            assert wanted <= known, (path.name, source, wanted - known)


def test_speech_bubbles_can_wrap_on_the_iceberg():
    """Bubbles share the label layer. A rule for every span in it once kept them on one line, wider than the bubble."""
    css = Path("static/style.css").read_text(encoding="utf-8")
    assert not re.search(r"\.berg-labels\s+(span|\*)", css)


def test_one_place_decides_how_much_3d_a_device_gets(client):
    """core.js decides; a scene that probed for WebGL itself would ignore the visitor's choice and slow devices."""
    for path in ("/", "/project/campity/"):
        assert re.search(r'<button[^>]*id="scene-toggle"[^>]*\bhidden>', client.get(path).get_data(as_text=True))
    for name in ("fx.js", "3d/main.js"):
        script = Path("static/js", name).read_text(encoding="utf-8")
        assert "scene3d.flat" in script and "webgl2" not in script, name
    for name in ("3d/stage.js", "3d/iceberg.js"):
        assert "pace(now)" in Path("static/js", name).read_text(encoding="utf-8"), name


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node.js")
@pytest.mark.parametrize("script", ["fishing.mjs", "shellsense.mjs", "shellsense_room.mjs"])
def test_scripts_run_in_node(script):
    run = subprocess.run(["node", f"tests/js/{script}"], capture_output=True, text=True, encoding="utf-8", timeout=60)
    assert run.returncode == 0, run.stderr
