/**
 * Centi — Centimo's mascot. The split coin from the logo, with a face, little arms and feet.
 * Pure SVG + CSS so it stays crisp at any size and costs nothing to load.
 */
export type Mood = 'happy' | 'wave' | 'think' | 'wow' | 'cheer' | 'sleep';

// The two halves of the logo coin (same geometry as brand/centimo/split-coin-intro-mark.svg).
const LEFT = 'M56.24 15 L36.96 92.32 A40 40 0 0 1 56.24 15 Z';
const RIGHT = 'M43.76 85.01 L63.04 7.68 A40 40 0 0 1 43.76 85.01 Z';

export function Mascot({ mood = 'happy', size = 64, className = '', title }: { mood?: Mood; size?: number; className?: string; title?: string }) {
  const closed = mood === 'cheer' || mood === 'sleep';
  return (
    <svg className={`mascot m-${mood} ${className}`} width={size} height={size} viewBox="-6 -10 112 122" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <g className="m-body">
        {/* feet */}
        <ellipse cx="38" cy="101" rx="9" ry="4.5" className="m-foot" />
        <ellipse cx="62" cy="99" rx="9" ry="4.5" className="m-foot" />
        {/* arms */}
        <path className="m-arm m-arm-l" d={mood === 'cheer' ? 'M12 50 Q2 36 6 22' : mood === 'think' ? 'M14 60 Q26 74 40 70' : 'M12 56 Q2 62 0 72'} />
        <path className="m-arm m-arm-r" d={mood === 'cheer' || mood === 'wave' ? 'M88 46 Q100 34 96 20' : 'M88 54 Q98 60 100 70'} />
        {/* coin */}
        <path d={LEFT} className="m-gold" />
        <path d={RIGHT} className="m-gold" />
        <path d={LEFT} className="m-shade" />
        {/* face */}
        <g className="m-face">
          {closed ? (
            <>
              <path className="m-line" d="M29 47 Q35 41 41 47" />
              <path className="m-line" d="M59 43 Q65 37 71 43" />
            </>
          ) : (
            <g className="m-eyes">
              <ellipse cx="35" cy={mood === 'think' ? 44 : 47} rx="4.6" ry={mood === 'wow' ? 6.2 : 5.6} className="m-ink" />
              <ellipse cx="65" cy={mood === 'think' ? 40 : 43} rx="4.6" ry={mood === 'wow' ? 6.2 : 5.6} className="m-ink" />
              <circle cx="36.6" cy={mood === 'think' ? 42 : 45} r="1.6" fill="#fff" />
              <circle cx="66.6" cy={mood === 'think' ? 38 : 41} r="1.6" fill="#fff" />
            </g>
          )}
          <ellipse cx="27" cy="59" rx="5" ry="3" className="m-cheek" />
          <ellipse cx="74" cy="54" rx="5" ry="3" className="m-cheek" />
          {mood === 'wow' ? <ellipse cx="50" cy="62" rx="5" ry="6" className="m-ink" />
            : mood === 'think' ? <path className="m-line" d="M44 62 Q50 59 56 61" />
            : mood === 'sleep' ? <path className="m-line" d="M44 61 Q50 64 56 60" />
            : <path className="m-mouth" d="M38 58 Q50 72 63 55 Q50 63 38 58 Z" />}
        </g>
        {mood === 'cheer' && <g className="m-spark"><path d="M92 6 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" /><path d="M6 4 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" /></g>}
        {mood === 'sleep' && <text x="78" y="16" className="m-z">z</text>}
      </g>
    </svg>
  );
}
