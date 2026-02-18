import { useState, useEffect } from 'react';

const TIMEOUT = 15;

interface WordPickerProps {
  words: string[];
  onPick: (index: number) => void;
}

export default function WordPicker({ words, onPick }: WordPickerProps) {
  const [timeLeft, setTimeLeft] = useState(TIMEOUT);
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setTimeLeft((v) => { if (v <= 1) { clearInterval(t); return 0; } return v - 1; });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  function select(i: number) {
    if (picked) return;
    setPicked(true);
    onPick(i);
  }

  const pct = (timeLeft / TIMEOUT) * 100;
  const barColor = pct > 50 ? '#3CAEA3' : pct > 25 ? '#F6D55C' : '#ED553B';

  return (
    <div className="text-center max-w-md mx-auto">
      <div className="w-14 h-14 mx-auto mb-4 rounded-full flex items-center justify-center"
        style={{ background: 'rgba(60,174,163,0.1)', border: '1px solid rgba(60,174,163,0.2)' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6" style={{ color: '#3CAEA3' }}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      </div>
      <h2 className="text-lg font-bold mb-1" style={{ color: '#f0f4f8' }}>Choose a word</h2>
      <p className="text-xs mb-4" style={{ color: '#8bb8d0' }}>Pick the word you want to draw</p>
      <div className="flex items-center gap-2 max-w-[200px] mx-auto mb-6">
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: '#173F5F' }}>
          <div className="h-full rounded-full transition-all duration-1000 ease-linear" style={{ width: `${pct}%`, backgroundColor: barColor }} />
        </div>
        <span className="text-[10px] font-mono font-bold tabular-nums" style={{ color: barColor }}>{timeLeft}s</span>
      </div>
      <div className="flex gap-3 justify-center flex-wrap">
        {words.map((word, i) => (
          <button key={i} onClick={() => select(i)} disabled={picked}
            className="px-6 py-4 rounded-xl text-base font-bold transition-all border-2 overflow-hidden"
            style={{
              background: picked ? 'rgba(23,63,95,0.5)' : '#173F5F',
              borderColor: picked ? 'rgba(60,174,163,0.1)' : 'rgba(60,174,163,0.25)',
              color: picked ? '#5a8fa8' : '#f0f4f8',
              cursor: picked ? 'not-allowed' : 'pointer',
              opacity: picked ? 0.5 : 1,
            }}
            onMouseEnter={(e) => { if (!picked) { e.currentTarget.style.background = '#ED553B'; e.currentTarget.style.borderColor = '#ED553B'; e.currentTarget.style.color = 'white'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(237,85,59,0.25)'; } }}
            onMouseLeave={(e) => { if (!picked) { e.currentTarget.style.background = '#173F5F'; e.currentTarget.style.borderColor = 'rgba(60,174,163,0.25)'; e.currentTarget.style.color = '#f0f4f8'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; } }}>
            {word}
          </button>
        ))}
      </div>
      {picked && <p className="mt-4 text-xs font-medium animate-pulse" style={{ color: '#F6D55C' }}>Starting round...</p>}
    </div>
  );
}
