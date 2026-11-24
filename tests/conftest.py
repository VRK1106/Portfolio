import json
import re

import pytest

from data import PROFILE_DIR


@pytest.fixture(scope="session")
def private_values():
    """Strings that must never appear in the public site or build. Empty if private.json is absent."""
    path = PROFILE_DIR / "private.json"
    if not path.exists():
        return {}
    private = json.loads(path.read_text(encoding="utf-8"))
    values = {}
    if private.get("phone"):
        values["phone"] = re.sub(r"\D", "", private["phone"])
    if private.get("location"):
        values["location"] = private["location"]
    return values


def leaks(text, private_values):
    """Names of private values found in text (phone is matched by its digits, CGPA by label)."""
    found = []
    digits = re.sub(r"\D", "", text)
    for key, value in private_values.items():
        if (key == "phone" and value in digits) or (key != "phone" and value in text):
            found.append(key)
    if re.search(r"cgpa", text, re.I):
        found.append("cgpa label")
    return found
