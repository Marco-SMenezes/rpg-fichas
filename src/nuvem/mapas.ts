/**
 * Mapas de batalha no Supabase (migração 0038). O mapa inteiro só o mestre lê; a mesa recebe a vista filtrada
 * (`mapas_na_mesa`) e as posições das fichas em casas reveladas. Quem manda é o banco (RLS).
 */
import { nomeDeCanal } from './canal'
import { ehCidade, normalizarCidade, vistaDosJogadoresDaCidade, type Cidade } from '../mapas/cidade'
import { normalizarMapa, vistaDaMesa, type Casa, type Mapa, type VistaDaMesa } from '../mapas/mapa'
import { ehRegiao, normalizarRegiao, vistaDosJogadores, type Regiao } from '../mapas/regiao'
import { erroLegivel } from './campanhas'
import { obterCliente } from './nuvem'

export interface MapaSalvo {
  id: string
  campanha_id: string
  nome: string
  dados: Mapa
}
/** O mapa de região mora na mesma tabela; `dados.regiao` diz qual é qual. */
export interface RegiaoSalva {
  id: string
  campanha_id: string
  nome: string
  dados: Regiao
}
export interface CidadeSalva {
  id: string
  campanha_id: string
  nome: string
  dados: Cidade
}
export interface MapaNaMesa {
  mapa_id: string
  vista: VistaDaMesa
}
export type Posicoes = Record<string, Casa>

async function chamar<T>(f: (c: Awaited<ReturnType<typeof obterCliente>>) => PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  try {
    const c = await obterCliente()
    const { data, error } = await f(c)
    if (error) throw error
    return data
  } catch (e) {
    throw erroLegivel(e)
  }
}

const COLUNAS = 'id, campanha_id, nome, dados'
const lerMapa = (m: MapaSalvo): MapaSalvo => ({ ...m, dados: normalizarMapa(m.dados) })

const lerLinhas = (campanhaId: string) =>
  chamar((c) => c.from('mapas').select(COLUNAS).eq('campanha_id', campanhaId).order('criado_em')) as Promise<{ dados: unknown }[]>

/** Os mapas de batalha. */
export async function listarMapas(campanhaId: string): Promise<MapaSalvo[]> {
  return ((await lerLinhas(campanhaId)).filter((m) => !ehRegiao(m.dados) && !ehCidade(m.dados)) as MapaSalvo[]).map(lerMapa)
}

export async function listarRegioes(campanhaId: string): Promise<RegiaoSalva[]> {
  return ((await lerLinhas(campanhaId)).filter((m) => ehRegiao(m.dados)) as RegiaoSalva[]).map((m) => ({ ...m, dados: normalizarRegiao(m.dados) }))
}

export async function listarCidades(campanhaId: string): Promise<CidadeSalva[]> {
  return ((await lerLinhas(campanhaId)).filter((m) => ehCidade(m.dados)) as CidadeSalva[]).map((m) => ({ ...m, dados: normalizarCidade(m.dados) }))
}

export async function criarCidade(campanhaId: string, nome: string, dados: Cidade): Promise<CidadeSalva> {
  return (await chamar((c) => c.from('mapas').insert({ campanha_id: campanhaId, nome, dados }).select(COLUNAS).single())) as CidadeSalva
}

export async function criarMapa(campanhaId: string, nome: string, dados: Mapa): Promise<MapaSalvo> {
  return lerMapa((await chamar((c) => c.from('mapas').insert({ campanha_id: campanhaId, nome, dados }).select(COLUNAS).single())) as MapaSalvo)
}

export async function criarRegiao(campanhaId: string, nome: string, dados: Regiao): Promise<RegiaoSalva> {
  return (await chamar((c) => c.from('mapas').insert({ campanha_id: campanhaId, nome, dados }).select(COLUNAS).single())) as RegiaoSalva
}

export async function salvarMapa(id: string, nome: string, dados: Mapa | Regiao | Cidade): Promise<void> {
  const limpo = nome.trim().slice(0, 80) || 'Mapa sem nome'
  await chamar((c) => c.from('mapas').update({ nome: limpo, dados, atualizado_em: new Date().toISOString() }).eq('id', id))
}

export async function apagarMapa(id: string): Promise<void> {
  await chamar((c) => c.from('mapas').delete().eq('id', id))
}

