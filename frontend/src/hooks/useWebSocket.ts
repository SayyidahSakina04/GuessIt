import { useEffect, useCallback, useRef } from 'react';
import { useGameStore } from '../store/gameStore';
import type { RoomPlayer } from '../types';

let msgId = 0;
function nextMsgId() {
  return `msg-${++msgId}`;
}

// Module-level singleton so Lobby→Game navigation reuses the same connection
let activeWs: WebSocket | null = null;
let activeRoomCode: string | null = null;
let activePlayerId: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let reconnectDelay = 1000;

function handleMessage(event: string, data: Record<string, unknown>) {
  const store = useGameStore;
  const s = store.getState();

  switch (event) {
    case 'room_state':
      s.applyRoomState(data);
      break;

    case 'player_joined': {
      const newPlayer: RoomPlayer = {
        player_id: data.player_id as string,
        username: data.username as string,
        avatar_color: data.avatar_color as string,
        score: 0,
        is_connected: true,
      };
      s.updatePlayers([...s.players, newPlayer]);
      s.addMessage({
        id: nextMsgId(),
        type: 'system',
        text: `${data.username} joined the room`,
        timestamp: Date.now(),
      });
      break;
    }

    case 'player_left':
      s.updatePlayers(
        s.players.filter((p) => p.player_id !== data.player_id)
      );
      if (data.new_host_id) {
        store.setState({ hostId: data.new_host_id as string });
      }
      break;

    case 'player_kicked':
      store.setState({ roomCode: null });
      s.addMessage({
        id: nextMsgId(),
        type: 'system',
        text: data.reason as string,
        timestamp: Date.now(),
      });
      break;

    case 'host_changed':
      store.setState({ hostId: data.new_host_id as string });
      break;

    case 'settings_changed':
      s.updateSettings(data.settings as typeof s.settings);
      break;

    case 'game_started':
      store.setState({
        status: 'PICKING_WORD',
        turnOrder: data.turn_order as string[],
      });
      s.clearMessages();
      s.clearRemoteStrokes();
      s.setGuessDisabled(false);
      break;

    case 'choosing_word':
      store.setState({
        status: 'PICKING_WORD',
        currentDrawer: data.drawer_id as string,
        canvasSnapshot: null,
      });
      s.clearRemoteStrokes();
      s.setGuessDisabled(false);
      break;

    case 'pick_word_prompt':
      s.setWordChoices(data.words as string[]);
      break;

    case 'turn_started': {
      const turnState: Record<string, unknown> = {
        status: 'DRAWING',
        currentDrawer: data.drawer_id as string,
        wordLength: data.word_length as number,
        currentRound: (data.round as number) - 1,
        currentTurn: (data.turn as number) - 1,
        hint: data.hint as string,
        guessedPlayers: [],
        canvasSnapshot: null,
        turnResult: null,
      };
      // Drawer receives the word in this same event
      if (data.word) {
        turnState.currentWord = data.word as string;
      } else {
        turnState.currentWord = '';
      }
      store.setState(turnState);
      s.setWordChoices([]);
      s.clearRemoteStrokes();
      s.setGuessDisabled(false);
      break;
    }

    case 'your_word':
      store.setState({ currentWord: data.word as string });
      break;

    case 'draw_stroke':
      s.addRemoteStroke({
        points: data.points as { x: number; y: number }[],
        color: data.color as string,
        size: data.size as number,
      });
      break;

    case 'canvas_snapshot':
      store.setState({ canvasSnapshot: data.image as string });
      break;

    case 'canvas_cleared':
      s.clearRemoteStrokes();
      store.setState({ canvasSnapshot: null });
      break;

    case 'undo_stroke':
      store.setState((prev) => ({
        remoteStrokes: prev.remoteStrokes.slice(0, -1),
      }));
      break;

    case 'hint_revealed':
      store.setState({ hint: data.hint as string });
      break;

    case 'correct_guess': {
      const guesser = s.players.find(
        (p) => p.player_id === data.player_id
      );
      const name = guesser?.username || 'Someone';
      s.addMessage({
        id: nextMsgId(),
        type: 'correct',
        player_id: data.player_id as string,
        text: `${name} guessed the word!`,
        timestamp: Date.now(),
      });
      store.setState((prev) => ({
        guessedPlayers: [
          ...prev.guessedPlayers,
          data.player_id as string,
        ],
      }));
      break;
    }

    case 'close_guess':
      s.addMessage({
        id: nextMsgId(),
        type: 'system',
        text: 'Almost!',
        timestamp: Date.now(),
      });
      break;

    case 'guess_disabled':
      s.setGuessDisabled(true);
      break;

    case 'chat_message':
      s.addMessage({
        id: nextMsgId(),
        type: 'chat',
        player_id: data.player_id as string,
        text: data.text as string,
        timestamp: Date.now(),
      });
      break;

    case 'system_message':
      s.addMessage({
        id: nextMsgId(),
        type: 'system',
        text: data.text as string,
        timestamp: Date.now(),
      });
      break;

    case 'round_ending_early':
      s.addMessage({
        id: nextMsgId(),
        type: 'system',
        text: `Everyone guessed! Next turn in ${data.countdown}s...`,
        timestamp: Date.now(),
      });
      break;

    case 'turn_ended': {
      store.setState({ status: 'TURN_RESULTS' });
      s.setTurnResult({
        word: data.word as string,
        guessers: data.guessers as {
          player_id: string;
          position: number;
          points: number;
        }[],
        drawer_points: data.drawer_points as number,
        nobody_guessed: data.nobody_guessed as boolean,
        scores: data.scores as Record<string, number>,
      });
      const scores = data.scores as Record<string, number>;
      s.updatePlayers(
        s.players.map((p) => ({
          ...p,
          score: scores[p.player_id] ?? p.score,
        }))
      );
      break;
    }

    case 'game_ended':
      store.setState({ status: 'GAME_RESULTS' });
      s.setGameResult({
        final_scores: data.final_scores as {
          player_id: string;
          username: string;
          score: number;
        }[],
        winner: data.winner as string,
        is_host: data.is_host as boolean,
      });
      break;

    case 'return_to_lobby':
      store.setState({
        status: 'LOBBY',
        currentDrawer: '',
        currentWord: '',
        turnResult: null,
        gameResult: null,
      });
      s.updatePlayers(data.players as RoomPlayer[]);
      store.setState({ hostId: data.host_id as string });
      s.clearMessages();
      s.clearRemoteStrokes();
      break;

    case 'player_disconnected':
      s.updatePlayers(
        s.players.map((p) =>
          p.player_id === data.player_id
            ? { ...p, is_connected: false }
            : p
        )
      );
      break;

    case 'player_reconnected':
      s.updatePlayers(
        s.players.map((p) =>
          p.player_id === data.player_id
            ? { ...p, is_connected: true }
            : p
        )
      );
      break;

    case 'error':
      s.addMessage({
        id: nextMsgId(),
        type: 'system',
        text: data.message as string,
        timestamp: Date.now(),
      });
      break;
  }
}

