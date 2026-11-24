# Profile data

One source of truth for the site and the resume tool.

| File | Visibility | Used by |
| --- | --- | --- |
| `master_profile.json` → `site` | **Public.** Embedded as JSON in every page (`#site-data`) and rendered into the build. | `app.py`, templates, JS |
| `master_profile.json` → `resume` | Resume tool only. Never rendered on the site. | `data.load_resume_data()` |
| `private.json` | **Gitignored.** Real phone, CGPA, location. Copy `private.example.json` to create it. | resume tool only |

## Rules

- The site is universal: only the resume varies by role (`backend`, `ai-agent`, `devops`, `fullstack`).
- No dates, CGPA, phone number or location in `site`, or anywhere in `build/`.
- `status` is `[LIVE]` or `[IN DEVELOPMENT]`. Only ShellSense is live.
- A project without `repo` hides its GitHub link.
- `draft: true` on a resume entry means its bullets were written from site text and still need review.
- Every resume project id must match a site project id; each role needs at least one project and one skill group.

## Site fields

- `species`: the field-guide entry's "scientific name" (Aptenodytes is the emperor penguin's genus).
- `roles`: cycled after "I'm a" in the hero.
- `skill_blurbs`: one line under each skill group in the Stack section.
- `projects[].visual`: one of `palette`, `rag`, `voice`, `network`, `parking`, `agent`.
