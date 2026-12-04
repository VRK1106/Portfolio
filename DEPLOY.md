# Deploying Portfolio to Firebase Hosting

The site is built into static files in `build/` by `freeze.py`, and Firebase Hosting serves that folder
(see `firebase.json`). `build/` is generated, so it is not committed to git.

## Prerequisites
- Python 3.10+ with `pip install -r requirements.txt`
- Node.js with the Firebase CLI: `npm install -g firebase-tools`

## Deploy

1. **Log in** (once, or when the session expires):
    ```powershell
    firebase login
    ```

2. **Build the static site:**
    ```powershell
    python freeze.py
    ```

3. **Deploy:**
    ```powershell
    firebase deploy --only hosting
    ```

## Updating content
1. Edit `profile/master_profile.json` (projects, skills, profile, contact) or the templates/styles.
   Drop the CV at `static/Reshekumar_V_CV.pdf` (CV buttons stay hidden until it exists; it is gitignored because this repo is public, so deploy from a machine that has the file) and screenshots at `static/img/<project-id>.webp`.
   Run `python tools/todo_report.py` and clear every open item first.
2. Preview locally with `python app.py` (http://localhost:8080).
3. Run steps 2–3 above.

## Notes
- Static asset URLs carry a content hash (`style.css?v=…`), so visitors get new CSS/JS right after a deploy.
- The old section URLs (`/about/`, `/skills/`, `/projects/`, `/contact/`) are generated as small pages that forward to the matching section of the one-page site, so existing links keep working.
- Firebase keeps a release history: Console → Hosting → release history lets you roll back a deploy.
