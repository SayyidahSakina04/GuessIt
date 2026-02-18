import { useState, useEffect } from 'react';

interface TimerProps { duration: number; }

export default function Timer({ duration }: TimerProps) {
  const [timeLeft, setTimeLeft] = useState(duration);

  useEffect(() => {
    setTimeLeft(duration);
    const t = setInterval(() => {
      setTimeLeft((v) => { if (v <= 0) { clearInterval(t); return 0; } return v - 1; });
    }, 1000);
    return () => clearInterval(t);
  }, [duration]);

  const pct = duration > 0 ? (timeLeft / duration) * 100 : 0;
  const barColor = pct > 50 ? '#3CAEA3' : pct > 25 ? '#F6D55C' : '#ED553B';
  const textColor = pct > 50 ? '#3CAEA3' : pct > 25 ? '#F6D55C' : '#ED553B';

  return (
    <div className="flex items-center gap-2" role="timer" aria-label={`${timeLeft} seconds left`}>
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: '#173F5F' }}>
        <div className="h-full rounded-full transition-all duration-1000 ease-linear" style={{ width: `${pct}%`, backgroundColor: barColor }} />
      </div>
      <span className={`text-xs font-mono font-bold tabular-nums min-w-[2rem] text-right ${pct <= 25 && timeLeft > 0 ? 'animate-pulse' : ''}`}
        style={{ color: textColor }}>
        {timeLeft}s
      </span>
    </div>
  );
}
