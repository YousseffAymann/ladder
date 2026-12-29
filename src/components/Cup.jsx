// A silver cup with the winner's court on the band.
export default function Cup({ size = 96, own = '#64748B', won = true }) {
  const id = `cup${own.slice(1)}${won ? 1 : 0}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ opacity: won ? 1 : 0.45 }}>
      <defs><linearGradient id={id} x1="0" x2="1"><stop offset="0" stopColor="#8794A6" /><stop offset=".28" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#C4CEDB" /><stop offset="1" stopColor="#6E7C90" /></linearGradient></defs>
      <path d="M27 22C8 20 8 48 33 50M73 22c19-2 19 26-6 28" fill="none" stroke={`url(#${id})`} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M25 14h50c1 26-5 44-19 48v10h-12V62C30 58 24 40 25 14Z" fill={`url(#${id})`} /><ellipse cx="50" cy="14" rx="25" ry="4.500" fill="#5E6B7D" /><ellipse cx="50" cy="13" rx="25" ry="4" fill="none" stroke="#fff" strokeWidth="1.500" />
      <path d="M26.500 29h47c-.6 5-1.600 9.500-3 13.500h-41c-1.400-4-2.400-8.500-3-13.500Z" fill={own} /><path d="M34 72h32l4 9H30Z" fill={`url(#${id})`} /><rect x="24" y="81" width="52" height="12" rx="3" fill="#26303D" />
    </svg>
  );
}
