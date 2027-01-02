/** O quadrinho de Dia e Noite do visual Realista: o sol com o clarão no céu claro e a lua cheia com crateras. */
export function CeuDaHora({ lua }: { lua: boolean }) {
  const id = lua ? 'ceu-noite' : 'ceu-dia'
  return (
    <svg className="mapa__amostra" viewBox="0 0 30 30" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lua ? '#26344f' : '#5b87ae'} />
          <stop offset="1" stopColor={lua ? '#53678a' : '#b9d0da'} />
        </linearGradient>
        <radialGradient id={`${id}-clarao`}>
          <stop offset="0.3" stopColor={lua ? '#cfd9ec' : '#fff3cf'} stopOpacity={lua ? 0.45 : 0.95} />
          <stop offset="1" stopColor={lua ? '#cfd9ec' : '#ffe9ad'} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-disco`} cx="0.4" cy="0.38" r="0.65">
          <stop offset="0" stopColor={lua ? '#f1efe8' : '#fffdf4'} />
          <stop offset="0.75" stopColor={lua ? '#cbc9c2' : '#fff0c0'} />
          <stop offset="1" stopColor={lua ? '#9a9a9c' : '#ffdf8a'} />
        </radialGradient>
      </defs>
      <rect width="30" height="30" fill={`url(#${id})`} />
      <circle cx="15" cy="15" r={lua ? 11 : 14} fill={`url(#${id}-clarao)`} />
      <circle cx="15" cy="15" r={lua ? 8 : 6.5} fill={`url(#${id}-disco)`} />
      {lua && (
        <g fill="#8f9096">
          <ellipse cx="12" cy="12.6" rx="2.4" ry="2.1" opacity="0.6" />
          <ellipse cx="17.6" cy="11" rx="1.4" ry="1.2" opacity="0.45" />
          <ellipse cx="17" cy="17.6" rx="2.8" ry="2.2" opacity="0.5" />
          <circle cx="11.8" cy="18" r="1.1" opacity="0.4" />
          <circle cx="20" cy="15" r="0.8" opacity="0.5" />
        </g>
      )}
    </svg>
  )
}
