import type { RoomPlayer } from '../types';

interface PlayerListProps {
  players: RoomPlayer[];
  currentDrawer: string;
  guessedPlayers: string[];
  hostId: string;
}

export default function PlayerList({ players, currentDrawer, guessedPlayers, hostId }: PlayerListProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-1" role="list" aria-label="Players">
      {sorted.map((p, i) => {
        const isDrawing = p.player_id === currentDrawer;
        const guessed = guessedPlayers.includes(p.player_id);
        return (
          <div key={p.player_id} role="listitem"
            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${!p.is_connected ? 'opacity-35' : ''}`}
            style={{
              background: isDrawing ? 'rgba(60,174,163,0.1)' : 'rgba(23,63,95,0.4)',
              border: isDrawing ? '1px solid rgba(60,174,163,0.2)' : '1px solid transparent',
            }}>
            <span className="text-[9px] w-3 text-center font-mono tabular-nums shrink-0" style={{ color: '#5a8fa8' }}>{i + 1}</span>
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[8px] font-bold shrink-0"
              style={{ backgroundColor: p.avatar_color }}>{p.username.slice(0, 2).toUpperCase()}</div>
            <div className="flex-1 min-w-0">
              <span className="text-[11px] font-semibold truncate block" style={{ color: '#f0f4f8' }}>{p.username}</span>
              <span className="text-[9px] tabular-nums" style={{ color: '#8bb8d0' }}>{p.score} pts</span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              {isDrawing && (
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3" style={{ color: '#3CAEA3' }}>
                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                </svg>
              )}
              {guessed && (
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3" style={{ color: '#F6D55C' }}>
                  <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                </svg>
              )}
              {!p.is_connected && <span className="text-[8px] font-bold" style={{ color: '#ED553B' }}>DC</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
