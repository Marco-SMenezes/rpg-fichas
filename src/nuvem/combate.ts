/**
 * Combate ao vivo no Supabase (migração 0010). As regras de quem vê o quê estão no banco:
 * jogadores nunca recebem vida, CA nem condições dos monstros (segredos_do_combate).
 */
import { nomeDeCanal } from './canal'
import { iniciativaDoMonstro } from '../regras/dnd5e/dados/monstros/busca'
import { nomesNumerados, ordenarParticipantes, proximoTurno, rolarPV, turnoDepoisDeRemover } from '../combate/regras'
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import { erroLegivel } from './campanhas'
import { obterCliente, usuarioAtual } from './nuvem'

export interface Combate {
  id: string
  campanha_id: string
  rodada: number
  vez: string | null
}

export interface Participante {
  id: string
  combate_id: string
  tipo: 'jogador' | 'monstro'
  personagem_id: string | null
  usuario: string | null
  nome: string
  resumo: string
  foto: string | null
  iniciativa: number | null
  desempate: number
  pv: number | null
  pv_max: number | null
  pv_temp: number | null
  /** Testes contra a morte da ficha do jogador (null para monstros). */
  morte_sucessos: number | null
  morte_falhas: number | null
  /** Condições do jogador (nomes), vindas da ficha. Monstros: sempre vazio (ficam no segredo). */
  condicoes: string[]
  /** CA do jogador (da ficha), para o mestre resolver ataques. Monstros: sempre null (fica no segredo). */
  ca: number | null
  /** Monstro com 0 PV (o banco marca a partir do segredo, sem revelar a vida). Jogador: sempre false. */
  morto: boolean
}

export interface Segredo {
  participante_id: string
  pv: number
  pv_max: number
  pv_temp: number
  ca: number
  condicoes: string[]
  monstro: Monstro | null
}

/** Uma linha do histórico do combate (migração 0018): escrita pelo banco. */
export interface Entrada {
  id: number
  rodada: number
  tipo: 'rodada' | 'vez' | 'entrou' | 'saiu' | 'vida' | 'condicao' | 'morte' | 'ataque'
  participante_id: string | null
  nome: string
  de: number | null
  para: number | null
  detalhe: string
  so_mestre: boolean
  criado_em: string
}

export interface EstadoDoCombate {
  combate: Combate | null
  participantes: Participante[]
  segredos: Record<string, Segredo>
  /** Mais nova primeiro. */
  historico: Entrada[]
}

export interface Ajuste {
  id: number
  participante_id: string
  delta: number | null
  condicao: string | null
  ligar: boolean | null
  morte_sucessos?: number | null
  morte_falhas?: number | null
}

export interface NovaLinhaJogador {
  personagem_id: string
  usuario: string
  nome: string
  resumo: string
  foto: string | null
  desempate: number
  pv: number
  pv_max: number
  pv_temp: number
  condicoes?: string[]
  ca?: number
}

type NovoParticipante = Omit<
  Participante,
  'id' | 'combate_id' | 'pv' | 'pv_max' | 'pv_temp' | 'morte_sucessos' | 'morte_falhas' | 'condicoes' | 'ca' | 'morto'
> &
  Partial<Pick<Participante, 'pv' | 'pv_max' | 'pv_temp'>>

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

export const LIMITE_FOTO = 60000
export const LIMITE_HISTORICO = 200

const COLUNAS_PARTICIPANTE =
  'id, combate_id, tipo, personagem_id, usuario, nome, resumo, foto, iniciativa, desempate, pv, pv_max, pv_temp, morte_sucessos, morte_falhas, condicoes, ca, morto'

/* ---------- Linhas (puras) ---------- */

export function linhaDeSegredo(m: Monstro, pv: number): Omit<Segredo, 'participante_id'> {
  return { pv, pv_max: pv, pv_temp: 0, ca: m.ca, condicoes: [], monstro: m }
}

