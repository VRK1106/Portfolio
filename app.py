import hashlib
import os
from functools import lru_cache
from pathlib import Path

from flask import Flask, Response, abort, render_template, url_for
from data import portfolio_data

app = Flask(__name__)

# Sections of the single page, in scroll order. The page is a dive with Tux: from the ice at the
# surface (software) down to the seabed (hardware). `depth` (metres) drives the depth gauge, and the
# shell mounts each section as a directory at `path`.
LAYERS = [
    {"id": "home", "n": 0, "name": "HOME", "path": "~", "zone": "The surface", "depth": 0},
    {"id": "work", "n": 1, "name": "WORK", "path": "/usr/projects", "zone": "Sunlight zone", "depth": 200},
    {"id": "stack", "n": 2, "name": "STACK", "path": "/kernel/modules", "zone": "Twilight zone", "depth": 1000},
    {"id": "about", "n": 3, "name": "ABOUT", "path": "/bios", "zone": "Midnight zone", "depth": 4000},
    {"id": "contact", "n": 4, "name": "CONTACT", "path": "/dev", "zone": "The abyss", "depth": 6000},
]


def skill_usage():
    """Map each skill name to the projects whose tech stack mentions it."""
    usage = {}
    for skills in portfolio_data["skills"].values():
        for skill in skills:
            name = skill["name"].lower()
            usage[skill["name"]] = [
                p for p in portfolio_data["projects"]
                # A design-stage project hasn't used anything yet, so it backs no skill.
                if p["status"] != "[IN PROGRESS]" and any(name in tech.lower() for tech in p["tech_stack"])
            ]
    return usage


def top_skills(count=6):
    """The skills used by the most projects, for the recruiter summary."""
    usage = skill_usage()
    return sorted(usage, key=lambda name: len(usage[name]), reverse=True)[:count]


@lru_cache(maxsize=None)
def _file_hash(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]


CV_FILE = "Reshekumar_V_CV.pdf"


@app.context_processor
def inject_globals():
    def asset(filename):
        # Content hash in the query string so long-lived cache headers stay safe after a deploy.
        version = _file_hash(os.path.join(app.static_folder, filename))
        return url_for("static", filename=filename, v=version)

    # The CV is dropped into static/ by hand; until it exists the buttons stay hidden instead of 404ing.
    has_cv = os.path.isfile(os.path.join(app.static_folder, CV_FILE))
    cv_url = url_for("static", filename=CV_FILE) if has_cv else None
    def has_shot(project):
        return os.path.isfile(os.path.join(app.static_folder, f"img/{project['id']}.webp"))

    def shot(project):
        # Screenshot for a project card: static/img/<id>.webp, or the placeholder until it's dropped in.
        return asset(f"img/{project['id']}.webp" if has_shot(project) else "img/placeholder.webp")

    def asset_exists(filename):
        return os.path.isfile(os.path.join(app.static_folder, filename))

    def modules():
        # Names the 3D code is imported by, each pointing at its hashed file: "3d/kit", "3d/rooms/campity", ...
        folder = Path(app.static_folder, "js")
        names = {f.relative_to(folder).as_posix() for f in (folder / "3d").rglob("*.js")}
        return {"three": asset("js/vendor/three.min.js")} | {n.removesuffix(".js"): asset(f"js/{n}") for n in sorted(names)}

    return {
        "data": portfolio_data, "layers": LAYERS, "asset": asset, "asset_exists": asset_exists, "modules": modules,
        "cv_url": cv_url, "shot": shot, "has_shot": has_shot,
    }


@app.route('/')
def home():
    return render_template('index.html', skill_usage=skill_usage(), top_skills=top_skills())


# Project ids that were renamed; the old URL forwards to the new one.
RENAMED_PROJECTS = {"optislot": "yardlogic"}


@app.route('/project/<project_id>/')
def project_details(project_id):
    if project_id in RENAMED_PROJECTS:
        return render_template('redirect.html', target=url_for('project_details', project_id=RENAMED_PROJECTS[project_id]))
    projects = portfolio_data['projects']
    index = next((i for i, p in enumerate(projects) if p['id'] == project_id), None)
    if index is None:
        abort(404)
    return render_template(
        'project_details.html',
        project=projects[index],
        index=index,
        pid=1000 + index * 24,
        prev_project=projects[index - 1],
        next_project=projects[(index + 1) % len(projects)],
    )


# The old site had one page per section; keep those links working by forwarding to the layer.
LEGACY_PAGES = {"about": "about", "skills": "stack", "projects": "work", "contact": "contact"}


@app.route('/<any(about, skills, projects, contact):page>/')
def legacy_page(page):
    return render_template('redirect.html', target=url_for('home') + '#' + LEGACY_PAGES[page])


@app.route('/404.html')
def not_found_page():
    return render_template('404.html')


@app.errorhandler(404)
def not_found(error):
    return render_template('404.html'), 404


@app.route('/sitemap.xml')
def sitemap():
    base = portfolio_data['site_url']
    urls = [base + '/'] + [f"{base}/project/{p['id']}/" for p in portfolio_data['projects']]
    xml = render_template('sitemap.xml', urls=urls)
    return Response(xml, mimetype='text/xml')


@app.route('/robots.txt')
def robots():
    body = f"User-agent: *\nAllow: /\nSitemap: {portfolio_data['site_url']}/sitemap.xml\n"
    return Response(body, mimetype='text/plain')


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080, debug=True)
