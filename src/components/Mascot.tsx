/**
 * Centi — Centimo's mascot: a brown-and-white aspin (Filipino street dog) with one floppy ear, one perky ear,
 * a white blaze and a red collar with a gold ₱ coin tag. A loyal guard for your money.
 * Pure SVG + CSS: crisp at any size, nothing to load.
 */
export type Mood = 'happy' | 'wave' | 'think' | 'wow' | 'cheer' | 'sleep';

const FUR = '#b5793f', DARK = '#8c5a2b', CREAM = '#f6ead6', INNER = '#e8b99a', INK = '#1b1208', COLLAR = '#c0392b';

/** `head`: just Centi's head and collar, no body: for small round spots like the corner button.
 *  `live`: the whole dog with extra motion (tail wag, ear flop, head tilt, pop-in), for tours and tutorials. */
export function Mascot({ mood = 'happy', size = 64, className = '', title, head = false, live = false }: { mood?: Mood; size?: number; className?: string; title?: string; head?: boolean; live?: boolean }) {
  const closed = mood === 'cheer' || mood === 'sleep';
  const up = mood === 'cheer';
  const waving = mood === 'wave';
  const eyeY = mood === 'think' ? 94 : 98;
  const eyeR = mood === 'wow' ? 10 : 8;
  return (
    <svg className={`mascot m-${mood} ${live ? 'm-live' : ''} ${className}`} width={size} height={size} viewBox={head ? '10 18 180 180' : '-18 14 236 236'} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <g className="m-body">
        {!head && <>
          {/* tail */}
          <g className="m-tail">
            <path d="M146 214 Q182 206 176 170" stroke={FUR} strokeWidth="13" fill="none" strokeLinecap="round" />
            <circle cx="176" cy="168" r="7.5" fill={CREAM} />
          </g>
          {/* body and white chest */}
          <ellipse cx="100" cy="202" rx="47" ry="40" fill={FUR} />
          <ellipse cx="100" cy="208" rx="26" ry="29" fill={CREAM} />
          {/* front legs: the right one waves or cheers */}
          <path className="m-arm m-arm-l" d={up ? 'M66 186 Q42 166 44 142' : mood === 'think' ? 'M68 190 Q74 212 96 206' : 'M70 192 Q64 220 72 238'} stroke={FUR} strokeWidth="16" fill="none" strokeLinecap="round" />
          <path className="m-arm m-arm-r" d={up || waving ? 'M134 186 Q158 166 156 140' : 'M130 192 Q136 220 128 238'} stroke={FUR} strokeWidth="16" fill="none" strokeLinecap="round" />
          {up ? <circle cx="44" cy="140" r="9" fill={CREAM} /> : mood !== 'think' && <ellipse cx="72" cy="240" rx="13" ry="8" fill={CREAM} />}
          {up || waving ? <circle cx="156" cy="138" r="9" fill={CREAM} /> : <ellipse cx="128" cy="240" rx="13" ry="8" fill={CREAM} />}
        </>}
        {/* collar (under the head) */}
        <path d="M58 152 Q100 176 142 152 L142 166 Q100 190 58 166Z" fill={COLLAR} />
        {/* perky ear, head, floppy ear */}
        <g className="m-head">
        <g className="m-ear-r">
          <path d="M150 80 L154 26 L114 58Z" fill={FUR} />
          <path d="M146 70 L148 40 L124 58Z" fill={INNER} />
        </g>
        <ellipse cx="100" cy="106" rx="62" ry="56" fill={FUR} />
        <path className="m-ear-l" d="M74 58 Q40 50 26 84 Q16 116 30 134 Q44 146 54 124 Q60 98 82 70Z" fill={DARK} />
        <path d="M100 56 Q90 80 92 110 L108 110 Q110 80 100 56Z" fill={CREAM} />
        <ellipse cx="100" cy="132" rx="31" ry="22" fill={CREAM} />
        {/* face */}
        <g className="m-face">
          {closed ? (
            <>
              <path className="m-line" d="M68 100 Q78 90 88 100" />
              <path className="m-line" d="M112 100 Q122 90 132 100" />
            </>
          ) : (
            <g className="m-eyes">
              <circle cx="78" cy={eyeY} r={eyeR} fill={INK} />
              <circle cx="122" cy={eyeY} r={eyeR} fill={INK} />
              <circle cx="81" cy={eyeY - 3} r="2.6" fill="#fff" />
              <circle cx="125" cy={eyeY - 3} r="2.6" fill="#fff" />
            </g>
          )}
          {mood === 'think' && <path className="m-line thin" d="M110 80 Q122 74 134 80" />}
          <ellipse cx="66" cy="120" rx="8" ry="5" className="m-cheek" />
          <ellipse cx="134" cy="120" rx="8" ry="5" className="m-cheek" />
          <ellipse cx="100" cy="120" rx="11" ry="7.5" fill={INK} />
          <ellipse cx="97" cy="118" rx="3" ry="1.8" fill="#fff" opacity=".6" />
          {mood === 'wow' ? <ellipse cx="100" cy="140" rx="5" ry="6.5" fill={INK} />
            : mood === 'think' ? <path className="m-line thin" d="M92 136 Q100 133 108 137" />
            : mood === 'sleep' ? <path className="m-line thin" d="M92 135 Q100 139 108 134" />
            : up ? <path d="M88 130 Q100 150 112 130 Z" fill={INK} />
            : <>
                <path d="M93 136 Q100 154 107 136Z" fill="#e8737a" />
                <path className="m-line thin" d="M100 127 Q100 137 89 139 M100 127 Q100 137 111 139" />
              </>}
        </g>
        </g>
        {/* coin tag */}
        <circle cx="100" cy="178" r="14" fill="#e9c349" stroke="#a9841c" strokeWidth="2.5" />
        <text x="100" y="183.5" textAnchor="middle" fontSize="15.5" fontWeight="800" fill="#7a5c0c" fontFamily="Arial, sans-serif">₱</text>
        {up && !head && <g className="m-spark"><path d="M186 40 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" /><path d="M10 52 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" /></g>}
        {mood === 'sleep' && <text x="160" y="40" className="m-z">z</text>}
      </g>
    </svg>
  );
}
