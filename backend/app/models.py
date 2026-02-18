import re

from pydantic import BaseModel, Field, field_validator
from typing import Optional


class CreatePlayerRequest(BaseModel):
    username: str = Field(min_length=2, max_length=20)

    @field_validator("username")
    @classmethod
    def validate_username(cls, v: str) -> str:
        v = v.strip()
        if not re.match(r"^[a-zA-Z0-9 ]+$", v):
            raise ValueError("Username must be alphanumeric (spaces allowed)")
        return v


class CreatePlayerResponse(BaseModel):
    player_id: str
    username: str
    avatar_color: str


class PlayerInfoResponse(BaseModel):
    player_id: str
    username: str
    avatar_color: str
    current_room: Optional[str] = None


class CreateRoomResponse(BaseModel):
    room_code: str


class RoomInfoResponse(BaseModel):
    room_code: str
    status: str
    player_count: int
    max_players: int
    host_id: str
    settings: dict


class QuickPlayResponse(BaseModel):
    room_code: str
    created: bool
