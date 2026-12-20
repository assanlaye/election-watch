"""Add tooltip-style callouts to selected manual screenshots."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"c:\Users\Ms-Electronics\Desktop\election-watch\docs\05-user-manuals")
ACCENT = (30, 58, 95, 255)
MUTED = (70, 70, 70, 255)
WHITE = (255, 255, 255, 255)

try:
    FONT = ImageFont.truetype("arial.ttf", 18)
    FONT_B = ImageFont.truetype("arialbd.ttf", 18)
    FONT_SM = ImageFont.truetype("arial.ttf", 15)
    FONT_SM_B = ImageFont.truetype("arialbd.ttf", 15)
except OSError:
    FONT = FONT_B = FONT_SM = FONT_SM_B = ImageFont.load_default()


def load_font_pair(size: int):
    try:
        return ImageFont.truetype("arial.ttf", size), ImageFont.truetype("arialbd.ttf", size)
    except OSError:
        return FONT, FONT_B


def annotate_side(
    src_name: str,
    out_name: str,
    hotspots: list[dict],
    gutter: int = 300,
    pad: int = 20,
    tip_h: int = 56,
    font_size: int = 17,
):
    """Phone-style: image left, tip cards on the right."""
    src = Image.open(ROOT / src_name).convert("RGBA")
    pw, ph = src.size
    font, font_b = load_font_pair(font_size)

    cw = pad + pw + gutter + pad
    ch = pad + ph + pad
    canvas = Image.new("RGBA", (cw, ch), WHITE)
    ox, oy = pad, pad
    canvas.paste(src, (ox, oy), src if src.mode == "RGBA" else None)
    draw = ImageDraw.Draw(canvas)

    for h in hotspots:
        x0 = ox + h["rect"][0] * pw
        y0 = oy + h["rect"][1] * ph
        x1 = ox + h["rect"][2] * pw
        y1 = oy + h["rect"][3] * ph
        draw.rounded_rectangle((x0, y0, x1, y1), radius=10, outline=ACCENT, width=3)

        tip_x0 = ox + pw + 24
        tip_y = oy + h["tip_y"] * ph
        tip_w = gutter - 40
        tip_y0 = tip_y - tip_h / 2
        tip_y1 = tip_y0 + tip_h
        draw.rounded_rectangle(
            (tip_x0, tip_y0, tip_x0 + tip_w, tip_y1),
            radius=10,
            fill=WHITE,
            outline=ACCENT,
            width=2,
        )
        mid_y = (tip_y0 + tip_y1) / 2
        draw.polygon(
            [(tip_x0 - 10, mid_y), (tip_x0 + 1, mid_y - 8), (tip_x0 + 1, mid_y + 8)],
            fill=WHITE,
            outline=ACCENT,
        )
        draw.rectangle((tip_x0, mid_y - 7, tip_x0 + 3, mid_y + 7), fill=WHITE)
        draw.text((tip_x0 + 12, tip_y0 + 8), h["title"], fill=ACCENT, font=font_b)
        draw.text((tip_x0 + 12, tip_y0 + 30), h["body"], fill=MUTED, font=font)
        draw.line((tip_x0 - 10, mid_y, x1 + 2, (y0 + y1) / 2), fill=ACCENT, width=2)

    out = ROOT / out_name
    canvas.convert("RGB").save(out, quality=95)
    print("side", out_name, canvas.size)


def annotate_below(
    src_name: str,
    out_name: str,
    hotspots: list[dict],
    max_width: int = 1400,
    tip_h: int = 64,
):
    """Admin landscape: numbered boxes on image, tip strip below."""
    src = Image.open(ROOT / src_name).convert("RGBA")
    # Scale down very wide shots for cleaner output
    if src.width > max_width:
        scale = max_width / src.width
        src = src.resize((max_width, int(src.height * scale)), Image.Resampling.LANCZOS)
    pw, ph = src.size
    font, font_b = load_font_pair(16)
    nfont, _ = load_font_pair(14)

    n = len(hotspots)
    tip_gap = 12
    tip_w = (pw - tip_gap * (n - 1)) // n if n else pw
    strip_h = tip_h + 24
    canvas = Image.new("RGBA", (pw + 24, ph + strip_h + 24), WHITE)
    ox, oy = 12, 12
    canvas.paste(src, (ox, oy), src if src.mode == "RGBA" else None)
    draw = ImageDraw.Draw(canvas)

    for i, h in enumerate(hotspots, start=1):
        x0 = ox + h["rect"][0] * pw
        y0 = oy + h["rect"][1] * ph
        x1 = ox + h["rect"][2] * pw
        y1 = oy + h["rect"][3] * ph
        draw.rounded_rectangle((x0, y0, x1, y1), radius=8, outline=ACCENT, width=3)

        # number badge
        bx = x0 + 6
        by = y0 + 6
        draw.ellipse((bx, by, bx + 22, by + 22), fill=ACCENT)
        draw.text((bx + 7, by + 3), str(i), fill=WHITE, font=nfont)

        # tip card below
        tx0 = ox + (i - 1) * (tip_w + tip_gap)
        ty0 = oy + ph + 14
        tx1 = tx0 + tip_w
        ty1 = ty0 + tip_h
        draw.rounded_rectangle((tx0, ty0, tx1, ty1), radius=10, fill=WHITE, outline=ACCENT, width=2)
        draw.ellipse((tx0 + 10, ty0 + 12, tx0 + 32, ty0 + 34), fill=ACCENT)
        draw.text((tx0 + 17, ty0 + 15), str(i), fill=WHITE, font=nfont)
        draw.text((tx0 + 40, ty0 + 10), h["title"], fill=ACCENT, font=font_b)
        draw.text((tx0 + 40, ty0 + 34), h["body"], fill=MUTED, font=font)

    out = ROOT / out_name
    canvas.convert("RGB").save(out, quality=95)
    print("below", out_name, canvas.size)


# --- Phone / student screens ---
annotate_side(
    "login_page.jpg",
    "login_page_annotated.png",
    [
        {
            "rect": (0.08, 0.48, 0.92, 0.72),
            "title": "Sign-in fields",
            "body": "Name, mat, UTG email",
            "tip_y": 0.58,
        },
        {
            "rect": (0.08, 0.73, 0.92, 0.82),
            "title": "Continue",
            "body": "Sends one-time code",
            "tip_y": 0.78,
        },
        {
            "rect": (0.05, 0.86, 0.95, 0.96),
            "title": "Notifications",
            "body": "Enable or dismiss",
            "tip_y": 0.91,
        },
    ],
    gutter=280,
)

annotate_side(
    "apphome.png",
    "apphome_annotated.png",
    [
        {
            "rect": (0.04, 0.095, 0.96, 0.155),
            "title": "Union & year",
            "body": "Pick race context",
            "tip_y": 0.12,
        },
        {
            "rect": (0.04, 0.155, 0.52, 0.205),
            "title": "Overview / Live",
            "body": "Switch home tabs",
            "tip_y": 0.24,
        },
        {
            "rect": (0.04, 0.21, 0.96, 0.52),
            "title": "Race card",
            "body": "Countdown & turnout",
            "tip_y": 0.40,
        },
        {
            "rect": (0.08, 0.88, 0.92, 0.97),
            "title": "Bottom tabs",
            "body": "Home · People · Results · Parties",
            "tip_y": 0.92,
        },
    ],
    gutter=300,
)

annotate_side(
    "choosing_home_association.jpg",
    "choosing_home_association_annotated.png",
    [
        {
            "rect": (0.06, 0.28, 0.94, 0.36),
            "title": "Search",
            "body": "Find by acronym",
            "tip_y": 0.32,
        },
        {
            "rect": (0.05, 0.40, 0.95, 0.78),
            "title": "Associations",
            "body": "Tap your home one",
            "tip_y": 0.58,
        },
        {
            "rect": (0.08, 0.18, 0.92, 0.27),
            "title": "Voting rule",
            "body": "Home assoc + UTGSU only",
            "tip_y": 0.20,
        },
    ],
    gutter=290,
)

annotate_side(
    "confirmation_dialog_for_home_association.jpg",
    "confirmation_dialog_annotated.png",
    [
        {
            "rect": (0.10, 0.34, 0.90, 0.58),
            "title": "Confirm dialog",
            "body": "Check the association",
            "tip_y": 0.42,
        },
        {
            "rect": (0.12, 0.52, 0.48, 0.60),
            "title": "Cancel",
            "body": "Pick again",
            "tip_y": 0.62,
        },
        {
            "rect": (0.50, 0.52, 0.88, 0.60),
            "title": "Confirm",
            "body": "Lock this choice",
            "tip_y": 0.74,
        },
    ],
    gutter=270,
)

annotate_side(
    "appvote.png",
    "appvote_annotated.png",
    [
        {
            "rect": (0.08, 0.08, 0.92, 0.16),
            "title": "Progress",
            "body": "Seat step in the ballot",
            "tip_y": 0.12,
        },
        {
            "rect": (0.08, 0.42, 0.48, 0.50),
            "title": "Vote",
            "body": "Choose this candidate",
            "tip_y": 0.45,
        },
        {
            "rect": (0.50, 0.42, 0.92, 0.50),
            "title": "View",
            "body": "Open their profile",
            "tip_y": 0.58,
        },
    ],
    gutter=280,
)

annotate_side(
    "appcandidates.png",
    "appcandidates_annotated.png",
    [
        {
            "rect": (0.04, 0.14, 0.96, 0.22),
            "title": "Seat filters",
            "body": "All · President · …",
            "tip_y": 0.18,
        },
        {
            "rect": (0.04, 0.23, 0.96, 0.78),
            "title": "Candidate cards",
            "body": "Name, seat, camp",
            "tip_y": 0.48,
        },
        {
            "rect": (0.18, 0.88, 0.42, 0.97),
            "title": "People tab",
            "body": "Candidates list",
            "tip_y": 0.90,
        },
    ],
    gutter=280,
)

# --- Admin screens ---
annotate_below(
    "adminlogin.png",
    "adminlogin_annotated.png",
    [
        {
            "rect": (0.32, 0.28, 0.68, 0.72),
            "title": "IEC sign in",
            "body": "Username + password",
        },
        {
            "rect": (0.34, 0.62, 0.66, 0.74),
            "title": "Continue",
            "body": "Enter the dashboard",
        },
    ],
)

annotate_below(
    "create_elections_page.jpg",
    "create_elections_annotated.png",
    [
        {
            "rect": (0.18, 0.10, 0.88, 0.32),
            "title": "Create form",
            "body": "Name, year, end time",
        },
        {
            "rect": (0.18, 0.28, 0.55, 0.36),
            "title": "Live counts",
            "body": "Usually leave off",
        },
        {
            "rect": (0.18, 0.40, 0.92, 0.92),
            "title": "Elections list",
            "body": "Draft / closed + launch",
        },
    ],
)

annotate_below(
    "candidats-admin_dashboard.jpg",
    "candidates_admin_annotated.png",
    [
        {
            "rect": (0.18, 0.12, 0.55, 0.22),
            "title": "Draft only",
            "body": "Edit while draft",
        },
        {
            "rect": (0.18, 0.28, 0.92, 0.88),
            "title": "Party slates",
            "body": "Pick a camp to fill seats",
        },
    ],
)

annotate_below(
    "launch_page_admin_dasboard.jpg",
    "launch_confirm_annotated.png",
    [
        {
            "rect": (0.20, 0.18, 0.80, 0.42),
            "title": "Schedule",
            "body": "Voting end time",
        },
        {
            "rect": (0.20, 0.45, 0.80, 0.68),
            "title": "Candidates",
            "body": "Edit while still draft",
        },
        {
            "rect": (0.55, 0.82, 0.82, 0.95),
            "title": "Continue",
            "body": "Go to review",
        },
    ],
)

annotate_below(
    "start_election_modal.jpg",
    "start_modal_annotated.png",
    [
        {
            "rect": (0.30, 0.18, 0.70, 0.78),
            "title": "Start dialog",
            "body": "Locks roster & slate",
        },
        {
            "rect": (0.42, 0.55, 0.58, 0.72),
            "title": "Start",
            "body": "Opens voting",
        },
        {
            "rect": (0.35, 0.74, 0.65, 0.82),
            "title": "Back to review",
            "body": "Cancel if unsure",
        },
    ],
)

annotate_below(
    "announcement_page.jpg",
    "announcement_annotated.png",
    [
        {
            "rect": (0.18, 0.14, 0.88, 0.55),
            "title": "New announcement",
            "body": "Title, body, type",
        },
        {
            "rect": (0.58, 0.18, 0.82, 0.42),
            "title": "Type",
            "body": "Info · Urgent · Result",
        },
    ],
)

annotate_below(
    "adminpublish.png",
    "adminpublish_annotated.png",
    [
        {
            "rect": (0.05, 0.22, 0.95, 0.55),
            "title": "Totals",
            "body": "Live vs public ballots",
        },
        {
            "rect": (0.05, 0.58, 0.95, 0.95),
            "title": "Stations",
            "body": "Publish station by station",
        },
    ],
)

annotate_below(
    "audit_logs_page.jpg",
    "audit_logs_annotated.png",
    [
        {
            "rect": (0.70, 0.08, 0.95, 0.16),
            "title": "Export",
            "body": "Refresh or CSV",
        },
        {
            "rect": (0.18, 0.28, 0.92, 0.40),
            "title": "Filters",
            "body": "Search · action · actor",
        },
        {
            "rect": (0.18, 0.42, 0.92, 0.92),
            "title": "Event list",
            "body": "Who did what, when",
        },
    ],
)

print("done")
