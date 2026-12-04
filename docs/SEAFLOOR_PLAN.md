# The shelf walk: implementation plan

Status: **plan only. No phase starts without the owner's approval.**

Checkpoint: annotated tag `pre-seafloor` (commit `41c2972`). Work happens on branch `seafloor`.
`redesign` stays as the known-good site. Return to it with `git switch redesign`.
The tag and both branches exist only on this machine until they are pushed.

## 1. Goal and triage

A FinTech or backend recruiter should trust the work within 30 seconds. The walk earns its place only
if it shows *how each system behaves* faster than reading does. Decoration that does not do that is cut.

| Option | What it is | Cost | Risk |
| --- | --- | --- | --- |
| MVP | Walk for four big stops, simple SVG objects, demos only where the real rule is small | Medium | Art looks plain |
| Scalable | Scene engine, animated art for all nine, scripted demos everywhere | Large | Slow page, hard to maintain, claims drift from code |

**Recommendation: the MVP, built in three phases.** Move toward the larger version only if real
visitors try the demos.

## 2. The scene

The work section sits at 200 m, in the sunlight zone. The page's real seabed is the contact section
at 6,000 m. So this scene is **the continental shelf**, not the sea floor.

```
 far water    slow layer:    distant shapes
 middle       medium layer:  weeds, rocks
 front        Tux ->  [gate]----o----[scale]----[chest]----[shell]   [small cluster]
 minimap      o----o----o----o----o   (click to jump)
```

Each stop has three states:

1. **Far:** dim shape and name.
2. **Near:** lit, one headline fact, and a dot travelling through the project's parts.
3. **Open:** on click only: story, demo, links. Scrolling alone never traps the visitor.

Scroll length is capped at four big stops and one compact cluster for the rest.

## 3. All nine projects

| Project | Tier | Object | Visitor does | Rule copied from | Link |
| --- | --- | --- | --- | --- | --- |
| YardLogic | Big | Sunken parking gate, 12 slots | Sends a small, medium or large car | `AIML_Assignment/app/agents/allocation.py`, slots from `db_setup.sql` (commit `86a3285`) | GitHub |
| ReconcileAI | Big (promoted) | Balance scale | Drops a good, bad or duplicate invoice | `src/guardrails.py` (commit `8b1a63a`) | GitHub |
| Placement QA | Big | Locked chest | Picks a role key, then a preset question | `src/scopes.py`, `src/structured_query.py` | GitHub |
| ShellSense | Big | Giant shell with a keyboard bar | Types a sum such as `15% of 80` | A subset of `src/shellsense/services/math_parser.py` (commit `5919a08`) | GitHub |
| Agent Pengu | Small | Diving helmet | Opens the real terminal screenshot | No demo | "Source private" |
| GDC Attendance | Small | Roll-call board | Reads what each role can do | No demo | "Source private" |
| Campity | Small | Stacked crates | Adds an errand and watches the queue reorder | Priority queue in `app.py` at `50f39d7`, the first version; today's code lists newest first | GitHub |
| AI Learning Platform | Small | Signal buoy | Opens the card | No demo | GitHub |
| MSME Underwriting | Not built | Unfinished hull frame | Reads the design | **No scorer.** A slider that produced a score would imply a model that does not exist | None |

### Exact demo rules

- **ReconcileAI:** GSTIN must be 15 characters, match the guardrail regex and carry state code 01-38,
  97 or 99. Subtotal plus tax must equal the total within 0.05. The tax rate must be within 0.75
  percentage points of 0, 5, 12, 18 or 28. Same GSTIN and invoice number twice is a duplicate.
  Any violation is blocked and sent to a person. The demo covers this guardrail layer only.
- **YardLogic:** take a free slot of the exact size class first. Otherwise Small may use Medium or
  Large, and Medium may use Large. Large has no fallback. Slots A1-A4 small, B1-B4 medium, C1-C4 large.
- **Placement QA:** a student sees public documents and their own record only, and questions about
  other students, batch statistics or ranks are refused. A placement officer sees public and internal
  documents and all records. A developer has the placement reach plus administration. Preset questions
  only; the refusal rules are not re-implemented.
- **ShellSense:** a small recursive-descent parser for numbers, `+ - * / ( )` and `x% of y`.
  Never `eval` or `Function`. Anything else is refused, which is the point the case study makes. The real
  parser rewrites `x% of y`, checks an allowlist of syntax-tree nodes and also handles functions and
  words; the demo label must say it is a subset.

