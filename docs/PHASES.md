# Penguin portfolio: phase log

Updated at the end of every phase. "Penguin portfolio" = the `redesign` branch site (Flask + Jinja, Frozen-Flask to Firebase).

| Phase | Status | Visible change | Commit |
| --- | --- | --- | --- |
| 1. Profile data + tests | Done | One line of copy ("Anything still in development is kept on ice.") | `a94b73a` |
| 2. Resume generator | Done | None on the site; new CLI that outputs role-tailored PDFs | this commit |
| 3. Site enhancements | Done, placeholders open | Hero headline + CV + proof strip, featured work + case studies, YardLogic, MSME card, stack tags, About timeline/awards/certs, visible boot Skip | see git log |
| 4. GitHub sync | Planned | | |
| 5. Polish | Planned | | |

## Phase 1: profile data + tests

- `profile/master_profile.json`: single source of truth. `site` is public (embedded in every page); `resume` is for the resume tool only, each entry tagged with roles (`backend`, `ai-agent`, `devops`, `fullstack`).
- `profile/private.json` (gitignored): phone, CGPA, location. `profile/private.example.json` shows the shape.
- `data.py` is now a loader: `portfolio_data`, `ROLES`, `load_resume_data()`.
- `profile/README.md` documents the rules (universal site; no dates/CGPA/phone/location; statuses `[LIVE]`/`[IN DEVELOPMENT]`; missing `repo` hides the GitHub link; `draft: true` needs review).
- 33 pytest tests: data validity, every route, redirects, sitemap, `#site-data` JSON, and a frozen build into a temp folder that must contain no private values.

## Phase 2: resume generator

- `tools/make_resume.py`: `python tools/make_resume.py <role>` or `--all`; writes one-page A4 PDFs to `resume_out/` (gitignored, like all `*.pdf`).
- Each resume includes only the skills, projects, experience, leadership, achievements and certifications tagged for that role. Phone, CGPA and location are added from `private.json`; without it they are simply omitted.
- Built with reportlab (ATS-friendly text, no images). The `ai-agent` role has no experience entry because no experience is tagged for it in the profile.
- `tests/test_resume.py` (11 tests): one page per role, role filtering, private details present only when `private.json` supplies them.
- Dev deps added: `reportlab`, `pypdf`.
- The site, `app.py`, templates and `build/` are untouched.
