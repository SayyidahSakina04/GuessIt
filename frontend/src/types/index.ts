export interface Player {
  player_id: string;
  username: string;
  avatar_color: string;
}

export interface RoomPlayer extends Player {
  score: number;
  is_connected: boolean;
}

export interface RoomSettings {
  max_players: number;
  rounds: number;
  draw_time: number;
}

export interface RoomState {
  room_code: string;
  status: string;
  host_id: string;
  players: RoomPlayer[];
  settings: RoomSettings;
  turn_order: string[];
  current_round: number;
  current_turn: number;
  current_drawer: string;
  guessed_players: string[];
  current_word?: string;
  word_length?: number;
  hint?: string;
  canvas_snapshot?: string;
}

export interface ChatMessage {
  id: string;
  type: 'chat' | 'system' | 'correct';
  player_id?: string;
  text: string;
  timestamp: number;
}

export interface StrokeData {
  points: { x: number; y: number }[];
  color: string;
  size: number;
}

export interface WSMessage {
  event: string;
  data: Record<string, unknown>;
  timestamp: number;
}

export interface TurnResult {
  word: string;
  guessers: { player_id: string; position: number; points: number }[];
  drawer_points: number;
  nobody_guessed: boolean;
  scores: Record<string, number>;
}

export interface GameResult {
  final_scores: { player_id: string; username: string; score: number }[];
  winner: string;
  is_host: boolean;
}
