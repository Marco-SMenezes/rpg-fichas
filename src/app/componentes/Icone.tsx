const CAMINHOS = {
  d20: 'M12 2.5 20.5 7.25v9.5L12 21.5l-8.5-4.75v-9.5Zm0 0v6.25m0 0-8.5-1.5m8.5 1.5 8.5-1.5M12 8.75 7 16.5h10Zm-5 7.75-3.5.25M17 16.5l3.5.25M12 21.5 7 16.5m5 5 5-5',
  mais: 'M12 5v14M5 12h14',
  editar: 'M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19ZM14.5 6.5l3 3',
  menos: 'M5 12h14',
  voltar: 'M15 5l-7 7 7 7',
  avancar: 'M9 5l7 7-7 7',
  fechar: 'M6 6l12 12M18 6 6 18',
  copiar: 'M9 9h10v10H9zM5 15V5h10',
  lixo: 'M4 7h16M10 11v6m4-6v6M6 7l1 12h10l1-12M9 7V4h6v3',
  baixar: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14',
  subir: 'M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M5 19h14',
  mais_opcoes: 'M12 6h.01M12 12h.01M12 18h.01',
  lua: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  fogueira: 'M12 3c1 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-7ZM5 20l14-3M5 17l14 3',
  estrela: 'M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9Z',
  baixo: 'M6 9l6 6 6-6',
  seta_cima: 'M12 19V5m0 0-6 6m6-6 6 6',
  historico: 'M4 12a8 8 0 1 0 2.35-5.65M4 4v4h4M12 8v4l3 2',
  alca: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  ajustes: 'M4 7h10m4 0h2M4 17h4m4 0h8M14 5v4m-6 6v4',
  olho: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  olho_fechado:
    'M3 3l18 18M10.6 6a9.6 9.6 0 0 1 1.4-.1c6 0 9.5 6.1 9.5 6.1a15 15 0 0 1-2.6 3.3M6.6 6.7C3.9 8.4 2.5 12 2.5 12s3.5 6.5 9.5 6.5a8.7 8.7 0 0 0 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2',
  paleta:
    'M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1.1 0-.9.7-1.6 1.6-1.6h1.9A4.7 4.7 0 0 0 21 11c0-4.4-4-8-9-8ZM7.5 12h.01M9.5 7.5h.01M14.5 7.5h.01',
  nuvem: 'M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5Z',
  foto: 'M4 7h3l1.5-2h7L17 7h3v12H4zM12 10a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z',
  grupo: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.7-3.4 3.2-5.2 6.5-5.2s5.800 1.800 6.500 5.200M16 4.300a3.500 3.500 0 0 1 0 6.400M17.500 14.900c2.200.5 3.600 2.200 4 5.100',
  caveira: 'M12 3.5c-4.2 0-7 2.9-7 6.6 0 2.2 1 3.9 2.5 5V19h9v-3.9c1.5-1.1 2.5-2.8 2.5-5 0-3.7-2.8-6.6-7-6.6ZM9.2 11h.01M14.8 11h.01M12 15.5V19',
  grade: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  bussola: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM15.5 8.5l-2 5-5 2 2-5Z',
  espada: 'M8.9 11.42l3.68 3.68M10.74 13.26 6.9 17.1',
  area: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  tocar: 'M8 5.5v13l10.5-6.5Z',
  pausar: 'M8.5 5.5v13M15.5 5.5v13',
  parar: 'M7 7h10v10H7z',
  proxima: 'M6 6.5v11l8-5.5ZM17.5 6v12',
  anterior: 'M18 6.5v11L10 12ZM6.5 6v12',
  repetir: 'M17 3.5l3 3-3 3M4 11V9.5a3 3 0 0 1 3-3h13M7 20.5l-3-3 3-3M20 13v1.5a3 3 0 0 1-3 3H4',
  dados:
    'M5.5 9h7.0a2.5 2.5 0 0 1 2.5 2.5v7.0a2.5 2.5 0 0 1-2.5 2.5h-7.0a2.5 2.5 0 0 1-2.5-2.5v-7.0a2.5 2.5 0 0 1 2.5-2.5ZM6.6 12.05a0.55 0.55 0 1 0 0 1.1 0.55 0.55 0 1 0 0-1.1ZM11.4 16.85a0.55 0.55 0 1 0 0 1.1 0.55 0.55 0 1 0 0-1.1ZM9 9 9.6 6.4a2.5 2.5 0 0 1 3-1.9l6.5 1.5a2.5 2.5 0 0 1 1.9 3l-1.5 6.5a2.5 2.5 0 0 1-3 1.9L15 17M16.3 9.05a0.55 0.55 0 1 0 0 1.1 0.55 0.55 0 1 0 0-1.1Z',
  pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6',
  mapa_mover: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  mapa_sala: 'M4 4h16v16H4z',
  mapa_agua: 'M3 8c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0',
  mapa_parede: 'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6',
  mapa_porta: 'M6 21V3h12v18M3 21h18M14 12h1',
  mapa_objeto: 'M4 9h16v10H4zM4 9l2-4h12l2 4M12 12v3',
  mapa_apagar: 'M7 20h12M4 15l10-10 6 6-9 9H9z',
  mapa: 'M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20ZM9 4v13.5M15 6.5V20',
  livro: 'M12 6.5C10.5 5 8 4.5 3.5 4.5v13c4.5 0 7 .5 8.5 2 1.5-1.5 4-2 8.5-2v-13C16 4.5 13.5 5 12 6.5Zm0 0v13',
  escudo: 'M12 3l7.5 2.5V11c0 4.8-3.2 8.3-7.5 10-4.3-1.7-7.5-5.2-7.5-10V5.5ZM12 3v18',
  espadas: 'M3 3 16 16M13.5 18.5l5-5M16 16l4 4M21 3 8 16M10.5 18.5l-5-5M8 16l-4 4',
  musica: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  pasta: 'M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8A1.5 1.5 0 0 1 20.5 9.5V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17Z',
  tesouro: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM14.5 9.5h-3.25a1.75 1.75 0 0 0 0 3.5h1.5a1.75 1.75 0 0 1 0 3.5H9.5M12 7.5v1.75M12 16.5v1.75',
  arquivo: 'M6.5 3.5h7.5l4 4v13h-11.5ZM14 3.5v4h4M9.5 12h5M9.5 15.5h5',
} as const

export type NomeIcone = keyof typeof CAMINHOS

/** Partes cheias de alguns ícones (a lâmina e o pomo da espada), sem contorno, para o traço fino não virar um bloco. */
const CHEIOS: Partial<Record<NomeIcone, string>> = {
  espada: 'M10.6 11.7 18.02 4.28 21 3 19.72 5.98 12.3 13.4ZM5.2 17.4a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 0 0-2.8 0Z',
}

export function Icone({ nome, tamanho = 20, preenchido = false }: { nome: NomeIcone; tamanho?: number; preenchido?: boolean }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill={preenchido ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={nome === 'mais_opcoes' || nome === 'alca' ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={CAMINHOS[nome]} />
      {CHEIOS[nome] && <path d={CHEIOS[nome]} fill="currentColor" stroke="none" />}
    </svg>
  )
}
