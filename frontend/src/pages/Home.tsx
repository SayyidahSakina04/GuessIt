import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { createPlayer, validatePlayer, createRoom, quickPlay } from '../utils/api';

const NAME_MIN = 2;
const NAME_MAX = 20;
const CODE_LENGTH = 6;
const NAME_PATTERN = /^[a-zA-Z0-9 ]+$/;

function Spinner({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export default function Home() {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState<'quick' | 'create' | 'join' | null>(null);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { playerId, username, setPlayer } = useGameStore();
  const { disconnect } = useWebSocket(null);

  useEffect(() => { disconnect(); }, [disconnect]);
  useEffect(() => {
    if (username) setName(username);
    const code = searchParams.get('code');
    if (code) setJoinCode(code.toUpperCase().slice(0, CODE_LENGTH));
  }, [username, searchParams]);

  useEffect(() => {
    if (playerId) {
      validatePlayer(playerId).then((p) => {
        if (!p) useGameStore.getState().clearPlayer();
      });
    }
  }, [playerId]);

  const trimmed = name.trim();
  const nameOk = trimmed.length >= NAME_MIN && trimmed.length <= NAME_MAX && NAME_PATTERN.test(trimmed);
  const codeOk = joinCode.trim().length === CODE_LENGTH;
  const busy = loading !== null;

  function nameError(): string | null {
    if (trimmed.length === 0) return null;
    if (trimmed.length < NAME_MIN) return `At least ${NAME_MIN} characters`;
    if (!NAME_PATTERN.test(trimmed)) return 'Letters, numbers & spaces only';
    return null;
  }

  async function ensurePlayer(): Promise<string> {
    if (!nameOk) throw new Error(`Name must be ${NAME_MIN}-${NAME_MAX} characters.`);
    if (playerId) {
      const existing = await validatePlayer(playerId);
      if (existing && existing.username === trimmed) return playerId;
    }
    const result = await createPlayer(trimmed);
    setPlayer(result.player_id, result.username, result.avatar_color);
    return result.player_id;
  }

  async function handleAction(action: 'quick' | 'create' | 'join') {
    setError('');
    setLoading(action);
    try {
      await ensurePlayer();
      if (action === 'quick') {
        const { room_code } = await quickPlay();
        navigate(`/room/${room_code}`);
      } else if (action === 'create') {
        const { room_code } = await createRoom();
        navigate(`/room/${room_code}`);
      } else {
        const code = joinCode.trim().toUpperCase();
        if (code.length !== CODE_LENGTH) throw new Error(`Room codes are ${CODE_LENGTH} characters.`);
        navigate(`/room/${code}`);
      }
    } catch (e) {
      setError((e as Error).message || 'Something went wrong.');
    } finally {
      setLoading(null);
    }
  }

  const ne = nameError();

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-4 py-8 relative overflow-hidden"
      style={{ background: 'linear-gradient(160deg, #0f2d45 0%, #173F5F 35%, #0f2d45 100%)' }}>

      {/* Background orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute top-[10%] -left-32 w-[500px] h-[500px] rounded-full blur-[120px] animate-float-slower"
          style={{ background: 'radial-gradient(circle, rgba(60,174,163,0.1) 0%, transparent 70%)' }} />
        <div className="absolute bottom-[5%] -right-32 w-[450px] h-[450px] rounded-full blur-[100px] animate-float-slow"
          style={{ background: 'radial-gradient(circle, rgba(237,85,59,0.08) 0%, transparent 70%)' }} />
        <div className="absolute top-[60%] left-[20%] w-[300px] h-[300px] rounded-full blur-[80px] animate-float-slow delay-300"
          style={{ background: 'radial-gradient(circle, rgba(246,213,92,0.06) 0%, transparent 70%)' }} />
      </div>

      <div className="relative w-full max-w-md z-10">
        {/* Hero */}
        <div className="text-center mb-8 animate-fade-in-up">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-6"
            style={{ background: 'linear-gradient(135deg, #ED553B 0%, #F6D55C 100%)', boxShadow: '0 12px 40px rgba(237,85,59,0.3)' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.8} className="w-10 h-10">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
            </svg>
          </div>
          <h1 className="text-6xl font-black tracking-tight mb-3 leading-none">
            <span style={{ color: '#F6D55C' }}>Guess</span><span style={{ color: '#ED553B' }}>It</span>
          </h1>
          <p className="text-base font-medium" style={{ color: '#8bb8d0' }}>
            Draw, guess &amp; play with friends
          </p>
        </div>

        {/* Card */}
        <div className="glass-strong rounded-3xl p-8 animate-scale-in delay-200">
          {/* Name */}
          <div className="mb-6 animate-fade-in delay-300">
            <label htmlFor="name" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] mb-2.5"
              style={{ color: '#3CAEA3' }}>
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
                <path d="M10 8a3 3 0 100-6 3 3 0 000 6zM3.465 14.493a1.23 1.23 0 00.41 1.412A9.957 9.957 0 0010 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 00-13.074.003z" />
              </svg>
              Your name
            </label>
            <input id="name" type="text" value={name}
              onChange={(e) => { setName(e.target.value); setError(''); }}
              placeholder="Enter your name..."
              maxLength={NAME_MAX} autoComplete="off" spellCheck={false} disabled={busy}
              aria-required="true" aria-invalid={ne ? 'true' : undefined}
              className="w-full px-4 py-3.5 rounded-xl text-sm font-medium transition-all focus:outline-none disabled:opacity-40"
              style={{ backgroundColor: '#143752', border: `1.5px solid ${ne ? '#ED553B' : 'rgba(60,174,163,0.3)'}`, color: '#f0f4f8' }}
              onFocus={(e) => { e.currentTarget.style.borderColor = ne ? '#ED553B' : '#3CAEA3'; e.currentTarget.style.boxShadow = `0 0 0 3px ${ne ? 'rgba(237,85,59,0.12)' : 'rgba(60,174,163,0.12)'}`; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = ne ? '#ED553B' : 'rgba(60,174,163,0.3)'; e.currentTarget.style.boxShadow = 'none'; }}
              onKeyDown={(e) => e.key === 'Enter' && nameOk && !busy && handleAction('quick')}
            />
            {ne && <p className="mt-2 text-[11px] font-semibold" style={{ color: '#ED553B' }}>{ne}</p>}
          </div>

          {/* Error */}
          {error && (
            <div className="mb-5 px-4 py-3 rounded-xl text-xs font-medium flex items-start gap-2.5 animate-fade-in overflow-hidden" role="alert"
              style={{ background: 'rgba(237,85,59,0.08)', border: '1px solid rgba(237,85,59,0.2)', color: '#ED553B' }}>
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
              <span className="break-words min-w-0">{error}</span>
            </div>
          )}

          {/* Buttons */}
          <div className="space-y-3 mb-7 animate-fade-in delay-400">
            <button onClick={() => handleAction('quick')} disabled={busy || !nameOk}
              className="btn-hover w-full py-4 rounded-2xl font-bold text-[15px] text-white transition-all disabled:opacity-20 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 overflow-hidden"
              style={{
                background: busy || !nameOk ? '#2a4a60' : 'linear-gradient(135deg, #ED553B 0%, #f06e55 100%)',
                boxShadow: nameOk && !busy ? '0 8px 30px rgba(237,85,59,0.3)' : 'none',
              }}>
              {loading === 'quick' ? <><Spinner className="w-5 h-5" /> Finding game...</> : (
                <>
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                  </svg>
                  Quick Play
                </>
              )}
            </button>

            <button onClick={() => handleAction('create')} disabled={busy || !nameOk}
              className="btn-hover w-full py-3.5 rounded-2xl font-bold text-sm transition-all disabled:opacity-20 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 overflow-hidden"
              style={{
                background: busy || !nameOk ? '#1a3a50' : '#1a4a6e',
                color: '#f0f4f8',
                border: '1px solid rgba(60,174,163,0.15)',
              }}
              onMouseEnter={(e) => { if (nameOk && !busy) { e.currentTarget.style.background = '#2874b4'; e.currentTarget.style.borderColor = 'rgba(60,174,163,0.3)'; } }}
              onMouseLeave={(e) => { if (nameOk && !busy) { e.currentTarget.style.background = '#1a4a6e'; e.currentTarget.style.borderColor = 'rgba(60,174,163,0.15)'; } }}>
              {loading === 'create' ? <><Spinner className="w-5 h-5" /> Creating...</> : (
                <>
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
                  </svg>
                  Create Private Room
                </>
              )}
            </button>
          </div>

          {/* Divider */}
          <div className="relative mb-7 animate-fade-in delay-400">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full" style={{ borderTop: '1px solid rgba(60,174,163,0.18)' }} />
            </div>
            <div className="relative flex justify-center">
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] rounded-full py-0.5"
                style={{ backgroundColor: 'rgba(23,63,95,0.95)', color: '#5a8fa8' }}>
                or join with code
              </span>
            </div>
          </div>

          {/* Join */}
          <div className="flex gap-2.5 animate-fade-in delay-500">
            <input type="text" value={joinCode}
              onChange={(e) => { setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)); setError(''); }}
              placeholder="ABCDEF" maxLength={CODE_LENGTH} autoComplete="off" disabled={busy}
              className="flex-1 min-w-0 px-4 py-3.5 rounded-xl text-sm uppercase tracking-[0.25em] text-center font-mono font-bold transition-all focus:outline-none disabled:opacity-40"
              style={{ backgroundColor: '#143752', border: '1.5px solid rgba(60,174,163,0.3)', color: '#f0f4f8' }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#3CAEA3'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(60,174,163,0.12)'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(60,174,163,0.3)'; e.currentTarget.style.boxShadow = 'none'; }}
              onKeyDown={(e) => e.key === 'Enter' && nameOk && codeOk && !busy && handleAction('join')}
            />
            <button onClick={() => handleAction('join')} disabled={busy || !nameOk || !codeOk}
              className="btn-hover px-6 py-3.5 rounded-xl font-bold text-sm transition-all disabled:opacity-20 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
              style={{
                background: busy || !nameOk || !codeOk ? '#1a3a50' : '#3CAEA3',
                color: 'white',
                boxShadow: nameOk && codeOk && !busy ? '0 4px 15px rgba(60,174,163,0.25)' : 'none',
              }}
              onMouseEnter={(e) => { if (nameOk && codeOk && !busy) e.currentTarget.style.background = '#4cc4b8'; }}
              onMouseLeave={(e) => { if (nameOk && codeOk && !busy) e.currentTarget.style.background = '#3CAEA3'; }}>
              {loading === 'join' ? <Spinner className="w-4 h-4" /> : (
                <>
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path fillRule="evenodd" d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z" clipRule="evenodd" />
                    <path fillRule="evenodd" d="M6 10a.75.75 0 01.75-.75h9.546l-1.048-.943a.75.75 0 111.004-1.114l2.5 2.25a.75.75 0 010 1.114l-2.5 2.25a.75.75 0 11-1.004-1.114l1.048-.943H6.75A.75.75 0 016 10z" clipRule="evenodd" />
                  </svg>
                  Join
                </>
              )}
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] font-medium mt-8 animate-fade-in delay-500" style={{ color: '#5a8fa8' }}>
          No sign-up needed &mdash; just pick a name and play
        </p>
      </div>
    </div>
  );
}
