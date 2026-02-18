import asyncio
import random

from app.store import game_store, Room, RoomStatus
from app.utils import levenshtein_distance
from app.word_bank import get_word_choices
from app.timer import (
    start_pick_timer, start_draw_timer,
    start_turn_results_timer,
)


# --- Scoring ---

def calculate_guesser_points(guess_position: int) -> int:
    return max(100 - (guess_position - 1) * 10, 10)


def calculate_drawer_points(room: Room) -> int:
    guessed_count = len(room.guessed)
    total_guessers = len(room.active_guesser_ids)
    if guessed_count == 0:
        return 0
    points = guessed_count * 10
    if guessed_count == total_guessers and total_guessers > 0:
        points += 25
    return points


# --- Hints ---

def generate_hint(word: str, reveal_count: int) -> str:
    hint_chars = []
    letter_indices = []
    for i, ch in enumerate(word):
        if ch == " ":
            hint_chars.append("  ")
        elif not ch.isalpha():
            hint_chars.append(ch)
        else:
            hint_chars.append("_")
            letter_indices.append(i)
    to_reveal = random.sample(letter_indices, min(reveal_count, len(letter_indices)))
    for idx in to_reveal:
        hint_chars[idx] = word[idx].lower()
    return " ".join(hint_chars)


def generate_blank_hint(word: str) -> str:
    parts = []
    for ch in word:
        if ch == " ":
            parts.append("  ")
        elif not ch.isalpha():
            parts.append(ch)
        else:
            parts.append("_")
    return " ".join(parts)


# --- Guess validation ---

def check_guess(guess: str, word: str) -> str:
    guess_clean = guess.strip().lower()
    word_clean = word.strip().lower()
    if guess_clean == word_clean:
        return "correct"
    if len(word_clean) > 3:
        dist = levenshtein_distance(guess_clean, word_clean)
        if dist <= 2:
            return "close"
    return "wrong"


# --- Turn management ---

def get_next_drawer(room: Room) -> str | None:
    active_order = [pid for pid in room.turn_order
                    if pid in room.players and room.players[pid].is_connected]
    if not active_order:
        return None
    total_players = len(active_order)
    next_turn = room.current_turn + 1
    next_round = room.current_round
    if next_turn >= total_players:
        next_turn = 0
        next_round += 1
    if next_round >= room.settings.rounds:
        return None
    room.current_turn = next_turn
    room.current_round = next_round
    return active_order[next_turn]


def should_end_early(room: Room) -> bool:
    active_guessers = room.active_guesser_ids
    if not active_guessers:
        return False
    return all(pid in room.guessed for pid in active_guessers)


# --- State machine transitions ---

async def transition_to_picking_word(room_code: str, broadcast_fn, send_fn):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return

    async with store.lock:
        room.status = RoomStatus.PICKING_WORD
        room.guessed.clear()
        room.canvas_snapshot = None
        room.hint = ""
        choices = get_word_choices(room.used_words)
        room.word_options = choices
        room.used_words.update(choices)

    drawer_ws = room.connections.get(room.current_drawer)
    if drawer_ws:
        await send_fn(drawer_ws, "pick_word_prompt", {"words": choices})

    await broadcast_fn(room_code, "choosing_word", {
        "drawer_id": room.current_drawer,
        "timeout": 15,
    }, exclude=None)

    async def on_pick_timeout(rc):
        await handle_word_picked(rc, 0, broadcast_fn, send_fn)

    if room.timer_task:
        room.timer_task.cancel()
    room.timer_task = asyncio.create_task(start_pick_timer(room_code, on_pick_timeout))


