# The Iceberg: design and plan

Status: **all rooms, stages and sound built on branch `iceberg`, waiting for the owner to check them.** Nothing is
deployed until then. `seafloor` and `redesign` are untouched.

## Why

An ocean-dive portfolio is not unique: several exist. What was not found anywhere is a portfolio where
visitors operate machines that run the owner's real project rules. The iceberg gives that idea one
picture: the tip is what users see, the large part under the water is the backend.

## What the visitor meets

A colony of penguins runs this website, and is only just coping.

1. **Landing:** the colony on the tip. A DJ plays the site's music, a queue waits for the diving board, someone
   deploys on a Friday. Every penguin reacts; clicking the snow starts a snowball fight; Tux can be thrown.
2. **Scroll** pulls the camera back to show all nine rooms, then goes into each one. Clicking a room jumps there.
3. **Each room** is one project, run by its own staff. The card holds the demo; the buttons in the room press the
   same buttons. Projects with a case study have an X-ray slider that shows their real steps in place.
4. **Below the iceberg:** skills (waiters with crates), specimen, climbing wall (experience), museum (awards),
   fishing hole (certificates), post office (contact). The 404 page and the project pages have scenes too.
5. **Sound** is off until asked for: at the boot screen, by the DJ, with the note button or the M key.

## Approaches considered

| Approach | Trade-off |
| --- | --- |
| Free-roam world | Slow to reach content, weak on phones, a familiar style |
| 3D ocean dive | Not unique |
| **Sliced iceberg (chosen by the owner)** | Needs good art; one scene to load instead of many |

## How it is built

- `static/js/3d/`: every scene, as plain modules named in the import map in `base.html` (`modules()` in `app.py`).
  - `kit.js`, `penguin.js`, `props.js`: shapes, the penguin with its outfits and moods, buttons and furniture.
  - `host.js`: clicks, speech bubbles, tweens and the demo link, shared by everything that draws.
  - `stage.js`: a scene in a box on the page. All stages share one WebGL renderer. `main.js` starts them on approach.
  - `iceberg.js`: the home scene with its own renderer; `colony.js` and `tip.js` are the landing, `shore.js` is the
    same landing on phones; `room.js` and `rooms/<project id>.js` are the rooms, used here and on project pages.
- `static/js/fx.js` `initWork`: scroll position, current room, list toggle, dialog. No second scroll engine.
- `static/js/shelf-demos.js`: the rules stay here. Each demo announces its result as a `demo:<project id>` event and
  the room acts it out. No scene decides a result.
- `static/js/sound.js`: music and effects made with Web Audio; no audio files.
- `static/js/vendor/three.min.js`: Three.js 0.188.0 (MIT), cut down to the parts in use. This reverses the
  shelf plan's "no new libraries" rule, with the owner's approval. To rebuild it, see the file's header.
- All text is normal page text. Room contents stay in `profile/master_profile.json`.

## Fallback

A screen under 900 x 560 gets the list of nine projects, each room in a box of its own. Reduced motion, no WebGL 2,
no JavaScript or a failed load: the same list with drawings instead of rooms. "See all as a list" shows the same list on any screen.

## Slow devices

`scene3d` in `core.js` holds one level for the whole page; everything that draws asks it.

| Level | What it means | Who gets it |
| --- | --- | --- |
| `full` | Shadows, sharp edges | The default |
| `light` | No shadows, fewer pixels, calmer sea | 2 GB of memory or 2 cores; or under 34 frames a second |
| `flat` | Drawings and lists; no 3D file is downloaded | 3D drawn by the processor, data saver on; or under 18 frames a second in `light` |

`pace()` in `stage.js` measures by the clock, so a very slow machine is found out within seconds. A measured drop lasts
for the visit. The **3D** button at the top switches by hand, and that choice is remembered; with 3D asked for by
name, the page never goes below `light`.

## Adding a project

Add it to `profile/master_profile.json`, write its rules in `shelf-demos.js`, give it a room file and a place in
`PLACES` in `iceberg.js`. Until it has a room it still gets a card, and the camera shows the whole iceberg.

## Checks

`python -m pytest`; the scene in a real browser in both themes; keyboard only; list fallback; no console
errors; frame rate and download size noted.
