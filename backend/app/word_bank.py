import json
import random
from pathlib import Path

_words: list[dict] = []


def load_words():
    global _words
    path = Path(__file__).parent.parent / "data" / "words.json"
    with open(path, "r") as f:
        data = json.load(f)
    _words = []
    for category, difficulties in data["categories"].items():
        for difficulty, words in difficulties.items():
            for w in words:
                _words.append({
                    "word": w,
                    "category": category,
                    "difficulty": difficulty,
                })


def get_word_choices(used_words: set[str], count: int = 3) -> list[str]:
    if not _words:
        load_words()
    available = [w["word"] for w in _words if w["word"] not in used_words]
    if len(available) < count:
        available = [w["word"] for w in _words]
    return random.sample(available, min(count, len(available)))
