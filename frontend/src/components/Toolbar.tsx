import { useGameStore } from '../store/gameStore';

const COLORS = [
  '#000000', '#FFFFFF', '#808080', '#C0C0C0',
  '#EF4444', '#DC2626', '#F97316', '#EAB308',
  '#22C55E', '#15803D', '#3B82F6', '#1D4ED8',
  '#8B5CF6', '#EC4899', '#92400E', '#F5F5DC',
];
const SIZES = [3, 8, 16] as const;

interface ToolbarProps { send: (event: string, data: Record<string, unknown>) => void; }

export default function Toolbar({ send }: ToolbarProps) {
  const tool = useGameStore((s) => s.tool);
  const brushColor = useGameStore((s) => s.brushColor);
  const brushSize = useGameStore((s) => s.brushSize);
  const setTool = useGameStore((s) => s.setTool);
  const setColor = useGameStore((s) => s.setBrushColor);
  const setSize = useGameStore((s) => s.setBrushSize);
  const triggerUndo = useGameStore((s) => s.triggerUndo);
  const triggerClear = useGameStore((s) => s.triggerClear);

  const tools = [
    { id: 'pen', label: 'Pen', d: 'M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z' },
    { id: 'eraser', label: 'Eraser', d: 'M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022 1.738 11.157a2.25 2.25 0 002.226 1.892h4.044a2.25 2.25 0 002.226-1.892l1.738-11.156.149.022a.75.75 0 10.23-1.483A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5z' },
    { id: 'fill', label: 'Fill', d: 'M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.896 28.896 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z' },
  ] as const;

  return (
    <div className="glass rounded-xl px-2.5 py-2 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Drawing tools">
      <div className="flex flex-wrap gap-0.5">
        {COLORS.map((c) => (
          <button key={c} onClick={() => setColor(c)} aria-label={`Color ${c}`}
            className="w-5 h-5 sm:w-6 sm:h-6 rounded-full transition-all"
            style={{
              backgroundColor: c,
              border: brushColor === c ? '2.5px solid #ED553B' : '2px solid rgba(60,174,163,0.2)',
              transform: brushColor === c ? 'scale(1.15)' : 'scale(1)',
            }} />
        ))}
      </div>
      <div className="w-px h-6" style={{ background: 'rgba(60,174,163,0.2)' }} />
      <div className="flex gap-1">
        {SIZES.map((s) => (
          <button key={s} onClick={() => setSize(s)} aria-label={`Size ${s}`}
            className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors"
            style={{ background: brushSize === s ? '#ED553B' : '#173F5F' }}>
            <div className="rounded-full" style={{ width: Math.min(s, 12), height: Math.min(s, 12), backgroundColor: brushSize === s ? 'white' : '#8bb8d0' }} />
          </button>
        ))}
      </div>
      <div className="w-px h-6" style={{ background: 'rgba(60,174,163,0.2)' }} />
      <div className="flex gap-0.5">
        {tools.map(({ id, label, d }) => (
          <button key={id} onClick={() => setTool(id)} aria-label={label} title={label}
            className="p-1.5 rounded-lg transition-colors"
            style={{ background: tool === id ? '#3CAEA3' : '#173F5F', color: tool === id ? 'white' : '#8bb8d0' }}>
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d={d} clipRule="evenodd" /></svg>
          </button>
        ))}
      </div>
      <div className="w-px h-6" style={{ background: 'rgba(60,174,163,0.2)' }} />
      <div className="flex gap-0.5">
        <button onClick={() => { triggerUndo(); send('undo_stroke', {}); }} aria-label="Undo" title="Undo"
          className="p-1.5 rounded-lg transition-colors" style={{ background: '#173F5F', color: '#8bb8d0' }}>
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M7.793 2.232a.75.75 0 01-.025 1.06L3.622 7.25h10.003a5.375 5.375 0 010 10.75H10.75a.75.75 0 010-1.5h2.875a3.875 3.875 0 000-7.75H3.622l4.146 3.957a.75.75 0 01-1.036 1.085l-5.5-5.25a.75.75 0 010-1.085l5.5-5.25a.75.75 0 011.06.025z" clipRule="evenodd" /></svg>
        </button>
        <button onClick={() => { triggerClear(); send('clear_canvas', {}); }} aria-label="Clear" title="Clear"
          className="p-1.5 rounded-lg transition-colors" style={{ background: 'rgba(237,85,59,0.12)', color: '#ED553B' }}>
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022 1.738 11.157a2.25 2.25 0 002.226 1.892h4.044a2.25 2.25 0 002.226-1.892l1.738-11.156.149.022a.75.75 0 10.23-1.483A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4z" clipRule="evenodd" /></svg>
        </button>
      </div>
    </div>
  );
}
