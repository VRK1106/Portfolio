# Profile data

One source of truth for the site and the resume tool.

| File | Visibility | Used by |
| --- | --- | --- |
| `master_profile.json` → `site` | **Public.** Embedded as JSON in every page (`#site-data`) and rendered into the build. | `app.py`, templates, JS |
| `master_profile.json` → `resume` | Resume tool only. Never rendered on the site. | `data.load_resume_data()` |
| `private.json` | **Gitignored.** Real phone, CGPA, location. Copy `private.example.json` to create it. | resume tool only |

## Rules

- The site is universal: only the resume varies by role (`backend`, `ai-agent`, `devops`, `fullstack`).
- No CGPA, phone number or location in `site`, or anywhere in `build/`. (Timeline dates are fine; they are the point of the timeline.)
- `status` is `[LIVE]` or `[IN DEVELOPMENT]`. Only ShellSense is live.
- A project without `repo` hides its GitHub link.
- `draft: true` on a resume entry means its bullets were written from site text and still need review.
- Every resume project id must match a site project id; each role needs at least one project and one skill group.

## Site fields

- `species`: the field-guide entry's "scientific name" (Aptenodytes is the emperor penguin's genus).
- `headline`: the hero line under the name. `proof`: the pills under it.
- `timeline`, `awards`, `certifications`: the About extras.
- `projects[].featured`: the first four are the big shelf stops, each with a case study (`case`). The rest sit in the cluster at the end of the walk. Every project has a one-line `metric`; `badge`, `demo` are optional.
- `projects[].pitch`: why anyone would want it, on the project's own page. `hook` is one line under the title, `need` says who it is for, and `uses` holds three situations (`when`, `before` without it, `after` with it). Only what the project really does; for an unbuilt one, "would".
- `projects[].shelf`: `tier` (`big`, `small` or `unbuilt`; `big` matches `featured`) and a short `headline` shown on the shelf. Shelf art is picked by id in `templates/_shelf.html`; unknown ids get a crate.
- Anything that starts with `TODO:` is a placeholder. `python tools/todo_report.py` lists them; clear them all before deploying.
- `skill_blurbs`: one line under each skill group in the Stack section.
- `projects[].visual`: one of `palette`, `rag`, `voice`, `network`, `parking`, `agent`.
