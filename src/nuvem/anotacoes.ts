/**
 * Anotações da campanha, em pastas (supabase/migrations/0028_anotacoes_da_campanha.sql).
 * Cada pessoa da mesa cria as suas; a pasta é só de quem criou ou fica compartilhada (a mesa lê, só o autor edita).
 */
import type { EtiquetaId } from '../anotacoes/etiquetas'
import { chamar } from './campanhas'
import { usuarioAtual } from './nuvem'

export interface PastaDeAnotacoes {
  id: string
  /** null = pasta pessoal, fora de qualquer campanha. */
  campanha_id: string | null
  autor: string
  nome: string
  compartilhada: boolean
}

export interface Anotacao {
  id: string
  /** null = anotação pessoal. */
  campanha_id: string | null
  /** null = anotação solta, fora de qualquer pasta. */
  pasta_id: string | null
  autor: string
  titulo: string
  texto: string
  /** Etiqueta colorida (NPC, Local, Missão, Item) ou nenhuma. */
  etiqueta: EtiquetaId | null
  /** Posição escolhida na lista (menor vem antes); empate segue a criação. */
  ordem: number
  /** Se a data aparece nesta anotação, na lista. */
  mostrar_data: boolean
  /** Só vale para anotação solta; dentro de pasta quem manda é a pasta. */
  compartilhada: boolean
  atualizado_em: string
}

export const LIMITE_DO_TEXTO = 20000

export async function listarPastas(campanhaId: string | null): Promise<PastaDeAnotacoes[]> {
  const linhas = await chamar((c) => {
    const q = c.from('pastas_anotacoes').select('id, campanha_id, autor, nome, compartilhada')
    return (campanhaId === null ? q.is('campanha_id', null) : q.eq('campanha_id', campanhaId)).order('criado_em')
  })
  return (linhas ?? []) as PastaDeAnotacoes[]
}

export async function listarAnotacoes(campanhaId: string | null): Promise<Anotacao[]> {
  const linhas = await chamar((c) => {
    const q = c.from('anotacoes').select('id, campanha_id, pasta_id, autor, titulo, texto, etiqueta, ordem, mostrar_data, compartilhada, atualizado_em')
    return (campanhaId === null ? q.is('campanha_id', null) : q.eq('campanha_id', campanhaId)).order('ordem').order('criado_em')
  })
  return ((linhas ?? []) as Anotacao[]).map((n) => ({ ...n, ordem: n.ordem ?? 0, mostrar_data: n.mostrar_data !== false }))
}

/** Pastas que a pessoa pode ler: as pessoais e as de todas as campanhas (a página principal de anotações). */
export async function listarPastasTodas(): Promise<PastaDeAnotacoes[]> {
  const linhas = await chamar((c) => c.from('pastas_anotacoes').select('id, campanha_id, autor, nome, compartilhada').order('criado_em'))
  return (linhas ?? []) as PastaDeAnotacoes[]
}

/** Anotações que a pessoa pode ler, de todas as campanhas e as pessoais, na ordem escolhida. */
export async function listarAnotacoesTodas(): Promise<Anotacao[]> {
  const linhas = await chamar((c) =>
    c
      .from('anotacoes')
      .select('id, campanha_id, pasta_id, autor, titulo, texto, etiqueta, ordem, mostrar_data, compartilhada, atualizado_em')
      .order('ordem')
      .order('criado_em'),
  )
  return ((linhas ?? []) as Anotacao[]).map((n) => ({ ...n, ordem: n.ordem ?? 0, mostrar_data: n.mostrar_data !== false }))
}

/** Todas as anotações que a pessoa pode ler (pessoais e de todas as campanhas), para a busca. */
export async function listarTodasAnotacoes(): Promise<Anotacao[]> {
  const linhas = await chamar((c) =>
    c
      .from('anotacoes')
      .select('id, campanha_id, pasta_id, autor, titulo, texto, etiqueta, ordem, mostrar_data, compartilhada, atualizado_em')
      .order('atualizado_em', { ascending: false }),
  )
  return (linhas ?? []) as Anotacao[]
}

