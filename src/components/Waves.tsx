/**
 * Centimo gold waves: three layers that drift slowly and reshape when `shape` changes
 * (sign in ↔ sign up, or each setup step). The last layer is the page colour, so the waves melt into the form below.
 */
const SHAPES = [
  // [back layer, middle layer, front layer, page edge]: x shift, y shift, height stretch
  [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]],
  [[-90, 22, 0.85], [70, 26, 0.85], [-60, 22, 0.9], [40, 14, 0.9]],
  [[-40, -12, 1.1], [-50, 6, 1.05], [80, -8, 1.1], [-30, 6, 0.95]],
  [[60, 26, 0.85], [20, 20, 0.9], [-20, 18, 0.9], [70, 14, 0.9]],
  [[-120, -4, 1], [100, -20, 1.25], [30, -14, 1.15], [-60, 0, 1]],
];

const PATHS = [
  'M-200 120 C -120 60, -40 60, 40 110 S 200 170, 280 110 S 440 40, 600 100 V 400 H -200 Z',
  'M-200 170 C -100 120, 0 130, 90 175 S 260 220, 350 160 S 500 120, 600 150 V 400 H -200 Z',
  'M-200 215 C -110 180, -20 185, 70 220 S 240 250, 330 205 S 500 190, 600 215 V 400 H -200 Z',
  'M-200 262 C -100 238, 0 244, 100 262 S 280 284, 380 258 S 520 248, 600 262 V 400 H -200 Z',
];

export default function Waves({ shape = 0, className = '', id = 'w' }: { shape?: number; className?: string; id?: string }) {
  const s = SHAPES[shape % SHAPES.length];
  return (
    <svg className={`waves ${className}`} viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g1`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a2f12" /><stop offset="1" stopColor="#6b5418" /></linearGradient>
        <linearGradient id={`${id}-g2`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#a8841f" /><stop offset="0.6" stopColor="#d4af37" /><stop offset="1" stopColor="#b8932a" /></linearGradient>
        <linearGradient id={`${id}-g3`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ecd06a" /><stop offset="1" stopColor="#d4af37" /></linearGradient>
      </defs>
      {PATHS.map((d, i) => {
        const [x, y, k] = s[i];
        return (
          <g key={i} className={`wl wl${i + 1}`} style={{ transform: `translate(${x}px, ${y}px) scaleY(${k})` }}>
            <g className="wd"><path d={d} fill={i === 3 ? 'var(--wave-sheet, #141414)' : `url(#${id}-g${i + 1})`} /></g>
          </g>
        );
      })}
    </svg>
  );
}
