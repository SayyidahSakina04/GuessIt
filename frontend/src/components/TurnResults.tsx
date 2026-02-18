import type { TurnResult, RoomPlayer } from '../types';

interface TurnResultsProps {
  result: TurnResult;
  players: RoomPlayer[];
  currentDrawer: string;
}

export default function TurnResults({ result, players, currentDrawer }: TurnResultsProps) {
  const map = new Map(players.map((p) => [p.player_id, p]));
  const name = (id: string) => map.get(id)?.username || '?';
  const avatarColor = (id: string) => map.get(id)?.avatar_color || '#3CAEA3';

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="glass rounded-2xl overflow-hidden">
        <div className="px-5 pt-5 pb-3 text-center">
          <div className="w-10 h-10 mx-auto mb-3 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(246,213,92,0.1)', border: '1px solid rgba(246,213,92,0.2)' }}>
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5" style={{ color: '#F6D55C' }}>
              <path fillRule="evenodd" d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637 3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382-1.831-4.401z" clipRule="evenodd" />
            </svg>
          </div>
          <h2 className="text-base font-bold mb-1" style={{ color: '#f0f4f8' }}>Turn Results</h2>
          <p className="text-sm">
            <span style={{ color: '#8bb8d0' }}>The word was </span>
            <span className="font-bold" style={{ color: '#3CAEA3' }}>{result.word}</span>
          </p>
        </div>
        <div className="px-4 pb-3">
          {result.nobody_guessed ? (
            <div className="text-center py-4">
              <p className="font-semibold text-sm" style={{ color: '#ED553B' }}>Nobody guessed it!</p>
            </div>
          ) : (
            <div className="space-y-1">
              {result.guessers.map((g) => (
                <div key={g.player_id} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: 'rgba(23,63,95,0.5)' }}>
                  <span className="text-xs font-bold tabular-nums w-5 text-center" style={{ color: '#5a8fa8' }}>#{g.position}</span>
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[7px] font-bold shrink-0"
                    style={{ backgroundColor: avatarColor(g.player_id) }}>{name(g.player_id).slice(0, 2).toUpperCase()}</div>
                  <span className="flex-1 text-xs font-medium truncate" style={{ color: '#f0f4f8' }}>{name(g.player_id)}</span>
                  <span className="font-bold text-xs tabular-nums shrink-0" style={{ color: '#F6D55C' }}>+{g.points}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="px-4 py-3" style={{ borderTop: '1px solid rgba(60,174,163,0.12)' }}>
          <div className="flex items-center gap-2 px-3">
            <div className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[7px] font-bold shrink-0"
              style={{ backgroundColor: avatarColor(currentDrawer) }}>{name(currentDrawer).slice(0, 2).toUpperCase()}</div>
            <span className="flex-1 text-xs truncate" style={{ color: '#8bb8d0' }}>
              {name(currentDrawer)} <span style={{ color: '#5a8fa8' }}>(drawer)</span>
            </span>
            <span className="font-bold text-xs tabular-nums shrink-0" style={{ color: '#ED553B' }}>+{result.drawer_points}</span>
          </div>
        </div>
        <div className="px-5 pb-4 pt-1 text-center">
          <p className="text-[10px] animate-pulse" style={{ color: '#5a8fa8' }}>Next turn starting...</p>
        </div>
      </div>
    </div>
  );
}
