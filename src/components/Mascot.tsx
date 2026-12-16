/**
 * Centi — Centimo's mascot. The split coin from the logo, turned on its side: the top half is the head,
 * the bottom half is the body, and the gap between them is the neck, where Centi wears a tie.
 * Pure SVG + CSS: crisp at any size, nothing to load.
 */
export type Mood = 'happy' | 'wave' | 'think' | 'wow' | 'cheer' | 'sleep';

// The logo's two halves (same geometry as brand/centimo/split-coin-intro-mark.svg), turned 90° so the slash lies
// almost flat: it runs from the left, gently down to the right (about 14°), like a collar line.
const HEAD = 'M43.76 85.01 L63.04 7.68 A40 40 0 0 1 43.76 85.01 Z';
const BODY = 'M56.24 15 L36.96 92.32 A40 40 0 0 1 56.24 15 Z';
const TURN = 'rotate(-90 50 50)';
const NECK = { x: 50, y: 50, angle: 14 }; // centre of the gap, and its tilt

/** `head`: just Centi's head (face and collar knot), no body, arms or feet: for small round spots like the menu. */
export function Mascot({ mood = 'happy', size = 64, className = '', title, head = false }: { mood?: Mood; size?: number; className?: string; title?: string; head?: boolean }) {
  const closed = mood === 'cheer' || mood === 'sleep';
  const up = mood === 'cheer';
  return (
    <svg className={`mascot m-${mood} ${className}`} width={size} height={size} viewBox={head ? '6 -14 88 88' : '-8 -6 116 112'} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <g className="m-body">
        {!head && <>
        {/* feet */}
        <ellipse cx="40" cy="97" rx="9" ry="4.5" className="m-foot" />
        <ellipse cx="66" cy="97" rx="9" ry="4.5" className="m-foot" />
        {/* arms, from the body */}
        <path className="m-arm m-arm-l" d={up ? 'M17 64 Q5 52 8 38' : mood === 'think' ? 'M18 70 Q30 80 40 72' : 'M17 68 Q6 74 3 84'} />
        <path className="m-arm m-arm-r" d={up || mood === 'wave' ? 'M90 66 Q103 54 99 40' : 'M90 70 Q101 76 104 86'} />
        </>}
        {/* body and head: the two halves of the coin */}
        <g transform={TURN}>
          {!head && <path d={BODY} className="m-gold m-lower" />}
          <path d={HEAD} className="m-gold" />
        </g>
        {/* the tie: knot and collar sit in the gap, the blade hangs down the body */}
        {!head && (
          <g className="m-tie-swing">
            <path className="m-tie-blade" d="M48.2 53.6 L53.8 53.6 L57.4 72 L51 79 L44.6 72 Z" />
            <path className="m-tie-stripe" d="M46.6 63 L55.4 59.6 M46 70.6 L56.4 66.6" />
          </g>
        )}
        <g transform={`rotate(${NECK.angle} ${NECK.x} ${NECK.y})`}>
          <path className="m-collar" d="M39.5 47.2 L50 50.4 L43 53.6 Z M60.5 47.2 L50 50.4 L57 53.6 Z" />
          <path className="m-tie-knot" d="M46.2 47.4 L53.8 47.4 L52.6 54 L47.4 54 Z" />
        </g>
        {/* face, on the head */}
        <g className="m-face">
          {closed ? (
            <>
              <path className="m-line" d="M30 27 Q36 21 42 27" />
              <path className="m-line" d="M58 27 Q64 21 70 27" />
            </>
          ) : (
            <g className="m-eyes">
              <ellipse cx="36" cy={mood === 'think' ? 24 : 27} rx="4.6" ry={mood === 'wow' ? 6.2 : 5.6} className="m-ink" />
              <ellipse cx="64" cy={mood === 'think' ? 24 : 27} rx="4.6" ry={mood === 'wow' ? 6.2 : 5.6} className="m-ink" />
              <circle cx="37.6" cy={mood === 'think' ? 22 : 25} r="1.6" fill="#fff" />
              <circle cx="65.6" cy={mood === 'think' ? 22 : 25} r="1.6" fill="#fff" />
            </g>
          )}
          <ellipse cx="26" cy="36" rx="5" ry="3" className="m-cheek" />
          <ellipse cx="74" cy="38" rx="5" ry="3" className="m-cheek" />
          {mood === 'wow' ? <ellipse cx="50" cy="38.5" rx="4" ry="5" className="m-ink" />
            : mood === 'think' ? <path className="m-line" d="M44 39 Q50 36 56 38" />
            : mood === 'sleep' ? <path className="m-line" d="M44 37.5 Q50 40.5 56 37" />
            : <path className="m-mouth" d="M40 35 Q50 46 60 35 Q50 39.5 40 35 Z" />}
        </g>
        {up && !head && <g className="m-spark"><path d="M94 2 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" /><path d="M4 0 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" /></g>}
        {mood === 'sleep' && <text x="82" y="8" className="m-z">z</text>}
      </g>
    </svg>
  );
}
