/**
 * Recados do mestre para a ficha de um membro: XP, "liberar a subida" ou uma liberação com chave. O aparelho do dono
 * aplica na ficha, salva e só então confirma. As regras estão em supabase/migrations/0025_xp.sql e
 * 0026_liberacoes_e_opcoes.sql; aqui ficam só as chamadas.
 */
import { nomeDeCanal } from './canal'
import { EDICOES, chaveDaEdicao, edicoesAceitas } from '../regras/dnd5e/edicoes'
import { chamar, lerOpcoes } from './campanhas'
import { obterCliente, usuarioAtual } from './nuvem'

export interface RecadoDeNivel {
  id: number
  campanha_id: string
  usuario: string
  personagem_id: string
  xp: number | null
  liberar: boolean | null
  /** Chave de uma liberação do mestre; quais existem é decisão do sistema (regras/sistemas.ts). */
  liberacao: string | null
}

const COLUNAS = 'id, campanha_id, usuario, personagem_id, xp, liberar, liberacao'

/** O mestre deixa XP para a ficha de um membro. */
export async function enviarXp(campanhaId: string, usuario: string, personagemId: string, xp: number): Promise<void> {
  await chamar((c) => c.from('ajustes_de_nivel').insert({ campanha_id: campanhaId, usuario, personagem_id: personagemId, xp }))
}

/** O mestre libera a subida de nível da ficha de um membro. */
export async function enviarLiberacao(campanhaId: string, usuario: string, personagemId: string): Promise<void> {
  await chamar((c) => c.from('ajustes_de_nivel').insert({ campanha_id: campanhaId, usuario, personagem_id: personagemId, liberar: true }))
}

/** O mestre libera uma exceção de regra (ex.: editar magias) para a ficha de um membro. */
export async function enviarLiberacaoDoMestre(campanhaId: string, usuario: string, personagemId: string, chave: string): Promise<void> {
  await chamar((c) => c.from('ajustes_de_nivel').insert({ campanha_id: campanhaId, usuario, personagem_id: personagemId, liberacao: chave }))
}

/** Recados para mim que ainda não foram aplicados, do mais antigo para o mais novo. */
export async function meusRecadosDeNivel(): Promise<RecadoDeNivel[]> {
  return (await chamar((c) =>
    c
      .from('ajustes_de_nivel')
      .select(COLUNAS)
      .eq('usuario', usuarioAtual() ?? '')
      .eq('aplicado', false)
      .order('id'),
  )) as RecadoDeNivel[]
}

/** Recados da campanha ainda não aplicados (o mestre vê o que está "aguardando"). */
export async function recadosPendentesDaCampanha(campanhaId: string): Promise<RecadoDeNivel[]> {
  return (await chamar((c) =>
    c.from('ajustes_de_nivel').select(COLUNAS).eq('campanha_id', campanhaId).eq('aplicado', false).order('id'),
  )) as RecadoDeNivel[]
}

/** Depois de salvar na ficha: marca o recado como aplicado. Confirmar de novo não faz nada. */
export async function confirmarRecadoDeNivel(id: number): Promise<void> {
  await chamar((c) => c.rpc('confirmar_ajuste_de_nivel', { a: id }))
}

/**
 * O mesmo para uma liberação do mestre. É outra rpc de propósito: a de cima, que uma aba com a versão antiga do app chama
 * sem saber o que é liberação, não consome esses recados.
 */
export async function confirmarLiberacaoDoMestre(id: number): Promise<void> {
  await chamar((c) => c.rpc('confirmar_liberacao_do_mestre', { a: id }))
}

/** Avisa quando chega um recado de nível (em qualquer tela do app). Devolve a função que para de ouvir. */
export function ouvirMeusRecadosDeNivel(aoChegar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    const canal = c
      .channel(nomeDeCanal('meus-recados-de-nivel'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ajustes_de_nivel' }, () => aoChegar())
      .subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}

/** O que as campanhas desta ficha impõem a ela. */
export interface RegrasDaFicha {
  /** Alguma campanha tem XP automático: o nível não se edita à mão. */
  sobXp: boolean
  /** Opções de regra ligadas em alguma das campanhas, por chave. */
  opcoes: Record<string, boolean>
}

/** Quanto a ficha espera a resposta da campanha antes de dizer que não deu para conferir. */
export const PRAZO_DA_CONFERENCIA = 12_000

/**
 * Pergunta à nuvem o que vale nas campanhas em que esta ficha está vinculada a mim.
 * Devolve nulo quando não deu para saber (sem sessão, sem internet, banco recusou, ou sem resposta no prazo): quem chama
 * usa a última resposta guardada. Sem o prazo, um pedido que nunca responde deixava "Conferindo a campanha…" preso.
 */
export async function perguntarRegrasDaCampanha(fichaId: string, prazo = PRAZO_DA_CONFERENCIA): Promise<RegrasDaFicha | null> {
  let relogio: ReturnType<typeof setTimeout> | undefined
  const esgotou = new Promise<null>((resolver) => {
    relogio = setTimeout(() => resolver(null), prazo)
  })
  try {
    return await Promise.race([perguntarSemPrazo(fichaId), esgotou])
  } finally {
    clearTimeout(relogio)
  }
}

async function perguntarSemPrazo(fichaId: string): Promise<RegrasDaFicha | null> {
  try {
    const eu = usuarioAtual()
    if (!eu) return null
    const meus = (await chamar((c) => c.from('membros').select('campanha_id').eq('usuario', eu).eq('personagem_id', fichaId))) as {
      campanha_id: string
    }[]
    if (!meus.length) return { sobXp: false, opcoes: {} }
    const campanhas = (await chamar((c) =>
      c
        .from('campanhas')
        .select('id, xp_automatico, opcoes')
        .in(
          'id',
          meus.map((m) => m.campanha_id),
        ),
    )) as { xp_automatico: boolean; opcoes: unknown }[]
    const ligadas = campanhas.flatMap((c) =>
      Object.entries(lerOpcoes(c.opcoes)).filter(([k, v]) => v && !EDICOES.some((e) => chaveDaEdicao(e) === k)),
    )
    // A edição vale se alguma campanha da ficha a aceita; só a bloqueada por todas chega como `false`.
    const aceitas = new Set(campanhas.flatMap((c) => edicoesAceitas(lerOpcoes(c.opcoes))))
    const bloqueadas = EDICOES.filter((e) => !aceitas.has(e)).map((e) => [chaveDaEdicao(e), false] as const)
    return { sobXp: campanhas.some((c) => c.xp_automatico === true), opcoes: { ...Object.fromEntries(ligadas), ...Object.fromEntries(bloqueadas) } }
  } catch {
    return null
  }
}
