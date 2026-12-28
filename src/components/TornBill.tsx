type Point = [number, number];

const tear = (x: number, sway: number): Point[] =>
  Array.from({ length: 15 }, (_, i) => [x + (i % 2 ? 7 : -7) + sway * Math.sin(i), i * 15]);

const left = tear(82, 3);
const right = tear(166, 4);

const PIECES: { points: Point[]; transform: string }[] = [
  { points: [[0, 0], ...left, [0, 210]], transform: 'translate(38 44) rotate(-9 40 200)' },
  { points: [...left, ...right.toReversed()], transform: 'translate(60 26)' },
  { points: [...right, [248, 210], [248, 0]], transform: 'translate(84 38) rotate(8 210 200)' },
];

const LINES = [
  ['Picanha', '218,90'],
  ['Cerveja', '132,00'],
  ['Carvão', '46,00'],
];

function Bill() {
  return (
    <>
      <path fill="#fff" d="M0 0h248v210H0z" />
      <g fill="#1d1712" className="bill-display">
        <text x="20" y="46" fontSize="31">CHURRASCO</text>
        {LINES.map(([name, value], i) => (
          <g key={name} className="bill-text">
            <text x="20" y={82 + i * 26}>{name}</text>
            <text x="228" y={82 + i * 26} textAnchor="end">{value}</text>
          </g>
        ))}
        <path d="M20 148h208" stroke="#1d1712" strokeWidth="2" strokeDasharray="5 5" />
        <text x="20" y="186" fontSize="28">TOTAL</text>
        <text x="228" y="186" fontSize="28" textAnchor="end">396,90</text>
      </g>
    </>
  );
}

export function TornBill() {
  return (
    <svg className="torn-bill" viewBox="0 0 390 290" role="img" aria-label="Conta de churrasco rasgada em três partes">
      <circle cx="352" cy="42" r="46" fill="#e8b500" />
      <circle cx="346" cy="34" r="44" fill="#fff" />
      <circle cx="346" cy="34" r="37" fill="#f39a12" />
      <circle cx="342" cy="30" r="31" fill="#fff6dc" />
      <g transform="translate(26 250)">
        <circle cx="3" cy="4" r="20" fill="#d9a800" />
        <circle r="19" fill="#c9241a" />
        <circle r="13" fill="#e4483d" />
      </g>
      {PIECES.map(({ points, transform }, i) => (
        <g key={transform} transform={transform}>
          <clipPath id={`piece-${i}`}>
            <polygon points={points.join(' ')} />
          </clipPath>
          <polygon points={points.join(' ')} fill="#d9a800" transform="translate(7 9)" />
          <g clipPath={`url(#piece-${i})`}>
            <Bill />
          </g>
        </g>
      ))}
    </svg>
  );
}
