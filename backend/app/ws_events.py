"""WebSocket event handlers — dispatches client events to handler functions."""

import asyncio
import time

from app.store import RoomStatus
from app.utils import sanitize_text
from app.game_logic import (
    check_guess,
    calculate_guesser_points,
    should_end_early,
    transition_to_picking_word,
    handle_word_picked,
    transition_to_turn_results,
)
from app.timer import start_early_end_countdown

MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_STROKE_POINTS = 500
VALID_HEX_COLOR = 7  # "#RRGGBB"


# --- Rate limiting ---

_rate_limits: dict[str, list[float]] = {}
_last_cleanup = time.monotonic()
RATE_CLEANUP_INTERVAL = 30.0


def _check_rate(player_id: str, category: str, max_per_sec: int) -> bool:
    global _last_cleanup
    now = time.monotonic()

    # Periodic cleanup of stale keys
    if now - _last_cleanup > RATE_CLEANUP_INTERVAL:
        stale = [k for k, v in _rate_limits.items() if not v or now - v[-1] > 5.0]
        for k in stale:
            del _rate_limits[k]
        _last_cleanup = now

    key = f"{player_id}:{category}"
    timestamps = _rate_limits.get(key, [])
    timestamps = [t for t in timestamps if now - t < 1.0]
    if len(timestamps) >= max_per_sec:
        _rate_limits[key] = timestamps
        return False
    timestamps.append(now)
    _rate_limits[key] = timestamps
    return True


def _is_valid_hex_color(color: str) -> bool:
    if not isinstance(color, str) or len(color) != VALID_HEX_COLOR or color[0] != '#':
        return False
    try:
        int(color[1:], 16)
        return True
    except ValueError:
        return False


# --- Dispatcher ---

async def handle_event(store, room_code: str, player_id: str, event: str, data: dict):
    room = store.rooms.get(room_code)
    if not room:
        return

    if not isinstance(data, dict):
        return

    from app.ws_handler import broadcast, send_event

    handlers = {
        "draw_stroke": handle_draw_stroke,
        "canvas_snapshot": handle_canvas_snapshot,
        "clear_canvas": handle_clear_canvas,
        "undo_stroke": handle_undo_stroke,
        "send_guess": handle_send_guess,
        "start_game": handle_start_game,
        "pick_word": handle_pick_word,
        "play_again": handle_play_again,
        "leave_room": handle_leave_room,
        "kick_player": handle_kick_player,
        "update_settings": handle_update_settings,
    }

    handler = handlers.get(event)
    if handler:
        await handler(store, room, room_code, player_id, data, broadcast, send_event)


# --- Drawing events ---

