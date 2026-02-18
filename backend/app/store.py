import asyncio
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

from fastapi import WebSocket


class RoomStatus(str, Enum):
    LOBBY = "LOBBY"
    PICKING_WORD = "PICKING_WORD"
    DRAWING = "DRAWING"
    TURN_RESULTS = "TURN_RESULTS"
    GAME_RESULTS = "GAME_RESULTS"


@dataclass
class RoomSettings:
    max_players: int = 8
    rounds: int = 3
    draw_time: int = 80


@dataclass
class Player:
    player_id: str
    username: str
    avatar_color: str
    current_room: Optional[str] = None
    created_at: float = 0.0


@dataclass
class RoomPlayer:
    player_id: str
    username: str
    avatar_color: str
    score: int = 0
    is_connected: bool = True
    join_order: int = 0


@dataclass
class Room:
    code: str
    status: RoomStatus = RoomStatus.LOBBY
    host_id: str = ""
    settings: RoomSettings = field(default_factory=RoomSettings)
    players: dict[str, RoomPlayer] = field(default_factory=dict)
    turn_order: list[str] = field(default_factory=list)
    current_round: int = 0
    current_turn: int = 0
    current_drawer: str = ""
    current_word: str = ""
    word_options: list[str] = field(default_factory=list)
    guessed: list[str] = field(default_factory=list)
    used_words: set[str] = field(default_factory=set)
    canvas_snapshot: Optional[str] = None
    connections: dict[str, WebSocket] = field(default_factory=dict)
    timer_task: Optional[asyncio.Task] = None
    disconnect_tasks: dict[str, asyncio.Task] = field(default_factory=dict)
    hint: str = ""
    created_at: float = 0.0

    @property
    def active_player_ids(self) -> list[str]:
        return [pid for pid, p in self.players.items() if p.is_connected]

    @property
    def active_guesser_ids(self) -> list[str]:
        return [pid for pid in self.active_player_ids if pid != self.current_drawer]


class GameStore:
    def __init__(self):
        self.rooms: dict[str, Room] = {}
        self.players: dict[str, Player] = {}
        self.public_rooms: list[str] = []
        self.lock = asyncio.Lock()


game_store = GameStore()
