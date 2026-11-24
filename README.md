# 🐧 Reshekumar V — Dive with Tux

> "Bridging high-level logic with low-level performance."

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg) ![System Status](https://img.shields.io/badge/system-online-brightgreen) ![Shell](https://img.shields.io/badge/shell-bash-4EAA25) ![Platform](https://img.shields.io/badge/platform-linux%20%7C%20web-blue)

## 🌊 Overview

The portfolio is a dive with Tux, from the ice at the surface (software) down to the seabed
(hardware). The whole page is an ocean that gets darker as you scroll, and Tux comes along as your guide.

| Depth | Section | Shell path | What's there |
|---|---|---|---|
| 0 m | Home | `~` | Tux on an ice floe under the aurora, and a field-guide entry: the tl;dr for recruiters |
| −200 m | Work | `/usr/projects` | Projects as specimens frozen in ice, each running a live simulation; wipe the frost off |
| −1,000 m | Stack | `/kernel/modules` | Skills as pressure gauges, one zone per layer of the stack |
| −4,000 m | About | `/bios` | A crew badge on a lanyard you can grab and swing, and a dive logbook |
| −6,000 m | Contact | `/dev` | The seabed is a circuit board; send a message in a bottle up to the surface |

Each project has a specimen file (`/project/<id>/`): overview, anatomy, what it does, and its known
predators (the hard part). ← → flip between them.

## 🐧 Tux, the protagonist

* Stands on the ice floe in the hero, then **dives in** as you scroll (with a splash) and swims alongside you.
* Wears an outfit for each zone: scarf on the ice, diving mask, hard hat (with a lamp), reading glasses, radio headset.
* **Drag him and let go** to throw him: he bounces off the edges, gets dizzy, and swims back.
* **Fish swim past**; click one and Tux chases it down and eats it.
* Waves when you come close, his eyes follow your pointer, and he falls asleep if you leave him alone.
* Narrates each zone, and gives hints when poked.

## 🚀 More features

* **Name that reacts:** the letters are springs; the pointer pushes them aside and a click scatters them. They
  always settle back (only transforms move, so the line never reflows).
* **Depth gauge navigation:** no top bar. A depth gauge on the right edge shows how deep you are, with a mini
  Tux sliding down it; on phones a pod at the bottom opens the dive map.
* **Every action answers:** bubbles under the water and snow above it on every click, a bubble trail behind a
  fast pointer, magnetic buttons with ripples, headings that rise word by word, letters that light up as you
  read, and page-to-page morphs (View Transitions).
* **Polar night and polar day:** dark and light themes; the switch spreads from the button.
* **A real shell:** press <kbd>`</kbd> / <kbd>Ctrl</kbd>+<kbd>K</kbd>. `cd /usr/projects` scrolls to Work,
  `cat campity.md` prints a project, `tuxsay hi` makes Tux talk, `feed` throws him a fish, `tux` calls him over.
* **Secrets:** 10 hidden things (counted by the 🐟 chip). <kbd>j</kbd> / <kbd>k</kbd> hop between zones.
* **Fast and accessible:** a short skippable boot on the first visit only, `prefers-reduced-motion` support,
  all content in the HTML, canvases pause off-screen, no frameworks.
* **SEO-ready:** meta and Open Graph tags, a preview image, JSON-LD, `sitemap.xml`, `robots.txt`, and a themed 404.

## 🛠️ Tech Stack

* **Content:** `data.py` (one place for everything shown on the site and in the shell)
* **Templates:** Flask + Jinja, frozen to static HTML with Frozen-Flask
* **Frontend:** vanilla JS — `core.js` (theme, boot, scrolling, depth gauge, navigation), `fx.js` (motion and
  interaction), `scenes.js` (the ocean, frost and project canvases), `tux.js` (Tux), `shell.js` (the shell) —
  hand-written CSS, inline SVG (Tux lives in `templates/_tux.html`)
* **Typography:** Bricolage Grotesque + Instrument Serif + JetBrains Mono
* **Hosting:** Firebase Hosting

## ⚡ Quick Start

```bash
git clone https://github.com/VRK1106/Portfolio.git
cd Portfolio
pip install -r requirements.txt

python app.py        # live dev server on http://localhost:8080
python freeze.py     # build the static site into build/
```

Edit `data.py` to change any content. After changing the name or tagline, regenerate the link-preview image with
`pip install -r requirements-dev.txt && python tools/make_og_image.py`.

See [DEPLOY.md](DEPLOY.md) for publishing.
