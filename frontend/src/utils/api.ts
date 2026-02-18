const BASE = '/api';

export async function createPlayer(username: string) {
  const res = await fetch(`${BASE}/players`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to create player' }));
    throw new Error(err.detail || 'Failed to create player');
  }
  return res.json() as Promise<{
    player_id: string;
    username: string;
    avatar_color: string;
  }>;
}

export async function validatePlayer(playerId: string) {
  const res = await fetch(`${BASE}/players/${playerId}`);
  if (!res.ok) return null;
  return res.json() as Promise<{
    player_id: string;
    username: string;
    avatar_color: string;
    current_room: string | null;
  }>;
}

export async function createRoom() {
  const res = await fetch(`${BASE}/rooms`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to create room');
  return res.json() as Promise<{ room_code: string }>;
}

export async function getRoomInfo(roomCode: string) {
  const res = await fetch(`${BASE}/rooms/${roomCode}`);
  if (!res.ok) return null;
  return res.json() as Promise<{
    room_code: string;
    status: string;
    player_count: number;
    max_players: number;
    host_id: string;
    settings: { max_players: number; rounds: number; draw_time: number };
  }>;
}

export async function quickPlay() {
  const res = await fetch(`${BASE}/rooms/quickplay`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to find a room');
  return res.json() as Promise<{ room_code: string; created: boolean }>;
}
