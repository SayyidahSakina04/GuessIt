import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { validatePlayer } from '../utils/api';
import Chat from '../components/Chat';
import PlayerList from '../components/PlayerList';
import WordPicker from '../components/WordPicker';
import Canvas from '../components/Canvas';
import Toolbar from '../components/Toolbar';
import Timer from '../components/Timer';
import TurnResults from '../components/TurnResults';
import GameResults from '../components/GameResults';

export default function Game() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const code = roomCode?.toUpperCase() || '';

  const {
    playerId, status, hostId, players, settings,
    currentDrawer, currentRound, currentTurn, turnOrder,
    currentWord, wordLength, hint, guessedPlayers,
    messages, wordChoices, turnResult, gameResult,
    guessDisabled, canvasSnapshot, remoteStrokes,
  } = useGameStore();

  const { send, disconnect } = useWebSocket(code);

  const isDrawer = playerId === currentDrawer;
  const totalTurns = turnOrder.length;
  const guessedCount = guessedPlayers.length;
  const totalGuessers = turnOrder.filter((pid) => pid !== currentDrawer).length;
  const drawerName = players.find((p) => p.player_id === currentDrawer)?.username || 'Someone';

  useEffect(() => {
    if (!playerId) { navigate(`/?code=${code}`); return; }
    validatePlayer(playerId).then((p) => {
      if (!p) { useGameStore.getState().clearPlayer(); navigate(`/?code=${code}`); }
    });
  }, [playerId, code, navigate]);

  useEffect(() => {
    if (status === 'LOBBY') navigate(`/room/${code}`);
  }, [status, code, navigate]);

  function handleLeave() { send('leave_room', {}); disconnect(); navigate('/'); }

  const chatDisabled = isDrawer || guessDisabled || (status !== 'DRAWING' && status !== 'PICKING_WORD');
  const chatPlaceholder = isDrawer ? "You're drawing!" : guessDisabled ? 'You guessed it!' : status !== 'DRAWING' ? 'Waiting...' : 'Type your guess...';

  const showBoard = status === 'DRAWING' || status === 'PICKING_WORD';
  const showTurnResults = status === 'TURN_RESULTS' && turnResult;
  const showGameResults = status === 'GAME_RESULTS' && gameResult;

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden" style={{ backgroundColor: '#0f2d45', color: '#f0f4f8' }}>
      <header className="shrink-0 z-10" style={{ borderBottom: '1px solid rgba(60,174,163,0.18)', background: 'rgba(15,45,69,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-[1400px] mx-auto px-3 py-2 flex items-center justify-between gap-2">
          <h1 className="text-lg font-black shrink-0">
            <span style={{ color: '#F6D55C' }}>Guess</span><span style={{ color: '#ED553B' }}>It</span>
          </h1>
          <div className="flex items-center gap-3 text-xs shrink-0">
            <span style={{ color: '#8bb8d0' }}>Rd <span className="font-bold" style={{ color: '#f0f4f8' }}>{currentRound + 1}</span><span style={{ color: '#5a8fa8' }}>/{settings.rounds}</span></span>
            <span style={{ color: 'rgba(60,174,163,0.3)' }}>|</span>
            <span style={{ color: '#8bb8d0' }}>Turn <span className="font-bold" style={{ color: '#f0f4f8' }}>{currentTurn + 1}</span><span style={{ color: '#5a8fa8' }}>/{totalTurns}</span></span>
          </div>
          <div className="flex-1 flex justify-center min-w-0">
            {status === 'DRAWING' && isDrawer && <span className="text-sm font-bold tracking-wide truncate" style={{ color: '#F6D55C' }}>{currentWord}</span>}
            {status === 'DRAWING' && !isDrawer && <span className="font-mono text-lg tracking-[0.3em] select-none truncate" style={{ color: '#3CAEA3' }}>{hint}</span>}
            {status === 'PICKING_WORD' && <span className="text-xs italic" style={{ color: '#8bb8d0' }}>Choosing word...</span>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {status === 'DRAWING' && (
              <span className="text-xs px-2 py-1 rounded-md" style={{ background: '#1a4a6e' }}>
                <span className="font-bold" style={{ color: '#ED553B' }}>{guessedCount}</span>
                <span style={{ color: '#5a8fa8' }}>/{totalGuessers}</span>
              </span>
            )}
            <button onClick={handleLeave} className="p-1.5 rounded-lg transition-colors" style={{ color: '#5a8fa8' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#ED553B'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = '#5a8fa8'; }}
              aria-label="Leave game">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z" clipRule="evenodd" />
                <path fillRule="evenodd" d="M19 10a.75.75 0 00-.75-.75H8.704l1.048-.943a.75.75 0 10-1.004-1.114l-2.5 2.25a.75.75 0 000 1.114l2.5 2.25a.75.75 0 101.004-1.114l-1.048-.943h9.546A.75.75 0 0019 10z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-hidden">
        {showBoard && (
          <div className="h-full flex flex-col md:flex-row max-w-[1400px] mx-auto">
            <aside className="hidden md:flex flex-col shrink-0 w-[180px] p-2 overflow-y-auto">
              <PlayerList players={players} currentDrawer={currentDrawer} guessedPlayers={guessedPlayers} hostId={hostId} />
            </aside>
            <div className="flex-1 flex flex-col min-h-0 min-w-0 p-2">
              {status === 'DRAWING' && (
                <>
                  <div className="mb-1.5 shrink-0"><Timer duration={settings.draw_time} /></div>
                  <div className="flex-1 min-h-0 flex flex-col"><Canvas isDrawer={isDrawer} send={send} remoteStrokes={remoteStrokes} canvasSnapshot={canvasSnapshot} /></div>
                  {isDrawer && <div className="mt-1.5 shrink-0"><Toolbar send={send} /></div>}
                </>
              )}
              {status === 'PICKING_WORD' && (
                <div className="flex-1 flex items-center justify-center">
                  {isDrawer && wordChoices.length > 0 ? (
                    <WordPicker words={wordChoices} onPick={(i) => send('pick_word', { word_index: i })} />
                  ) : (
                    <div className="text-center">
                      <div className="w-14 h-14 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ background: 'rgba(237,85,59,0.1)', border: '1px solid rgba(237,85,59,0.2)' }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6" style={{ color: '#ED553B' }}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
                        </svg>
                      </div>
                      <p className="text-lg font-bold mb-1" style={{ color: '#f0f4f8' }}>{drawerName} is choosing</p>
                      <p className="text-xs" style={{ color: '#8bb8d0' }}>Get ready to guess!</p>
                    </div>
                  )}
                </div>
              )}
            </div>
            <aside className="shrink-0 flex flex-col md:w-[260px]" style={{ borderTop: '1px solid rgba(60,174,163,0.15)', borderLeft: 'none' }}
              ref={(el) => { if (el && window.innerWidth >= 768) { el.style.borderTop = 'none'; el.style.borderLeft = '1px solid rgba(60,174,163,0.15)'; } }}>
              <div className="md:hidden overflow-x-auto shrink-0" style={{ borderBottom: '1px solid rgba(60,174,163,0.15)' }}>
                <div className="flex gap-1 p-2 min-w-max">
                  {[...players].sort((a, b) => b.score - a.score).map((p) => {
                    const isDrawing = p.player_id === currentDrawer;
                    const guessed = guessedPlayers.includes(p.player_id);
                    return (
                      <div key={p.player_id} className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] shrink-0 ${!p.is_connected ? 'opacity-40' : ''}`}
                        style={{ background: isDrawing ? 'rgba(60,174,163,0.1)' : '#173F5F', border: isDrawing ? '1px solid rgba(60,174,163,0.25)' : '1px solid transparent' }}>
                        <div className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[7px] font-bold"
                          style={{ backgroundColor: p.avatar_color }}>{p.username[0].toUpperCase()}</div>
                        <span className="font-semibold max-w-[4rem] truncate" style={{ color: '#f0f4f8' }}>{p.username}</span>
                        <span style={{ color: '#5a8fa8' }}>{p.score}</span>
                        {guessed && <span style={{ color: '#F6D55C' }}>&#10003;</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="flex-1 min-h-0 flex flex-col p-2 h-[200px] md:h-auto">
                <h2 className="text-[10px] font-bold uppercase tracking-wider mb-2 shrink-0" style={{ color: '#3CAEA3' }}>Chat</h2>
                <Chat messages={messages} players={players} onSend={(text) => send('send_guess', { text })} disabled={chatDisabled} placeholder={chatPlaceholder} />
              </div>
            </aside>
          </div>
        )}
        {showTurnResults && (
          <div className="h-full flex items-center justify-center p-4">
            <TurnResults result={turnResult} players={players} currentDrawer={currentDrawer} />
          </div>
        )}
        {showGameResults && (
          <div className="h-full flex items-center justify-center p-4">
            <GameResults result={gameResult} isHost={playerId === hostId} onPlayAgain={() => send('play_again', {})} onLeave={handleLeave} />
          </div>
        )}
      </main>
    </div>
  );
}
