/**
 * Ponte entre a ficha do jogador e o combate. A ficha é a fonte da verdade:
 * - salvar a ficha manda vida atual/máxima/temporária, testes contra a morte e condições para as linhas do jogador nos combates;
 * - rolar Iniciativa na ficha preenche a iniciativa;
 * - ajustes de vida e de condição pedidos pelo mestre são pegos (uma vez só) e aplicados na ficha.
 * Recebe o armazenamento por configurarPonte para não criar ciclo de importação.
 */
import { alterarParticipante, alterarSegredo, atualizarMeuParticipante, meusAjustesPendentes, meusParticipantes, ouvirMeusAjustes, pegarAjuste } from '../nuvem/combate'
import { confirmarLiberacaoDoMestre, confirmarRecadoDeNivel, meusRecadosDeNivel, ouvirMeusRecadosDeNivel } from '../nuvem/nivel'
import { confirmarEntrega, minhasEntregasPendentes, ouvirMinhasEntregas } from '../nuvem/tesouro'
import { nuvem } from '../nuvem/nuvem'
import { aplicarEntregaDeTesouro } from '../regras/dnd5e/motor/tesouro'
import { aplicarRecadoDeNivel } from '../regras/dnd5e/motor/xp'
import { calcularFicha } from '../regras/dnd5e/motor/ficha'
import { caNaForma, vidaEmJogo } from '../regras/dnd5e/motor/formaSelvagem'
import { marcarMorte } from '../regras/dnd5e/motor/progressao'
import type { Personagem } from '../regras/dnd5e/tipos'
import type { FichaLivre, Modelo } from '../universal/modelo'
import { ajustarVidaLivre, aplicarDeltas, comCondicao, condicoesDaFicha, vidaDaFichaLivre } from './regras'

interface Armazem {
  listarPersonagens: () => Personagem[]
  salvarPersonagem: (p: Personagem) => Personagem
  listarFichasLivres: () => FichaLivre[]
  salvarFichaLivre: (f: FichaLivre) => FichaLivre
  listarModelos: () => Modelo[]
}

let armazem: Armazem | null = null

export function configurarPonte(a: Armazem) {
  armazem = a
}

const ativa = () => {
  const e = nuvem.ler()
  return e.status === 'logado' && e.aprovado === true
}

export function vidaParaEnviar(p: Personagem): {
  pv: number
  pv_max: number
  pv_temp: number
  morte_sucessos: number
  morte_falhas: number
  condicoes: string[]
  ca: number
} {
  const ficha = calcularFicha(p)
  return {
    ...vidaEmJogo(p, ficha.pvMaximo),
    morte_sucessos: p.estado.morte.sucessos,
    morte_falhas: p.estado.morte.falhas,
    condicoes: condicoesDaFicha(p),
    ca: p.estado.forma ? caNaForma(p) : ficha.ca.valor,
  }
}

type Campos = Parameters<typeof atualizarMeuParticipante>[1]

/** O que não chegou à nuvem (sem internet), por ficha; reenviado na volta da conexão ou na sincronização. */
const naoEnviado = new Map<string, Campos>()

async function enviar(fichaId: string, campos: Campos) {
  if (!ativa()) return
  try {
    const meus = (await meusParticipantes()).filter((x) => x.personagem_id === fichaId)
    await Promise.all(
      meus.map(async (x) => {
        if (x.tipo === 'jogador') return atualizarMeuParticipante(x.id, campos)
        // Ficha escondida do mestre: vida e condições no segredo, iniciativa direto na linha.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { iniciativa, morte_sucessos, morte_falhas, ...vida } = campos
        if (iniciativa !== undefined) await alterarParticipante(x.id, { iniciativa })
        if (Object.keys(vida).length) await alterarSegredo(x.id, vida)
      }),
    )
    naoEnviado.delete(fichaId)
  } catch {
    naoEnviado.set(fichaId, { ...naoEnviado.get(fichaId), ...campos })
  }
}

/** Tenta de novo o que ficou sem enviar. */
export async function reenviarPendentes() {
  for (const [fichaId, campos] of [...naoEnviado]) await enviar(fichaId, campos)
}

const esperando = new Map<string, ReturnType<typeof setTimeout>>()
function depois(id: string, f: () => void) {
  clearTimeout(esperando.get(id))
  esperando.set(
    id,
    setTimeout(() => {
      esperando.delete(id)
      f()
    }, 400),
  )
}

export function aoSalvarFicha(p: Personagem) {
  if (ativa()) depois(p.id, () => void enviar(p.id, vidaParaEnviar(p)))
}

export function aoSalvarFichaLivre(f: FichaLivre) {
  if (!ativa() || !armazem) return
  const modelo = armazem.listarModelos().find((m) => m.id === f.modeloId)
  const v = modelo && vidaDaFichaLivre(modelo, f)
  if (v) depois(f.id, () => void enviar(f.id, { pv: v.pv, pv_max: v.max, pv_temp: 0 }))
}

export async function aoRolarIniciativa(fichaId: string, total: number) {
  await enviar(fichaId, { iniciativa: total })
}

let aplicando = false
let deNovo = false
let escutando = false

/**
 * Fica de olho nos ajustes que a mesa pede para as fichas deste aparelho (vida do mestre, "trazer de volta"…), em qualquer
 * tela e ao voltar para a aba. Sem isso o ajuste só chegava com o combate aberto ou ao abrir o app.
 */
