import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { validatePlayer } from '../utils/api';
import Chat from '../components/Chat';

const DRAW_TIMES = [30, 45, 60, 80, 100, 120, 150, 180] as const;
const MAX_ROUNDS = 10;
const PLAYER_LIMITS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
}

export default function Lobby() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const code = roomCode?.toUpperCase() || '';

  const { playerId, status, hostId, players, settings, messages, roomCode: storeRoomCode } = useGameStore();
  const { send } = useWebSocket(code);

  const [copied, setCopied] = useState(false);
  const [validating, setValidating] = useState(true);
  const [starting, setStarting] = useState(false);

  const isHost = playerId === hostId;
  const connected = players.filter((p) => p.is_connected).length;
  const canStart = isHost && connected >= 2;

  useEffect(() => {
    if (!playerId) { navigate(`/?code=${code}`); return; }
    setValidating(true);
    validatePlayer(playerId)
      .then((p) => { if (!p) { useGameStore.getState().clearPlayer(); navigate(`/?code=${code}`); } })
      .finally(() => setValidating(false));
  }, [playerId, code, navigate]);

  useEffect(() => {
    if (status === 'PICKING_WORD' || status === 'DRAWING') navigate(`/room/${code}/play`);
  }, [status, code, navigate]);

  const wasConnected = useRef(false);
  useEffect(() => {
    if (storeRoomCode) wasConnected.current = true;
    if (wasConnected.current && storeRoomCode === null && playerId) navigate('/');
  }, [storeRoomCode, playerId, navigate]);

  useEffect(() => { setStarting(false); }, [players.length]);

  function copyLink() {
    navigator.clipboard.writeText(`${window.location.origin}/?code=${code}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (validating) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-3" style={{ backgroundColor: '#0f2d45' }}>
        <svg className="animate-spin w-6 h-6" style={{ color: '#ED553B' }} viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
        <p className="text-sm font-medium" style={{ color: '#8bb8d0' }}>Connecting to room...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col" style={{ backgroundColor: '#0f2d45' }}>
      <header className="shrink-0" style={{ borderBottom: '1px solid rgba(60,174,163,0.18)', background: 'rgba(15,45,69,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <h1 className="text-xl font-black">
            <span style={{ color: '#F6D55C' }}>Guess</span><span style={{ color: '#ED553B' }}>It</span>
          </h1>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold px-3 py-1.5 rounded-lg tracking-[0.2em] select-all"
              style={{ background: '#173F5F', border: '1px solid rgba(60,174,163,0.25)', color: '#f0f4f8' }}>{code}</span>
            <button onClick={copyLink} className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
              style={{
                background: copied ? 'rgba(246,213,92,0.1)' : '#173F5F',
                border: `1px solid ${copied ? 'rgba(246,213,92,0.3)' : 'rgba(60,174,163,0.25)'}`,
                color: copied ? '#F6D55C' : '#8bb8d0',
              }}>
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full">
          <div className="flex flex-col gap-4">
            {/* Players */}
            <section className="glass rounded-2xl p-4 overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold" style={{ color: '#f0f4f8' }}>Players</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: '#1a4a6e', color: '#3CAEA3' }}>
                  {connected}/{settings.max_players}
                </span>
              </div>
              <div className="space-y-1">
                {players.map((p) => {
                  const isMe = p.player_id === playerId;
                  const isPlayerHost = p.player_id === hostId;
                  return (
                    <div key={p.player_id}
                      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${!p.is_connected ? 'opacity-40' : ''}`}
                      style={{ background: isMe ? 'rgba(60,174,163,0.08)' : 'transparent', border: isMe ? '1px solid rgba(60,174,163,0.15)' : '1px solid transparent' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 shadow-sm"
                        style={{ backgroundColor: p.avatar_color }}>{initials(p.username)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold truncate" style={{ color: '#f0f4f8' }}>{p.username}</span>
                          {isMe && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0" style={{ color: '#3CAEA3', background: 'rgba(60,174,163,0.12)' }}>YOU</span>}
                          {isPlayerHost && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0" style={{ color: '#F6D55C', background: 'rgba(246,213,92,0.1)' }}>HOST</span>}
                        </div>
                        {!p.is_connected && <span className="text-[10px] font-medium" style={{ color: '#ED553B' }}>Reconnecting...</span>}
                      </div>
                      {isHost && !isMe && (
                        <button onClick={() => send('kick_player', { player_id: p.player_id })}
                          className="opacity-0 group-hover:opacity-100 text-[10px] font-bold px-2 py-1 rounded-lg transition-all shrink-0"
                          style={{ color: '#ED553B' }}>Kick</button>
                      )}
                    </div>
                  );
                })}
                {players.length < settings.max_players && (
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ border: '2px dashed rgba(60,174,163,0.25)' }}>
                      <span style={{ color: '#5a8fa8' }}>+</span>
                    </div>
                    <span className="text-xs italic" style={{ color: '#5a8fa8' }}>Waiting for players...</span>
                  </div>
                )}
              </div>
            </section>

            {/* Settings */}
            <section className="glass rounded-2xl p-4 overflow-hidden">
              <h2 className="text-sm font-bold mb-4" style={{ color: '#f0f4f8' }}>Settings</h2>
              <div className="space-y-3">
                {[
                  { id: 'rounds', label: 'Rounds', value: settings.rounds, options: Array.from({ length: MAX_ROUNDS }, (_, i) => ({ v: i + 1, l: `${i + 1}` })), key: 'rounds' },
                  { id: 'draw-time', label: 'Draw Time', value: settings.draw_time, options: DRAW_TIMES.map((t) => ({ v: t, l: `${t}s` })), key: 'draw_time' },
                  { id: 'max-players', label: 'Max Players', value: settings.max_players, options: PLAYER_LIMITS.map((n) => ({ v: n, l: `${n}` })), key: 'max_players' },
                ].map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3">
                    <label htmlFor={s.id} className="text-xs font-semibold" style={{ color: '#8bb8d0' }}>{s.label}</label>
                    <select id={s.id} value={s.value}
                      onChange={(e) => send('update_settings', { [s.key]: Number(e.target.value) })}
                      disabled={!isHost}
                      className="w-24 px-2 py-1.5 rounded-lg text-xs text-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-1 appearance-none"
                      style={{ backgroundColor: '#143752', border: '1px solid rgba(60,174,163,0.25)', color: '#f0f4f8' }}>
                      {s.options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                    </select>
                  </div>
                ))}
                {!isHost && <p className="text-[10px] text-center pt-1 italic" style={{ color: '#5a8fa8' }}>Only the host can change settings</p>}
              </div>
              <div className="my-4" style={{ borderTop: '1px solid rgba(60,174,163,0.12)' }} />
              {isHost ? (
                <button onClick={() => { setStarting(true); send('start_game', {}); }}
                  disabled={!canStart || starting}
                  className="btn-hover w-full py-3.5 rounded-xl font-bold text-sm transition-all"
                  style={{
                    background: canStart && !starting ? 'linear-gradient(135deg, #ED553B, #F6D55C)' : '#1a3a50',
                    color: canStart && !starting ? 'white' : '#5a8fa8',
                    boxShadow: canStart && !starting ? '0 4px 20px rgba(237,85,59,0.3)' : 'none',
                    cursor: canStart && !starting ? 'pointer' : 'not-allowed',
                  }}>
                  {starting ? 'Starting...' : connected < 2 ? `Need ${2 - connected} more player${2 - connected !== 1 ? 's' : ''}` : 'Start Game'}
                </button>
              ) : (
                <div className="text-center py-2">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: '#ED553B' }} />
                      <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: '#ED553B' }} />
                    </span>
                    <span className="text-xs font-semibold" style={{ color: '#8bb8d0' }}>Waiting for host</span>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Chat */}
          <section className="glass rounded-2xl p-4 flex flex-col min-h-[350px] overflow-hidden">
            <h2 className="text-sm font-bold mb-3" style={{ color: '#f0f4f8' }}>Chat</h2>
            <Chat messages={messages} players={players} onSend={(text) => send('send_guess', { text })} disabled={false} placeholder="Type a message..." />
          </section>
        </div>
      </main>
    </div>
  );
}
