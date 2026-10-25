import hashlib
import os
from functools import lru_cache

from flask import Flask, Response, abort, render_template, url_for
from data import portfolio_data

app = Flask(__name__)

# Each section of the single page is one layer of the stack, top (software) to bottom (hardware).
LAYERS = [
    {"id": "shell", "n": 0, "name": "SHELL", "path": "~"},
    {"id": "userspace", "n": 1, "name": "USERSPACE", "path": "/usr/projects"},
    {"id": "services", "n": 2, "name": "SERVICES", "path": "/srv"},
    {"id": "kernel", "n": 3, "name": "KERNEL", "path": "/kernel/modules"},
    {"id": "bios", "n": 4, "name": "FIRMWARE", "path": "/bios"},
    {"id": "hardware", "n": 5, "name": "HARDWARE", "path": "/dev"},
]


def skill_usage():
    """Map each skill name to the projects whose tech stack mentions it."""
    usage = {}
    for skills in portfolio_data["skills"].values():
        for skill in skills:
            name = skill["name"].lower()
            usage[skill["name"]] = [
                p for p in portfolio_data["projects"]
                if any(name in tech.lower() for tech in p["tech_stack"])
            ]
    return usage


@lru_cache(maxsize=None)
def _file_hash(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]


@app.context_processor
def inject_globals():
    def asset(filename):
        # Content hash in the query string so long-lived cache headers stay safe after a deploy.
        version = _file_hash(os.path.join(app.static_folder, filename))
        return url_for("static", filename=filename, v=version)

    return {"data": portfolio_data, "layers": LAYERS, "asset": asset}


@app.route('/')
def home():
    return render_template('index.html', skill_usage=skill_usage())


@app.route('/project/<project_id>/')
def project_details(project_id):
    projects = portfolio_data['projects']
    index = next((i for i, p in enumerate(projects) if p['id'] == project_id), None)
    if index is None:
        abort(404)
    return render_template(
        'project_details.html',
        project=projects[index],
        pid=1000 + index * 24,
        prev_project=projects[index - 1],
        next_project=projects[(index + 1) % len(projects)],
    )


# The old site had one page per section; keep those links working by forwarding to the layer.
LEGACY_PAGES = {"about": "bios", "skills": "kernel", "projects": "userspace", "contact": "hardware"}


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