async def handle_word_picked(room_code: str, word_index: int, broadcast_fn, send_fn):
    store = game_store
    room = store.rooms.get(room_code)
    if not room or room.status != RoomStatus.PICKING_WORD:
        return

    async with store.lock:
        if room.timer_task:
            room.timer_task.cancel()
        word = room.word_options[word_index] if word_index < len(room.word_options) else room.word_options[0]
        room.current_word = word
        room.status = RoomStatus.DRAWING
        room.hint = generate_blank_hint(word)

    active_order = [pid for pid in room.turn_order
                    if pid in room.players and room.players[pid].is_connected]
    total_turns = len(active_order)

    # Send turn_started individually — drawer gets the word, others don't
    base_data = {
        "drawer_id": room.current_drawer,
        "word_length": len(room.current_word),
        "round": room.current_round + 1,
        "turn": room.current_turn + 1,
        "total_turns": total_turns,
        "hint": room.hint,
    }
    for pid, ws in list(room.connections.items()):
        payload = dict(base_data)
        if pid == room.current_drawer:
            payload["word"] = room.current_word
        try:
            await send_fn(ws, "turn_started", payload)
        except Exception:
            pass

    draw_time = room.settings.draw_time

    async def on_hint_1(rc):
        r = store.rooms.get(rc)
        if r and r.status == RoomStatus.DRAWING:
            r.hint = generate_hint(r.current_word, 1)
            await broadcast_fn(rc, "hint_revealed", {"hint": r.hint}, exclude=r.current_drawer)

    async def on_hint_2(rc):
        r = store.rooms.get(rc)
        if r and r.status == RoomStatus.DRAWING:
            r.hint = generate_hint(r.current_word, 2)
            await broadcast_fn(rc, "hint_revealed", {"hint": r.hint}, exclude=r.current_drawer)

    async def on_draw_timeout(rc):
        await transition_to_turn_results(rc, broadcast_fn, send_fn)

    room.timer_task = asyncio.create_task(
        start_draw_timer(room_code, draw_time, on_hint_1, on_hint_2, on_draw_timeout)
    )


async def transition_to_turn_results(room_code: str, broadcast_fn, send_fn):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return

    async with store.lock:
        if room.timer_task:
            room.timer_task.cancel()
        room.status = RoomStatus.TURN_RESULTS

        drawer_pts = calculate_drawer_points(room)
        if room.current_drawer in room.players:
            room.players[room.current_drawer].score += drawer_pts

    guessers_info = []
    for i, pid in enumerate(room.guessed):
        position = i + 1
        pts = calculate_guesser_points(position)
        guessers_info.append({
            "player_id": pid,
            "position": position,
            "points": pts,
        })

    scores = {pid: rp.score for pid, rp in room.players.items()}

    await broadcast_fn(room_code, "turn_ended", {
        "word": room.current_word,
        "guessers": guessers_info,
        "drawer_points": drawer_pts,
        "nobody_guessed": len(room.guessed) == 0,
        "scores": scores,
    })

    async def on_results_done(rc):
        await advance_to_next_turn(rc, broadcast_fn, send_fn)

    room.timer_task = asyncio.create_task(
        start_turn_results_timer(room_code, on_results_done)
    )


async def advance_to_next_turn(room_code: str, broadcast_fn, send_fn):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return

    next_drawer = get_next_drawer(room)

    if next_drawer is None:
        await transition_to_game_results(room_code, broadcast_fn, send_fn)
    else:
        async with store.lock:
            room.current_drawer = next_drawer
        await transition_to_picking_word(room_code, broadcast_fn, send_fn)


async def transition_to_game_results(room_code: str, broadcast_fn, send_fn):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return

    async with store.lock:
        room.status = RoomStatus.GAME_RESULTS
        if room.timer_task:
            room.timer_task.cancel()

    rankings = sorted(room.players.values(), key=lambda p: p.score, reverse=True)
    final_scores = [
        {"player_id": p.player_id, "username": p.username, "score": p.score}
        for p in rankings
    ]
    winner = final_scores[0]["player_id"] if final_scores else None

    for pid, ws in list(room.connections.items()):
        try:
            await send_fn(ws, "game_ended", {
                "final_scores": final_scores,
                "winner": winner,
                "is_host": pid == room.host_id,
            })
        except Exception:
            pass
