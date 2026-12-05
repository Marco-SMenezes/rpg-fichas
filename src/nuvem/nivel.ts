/**
 * Recados do mestre para a ficha de um membro: XP, "liberar a subida" ou uma liberação com chave. O aparelho do dono
 * aplica na ficha, salva e só então confirma. As regras estão em supabase/migrations/0025_xp.sql e
 * 0026_liberacoes_e_opcoes.sql; aqui ficam só as chamadas.
 */
import { chamar } from './campanhas'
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

/** Avisa quando chega um recado de nível (em qualquer tela do app). Devolve a função que para de ouvir. */
export function ouvirMeusRecadosDeNivel(aoChegar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    const canal = c
      .channel('meus-recados-de-nivel')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ajustes_de_nivel' }, () => aoChegar())
      .subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}

/**
 * Esta ficha está vinculada, para mim, a uma campanha com XP automático? (Então o nível não se edita à mão.)
 * Devolve nulo quando não deu para saber (sem sessão, sem internet, banco recusou): quem chama mantém a última resposta guardada.
 */
export async function perguntarSobXp(fichaId: string): Promise<boolean | null> {
  try {
    const eu = usuarioAtual()
    if (!eu) return null
    const meus = (await chamar((c) => c.from('membros').select('campanha_id').eq('usuario', eu).eq('personagem_id', fichaId))) as {
      campanha_id: string
    }[]
    if (!meus.length) return false
    const com = (await chamar((c) =>
      c
        .from('campanhas')
        .select('id')
        .eq('xp_automatico', true)
        .in(
          'id',
          meus.map((m) => m.campanha_id),
        ),
    )) as { id: string }[]
    return com.length > 0
  } catch {
    return null
  }
}

/** Como `perguntarSobXp`, mas qualquer falha vale como falso: o botão fica livre e nada trava. */
export async function fichaSobXp(fichaId: string): Promise<boolean> {
  return (await perguntarSobXp(fichaId)) ?? false
}
