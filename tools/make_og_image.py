"""Render static/img/og-image.png (the link-preview card) from data.py.

Run after changing the name or tagline:  python tools/make_og_image.py
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from data import portfolio_data  # noqa: E402

W, H = 1200, 630
LAYERS = [("SHELL", "#39ff88"), ("USERSPACE", "#58c4ff"), ("SERVICES", "#ffb547"),
          ("KERNEL", "#c792ff"), ("FIRMWARE", "#8fa4ff"), ("HARDWARE", "#e8a35c")]


def font(size, bold=False):
    names = (["consolab.ttf", "DejaVuSansMono-Bold.ttf"] if bold else ["consola.ttf", "DejaVuSansMono.ttf"])
    for name in names:
        for folder in ("C:/Windows/Fonts", "/usr/share/fonts/truetype/dejavu", ""):
            try:
                return ImageFont.truetype(os.path.join(folder, name), size)
            except OSError:
                continue
    return ImageFont.load_default()


img = Image.new("RGB", (W, H), "#05070a")
d = ImageDraw.Draw(img)

for x in range(0, W, 32):
    d.line([(x, 0), (x, H)], fill="#0a1410")
for y in range(0, H, 32):
    d.line([(0, y), (W, y)], fill="#0a1410")

d.text((70, 70), f"{portfolio_data['handle']}@portfolio:~$ whoami", font=font(30), fill="#39ff88")
d.text((70, 140), portfolio_data["name"], font=font(96, bold=True), fill="#e6edf3")
d.text((70, 270), portfolio_data["tagline"].replace("|", "·"), font=font(30), fill="#8b98a8")
d.text((70, 330), portfolio_data["motto"], font=font(26), fill="#566273")

y = 420
for i, (name, color) in enumerate(LAYERS):
    x = 70 + i * 178
    d.rounded_rectangle([x, y, x + 160, y + 120], radius=14, outline=color, width=3, fill="#0d121a")
    d.text((x + 16, y + 18), f"L{i}", font=font(22), fill=color)
    d.text((x + 16, y + 74), name, font=font(20, bold=True), fill=color)

out = os.path.join(ROOT, "static", "img", "og-image.png")
img.save(out, optimize=True)
print("wrote", out)