Every demo carries the label "Copies the rules in `<file>`. Sample data, runs in your browser."
Pin each source link to the commit listed, and re-check the rule if the repository moves on.

## 4. Technical spec

### Affected files

| File | Change |
| --- | --- |
| `profile/master_profile.json` | `reconcile-ai` gets `featured: true` and a `case`; small per-project `shelf` fields (tier, headline fact) |
| `templates/index.html` | Replace the specimen track and the "More from the dive" grid with one list of all nine |
| `templates/_shelf.html` (new) | SVG object per project id, with a generic fallback |
| `static/js/fx.js` | Extend `initWork` (pinning, fallback, focus scrolling, progress). No second scroll engine |
| `static/js/shelf-demos.js` (new) | The demos, loaded only when the section is near |
| `static/style.css` | Shelf layers, stop states, vertical layout |
| `templates/project_details.html` | Should need no change; the fourth case study reuses the layout |
| `static/js/core.js` | New secret in `SECRETS` (the total is counted from it) and its unlock; rewrite the Tux hint |
| `templates/base.html` | The placeholder `10` in the secrets counter becomes `11` |
| `static/js/scenes.js`, `static/js/shell.js` | Check only: frost and `canvas[data-visual]` also serve case pages; shell lists `/usr/projects` |
| `profile/README.md`, `tests/test_data.py`, `tests/test_site.py` | "First three" becomes four; replace the `vessel-` check |

### Data flow

`master_profile.json` -> `data.py` -> `app.py` -> `index.html` renders a plain list of nine projects
-> CSS and `initWork` turn the list into the walk on wide screens. The travelling dot reads its stops
from each project's existing `case.flow`. Demo input stays in the browser; nothing is sent anywhere.

### State

Only in memory: current stop and demo state. The one stored value is the existing secrets list: visiting
all four big stops unlocks one new secret, so the top-bar counter goes from 10 to 11. No second counter.

### Needs explicit approval before editing

The data shape change in `master_profile.json` (new `shelf` field). No deployment or infrastructure change.

### Breaking points and edge cases

- Without JavaScript, with reduced motion, below 900 px wide or 560 px tall: the plain vertical list.
- A visible "See all as a list" button, since recruiters in a hurry should not have to walk.
- Tux's "Wipe the ice, or press ← →" hint in `core.js` refers to the frosted cards this replaces.
- A project added later with no object gets the fallback and must not break the page.
- Left and right arrows move between stops only while focus is inside the section. They must not block
  page scrolling or the arrow-key easter egg. Case pages already use the arrows; leave them alone.
- Keyboard focus on an off-screen stop scrolls to it (`initWork` already does this).
- Window resize in the middle of the walk; a link that lands on `#work`; the old `/project/optislot/` URL.
- Demo input: empty, very long, or nonsense. Always answer with what to try instead.
- Light theme: check text contrast on the water, where it has failed before.
- The loading screen is not touched.

## 5. Phases

| Phase | Delivers | Done when |
| --- | --- | --- |
| 1 | Shelf scaffold, list fallback, ReconcileAI promoted with its case study, YardLogic gate and demo | Tests pass; owner has tried it and approves the look |
| 2 | ReconcileAI, Placement QA and ShellSense objects and demos | All four demos pass their rule checks |
| 3 | Small cluster, Campity queue, MSME frame, end-of-walk secret | All nine reachable by mouse, touch and keyboard |

The ReconcileAI "what broke" text must come from its history. Candidate: commit `8b1a63a`, "auto-hydrate
telemetry and OpenMetrics on cold boot and server restart". Read the diff before writing the text.

## 6. Checks for every phase

1. `python -m pytest`, then `python freeze.py`.
2. Every internal and external link resolves.
3. Demos work by keyboard and announce results through `aria-live`.
4. Parity: run the JavaScript rules and the Python originals on the same inputs (ReconcileAI's
   `data/invoices.json`; every size and occupancy case for allocation) and compare. No new dependencies.
5. Screenshots: dark, light and phone width.
6. Lighthouse in old-and-new pairs against `pre-seafloor`, because absolute scores on this machine
   swing too widely to compare. Layout shift must not rise. Phone performance was already below 90.
7. No new fonts or libraries. Commit on `seafloor`. No deploy without the owner's go-ahead.

## 7. Risks

- **Art is the weak link.** Four objects drawn in SVG can look childish. Phase 1 exists to judge one.
- **It could read as the old sideways cards in new paint.** The demos and the travelling dot are what
  make it different; if they are cut, keep the current page.
- **Demos can drift from the real code.** Pinned commits and parity checks limit this.