/** Participantes e segredos para `quantidade` cópias do monstro. */
export function linhasDeMonstros(
  m: Monstro,
  quantidade: number,
  rolar: boolean,
  existentes: string[],
  rng: () => number = Math.random,
): { participante: NovoParticipante; segredo: Omit<Segredo, 'participante_id'> }[] {
  return nomesNumerados(m.nome, quantidade, existentes).map((nome) => ({
    participante: {
      tipo: 'monstro',
      personagem_id: null,
      usuario: null,
      nome,
      resumo: `Monstro · ${m.tipo || 'sem tipo'}`,
      // O banco aceita até 60 mil caracteres (a tela reduz a foto antes; aqui é a garantia).
      foto: m.foto && m.foto.length <= LIMITE_FOTO ? m.foto : null,
      iniciativa: null,
      desempate: iniciativaDoMonstro(m),
    },
    segredo: linhaDeSegredo(m, rolar ? rolarPV(m.dadosDeVida, m.pv, rng) : m.pv),
  }))
}

/* ---------- Leitura e tempo real ---------- */

export async function carregarCombate(campanhaId: string): Promise<EstadoDoCombate> {
  const combate = (await chamar((c) =>
    c.from('combates').select('id, campanha_id, rodada, vez').eq('campanha_id', campanhaId).maybeSingle(),
  )) as Combate | null
  if (!combate) return { combate: null, participantes: [], segredos: {}, historico: [] }
  const participantes = (await chamar((c) =>
    c.from('participantes').select(COLUNAS_PARTICIPANTE).eq('combate_id', combate.id).order('criado_em'),
  )) as Participante[]
  const ids = participantes.map((p) => p.id)
  // Para jogadores o RLS devolve nada: os segredos são só do mestre.
  const segredos = ids.length
    ? ((await chamar((c) =>
        c.from('segredos_do_combate').select('participante_id, pv, pv_max, pv_temp, ca, condicoes, monstro').in('participante_id', ids),
      )) as Segredo[])
    : []
  // Para jogadores o RLS já tira o que é só do mestre.
  const historico = (await chamar((c) =>
    c
      .from('historico_do_combate')
      .select('id, rodada, tipo, participante_id, nome, de, para, detalhe, so_mestre, criado_em')
      .eq('combate_id', combate.id)
      .order('id', { ascending: false })
      .limit(LIMITE_HISTORICO),
  )) as Entrada[]
  return {
    combate,
    historico,
    participantes: ordenarParticipantes(participantes.map((p) => ({ ...p, condicoes: p.condicoes ?? [], ca: p.ca ?? null }))),
    segredos: Object.fromEntries(segredos.map((s) => [s.participante_id, { ...s, monstro: s.monstro && 'nome' in s.monstro ? s.monstro : null }])),
  }
}

/** Avisa a cada mudança no combate desta campanha (a tela recarrega). Devolve a função que para de ouvir. */
export function ouvirCombate(campanhaId: string, aoMudar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    let canal = c.channel(nomeDeCanal(`combate:${campanhaId}`))
    for (const tabela of ['combates', 'participantes', 'segredos_do_combate', 'ajustes_de_vida', 'historico_do_combate'])
      canal = canal.on('postgres_changes', { event: '*', schema: 'public', table: tabela }, () => aoMudar())
    canal.subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}

/* ---------- Mestre ---------- */

export async function novoCombate(campanhaId: string) {
  await chamar((c) => c.from('combates').insert({ campanha_id: campanhaId }))
}

export async function encerrarCombate(combateId: string) {
  await chamar((c) => c.from('combates').delete().eq('id', combateId))
}

/** Linhas para gravar: só as colunas da tabela (a ficha do mestre traz a CA, que aqui não existe). */
export function linhasDeJogadores(combateId: string, linhas: NovaLinhaJogador[]) {
  return linhas.map((l) => ({
    combate_id: combateId,
    tipo: 'jogador' as const,
    personagem_id: l.personagem_id,
    usuario: l.usuario,
    nome: l.nome,
    resumo: l.resumo,
    foto: l.foto && l.foto.length <= LIMITE_FOTO ? l.foto : null,
    desempate: l.desempate,
    iniciativa: null,
    pv: l.pv,
    pv_max: l.pv_max,
    pv_temp: l.pv_temp,
    condicoes: l.condicoes ?? [],
    ca: l.ca ?? null,
  }))
}

export async function adicionarJogadores(combateId: string, linhas: NovaLinhaJogador[]) {
  if (!linhas.length) return
  await chamar((c) => c.from('participantes').insert(linhasDeJogadores(combateId, linhas)))
}