async def handle_draw_stroke(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if room.status != RoomStatus.DRAWING:
        return
    if player_id != room.current_drawer:
        return
    if not _check_rate(player_id, "draw", 20):
        return

    points = data.get("points", [])
    color = data.get("color", "#000000")
    size = data.get("size", 5)

    if not isinstance(points, list) or len(points) > MAX_STROKE_POINTS:
        return
    if not _is_valid_hex_color(color):
        color = "#000000"
    if not isinstance(size, (int, float)) or size < 1 or size > 50:
        size = 5

    await broadcast_fn(room_code, "draw_stroke", {
        "points": points,
        "color": color,
        "size": size,
    }, exclude=player_id)


async def handle_canvas_snapshot(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if room.status != RoomStatus.DRAWING:
        return
    if player_id != room.current_drawer:
        return

    image = data.get("image", "")
    if not isinstance(image, str) or len(image) > MAX_SNAPSHOT_BYTES:
        return

    async with store.lock:
        room.canvas_snapshot = image

    await broadcast_fn(room_code, "canvas_snapshot", {
        "image": image,
    }, exclude=player_id)


async def handle_clear_canvas(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if room.status != RoomStatus.DRAWING:
        return
    if player_id != room.current_drawer:
        return

    async with store.lock:
        room.canvas_snapshot = None

    await broadcast_fn(room_code, "canvas_cleared", {}, exclude=player_id)


async def handle_undo_stroke(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if room.status != RoomStatus.DRAWING:
        return
    if player_id != room.current_drawer:
        return

    await broadcast_fn(room_code, "undo_stroke", {}, exclude=player_id)


# --- Guessing / Chat ---

async def handle_send_guess(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    raw_text = data.get("text", "")
    if not isinstance(raw_text, str):
        return
    text = sanitize_text(raw_text)
    if not text:
        return
    if not _check_rate(player_id, "chat", 2):
        return

    # Drawer cannot chat during their turn
    if player_id == room.current_drawer and room.status == RoomStatus.DRAWING:
        return

    # Already guessed players cannot chat during DRAWING
    if player_id in room.guessed and room.status == RoomStatus.DRAWING:
        return

    # During DRAWING state, validate as a guess
    if room.status == RoomStatus.DRAWING and player_id != room.current_drawer:
        result = check_guess(text, room.current_word)

        if result == "correct":
            async with store.lock:
                if player_id in room.guessed:
                    return
                room.guessed.append(player_id)
                position = len(room.guessed)
                points = calculate_guesser_points(position)
                if player_id in room.players:
                    room.players[player_id].score += points

            total_guessers = len(room.active_guesser_ids)

            await broadcast_fn(room_code, "correct_guess", {
                "player_id": player_id,
                "position": position,
                "guessed_count": len(room.guessed),
                "total_guessers": total_guessers,
            })

            ws = room.connections.get(player_id)
            if ws:
                await send_fn(ws, "guess_disabled", {})

            if should_end_early(room):
                await broadcast_fn(room_code, "round_ending_early", {"countdown": 3})
                if room.timer_task:
                    room.timer_task.cancel()
                room.timer_task = asyncio.create_task(
                    start_early_end_countdown(
                        room_code,
                        _make_early_end_callback(broadcast_fn, send_fn),
                    )
                )
            return

        if result == "close":
            ws = room.connections.get(player_id)
            if ws:
                await send_fn(ws, "close_guess", {})
            await broadcast_fn(room_code, "chat_message", {
                "player_id": player_id,
                "text": text,
            })
            return

    # Wrong guess or non-DRAWING state → regular chat
    await broadcast_fn(room_code, "chat_message", {
        "player_id": player_id,
        "text": text,
    })


def _make_early_end_callback(broadcast_fn, send_fn):
    async def on_done(rc):
        await transition_to_turn_results(rc, broadcast_fn, send_fn)
    return on_done


# --- Game flow events ---

async def handle_start_game(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if player_id != room.host_id:
        ws = room.connections.get(player_id)
        if ws:
            await send_fn(ws, "error", {"code": "not_host", "message": "Only the host can start the game."})
        return

    if room.status != RoomStatus.LOBBY:
        return

    active = room.active_player_ids
    if len(active) < 2:
        ws = room.connections.get(player_id)
        if ws:
            await send_fn(ws, "error", {"code": "not_enough_players", "message": "Need at least 2 players to start."})
        return

    async with store.lock:
        room.current_round = 0
        room.current_turn = 0
        room.guessed.clear()
        room.used_words.clear()
        for rp in room.players.values():
            rp.score = 0

        room.turn_order = [pid for pid in room.turn_order if pid in room.players and room.players[pid].is_connected]
        room.current_drawer = room.turn_order[0] if room.turn_order else active[0]

    players_info = [
        {"player_id": rp.player_id, "username": rp.username, "avatar_color": rp.avatar_color, "score": 0}
        for rp in room.players.values()
    ]

    await broadcast_fn(room_code, "game_started", {
        "round_count": room.settings.rounds,
        "turn_order": room.turn_order,
        "players": players_info,
    })

    await transition_to_picking_word(room_code, broadcast_fn, send_fn)


async def handle_pick_word(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if room.status != RoomStatus.PICKING_WORD:
        return
    if player_id != room.current_drawer:
        return

    word_index = data.get("word_index", 0)
    if not isinstance(word_index, int) or word_index < 0 or word_index > 2:
        word_index = 0

    await handle_word_picked(room_code, word_index, broadcast_fn, send_fn)


async def handle_play_again(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if player_id != room.host_id:
        ws = room.connections.get(player_id)
        if ws:
            await send_fn(ws, "error", {"code": "not_host", "message": "Only the host can restart the game."})
        return

    if room.status != RoomStatus.GAME_RESULTS:
        return

    async with store.lock:
        room.status = RoomStatus.LOBBY
        room.current_round = 0
        room.current_turn = 0
        room.current_drawer = ""
        room.current_word = ""
        room.word_options.clear()
        room.guessed.clear()
        room.used_words.clear()
        room.canvas_snapshot = None
        room.hint = ""
        for rp in room.players.values():
            rp.score = 0
        if room.timer_task:
            room.timer_task.cancel()
            room.timer_task = None

    players_info = [
        {"player_id": rp.player_id, "username": rp.username, "avatar_color": rp.avatar_color, "score": 0}
        for rp in room.players.values()
    ]

    await broadcast_fn(room_code, "return_to_lobby", {
        "players": players_info,
        "host_id": room.host_id,
    })


# --- Room management events ---

async def handle_leave_room(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    from app.ws_handler import remove_player_from_room

    if player_id in room.disconnect_tasks:
        room.disconnect_tasks[player_id].cancel()
        del room.disconnect_tasks[player_id]

    ws = room.connections.get(player_id)
    await remove_player_from_room(room_code, player_id, "left")

    if ws:
        try:
            await ws.close(code=1000, reason="left_room")
        except Exception:
            pass


async def handle_kick_player(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if player_id != room.host_id:
        ws = room.connections.get(player_id)
        if ws:
            await send_fn(ws, "error", {"code": "not_host", "message": "Only the host can kick players."})
        return

    if room.status != RoomStatus.LOBBY:
        ws = room.connections.get(player_id)
        if ws:
            await send_fn(ws, "error", {"code": "not_in_lobby", "message": "Can only kick players in the lobby."})
        return

    target_id = data.get("player_id", "")
    if not isinstance(target_id, str) or not target_id or target_id not in room.players:
        return

    if target_id == player_id:
        return

    kicked_ws = room.connections.get(target_id)
    if kicked_ws:
        await send_fn(kicked_ws, "player_kicked", {"reason": "You were kicked by the host."})

    from app.ws_handler import remove_player_from_room
    await remove_player_from_room(room_code, target_id, "kicked")

    if kicked_ws:
        try:
            await kicked_ws.close(code=1000, reason="kicked")
        except Exception:
            pass


async def handle_update_settings(store, room, room_code, player_id, data, broadcast_fn, send_fn):
    if player_id != room.host_id:
        ws = room.connections.get(player_id)
        if ws:
            await send_fn(ws, "error", {"code": "not_host", "message": "Only the host can change settings."})
        return

    if room.status != RoomStatus.LOBBY:
        return

    changed = False
    async with store.lock:
        if "max_players" in data:
            val = data["max_players"]
            if isinstance(val, int) and 2 <= val <= 12:
                room.settings.max_players = val
                changed = True

        if "rounds" in data:
            val = data["rounds"]
            if isinstance(val, int) and 1 <= val <= 10:
                room.settings.rounds = val
                changed = True

        if "draw_time" in data:
            val = data["draw_time"]
            if isinstance(val, int) and 30 <= val <= 180:
                room.settings.draw_time = val
                changed = True

    if changed:
        await broadcast_fn(room_code, "settings_changed", {
            "settings": {
                "max_players": room.settings.max_players,
                "rounds": room.settings.rounds,
                "draw_time": room.settings.draw_time,
            }
        })
