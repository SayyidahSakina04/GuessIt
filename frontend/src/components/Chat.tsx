import { useState, useRef, useEffect } from 'react';
import type { ChatMessage, RoomPlayer } from '../types';

const MAX_LEN = 200;

interface ChatProps {
  messages: ChatMessage[];
  players: RoomPlayer[];
  onSend: (text: string) => void;
  disabled: boolean;
  placeholder?: string;
}

export default function Chat({ messages, players, onSend, disabled, placeholder }: ChatProps) {
  const [text, setText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);

  const playerMap = useRef(new Map<string, RoomPlayer>());
  useEffect(() => {
    const m = new Map<string, RoomPlayer>();
    for (const p of players) m.set(p.player_id, p);
    playerMap.current = m;
  }, [players]);

  useEffect(() => {
    if (atBottom && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, atBottom]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || disabled) return;
    onSend(t);
    setText('');
  }

  return (
    <div className="flex flex-col flex-1 min-h-0" role="log" aria-label="Chat">
      <div className="relative flex-1 min-h-0">
        <div ref={scrollRef} onScroll={onScroll} className="absolute inset-0 overflow-y-auto space-y-px pr-0.5">
          {messages.length === 0 && (
            <p className="text-center text-[10px] py-6 select-none" style={{ color: '#5a8fa8' }}>No messages yet</p>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className="text-[11px] break-words py-0.5 px-1.5 rounded"
              style={{ background: msg.type === 'correct' ? 'rgba(246,213,92,0.06)' : 'transparent' }}>
              {msg.type === 'system' && <span className="italic" style={{ color: '#8bb8d0' }}>{msg.text}</span>}
              {msg.type === 'correct' && <span className="font-bold" style={{ color: '#F6D55C' }}>{msg.text}</span>}
              {msg.type === 'chat' && msg.player_id && (() => {
                const p = playerMap.current.get(msg.player_id);
                return (
                  <>
                    <span className="font-bold" style={{ color: p?.avatar_color || '#8bb8d0' }}>{p?.username || '?'}:</span>{' '}
                    <span style={{ color: '#f0f4f8' }}>{msg.text}</span>
                  </>
                );
              })()}
            </div>
          ))}
        </div>
        {!atBottom && messages.length > 0 && (
          <button onClick={() => { scrollRef.current && (scrollRef.current.scrollTop = scrollRef.current.scrollHeight); setAtBottom(true); }}
            className="absolute bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 text-[9px] rounded-full shadow font-bold"
            style={{ background: '#ED553B', color: 'white' }}>
            New messages
          </button>
        )}
      </div>
      <form onSubmit={submit} className="flex gap-1.5 mt-1.5 shrink-0">
        <input type="text" value={text} onChange={(e) => setText(e.target.value)}
          disabled={disabled} placeholder={disabled ? (placeholder || 'Disabled') : 'Type your guess...'}
          maxLength={MAX_LEN} autoComplete="off"
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-[11px] focus:outline-none focus:ring-1 disabled:opacity-30 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#143752', border: '1px solid rgba(60,174,163,0.2)', color: '#f0f4f8' }} />
        <button type="submit" disabled={disabled || !text.trim()}
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all disabled:opacity-25 disabled:cursor-not-allowed"
          style={{ background: disabled || !text.trim() ? '#1a3a50' : '#ED553B', color: 'white' }}>
          Send
        </button>
      </form>
    </div>
  );
}
