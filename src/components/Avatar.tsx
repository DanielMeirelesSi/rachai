const COLORS = [
  ['#c9241a', '#fff'],
  ['#1746d1', '#fff'],
  ['#ff9ec4', '#1d1712'],
  ['#0f6b63', '#fff'],
  ['#ff8a1f', '#1d1712'],
  ['#5b3a29', '#fff'],
  ['#9bd3f5', '#1d1712'],
];

export function Avatar({ name, index }: { name: string; index: number }) {
  const [background, color] = COLORS[index % COLORS.length];
  return (
    <span className="avatar" style={{ background, color }} aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
