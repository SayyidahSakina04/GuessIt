import json
import asyncio

from fastapi import WebSocket, WebSocketDisconnect

from app.store import game_store, RoomStatus, RoomPlayer
from app.utils import current_timestamp_ms, assign_avatar_color


async def send_event(ws: WebSocket, event: str, data: dict):
    msg = {"event": event, "data": data, "timestamp": current_timestamp_ms()}
    await ws.send_json(msg)


async def broadcast(room_code: str, event: str, data: dict, exclude: str | None = None):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return
    msg = {"event": event, "data": data, "timestamp": current_timestamp_ms()}
    text = json.dumps(msg)
    for pid, ws in list(room.connections.items()):
        if pid == exclude:
            continue
        try:
            await ws.send_text(text)
        except Exception:
            pass


def build_room_state(room, player_id: str) -> dict:
    players = []
    for pid, rp in room.players.items():
        players.append({
            "player_id": rp.player_id,
            "username": rp.username,
            "avatar_color": rp.avatar_color,
            "score": rp.score,
            "is_connected": rp.is_connected,
        })

    state = {
        "room_code": room.code,
        "status": room.status.value,
        "host_id": room.host_id,
        "players": players,
        "settings": {
            "max_players": room.settings.max_players,
            "rounds": room.settings.rounds,
            "draw_time": room.settings.draw_time,
        },
        "turn_order": room.turn_order,
        "current_round": room.current_round,
        "current_turn": room.current_turn,
        "current_drawer": room.current_drawer,
        "guessed_players": list(room.guessed),
    }

    if player_id == room.current_drawer:
        state["current_word"] = room.current_word
    else:
        state["word_length"] = len(room.current_word) if room.current_word else 0
        state["hint"] = room.hint

    if room.canvas_snapshot:
        state["canvas_snapshot"] = room.canvas_snapshot

    return state


async def websocket_endpoint(websocket: WebSocket, room_code: str):
    store = game_store
    player_id = websocket.query_params.get("player_id")
    room_code = room_code.upper()

    # Must accept before we can send close codes
    await websocket.accept()

    if not player_id or player_id not in store.players:
        await websocket.close(code=4001, reason="invalid_player")
        return

    if room_code not in store.rooms:
        await websocket.close(code=4004, reason="room_not_found")
        return

    room = store.rooms[room_code]
    player = store.players[player_id]
    is_reconnect = player_id in room.players

    if not is_reconnect:
        async with store.lock:
            if room.status != RoomStatus.LOBBY:
                await websocket.close(code=4003, reason="game_in_progress")
                return
            if len(room.players) >= room.settings.max_players:
                await websocket.close(code=4002, reason="room_full")
                return
            for rp in room.players.values():
                if rp.username.lower() == player.username.lower():
                    await websocket.close(code=4005, reason="name_taken")
                    return

            existing_colors = {rp.avatar_color for rp in room.players.values()}
            color = assign_avatar_color(existing_colors)
            rp = RoomPlayer(
                player_id=player_id,
                username=player.username,
                avatar_color=color,
                join_order=len(room.players),
            )
            room.players[player_id] = rp
            room.turn_order.append(player_id)
            player.current_room = room_code
            player.avatar_color = color

            if not room.host_id:
                room.host_id = player_id
    else:
        async with store.lock:
            room.players[player_id].is_connected = True
            if player_id in room.disconnect_tasks:
                room.disconnect_tasks[player_id].cancel()
                del room.disconnect_tasks[player_id]

    room.connections[player_id] = websocket

    await send_event(websocket, "room_state", build_room_state(room, player_id))

    if not is_reconnect:
        await broadcast(room_code, "player_joined", {
            "player_id": player_id,
            "username": player.username,
            "avatar_color": player.avatar_color,
        }, exclude=player_id)
    else:
        await broadcast(room_code, "player_reconnected", {
            "player_id": player_id,
        }, exclude=player_id)

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                continue
            event = message.get("event")
            data = message.get("data", {})
            from app.ws_events import handle_event
            await handle_event(store, room_code, player_id, event, data)
    except WebSocketDisconnect:
        await _handle_disconnect(room_code, player_id)
    except Exception:
        await _handle_disconnect(room_code, player_id)


async def _handle_disconnect(room_code: str, player_id: str):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return

    room.connections.pop(player_id, None)

    async with store.lock:
        rp = room.players.get(player_id)
        if not rp:
            return
        rp.is_connected = False

    await broadcast(room_code, "player_disconnected", {"player_id": player_id})

    async def grace_period():
        await asyncio.sleep(15)
        await handle_permanent_disconnect(room_code, player_id)

    task = asyncio.create_task(grace_period())
    room.disconnect_tasks[player_id] = task


async def handle_permanent_disconnect(room_code: str, player_id: str, reason: str = "disconnected"):
    await remove_player_from_room(room_code, player_id, reason)


async def remove_player_from_room(room_code: str, player_id: str, reason: str):
    store = game_store
    room = store.rooms.get(room_code)
    if not room:
        return

    was_host = player_id == room.host_id
    was_drawer = player_id == room.current_drawer
    new_host_id = None

    async with store.lock:
        room.players.pop(player_id, None)
        room.connections.pop(player_id, None)
        if player_id in room.turn_order:
            room.turn_order.remove(player_id)
        if player_id in room.disconnect_tasks:
            room.disconnect_tasks[player_id].cancel()
            del room.disconnect_tasks[player_id]

        player = store.players.get(player_id)
        if player:
            player.current_room = None

        if was_host and room.players:
            new_host_id = room.turn_order[0] if room.turn_order else list(room.players.keys())[0]
            room.host_id = new_host_id

    await broadcast(room_code, "player_left", {
        "player_id": player_id,
        "new_host_id": new_host_id,
        "reason": reason,
    })

    if new_host_id:
        await broadcast(room_code, "host_changed", {"new_host_id": new_host_id})
        username = room.players[new_host_id].username if new_host_id in room.players else "Someone"
        await broadcast(room_code, "system_message", {
            "text": f"{username} is now the host."
        })

    if not room.players:
        async with store.lock:
            if room.timer_task:
                room.timer_task.cancel()
            store.rooms.pop(room_code, None)
            if room_code in store.public_rooms:
                store.public_rooms.remove(room_code)
        return

    active = [pid for pid in room.players if room.players[pid].is_connected]
    if len(active) <= 1 and room.status not in (RoomStatus.LOBBY, RoomStatus.GAME_RESULTS):
        if room.timer_task:
            room.timer_task.cancel()
        async with store.lock:
            room.status = RoomStatus.LOBBY
            for rp in room.players.values():
                rp.score = 0
        await broadcast(room_code, "system_message", {"text": "Not enough players. Returning to lobby."})
        await broadcast(room_code, "return_to_lobby", {
            "players": [
                {"player_id": pid, "username": rp.username, "avatar_color": rp.avatar_color, "score": 0}
                for pid, rp in room.players.items()
            ],
            "host_id": room.host_id,
        })
        return

    if was_drawer and room.status in (RoomStatus.PICKING_WORD, RoomStatus.DRAWING):
        if room.timer_task:
            room.timer_task.cancel()
        await broadcast(room_code, "system_message", {
            "text": "Drawer disconnected — skipping their turn."
        })
        from app.game_logic import advance_to_next_turn
        await advance_to_next_turn(room_code, broadcast, send_event)
