import type { GameResult } from '../types';

interface GameResultsProps {
  result: GameResult;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
}

const PODIUM_STYLES = [
  { bg: 'rgba(246,213,92,0.08)', border: 'rgba(246,213,92,0.2)', color: '#F6D55C' },
  { bg: 'rgba(139,184,208,0.08)', border: 'rgba(139,184,208,0.2)', color: '#8bb8d0' },
  { bg: 'rgba(237,85,59,0.08)', border: 'rgba(237,85,59,0.2)', color: '#ED553B' },
];

export default function GameResults({ result, isHost, onPlayAgain, onLeave }: GameResultsProps) {
  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="glass rounded-2xl overflow-hidden">
        <div className="px-5 pt-5 pb-3 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(246,213,92,0.1)', border: '1px solid rgba(246,213,92,0.25)' }}>
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6" style={{ color: '#F6D55C' }}>
              <path fillRule="evenodd" d="M5.166 2.621v.858c-1.035.148-2.059.33-3.071.543a.75.75 0 00-.584.859 6.753 6.753 0 006.138 5.6 6.73 6.73 0 002.743 1.346A6.707 6.707 0 019.279 15H8.54c-1.036 0-1.875.84-1.875 1.875V19.5h-.75a.75.75 0 000 1.5h12.75a.75.75 0 000-1.5h-.75v-2.625c0-1.036-.84-1.875-1.875-1.875h-.739a6.707 6.707 0 01-1.112-3.173 6.73 6.73 0 002.743-1.347 6.753 6.753 0 006.139-5.6.75.75 0 00-.585-.858 47.077 47.077 0 00-3.07-.543V2.62a.75.75 0 00-.658-.744 49.22 49.22 0 00-6.093-.377c-2.063 0-4.096.128-6.093.377a.75.75 0 00-.657.744z" clipRule="evenodd" />
            </svg>
          </div>
          <h2 className="text-xl font-black mb-1" style={{ color: '#f0f4f8' }}>Game Over</h2>
          {result.winner && (
            <p className="text-xs" style={{ color: '#8bb8d0' }}>
              <span className="font-semibold" style={{ color: '#F6D55C' }}>{result.winner}</span> wins!
            </p>
          )}
        </div>
        <div className="px-4 pb-4 space-y-1">
          {result.final_scores.map((p, i) => {
            const style = i < 3 ? PODIUM_STYLES[i] : null;
            return (
              <div key={p.player_id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                style={{ background: style ? style.bg : 'rgba(23,63,95,0.4)', border: style ? `1px solid ${style.border}` : '1px solid transparent' }}>
                <span className="text-xs font-bold tabular-nums w-5 text-center shrink-0" style={{ color: style?.color || '#5a8fa8' }}>#{i + 1}</span>
                <span className="flex-1 text-sm font-semibold truncate" style={{ color: '#f0f4f8' }}>{p.username}</span>
                <span className="text-sm font-bold tabular-nums shrink-0" style={{ color: '#8bb8d0' }}>
                  {p.score}<span className="text-[10px] ml-0.5" style={{ color: '#5a8fa8' }}>pts</span>
                </span>
              </div>
            );
          })}
        </div>
        <div className="px-4 pb-4 flex gap-2">
          {isHost && (
            <button onClick={onPlayAgain}
              className="btn-hover flex-1 py-2.5 font-bold text-sm rounded-xl transition-all active:scale-[0.98]"
              style={{ background: 'linear-gradient(135deg, #ED553B, #F6D55C)', color: 'white', boxShadow: '0 4px 12px rgba(237,85,59,0.3)' }}>
              Play Again
            </button>
          )}
          <button onClick={onLeave}
            className={`btn-hover ${isHost ? 'flex-1' : 'w-full'} py-2.5 font-bold text-sm rounded-xl transition-all active:scale-[0.98]`}
            style={{ background: '#173F5F', color: '#8bb8d0', border: '1px solid rgba(60,174,163,0.2)' }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#1a4a6e'; e.currentTarget.style.color = '#f0f4f8'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#173F5F'; e.currentTarget.style.color = '#8bb8d0'; }}>
            Leave
          </button>
        </div>
        {!isHost && (
          <div className="px-5 pb-4 text-center">
            <p className="text-[10px]" style={{ color: '#5a8fa8' }}>Waiting for host to start a new game...</p>
          </div>
        )}
      </div>
    </div>
  );
}
