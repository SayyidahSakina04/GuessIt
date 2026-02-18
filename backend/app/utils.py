import uuid
import random
import string
import html
import time


def generate_player_id() -> str:
    return uuid.uuid4().hex


def generate_room_code() -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


AVATAR_COLORS = [
    "#EF4444", "#F97316", "#EAB308", "#22C55E",
    "#14B8A6", "#3B82F6", "#8B5CF6", "#EC4899",
    "#6366F1", "#06B6D4", "#84CC16", "#F43F5E",
]


def assign_avatar_color(existing_colors: set[str]) -> str:
    available = [c for c in AVATAR_COLORS if c not in existing_colors]
    if not available:
        available = AVATAR_COLORS
    return random.choice(available)


def sanitize_text(text: str) -> str:
    return html.escape(text.strip())[:200]


def current_timestamp_ms() -> int:
    return int(time.time() * 1000)


def levenshtein_distance(s1: str, s2: str) -> int:
    if len(s1) < len(s2):
        return levenshtein_distance(s2, s1)
    if len(s2) == 0:
        return len(s1)
    prev_row = list(range(len(s2) + 1))
    for i, c1 in enumerate(s1):
        curr_row = [i + 1]
        for j, c2 in enumerate(s2):
            insertions = prev_row[j + 1] + 1
            deletions = curr_row[j] + 1
            substitutions = prev_row[j] + (c1 != c2)
            curr_row.append(min(insertions, deletions, substitutions))
        prev_row = curr_row
    return prev_row[-1]
