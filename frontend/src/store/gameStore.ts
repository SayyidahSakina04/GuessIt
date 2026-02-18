import { create } from 'zustand';
import type { RoomPlayer, RoomSettings, ChatMessage, TurnResult, GameResult, StrokeData } from '../types';

interface GameStore {
  // Player session
  playerId: string | null;
  username: string | null;
  avatarColor: string | null;
  setPlayer: (id: string, name: string, color: string) => void;
  clearPlayer: () => void;

  // Room state
  roomCode: string | null;
  status: string;
  hostId: string;
  players: RoomPlayer[];
  settings: RoomSettings;
  turnOrder: string[];
  currentRound: number;
  currentTurn: number;
  currentDrawer: string;
  guessedPlayers: string[];
  currentWord: string;
  wordLength: number;
  hint: string;
  canvasSnapshot: string | null;

  // Word picking
  wordChoices: string[];
  setWordChoices: (words: string[]) => void;

  // Chat
  messages: ChatMessage[];
  addMessage: (msg: ChatMessage) => void;
  clearMessages: () => void;

  // Canvas
  remoteStrokes: StrokeData[];
  addRemoteStroke: (stroke: StrokeData) => void;
  clearRemoteStrokes: () => void;

  // Turn results
  turnResult: TurnResult | null;
  setTurnResult: (result: TurnResult) => void;

  // Game results
  gameResult: GameResult | null;
  setGameResult: (result: GameResult) => void;

  // Drawing tools
  tool: string;
  brushColor: string;
  brushSize: number;
  setTool: (t: string) => void;
  setBrushColor: (c: string) => void;
  setBrushSize: (s: number) => void;

  // Guess state
  guessDisabled: boolean;
  setGuessDisabled: (val: boolean) => void;

  // Local canvas triggers (for drawer undo/clear)
  undoTrigger: number;
  clearTrigger: number;
  triggerUndo: () => void;
  triggerClear: () => void;

  // Apply full room state from server
  applyRoomState: (state: Record<string, unknown>) => void;

  // Update settings
  updateSettings: (settings: RoomSettings) => void;

  // Update players list
  updatePlayers: (players: RoomPlayer[]) => void;

  // Reset room state
  resetRoom: () => void;
}

const initialRoomState = {
  roomCode: null as string | null,
  status: 'LOBBY',
  hostId: '',
  players: [] as RoomPlayer[],
  settings: { max_players: 8, rounds: 3, draw_time: 80 } as RoomSettings,
  turnOrder: [] as string[],
  currentRound: 0,
  currentTurn: 0,
  currentDrawer: '',
  guessedPlayers: [] as string[],
  currentWord: '',
  wordLength: 0,
  hint: '',
  canvasSnapshot: null as string | null,
  wordChoices: [] as string[],
  messages: [] as ChatMessage[],
  remoteStrokes: [] as StrokeData[],
  turnResult: null as TurnResult | null,
  gameResult: null as GameResult | null,
  guessDisabled: false,
  undoTrigger: 0,
  clearTrigger: 0,
  tool: 'pen',
  brushColor: '#000000',
  brushSize: 5,
};

export const useGameStore = create<GameStore>((set) => ({
  // Player session
  playerId: sessionStorage.getItem('player_id'),
  username: sessionStorage.getItem('username'),
  avatarColor: sessionStorage.getItem('avatar_color'),
  setPlayer: (id, name, color) => {
    sessionStorage.setItem('player_id', id);
    sessionStorage.setItem('username', name);
    sessionStorage.setItem('avatar_color', color);
    set({ playerId: id, username: name, avatarColor: color });
  },
  clearPlayer: () => {
    sessionStorage.removeItem('player_id');
    sessionStorage.removeItem('username');
    sessionStorage.removeItem('avatar_color');
    set({ playerId: null, username: null, avatarColor: null });
  },

  // Room state
  ...initialRoomState,

  setWordChoices: (words) => set({ wordChoices: words }),

  addMessage: (msg) =>
    set((state) => ({
      messages: [...state.messages.slice(-100), msg],
    })),
  clearMessages: () => set({ messages: [] }),

  addRemoteStroke: (stroke) =>
    set((state) => ({ remoteStrokes: [...state.remoteStrokes, stroke] })),
  clearRemoteStrokes: () => set({ remoteStrokes: [] }),

  setTurnResult: (result) => set({ turnResult: result }),
  setGameResult: (result) => set({ gameResult: result }),
  setGuessDisabled: (val) => set({ guessDisabled: val }),

  triggerUndo: () => set((s) => ({ undoTrigger: s.undoTrigger + 1 })),
  triggerClear: () => set((s) => ({ clearTrigger: s.clearTrigger + 1 })),

  setTool: (t) => set({ tool: t }),
  setBrushColor: (c) => set({ brushColor: c }),
  setBrushSize: (s) => set({ brushSize: s }),

  applyRoomState: (state) =>
    set({
      roomCode: state.room_code as string,
      status: state.status as string,
      hostId: state.host_id as string,
      players: state.players as RoomPlayer[],
      settings: state.settings as RoomSettings,
      turnOrder: state.turn_order as string[],
      currentRound: state.current_round as number,
      currentTurn: state.current_turn as number,
      currentDrawer: state.current_drawer as string,
      guessedPlayers: state.guessed_players as string[] || [],
      currentWord: (state.current_word as string) || '',
      wordLength: (state.word_length as number) || 0,
      hint: (state.hint as string) || '',
      canvasSnapshot: (state.canvas_snapshot as string) || null,
    }),

  updateSettings: (settings) => set({ settings }),
  updatePlayers: (players) => set({ players }),

  resetRoom: () => set({ ...initialRoomState }),
}));
