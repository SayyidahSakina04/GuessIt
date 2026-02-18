import asyncio
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.models import (
    CreatePlayerRequest, CreatePlayerResponse, PlayerInfoResponse,
    CreateRoomResponse, RoomInfoResponse, QuickPlayResponse,
)
from app.store import game_store, Room, Player, RoomStatus
from app.utils import generate_player_id, generate_room_code, assign_avatar_color
from app.ws_handler import websocket_endpoint


async def cleanup_task():
    while True:
        await asyncio.sleep(60)
        async with game_store.lock:
            now = time.time()
            to_remove = []
            for code, room in game_store.rooms.items():
                connected = [p for p in room.players.values() if p.is_connected]
                if len(connected) == 0 and (now - room.created_at) > 120:
                    to_remove.append(code)
            for code in to_remove:
                room = game_store.rooms.pop(code, None)
                if room and room.timer_task:
                    room.timer_task.cancel()
                if code in game_store.public_rooms:
                    game_store.public_rooms.remove(code)

            orphan_ids = []
            for pid, player in game_store.players.items():
                if (now - player.created_at) > 7200:
                    orphan_ids.append(pid)
            for pid in orphan_ids:
                game_store.players.pop(pid, None)


@asynccontextmanager
async def lifespan(app: FastAPI):
    from app.word_bank import load_words
    load_words()
    task = asyncio.create_task(cleanup_task())
    yield
    task.cancel()


app = FastAPI(title="GuessIt", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/players", response_model=CreatePlayerResponse)
async def create_player(req: CreatePlayerRequest):
    player_id = generate_player_id()
    avatar_color = assign_avatar_color(set())
    player = Player(
        player_id=player_id,
        username=req.username,
        avatar_color=avatar_color,
        created_at=time.time(),
    )
    async with game_store.lock:
        game_store.players[player_id] = player
    return CreatePlayerResponse(
        player_id=player_id,
        username=player.username,
        avatar_color=player.avatar_color,
    )


@app.get("/players/{player_id}", response_model=PlayerInfoResponse)
async def get_player(player_id: str):
    async with game_store.lock:
        player = game_store.players.get(player_id)
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")
    return PlayerInfoResponse(
        player_id=player.player_id,
        username=player.username,
        avatar_color=player.avatar_color,
        current_room=player.current_room,
    )


@app.post("/rooms", response_model=CreateRoomResponse)
async def create_room():
    code = generate_room_code()
    async with game_store.lock:
        while code in game_store.rooms:
            code = generate_room_code()
        room = Room(code=code, created_at=time.time())
        game_store.rooms[code] = room
        game_store.public_rooms.append(code)
    return CreateRoomResponse(room_code=code)


@app.get("/rooms/{room_code}", response_model=RoomInfoResponse)
async def get_room(room_code: str):
    async with game_store.lock:
        room = game_store.rooms.get(room_code.upper())
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return RoomInfoResponse(
        room_code=room.code,
        status=room.status.value,
        player_count=len(room.players),
        max_players=room.settings.max_players,
        host_id=room.host_id,
        settings={
            "max_players": room.settings.max_players,
            "rounds": room.settings.rounds,
            "draw_time": room.settings.draw_time,
        },
    )


@app.post("/rooms/quickplay", response_model=QuickPlayResponse)
async def quickplay():
    async with game_store.lock:
        for code in game_store.public_rooms:
            room = game_store.rooms.get(code)
            if (room and room.status == RoomStatus.LOBBY
                    and len(room.players) < room.settings.max_players):
                return QuickPlayResponse(room_code=code, created=False)
        code = generate_room_code()
        while code in game_store.rooms:
            code = generate_room_code()
        room = Room(code=code, created_at=time.time())
        game_store.rooms[code] = room
        game_store.public_rooms.append(code)
    return QuickPlayResponse(room_code=code, created=True)


app.websocket("/ws/{room_code}")(websocket_endpoint)