export async function carregarMesa(combateId: string): Promise<{ naMesa: MapaNaMesa | null; posicoes: Posicoes }> {
  const [mapas, posicoes] = await Promise.all([
    chamar((c) => c.from('mapas_na_mesa').select('mapa_id, dados').eq('combate_id', combateId)) as Promise<{ mapa_id: string; dados: VistaDaMesa }[]>,
    chamar((c) => c.from('posicoes_no_mapa').select('participante_id, x, y').eq('combate_id', combateId)) as Promise<
      { participante_id: string; x: number; y: number }[]
    >,
  ])
  const m = mapas[0]
  return {
    naMesa: m ? { mapa_id: m.mapa_id, vista: { ...normalizarMapa(m.dados), revelado: m.dados.revelado ?? null } } : null,
    posicoes: Object.fromEntries(posicoes.map((p) => [p.participante_id, { x: p.x, y: p.y }])),
  }
}

/** Mostra (ou atualiza) o mapa na mesa. Só a vista filtrada sai daqui. */
export async function porNaMesa(combateId: string, mapaId: string, mapa: Mapa, revelado: string | null): Promise<void> {
  await chamar((c) =>
    c.from('mapas_na_mesa').upsert({ combate_id: combateId, mapa_id: mapaId, dados: vistaDaMesa(mapa, revelado) }, { onConflict: 'combate_id' }),
  )
}

export async function tirarDaMesa(combateId: string): Promise<void> {
  await chamar((c) => c.from('posicoes_no_mapa').delete().eq('combate_id', combateId))
  await chamar((c) => c.from('mapas_na_mesa').delete().eq('combate_id', combateId))
}

export async function moverFicha(participanteId: string, combateId: string, casa: Casa): Promise<void> {
  await chamar((c) =>
    c
      .from('posicoes_no_mapa')
      .upsert({ participante_id: participanteId, combate_id: combateId, x: casa.x, y: casa.y }, { onConflict: 'participante_id' }),
  )
}

export async function tirarFicha(participanteId: string): Promise<void> {
  await chamar((c) => c.from('posicoes_no_mapa').delete().eq('participante_id', participanteId))
}

export function ouvirMapa(combateId: string, aoMudar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    let canal = c.channel(nomeDeCanal(`mapa:${combateId}`))
    for (const tabela of ['mapas_na_mesa', 'posicoes_no_mapa'])
      canal = canal.on('postgres_changes', { event: '*', schema: 'public', table: tabela }, () => aoMudar())
    canal.subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}

/** As regiões que o mestre liberou para a mesa (migração 0043). */
export interface MapaLiberado {
  id: string
  campanha_id: string
  nome: string
  dados: Regiao | Cidade
}

export async function listarRegioesLiberadas(campanhaId: string): Promise<MapaLiberado[]> {
  const linhas = (await chamar((c) =>
    c.from('regioes_dos_jogadores').select('mapa_id, campanha_id, nome, dados').eq('campanha_id', campanhaId).order('nome'),
  )) as { mapa_id: string; campanha_id: string; nome: string; dados: unknown }[]
  return linhas.map((l) => ({
    id: l.mapa_id,
    campanha_id: l.campanha_id,
    nome: l.nome,
    dados: ehCidade(l.dados) ? normalizarCidade(l.dados) : normalizarRegiao(l.dados),
  }))
}

/** Manda aos jogadores a vista de um mapa de região ou de cidade, ou tira se o mestre desmarcou. */
export async function publicarRegiao(
  campanhaId: string,
  mapaId: string,
  nome: string,
  mapa: Regiao | Cidade,
  /** Numa cidade, os mapas de interior das construções. */
  interiores?: Record<string, Mapa>,
): Promise<void> {
  if (!mapa.jogadores) {
    await chamar((c) => c.from('regioes_dos_jogadores').delete().eq('mapa_id', mapaId))
    return
  }
  const limpo = nome.trim().slice(0, 80) || 'Mapa sem nome'
  const dados = 'cidade' in mapa ? vistaDosJogadoresDaCidade(mapa, interiores) : vistaDosJogadores(mapa)
  await chamar((c) =>
    c.from('regioes_dos_jogadores').upsert({ mapa_id: mapaId, campanha_id: campanhaId, nome: limpo, dados }, { onConflict: 'mapa_id' }),
  )
}

export function ouvirRegioes(campanhaId: string, aoMudar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    const canal = c
      .channel(nomeDeCanal(`regioes:${campanhaId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'regioes_dos_jogadores' }, () => aoMudar())
      .subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}
