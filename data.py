"""Loads the profile data. See profile/README.md for what lives where."""
import json
from pathlib import Path

PROFILE_DIR = Path(__file__).parent / "profile"
ROLES = ("backend", "ai-agent", "devops", "fullstack")

with open(PROFILE_DIR / "master_profile.json", encoding="utf-8") as f:
    master = json.load(f)

# Public: embedded as JSON in every page, so nothing private may ever go in here.
portfolio_data = master["site"]


def load_resume_data():
    """Everything the resume tool needs: the resume section plus the private details."""
    private_path = PROFILE_DIR / "private.json"
    private = {}
    if private_path.exists():
        with open(private_path, encoding="utf-8") as f:
            private = json.load(f)
    return {
        "name": portfolio_data["name"],
        "contact": portfolio_data["contact"],
        "resume": master["resume"],
        "private": private,
    }