/** O que o banco recebe de cada criatura (monstro ou aliado): nome, resumo, foto, desempate, vida, CA e o bloco de estatísticas. */
export function corpoDeCriatura(l: ReturnType<typeof linhasDeMonstros>[number]) {
  return {
    nome: l.participante.nome,
    resumo: l.participante.resumo,
    foto: l.participante.foto,
    desempate: l.participante.desempate,
    pv: l.segredo.pv,
    pv_max: l.segredo.pv_max,
    ca: l.segredo.ca,
    monstro: l.segredo.monstro,
  }
}

export async function adicionarMonstros(combateId: string, m: Monstro, quantidade: number, rolar: boolean, existentes: string[]) {
  // Uma chamada só (migração 0012): ou entram todos com vida e CA, ou nenhum.
  const monstros = linhasDeMonstros(m, quantidade, rolar, existentes).map(corpoDeCriatura)
  await chamar((c) => c.rpc('adicionar_monstros', { c: combateId, monstros }))
}

/** Os aliados a gravar: como os monstros, mas com o resumo "Aliado · tipo". */
export function linhasDeAliados(m: Monstro, quantidade: number, rolar: boolean, existentes: string[], rng: () => number = Math.random) {
  return linhasDeMonstros(m, quantidade, rolar, existentes, rng).map((l) => ({ ...corpoDeCriatura(l), resumo: `Aliado · ${m.tipo || 'sem tipo'}` }))
}

/** Aliados do mestre entram com a vida visível à mesa (migração 0022): ou entram todos, ou nenhum. */
export async function adicionarAliados(combateId: string, m: Monstro, quantidade: number, rolar: boolean, existentes: string[]) {
  const aliados = linhasDeAliados(m, quantidade, rolar, existentes)
  await chamar((c) => c.rpc('adicionar_aliados', { c: combateId, aliados }))
}

export async function alterarParticipante(id: string, campos: Partial<Pick<Participante, 'iniciativa' | 'nome' | 'condicoes' | 'morte_sucessos' | 'morte_falhas'>>) {
  await chamar((c) => c.from('participantes').update(campos).eq('id', id))
}

/** O mestre mostra na hora a vida nova do jogador na linha; a ficha do jogador confirma depois. */
export async function alterarVidaDoJogador(id: string, campos: { pv: number; pv_temp: number }) {
  await chamar((c) => c.from('participantes').update(campos).eq('id', id))
}

export async function alterarSegredo(id: string, campos: Partial<Pick<Segredo, 'pv' | 'pv_max' | 'pv_temp' | 'condicoes' | 'ca'>>) {
  await chamar((c) => c.from('segredos_do_combate').update(campos).eq('participante_id', id))
}

export async function removerParticipante(estado: EstadoDoCombate, id: string) {
  const cb = estado.combate
  if (!cb) return
  const { vez, rodada } = turnoDepoisDeRemover(ordenarParticipantes(estado.participantes), cb.vez, cb.rodada, id)
  if (vez !== cb.vez || rodada !== cb.rodada) await chamar((c) => c.from('combates').update({ vez, rodada }).eq('id', cb.id))
  await chamar((c) => c.from('participantes').delete().eq('id', id))
}

export async function passarTurno(estado: EstadoDoCombate) {
  const cb = estado.combate
  if (!cb) return
  // O inimigo morto não age: a vez passa direto por ele.
  const { vez, rodada } = proximoTurno(ordenarParticipantes(estado.participantes), cb.vez, cb.rodada, (p) => p.tipo === 'monstro' && p.morto)
  await chamar((c) => c.from('combates').update({ vez, rodada }).eq('id', cb.id))
}

/** Desfazer a troca de turno: volta a vez e a rodada ao que eram. */
export async function voltarTurno(combateId: string, vez: string | null, rodada: number) {
  await chamar((c) => c.from('combates').update({ vez, rodada }).eq('id', combateId))
}

/**
 * Qualquer pessoa da mesa traz de volta quem morreu (três falhas, 0 PV): o banco devolve 1 PV na linha e deixa um ajuste
 * de +1 PV que o aparelho da dona aplica na ficha. Só vale para quem está morto.
 */
export async function trazerDeVolta(participanteId: string) {
  await chamar((c) => c.rpc('trazer_de_volta', { p: participanteId }))
}

/** Qualquer pessoa da mesa marca os testes contra a morte de quem está a 0 PV; `volta` (20 natural) levanta com 1 PV. */
export async function marcarMorteNaMesa(participanteId: string, sucessos: number, falhas: number, volta = false) {
  await chamar((c) => c.rpc('marcar_morte', { p: participanteId, sucessos, falhas, volta }))
}