export function escutarAjustes() {
  if (escutando || !ativa()) return
  escutando = true
  ouvirMeusAjustes(() => void aplicarAjustesPendentes())
  ouvirMeusRecadosDeNivel(() => void aplicarRecadosDeNivel())
  ouvirMinhasEntregas(() => void aplicarRecadosDeNivel())
  window.addEventListener('focus', () => {
    void aplicarAjustesPendentes()
    void aplicarRecadosDeNivel()
  })
}

/**
 * Uma trava só para os ajustes de vida e os recados de nível: nunca rodam ao mesmo tempo (um salvaria a ficha velha por cima
 * do outro). Chegou aviso no meio: ao terminar, roda os dois de novo, para não esperar a próxima sincronização.
 */
async function exclusivo(trabalho: () => Promise<number>): Promise<number> {
  if (!ativa() || !armazem) return 0
  if (aplicando) {
    deNovo = true
    return 0
  }
  aplicando = true
  try {
    return await trabalho()
  } finally {
    aplicando = false
    if (deNovo) {
      deNovo = false
      void exclusivo(async () => {
        await ajustes()
        return recadosEEntregas()
      })
    }
  }
}

/** Pega os ajustes do mestre e aplica nas fichas deste aparelho. Devolve quantos aplicou. */
export const aplicarAjustesPendentes = () => exclusivo(ajustes)

/**
 * Pega os recados de XP e de liberação do mestre e aplica nas fichas deste aparelho. Salva a ficha primeiro e só então confirma:
 * se o app morrer no meio, o código já está anotado na ficha e o recado só é confirmado, sem somar de novo.
 * Recado de ficha que não está neste aparelho fica pendente. Devolve quantos aplicou.
 */
export const aplicarRecadosDeNivel = () => exclusivo(recadosEEntregas)

/** Os recados de nível e as entregas de tesouro seguem juntos, mas um não depende do outro: se um falhar, o outro roda. */
async function recadosEEntregas(): Promise<number> {
  return (await recados()) + (await entregas())
}

async function ajustes(): Promise<number> {
  if (!armazem) return 0
  try {
    const [pendentes, meus] = await Promise.all([meusAjustesPendentes(), meusParticipantes()])
    let aplicados = 0
    for (const a of pendentes) {
      const fichaId = meus.find((m) => m.id === a.participante_id)?.personagem_id
      const existe = fichaId && armazem.listarPersonagens().some((x) => x.id === fichaId)
      const livre = fichaId && !existe ? armazem.listarFichasLivres().find((x) => x.id === fichaId) : undefined
      const modelo = livre && armazem.listarModelos().find((m) => m.id === livre.modeloId)
      if (!existe && !(livre && modelo)) continue // a ficha não está neste aparelho: outro aparelho aplica
      const ajuste = await pegarAjuste(a.id)
      if (!ajuste) continue
      // Lê a ficha de novo: durante a espera pode ter sido salva (ex.: XP), e salvar a velha apagaria isso.
      const p = existe ? armazem.listarPersonagens().find((x) => x.id === fichaId) : undefined
      const f = livre ? armazem.listarFichasLivres().find((x) => x.id === fichaId) : undefined
      if (ajuste.delta !== null) {
        if (p) armazem.salvarPersonagem(aplicarDeltas(p, [ajuste.delta]))
        else if (f && modelo) armazem.salvarFichaLivre(ajustarVidaLivre(modelo, f, ajuste.delta))
      } else if (p && ajuste.morte_sucessos != null && ajuste.morte_falhas != null) {
        // A mesa marcou os testes contra a morte desta ficha; a ficha cuida de estabilizar com três sucessos.
        armazem.salvarPersonagem(marcarMorte(marcarMorte(p, 'falhas', ajuste.morte_falhas), 'sucessos', ajuste.morte_sucessos))
      } else if (p && ajuste.condicao) {
        // Ficha personalizada não tem condições: a marca fica só na linha do combate.
        armazem.salvarPersonagem(comCondicao(p, ajuste.condicao, ajuste.ligar === true))
      }
      aplicados++
    }
    return aplicados
  } catch {
    return 0
  }
}

async function recados(): Promise<number> {
  if (!armazem) return 0
  let aplicados = 0
  try {
    for (const r of await meusRecadosDeNivel()) {
      const p = armazem.listarPersonagens().find((x) => x.id === r.personagem_id)
      if (!p) continue // a ficha está em outro aparelho: ele aplica
      const { ficha, mudou, reconhecido } = aplicarRecadoDeNivel(p, r)
      if (!reconhecido) continue
      if (mudou) armazem.salvarPersonagem(ficha)
      await (r.liberacao ? confirmarLiberacaoDoMestre(r.id) : confirmarRecadoDeNivel(r.id))
      if (mudou) aplicados++
    }
    return aplicados
  } catch {
    return aplicados
  }
}

/** Entregas de tesouro do mestre: soma as moedas e põe os itens no inventário, salva e só então confirma. */
async function entregas(): Promise<number> {
  if (!armazem) return 0
  let aplicadas = 0
  try {
    for (const e of await minhasEntregasPendentes()) {
      const p = armazem.listarPersonagens().find((x) => x.id === e.personagem_id)
      if (!p) continue // a ficha está em outro aparelho: ele aplica
      const { ficha, mudou } = aplicarEntregaDeTesouro(p, e)
      if (mudou) armazem.salvarPersonagem(ficha)
      await confirmarEntrega(e.id)
      if (mudou) aplicadas++
    }
    return aplicadas
  } catch {
    return aplicadas
  }
}
