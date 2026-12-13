/**
 * Fichas prontas para os testes, montadas pelo próprio motor de regras (sem passar pelo assistente de criação).
 * Entram no navegador pelo localStorage: veja `guardarFichas`.
 */
import type { Page } from '@playwright/test'
import { criarEmNivel, primeiraOpcaoLivre, requisitosDoNivel, type EscolhasDeNivel } from '../src/regras/dnd5e/motor/progressao'
import type { EscolhasDeCriacao } from '../src/regras/dnd5e/motor/criacao'
import type { EscolhaDeClasse, Personagem } from '../src/regras/dnd5e/tipos'
import { normalizarMonstro } from '../src/regras/dnd5e/dados/monstros/busca'
import type { PapelDePersonagem } from '../src/regras/dnd5e/dados/monstros/tipos'
import { modeloDeExemplo, valoresIniciais } from '../src/universal/modelo'
import { usarLivroDeTeste } from '../src/regras/dnd5e/testes/livroDeTeste'

// O motor usa o Livro do Jogador além do SRD (antecedente Soldado, subclasses…): aqui ele vem do livro de teste.
usarLivroDeTeste()

const CRIACAO: EscolhasDeCriacao = {
  escolhasDeClasse: { estiloDeLuta: 'defesa' },
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'guerreiro',
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 15, des: 13, con: 13, int: 9, sab: 11, car: 13 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: ['Conjunto de dados'],
  idiomasEscolhidos: ['Anão'],
  equipamento: {},
}

function escolherLivres(lista: EscolhaDeClasse[], anteriores: EscolhasDeNivel[]) {
  const ate: Record<string, string> = Object.assign({}, ...anteriores.map((n) => n.escolhas ?? {}))
  for (const e of lista) ate[e.id] = primeiraOpcaoLivre(e, ate)!
  return Object.fromEntries(lista.map((e) => [e.id, ate[e.id]!]))
}

/** Guerreiro humano soldado no nível dado, já com a subclasse escolhida (a partir do 3º nível). */
export function guerreiro(nivel: number, subclasseId = 'campeao'): Personagem {
  const niveis: EscolhasDeNivel[] = []
  for (let n = 2; n <= nivel; n++) {
    const req = requisitosDoNivel('guerreiro', n, n >= 3 ? subclasseId : null)
    niveis.push({
      pv: req.pvMedio,
      subclasseId: req.escolherSubclasse ? subclasseId : undefined,
      incremento: req.incremento ? { for: 1, con: 1 } : undefined,
      escolhas: escolherLivres(req.escolhas, niveis),
    })
  }
  return { ...criarEmNivel(CRIACAO, niveis), id: `guerreiro-${nivel}`, nome: `Guerreiro ${nivel}` }
}

/** Põe as fichas na lista de personagens do aparelho antes de a página abrir. */
export async function guardarFichas(page: Page, fichas: Personagem[]) {
  await page.addInitScript((lista) => localStorage.setItem('tomo:personagens:v1', JSON.stringify(lista)), fichas)
}

/** Um personagem do mestre (o antigo "meu monstro"), pronto para guardar no aparelho. */
export function personagemDoMestre(nome: string, papel: PapelDePersonagem, extra: Record<string, unknown> = {}) {
  return normalizarMonstro({ nome, papel, tipo: 'Humanoide', ca: 14, pv: 12, dadosDeVida: '2d8+3', nd: '1', ...extra }, 'meu')!
}

/** Põe personagens do mestre em "Meus personagens" antes de a página abrir. */
export async function guardarPersonagensDoMestre(page: Page, personagens: ReturnType<typeof personagemDoMestre>[]) {
  await page.addInitScript((lista) => localStorage.setItem('tomo:monstros:v1', JSON.stringify(lista)), personagens)
}

/** Uma ficha personalizada (modelo de exemplo, com vida) guardada no aparelho antes de a página abrir. */
export async function guardarFichaLivre(page: Page, nome = 'Agente Rocha') {
  const modelo = modeloDeExemplo('2026-01-01T00:00:00.000Z')
  const ficha = { id: 'livre-1', modeloId: modelo.id, nome, valores: valoresIniciais(modelo), criadoEm: modelo.criadoEm, atualizadoEm: modelo.criadoEm }
  await page.addInitScript(
    ([m, f]) => {
      localStorage.setItem('tomo:modelos:v1', JSON.stringify([m]))
      localStorage.setItem('tomo:fichaslivres:v1', JSON.stringify([f]))
    },
    [modelo, ficha] as const,
  )
  return { modelo, ficha }
}