function connectWs(roomCode: string, playerId: string) {
  // Already connected to this room — skip
  if (
    activeWs &&
    activeWs.readyState === WebSocket.OPEN &&
    activeRoomCode === roomCode &&
    activePlayerId === playerId
  ) {
    return;
  }

  // Close stale connection
  if (activeWs && activeWs.readyState <= WebSocket.OPEN) {
    activeWs.close();
  }
  clearTimeout(reconnectTimer);

  activeRoomCode = roomCode;
  activePlayerId = playerId;

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const url = `${protocol}//${host}/ws/${roomCode}?player_id=${playerId}`;

  const ws = new WebSocket(url);
  activeWs = ws;

  ws.onopen = () => {
    reconnectDelay = 1000;
  };

  ws.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      handleMessage(msg.event, msg.data);
    } catch {
      // ignore
    }
  };

  ws.onclose = (e) => {
    if (activeWs === ws) {
      activeWs = null;
    }

    if (e.code >= 4001 && e.code <= 4005) {
      const reasons: Record<number, string> = {
        4001: 'Invalid player session. Please refresh.',
        4002: 'Room is full.',
        4003: 'Game is already in progress.',
        4004: 'Room not found.',
        4005: 'Username already taken in this room.',
      };
      useGameStore.getState().addMessage({
        id: nextMsgId(),
        type: 'system',
        text: reasons[e.code] || 'Connection rejected.',
        timestamp: Date.now(),
      });
      return;
    }

    // Auto-reconnect
    if (activeRoomCode === roomCode && activePlayerId === playerId) {
      reconnectTimer = setTimeout(() => {
        reconnectDelay = Math.min(reconnectDelay * 2, 15000);
        connectWs(roomCode, playerId);
      }, reconnectDelay);
    }
  };

  ws.onerror = () => {};
}

function disconnectWs() {
  clearTimeout(reconnectTimer);
  activeRoomCode = null;
  activePlayerId = null;
  if (activeWs) {
    activeWs.close();
    activeWs = null;
  }
}

export function useWebSocket(roomCode: string | null) {
  const playerId = useGameStore((s) => s.playerId);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    if (roomCode && playerId) {
      connectWs(roomCode, playerId);
    }
    return () => {
      mountedRef.current = false;
      // Don't disconnect on unmount — let the singleton persist
      // across Lobby→Game navigation. Only disconnect when
      // navigating away from the room entirely (Home page).
    };
  }, [roomCode, playerId]);

  const send = useCallback(
    (event: string, data: Record<string, unknown> = {}) => {
      if (activeWs?.readyState === WebSocket.OPEN) {
        activeWs.send(
          JSON.stringify({ event, data, timestamp: Date.now() })
        );
      }
    },
    []
  );

  return { send, disconnect: disconnectWs };
}