export async function criarPasta(campanhaId: string | null, nome: string): Promise<PastaDeAnotacoes> {
  const autor = usuarioAtual()
  return (await chamar((c) =>
    c
      .from('pastas_anotacoes')
      .insert({ campanha_id: campanhaId, nome: nome.trim(), ...(autor ? { autor } : {}) })
      .select('id, campanha_id, autor, nome, compartilhada')
      .single(),
  )) as PastaDeAnotacoes
}

export async function alterarPasta(id: string, mudanca: Partial<Pick<PastaDeAnotacoes, 'nome' | 'compartilhada'>>) {
  await chamar((c) => c.from('pastas_anotacoes').update(mudanca).eq('id', id))
}

export async function apagarPasta(id: string) {
  await chamar((c) => c.from('pastas_anotacoes').delete().eq('id', id))
}

export async function criarAnotacao(campanhaId: string | null, pastaId: string | null, titulo = ''): Promise<Anotacao> {
  const autor = usuarioAtual()
  const linha = (await chamar((c) =>
    c
      .from('anotacoes')
      .insert({ campanha_id: campanhaId, pasta_id: pastaId, titulo, ...(autor ? { autor } : {}) })
      .select('id, campanha_id, pasta_id, autor, titulo, texto, etiqueta, ordem, mostrar_data, compartilhada, atualizado_em')
      .single(),
  )) as Anotacao
  return { ...linha, texto: linha.texto ?? '', etiqueta: linha.etiqueta ?? null, ordem: linha.ordem ?? 0, mostrar_data: linha.mostrar_data !== false }
}

export async function salvarAnotacao(id: string, titulo: string, texto: string) {
  await chamar((c) => c.from('anotacoes').update({ titulo, texto, atualizado_em: new Date().toISOString() }).eq('id', id))
}

/** Muda de pasta (null = soltar) ou liga e desliga o compartilhamento de uma anotação solta. */
export async function ajustarAnotacao(id: string, mudanca: Partial<Pick<Anotacao, 'pasta_id' | 'compartilhada' | 'campanha_id' | 'etiqueta' | 'mostrar_data'>>) {
  await chamar((c) => c.from('anotacoes').update(mudanca).eq('id', id))
}

/** Guarda a nova ordem de cada anotação (só as do próprio autor aceitam a mudança). */
export async function definirOrdem(pares: { id: string; ordem: number }[]) {
  await Promise.all(pares.map((p) => chamar((c) => c.from('anotacoes').update({ ordem: p.ordem }).eq('id', p.id))))
}

export async function apagarAnotacao(id: string) {
  await chamar((c) => c.from('anotacoes').delete().eq('id', id))
}

export interface ImagemDeAnotacao {
  id: string
  anotacao_id: string
  imagem: string
  legenda: string
}

export const LIMITE_DE_IMAGENS = 12
/** Tamanho máximo da imagem em data URL (a regra do banco recusa mais que isso). */
export const LIMITE_DA_IMAGEM = 400000

export async function listarImagens(anotacaoId: string): Promise<ImagemDeAnotacao[]> {
  const linhas = await chamar((c) =>
    c.from('anotacoes_imagens').select('id, anotacao_id, imagem, legenda').eq('anotacao_id', anotacaoId).order('criado_em'),
  )
  return (linhas ?? []) as ImagemDeAnotacao[]
}

export async function adicionarImagem(anotacaoId: string, imagem: string, legenda: string): Promise<ImagemDeAnotacao> {
  const autor = usuarioAtual()
  return (await chamar((c) =>
    c
      .from('anotacoes_imagens')
      .insert({ anotacao_id: anotacaoId, imagem, legenda, ...(autor ? { autor } : {}) })
      .select('id, anotacao_id, imagem, legenda')
      .single(),
  )) as ImagemDeAnotacao
}

export async function apagarImagem(id: string) {
  await chamar((c) => c.from('anotacoes_imagens').delete().eq('id', id))
}
