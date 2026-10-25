# 👨‍💻 Descend the Stack — terminal portfolio

> "Bridging high-level logic with low-level performance."

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg) ![System Status](https://img.shields.io/badge/system-online-brightgreen) ![Shell](https://img.shields.io/badge/shell-bash-4EAA25) ![Platform](https://img.shields.io/badge/platform-linux%20%7C%20web-blue)

## 🖥️ System Overview

My portfolio is a computer you scroll through, top to bottom — from the shell down to the silicon.
Each section is a layer of the stack:

| Layer | Path | What's there |
|---|---|---|
| 0 · Shell | `~` | Intro, plus an isometric map of the whole stack |
| 1 · Userspace | `/usr/projects` | Projects as running processes |
| 2 · Services | `/srv` | How each project is built, as `systemctl status` units with an animated stack pipeline |
| 3 · Kernel | `/kernel/modules` | Skills as `lsmod`, linked to the projects that use them |
| 4 · Firmware | `/bios` | About me, as a BIOS setup screen |
| 5 · Hardware | `/dev` | Contact ports over an interactive circuit board |

## 🚀 Key Features

* **Two ways to explore:** scroll the page, or press <kbd>`</kbd> / <kbd>Ctrl</kbd>+<kbd>K</kbd> for a real shell. The page is mounted as a virtual filesystem, so `cd /srv` scrolls to Services and `cat campity.md` prints the project.
* **A shell that helps:** `help`, tab completion, ↑/↓ history, and "did you mean" suggestions.
* **Secrets:** hidden commands and easter eggs, tracked by the `secrets x/8` counter. Tux drops hints.
* **The descent:** a glowing current runs down the layer navigation as you scroll, and each layer's background is a live scene of what it is: drifting commands, process waveforms, a service mesh, a hex dump of the project data, a blueprint scan, and a circuit board that reacts to the pointer.
* **Feedback on every action:** cards tilt and light up under the pointer, buttons pull toward the cursor and ripple on click, headings decode into place, and the 3D stack follows the pointer and spreads apart as you descend. Press <kbd>j</kbd> / <kbd>k</kbd> to hop between layers.
* **Man pages per project** (`/project/<id>/`) with prev/next navigation (← → keys).
* **Fast and accessible:** a ~1s skippable boot on the first visit only, `prefers-reduced-motion` support, all content in the HTML, no frameworks.
* **SEO-ready:** meta and Open Graph tags, a preview image, JSON-LD, `sitemap.xml`, `robots.txt`, and a themed 404.

## 🛠️ Tech Stack

* **Content:** `data.py` (one place for everything shown on the site and in the shell)
* **Templates:** Flask + Jinja, frozen to static HTML with Frozen-Flask
* **Frontend:** vanilla JS (`static/js/core.js`, `static/js/shell.js`), hand-written CSS, inline SVG icons
* **Typography:** Fira Code + Space Grotesk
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
