import type { ReactNode } from 'react'

const INK = '#0072b2'
const FILL = '#d6e8f5'
const DOTS = ['#0072b2', '#56b4e9', '#e69f00', '#009e73']
const dot = (i: number) => DOTS[i % DOTS.length]

export const KIND_ICONS: Record<string, ReactNode> = {
  mine: <path d="M12 6h16v28l-8-6-8 6z" fill={FILL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />,
  panels: (
    <>
      {[3, 24].map((x) => (
        <g key={x}>
          <rect x={x} y="10" width="13" height="20" rx="2" fill={FILL} stroke={INK} strokeWidth="2.2" />
          <rect x={x} y="10" width="13" height="5" rx="2" fill={INK} />
        </g>
      ))}
      <path d="M17.5 20h4.5m-2-2.5 2.5 2.5-2.5 2.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  sequences: (
    <>
      <path d="M3 13h9l5 7-5 7H3l5-7z" fill={INK} />
      <path d="M14 13h9l5 7-5 7h-9l5-7z" fill={INK} opacity="0.7" />
      <path d="M25 13h9l5 7-5 7h-9l5-7z" fill={INK} opacity="0.45" />
    </>
  ),
  'experiment-timeline': (
    <>
      <rect x="4" y="25" width="32" height="5" rx="2.5" fill={INK} />
      {[9, 20, 30].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 25v-8`} stroke={INK} strokeWidth="2" />
          <circle cx={x} cy="13" r="4" fill={dot(i)} stroke={INK} strokeWidth="1.5" />
        </g>
      ))}
    </>
  ),
  cycle: (
    <>
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d="M20 6a14 14 0 0 1 12.1 7" fill="none" stroke={INK} strokeWidth="6" opacity={1 - i * 0.18} transform={`rotate(${i * 90} 20 20)`} />
      ))}
      <path d="M31 9.5l3.5 5.5-6.4.3z" fill={INK} />
    </>
  ),
  branching: (
    <>
      <rect x="3" y="15" width="10" height="10" rx="2" fill={INK} />
      <path d="M13 20h5m0-11v22m0-22h5m-5 11h5m-5 11h5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      {[5, 16, 27].map((y) => (
        <rect key={y} x="23" y={y} width="14" height="8" rx="4" fill={FILL} stroke={INK} strokeWidth="2" />
      ))}
    </>
  ),
  abstracts: (
    <>
      <rect x="3" y="6" width="34" height="7" rx="1.5" fill={INK} />
      {[3, 15, 27].map((x) => (
        <rect key={x} x={x} y="17" width="10" height="16" rx="1.5" fill={FILL} stroke={INK} strokeWidth="2" />
      ))}
    </>
  ),
  'zoom-insets': (
    <>
      <path d="M9.5 27.5 18 9M12 32l20.5-4" stroke={INK} strokeWidth="1.8" />
      <circle cx="9" cy="30" r="4" fill="none" stroke={INK} strokeWidth="2.2" />
      <circle cx="27" cy="16" r="10" fill={FILL} stroke={INK} strokeWidth="3" />
    </>
  ),
  labels: (
    <>
      <rect x="11" y="10" width="18" height="20" rx="2" fill={FILL} stroke={INK} strokeWidth="1.6" strokeDasharray="3 2" />
      <circle cx="20" cy="20" r="3.6" fill={INK} />
      <path d="M29 14 32 9M29 26l3 5M11 20H7" fill="none" stroke={INK} strokeWidth="1.6" />
      <rect x="31" y="5" width="13" height="8" rx="4" fill={FILL} stroke={INK} strokeWidth="1.8" />
      <rect x="31" y="27" width="13" height="8" rx="4" fill={FILL} stroke={INK} strokeWidth="1.8" />
      <rect x="-4" y="16" width="11" height="8" rx="4" fill={FILL} stroke={INK} strokeWidth="1.8" />
    </>
  ),
  pathways: (
    <>
      <path d="M2 9h36M2 14h36" stroke={INK} strokeWidth="2" />
      <rect x="16" y="5" width="8" height="13" rx="3" fill={INK} />
      <path d="M20 19v4m-2.5-2 2.5 2.5 2.5-2.5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="8" y="26" width="24" height="10" rx="5" fill={FILL} stroke={INK} strokeWidth="2" strokeDasharray="3 2" />
      <circle cx="20" cy="31" r="2.5" fill={INK} />
    </>
  ),
  'graph-layouts': (
    <>
      {[
        [4, 5],
        [21, 5],
        [4, 21],
        [21, 21],
      ].map(([x = 0, y = 0]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="15" height="14" rx="1.5" fill={FILL} stroke={INK} strokeWidth="1.8" />
          <path d={`M${x + 4} ${y + 11}v-4m3.5 4v-7m3.5 7v-3`} stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  legends: (
    <>
      {[9, 20, 31].map((y, i) => (
        <g key={y}>
          <circle cx="9" cy={y} r="4" fill={dot(i)} />
          <path d={`M17 ${y}h16`} stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </g>
      ))}
    </>
  ),
  'scale-bars': (
    <>
      <path d="M12 13h16" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <rect x="5" y="20" width="30" height="7" rx="1" fill={INK} />
      <path d="M5 31h30M5 29v4M20 30v2M35 29v4" stroke={INK} strokeWidth="1.5" />
    </>
  ),
  'well-plates': (
    <>
      <path d="M2 9l4-4h32v30H2z" fill={FILL} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => <circle key={`${c}-${r}`} cx={9 + c * 6} cy={13 + r * 7.5} r="2.3" fill={dot(c)} />))}
    </>
  ),
}

export function KindIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="-8 0 56 40" className="block size-full">
      {children}
    </svg>
  )
}