/**
 * Avisa quando chega um ajuste (de vida ou de condição) para uma ficha minha, em qualquer tela do app. Devolve a função
 * que para de ouvir.
 */
export function ouvirMeusAjustes(aoChegar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    const canal = c
      .channel(nomeDeCanal('meus-ajustes'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ajustes_de_vida' }, () => aoChegar())
      .subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}

/** O mestre pede um ajuste de vida no jogador; o aparelho do jogador aplica na ficha. */
export async function pedirAjuste(participanteId: string, delta: number) {
  if (!Math.trunc(delta)) return
  await chamar((c) => c.from('ajustes_de_vida').insert({ participante_id: participanteId, delta: Math.trunc(delta) }))
}

/** O mestre liga ou desliga uma condição no jogador: a linha muda na hora e o aparelho do jogador aplica na ficha. */
export async function pedirAjusteDeCondicao(p: Participante, condicao: string, ligar: boolean) {
  const condicoes = ligar ? [...new Set([...p.condicoes, condicao])] : p.condicoes.filter((x) => x !== condicao)
  await chamar((c) => c.from('ajustes_de_vida').insert({ participante_id: p.id, condicao, ligar }))
  await alterarParticipante(p.id, { condicoes })
}

/** O mestre resolveu um ataque (e já aplicou o dano): fica no histórico para a mesa. */
export async function registrarAtaqueDoMestre(atacante: string, alvo: string, arma: string, acertou: boolean, dano: number) {
  await chamar((c) => c.rpc('registrar_ataque_do_mestre', { atacante, alvo, arma, acertou, dano }))
}

/* ---------- Jogador ---------- */

/** O jogador ataca um monstro: o banco confere com a CA secreta. Se acertou, devolve o ataque para mandar o dano. */
export async function atacarMonstro(
  atacante: string,
  alvo: string,
  arma: string,
  total: number,
  dado: number,
): Promise<{ acertou: boolean; ataque: number | null }> {
  return (await chamar((c) => c.rpc('atacar', { atacante, alvo, arma, total, dado }))) as { acertou: boolean; ataque: number | null }
}

/** As condições de um monstro que mudam o ataque contra ele (o resto do segredo continua só com o mestre). */
export async function condicoesDoAlvo(alvo: string): Promise<string[]> {
  return ((await chamar((c) => c.rpc('condicoes_do_alvo', { alvo }))) as string[] | null) ?? []
}

/** O dano do acerto conferido (vale uma vez). */
export async function causarDano(ataque: number, dano: number) {
  await chamar((c) => c.rpc('causar_dano', { ataque, dano: Math.max(0, Math.trunc(dano)) }))
}

export async function atualizarMeuParticipante(
  id: string,
  campos: {
    pv?: number
    pv_max?: number
    pv_temp?: number
    iniciativa?: number | null
    morte_sucessos?: number
    morte_falhas?: number
    condicoes?: string[]
    ca?: number
  },
) {
  await chamar((c) => c.rpc('atualizar_meu_participante', { p: id, campos }))
}

/** As linhas de combate ligadas a fichas minhas (jogador, ou ficha escondida do mestre). */
export async function meusParticipantes(): Promise<Participante[]> {
  const eu = usuarioAtual()
  if (!eu) return []
  return (await chamar((c) => c.from('participantes').select(COLUNAS_PARTICIPANTE).eq('usuario', eu))) as Participante[]
}

export async function meusAjustesPendentes(): Promise<Ajuste[]> {
  const meus = await meusParticipantes()
  if (!meus.length) return []
  return (await chamar((c) =>
    c
      .from('ajustes_de_vida')
      .select('id, participante_id, delta, condicao, ligar')
      .eq('aplicado', false)
      .in(
        'participante_id',
        meus.map((p) => p.id),
      )
      .order('id'),
  )) as Ajuste[]
}

/** Marca o ajuste como aplicado e devolve o que fazer; null se outro aparelho já pegou. */
export async function pegarAjuste(id: number): Promise<Pick<Ajuste, 'delta' | 'condicao' | 'ligar' | 'morte_sucessos' | 'morte_falhas'> | null> {
  return ((await chamar((c) => c.rpc('pegar_ajuste_completo', { a: id }))) as Pick<Ajuste, 'delta' | 'condicao' | 'ligar' | 'morte_sucessos' | 'morte_falhas'> | null) ?? null
}
