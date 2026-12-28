import { useEffect, useState } from 'react'

export type AbaDaCampanha = 'combate' | 'anotacoes' | 'escudo' | 'trilhas' | 'tesouro' | 'mapas'

export type Rota =
  | { nome: 'lista' }
  | { nome: 'criacao' }
  | { nome: 'ficha'; id: string; aba: string | null }
  | { nome: 'editar-ficha'; id: string }
  | { nome: 'campanhas' }
  | { nome: 'anotacoes'; nota: string | null }
  | { nome: 'dados' }
  | { nome: 'contas' }
  | { nome: 'guia' }
  | { nome: 'modelos' }
  | { nome: 'bestiario' }
  | { nome: 'meus-personagens' }
  | { nome: 'monstro'; id: string }
  | { nome: 'modelo'; id: string }
  | { nome: 'livre'; id: string }
  | { nome: 'campanha'; id: string; aba: AbaDaCampanha | null; nota: string | null }
  | { nome: 'ficha-mesa'; campanhaId: string; personagemId: string }
  | { nome: 'nao-encontrada' }

/** Um endereço com "%" solto não pode derrubar o site. */
function decodificar(parte: string) {
  try {
    return decodeURIComponent(parte)
  } catch {
    return parte
  }
}

export function lerRota(hash: string): Rota {
  const partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodificar)
  if (partes.length === 0) return { nome: 'lista' }
  if (partes[0] === 'novo') return { nome: 'criacao' }
  if (partes[0] === 'p' && partes[1] && partes[2] === 'editar') return { nome: 'editar-ficha', id: partes[1] }
  if (partes[0] === 'p' && partes[1]) return { nome: 'ficha', id: partes[1], aba: partes[2] ?? null }
  if (partes[0] === 'campanhas') return { nome: 'campanhas' }
  if (partes[0] === 'anotacoes') return { nome: 'anotacoes', nota: partes[1] ?? null }
  if (partes[0] === 'dados') return { nome: 'dados' }
  if (partes[0] === 'contas') return { nome: 'contas' }
  // "compendio" era o nome antigo da aba: os links salvos continuam abrindo.
  if (partes[0] === 'guia' || partes[0] === 'compendio') return { nome: 'guia' }
  if (partes[0] === 'modelos') return { nome: 'modelos' }
  if (partes[0] === 'bestiario') return { nome: 'bestiario' }
  if (partes[0] === 'meus-personagens') return { nome: 'meus-personagens' }
  if (partes[0] === 'monstro' && partes[1]) return { nome: 'monstro', id: partes[1] }
  if (partes[0] === 'modelo' && partes[1]) return { nome: 'modelo', id: partes[1] }
  if (partes[0] === 'livre' && partes[1]) return { nome: 'livre', id: partes[1] }
  if (partes[0] === 'c' && partes[1] && partes[2] === 'p' && partes[3]) return { nome: 'ficha-mesa', campanhaId: partes[1], personagemId: partes[3] }
  if (partes[0] === 'c' && partes[1])
    return {
      nome: 'campanha',
      id: partes[1],
      aba: ['combate', 'anotacoes', 'escudo', 'trilhas', 'tesouro', 'mapas'].includes(partes[2] ?? '') ? (partes[2] as AbaDaCampanha) : null,
      nota: partes[2] === 'anotacoes' || partes[2] === 'mapas' ? (partes[3] ?? null) : null,
    }
  return { nome: 'nao-encontrada' }
}

export const caminho = {
  lista: () => '#/',
  criacao: () => '#/novo',
  ficha: (id: string, aba?: string) => `#/p/${encodeURIComponent(id)}${aba ? `/${aba}` : ''}`,
  editarFicha: (id: string) => `#/p/${encodeURIComponent(id)}/editar`,
  campanhas: () => '#/campanhas',
  anotacoes: (nota?: string) => `#/anotacoes${nota ? `/${encodeURIComponent(nota)}` : ''}`,
  dados: () => '#/dados',
  contas: () => '#/contas',
  guia: () => '#/guia',
  modelos: () => '#/modelos',
  bestiario: () => '#/bestiario',
  meusPersonagens: () => '#/meus-personagens',
  monstro: (id: string) => `#/monstro/${encodeURIComponent(id)}`,
  modelo: (id: string) => `#/modelo/${encodeURIComponent(id)}`,
  livre: (id: string) => `#/livre/${encodeURIComponent(id)}`,
  campanha: (id: string, aba?: AbaDaCampanha, nota?: string) =>
    `#/c/${encodeURIComponent(id)}${aba ? `/${aba}` : ''}${(aba === 'anotacoes' || aba === 'mapas') && nota ? `/${encodeURIComponent(nota)}` : ''}`,
  fichaMesa: (campanhaId: string, personagemId: string) => `#/c/${encodeURIComponent(campanhaId)}/p/${encodeURIComponent(personagemId)}`,
}

export function irPara(destino: string, substituir = false): void {
  if (substituir) window.location.replace(destino)
  else window.location.hash = destino
}

/** Roteamento por hash: funciona igual no GitHub Pages e na Vercel. */
export function useRota(): Rota {
  const [rota, setRota] = useState(() => lerRota(window.location.hash))
  useEffect(() => {
    const aoMudar = () => {
      setRota(lerRota(window.location.hash))
    }
    window.addEventListener('hashchange', aoMudar)
    return () => window.removeEventListener('hashchange', aoMudar)
  }, [])
  return rota
}
