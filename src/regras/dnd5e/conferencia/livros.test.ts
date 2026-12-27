/// <reference types="node" />
/**
 * Conferência completa: um teste por item dos livros, com o valor lido no livro (e não no site).
 * A lista e os livros da nuvem não entram no repositório (é público): ficam na pasta do projeto.
 * Sem a pasta, este arquivo não testa nada. Outra pasta: variável CONFERENCIA.
 *
 * Formato de `itens/*.txt`:
 *   @ classe=barbaro sub=totemico raca=humano sr=... anc=<ancestral do draconato> ant=acolito talento=id e.<escolha>=<opcao>   (contexto das linhas seguintes)
 *   p48 n3 Nome no livro [nome no site] | asserção ; asserção ; asserção@nivel        !12 (diferença conhecida nº 12)
 * A linha sempre exige que a habilidade apareça no nível n (e não antes), salvo com `-h` (item que não é habilidade).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { TALENTO_POR_ID } from '../dados/talentos'
import { ANTECEDENTES } from '../dados/antecedentes'
import { RACAS } from '../dados/racas'
import { MAESTRIAS } from '../maestrias'
import { armaDaEdicao, CATALOGO, pacotesDaEdicao } from '../dados/equipamento'
import { registrarLivro, type DadosDoLivro } from '../registroDeLivros'
import type { LivroId } from '../livros'
import type { EscolhasDeCriacao } from '../motor/criacao'
import { criarPersonagem } from '../motor/criacao'
import { regrasComOpcionais } from '../motor/ficha'
import { calcularFicha } from '../motor/ficha'
import { limitesDeMagia, magiasDeTalentos, magiasDisponiveis, magiasSempre } from '../motor/magias'
import type { Personagem } from '../tipos'

const PASTA = process.env.CONFERENCIA ?? '/mnt/project-files/conferencia'
const LIVROS_DA_NUVEM: LivroId[] = ['phb14', 'phb24', 'xge', 'tce', 'vgm', 'ggr']

const norm = (s: unknown) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, "'").trim()

interface Item {
  onde: string
  contexto: Record<string, string>
  pagina: string
  nivel: number
  nome: string
  nomeNoSite: string
  habilidade: boolean
  /** `+r`: o mesmo nome já veio num nível anterior. */
  repetida: boolean
  asserts: string[]
  diferenca?: string
}

function lerItens(): Item[] {
  const dir = join(PASTA, 'itens')
  if (!existsSync(dir)) return []
  const itens: Item[] = []
  for (const arquivo of readdirSync(dir)
    .filter((a) => a.endsWith('.txt'))
    .sort()) {
    let contexto: Record<string, string> = {}
    readFileSync(join(dir, arquivo), 'utf8')
      .split('\n')
      .forEach((bruta, i) => {
        let linha = bruta.trim()
        if (!linha || linha.startsWith('#')) return
        if (linha.startsWith('@')) {
          contexto = Object.fromEntries(
            linha
              .slice(1)
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .map((par) => [par.slice(0, par.indexOf('=')), par.slice(par.indexOf('=') + 1)]),
          )
          return
        }
        const diferenca = /\s!(\S+)$/.exec(linha)?.[1]
        if (diferenca) linha = linha.replace(/\s!\S+$/, '')
        const [cabeca = '', resto = ''] = linha.split('|')
        const m = /^p(\S+)\s+n(\d+)\s+(.+?)\s*(?:\[(.+)\])?\s*$/.exec(cabeca.trim())
        if (!m) throw new Error(`${arquivo}:${i + 1}: linha fora do formato: ${bruta}`)
        const todas = resto
          .split(';')
          .map((a) => a.trim())
          .filter(Boolean)
        itens.push({
          onde: `${arquivo}:${i + 1}`,
          contexto,
          pagina: m[1]!,
          nivel: Number(m[2]),
          nome: m[3]!,
          nomeNoSite: (m[4] ?? m[3])!,
          habilidade: !todas.includes('-h'),
          repetida: todas.includes('+r'),
          asserts: todas.filter((a) => a !== '-h' && a !== '+r'),
          diferenca,
        })
      })
  }
  return itens
}

/** Atributos finais com humano: For 16, Des 14, Con 14, Int 12, Sab 14, Car 16. */
function ficha(c: Record<string, string>, nivel: number): Personagem {
  const escolhas = Object.fromEntries(
    Object.entries(c)
      .filter(([k]) => k.startsWith('e.'))
      .map(([k, v]) => [k.slice(2), v]),
  )
  const base: EscolhasDeCriacao = {
    nome: 'Conferência',
    conceito: '',
    jogador: '',
    racaId: c.raca ?? 'humano',
    subracaId: c.sr ?? null,
    classeId: c.classe ?? 'guerreiro',
    antecedenteId: c.ant ?? (c.classe?.endsWith('-24') ? 'soldado-24' : 'acolito'),
    edicao: c.classe?.endsWith('-24') || c.ed === '2024' ? '2024' : undefined,
    metodoAtributos: 'manual',
    atributosBase: { for: 15, des: 13, con: 13, int: 11, sab: 13, car: 15 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
    escolhasRaciais: { ancestral: c.anc ?? '' },
  }
  const p = criarPersonagem(base)
  return {
    ...p,
    nivel,
    subclasseId: c.sub || null,
    escolhasDeClasse: { ...p.escolhasDeClasse, ...escolhas },
    ...(c.talento ? { incrementos: [{ nivel: 4, talento: { id: c.talento, escolhas } }] } : {}),
  } as Personagem
}

/** Caminho com pontos; numa lista, o pedaço casa com o `id` ou o `nome` do item. */
function caminho(obj: unknown, partes: string[]): unknown {
  let v: unknown = obj
  for (const parte of partes) {
    if (Array.isArray(v) && !/^\d+$|^length$/.test(parte)) {
      v = v.find((x) => norm(x?.id) === norm(parte) || norm(x?.nome) === norm(parte)) ?? v.find((x) => norm(x?.nome).includes(norm(parte)))
    } else v = (v as Record<string, unknown> | undefined)?.[parte]
    if (parte === 'opcoes' && typeof v === 'function') v = (v as () => unknown)()
  }
  return v
}

const texto = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(texto).join(',')
  if (v && typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/** `sub=a,b,c` procura em cada uma das subclasses. */
const habilidadesComNome = (c: Record<string, string>, nivel: number, nome: string) =>
  (c.sub?.split(',') ?? ['']).flatMap((sub) =>
    calcularFicha(ficha({ ...c, sub }, nivel)).habilidades.filter(
      (h) => norm(h.nome) === norm(nome) || norm(h.nome).startsWith(`${norm(nome)} (`) || norm(h.nome).startsWith(`${norm(nome)}:`),
    ),
  )

function conferir(item: Item, assercao: string) {
  const [, corpo = '', em] = /^(.*?)(?:@(\d+))?$/.exec(assercao)!
  const p = ficha(item.contexto, em ? Number(em) : item.nivel || 1)
  const m = /^([^=!<>~]+?)\s*(!~|!=|=|~)\s*(.*)$/.exec(corpo.trim())
  if (!m) throw new Error(`asserção fora do formato: ${assercao}`)
  const [, alvo = '', op, esperado = ''] = m
  const f = calcularFicha(p)
  let real: unknown
  if (alvo === 'magia') real = [...magiasSempre(p), ...magiasDeTalentos(p).map((x) => x.magia)].map((x) => x.nome)
  else if (alvo === 'lista') real = magiasDisponiveis(p).map((x) => x.nome)
  else if (alvo === 'escolhas')
    real = regrasComOpcionais(p)
      .flatMap((r) => r.escolhas ?? [])
      .filter((e) => e.nivel <= p.nivel)
      .map((e) => e.rotulo)
  else if (alvo.startsWith('opcoes.'))
    real = regrasComOpcionais(p)
      .flatMap((r) => r.escolhas ?? [])
      .find((e) => e.id === alvo.slice(7))
      ?.opcoes.map((o) => o.nome)
  else if (alvo.startsWith('talento.')) real = caminho(TALENTO_POR_ID[item.contexto.talento ?? ''], alvo.slice(8).split('.'))
  else if (alvo.startsWith('antecedente.')) real = caminho(ANTECEDENTES.find((a) => a.id === p.antecedenteId), alvo.slice(12).split('.'))
  else if (alvo.startsWith('especie.') || alvo.startsWith('linhagem.')) {
    const especie = RACAS.find((r) => r.id === p.racaId)
    const base = alvo.startsWith('especie.') ? especie : especie?.subracas.find((r) => r.id === p.subracaId)
    real = caminho(base, alvo.slice(alvo.indexOf('.') + 1).split('.'))
  } else if (alvo.startsWith('arma24.')) {
    const [id = '', ...resto] = alvo.slice(7).split('.')
    const arma = CATALOGO[id]
    real = arma?.tipo === 'arma' ? caminho(armaDaEdicao(arma, '2024'), resto) : undefined
  } else if (alvo.startsWith('maestria.')) real = MAESTRIAS[alvo.slice(9)]
  else if (alvo.startsWith('item.')) real = caminho(CATALOGO, alvo.slice(5).split('.'))
  else if (alvo.startsWith('pacote.') || alvo.startsWith('pacote24.')) {
    const pacote = pacotesDaEdicao(alvo.startsWith('pacote24.') ? '2024' : '2014')[alvo.slice(alvo.indexOf('.') + 1)]
    real = pacote && `${pacote.precoPo}po ${pacote.itens.map((i) => `${i.quantidade}x${i.itemId}`).sort().join(' ')}`
  } else if (alvo.startsWith('conta.'))
    real = regrasComOpcionais(p)
      .flatMap((r) => r.escolhas ?? [])
      .filter((e) => e.nivel <= p.nivel && e.id.startsWith(alvo.slice(6))).length
  else if (alvo === 'espacos') real = f.conjuracao?.espacos.join(' ').replace(/( 0)+$/, '')
  else if (alvo.startsWith('lim.')) real = caminho(limitesDeMagia(p), alvo.slice(4).split('.'))
  else if (alvo.startsWith('pericia.')) real = f.pericias.find((x) => x.id === alvo.slice(8))?.bonus
  else real = caminho(f, alvo.split('.'))
  const rotulo = `${assercao} → o site dá ${texto(real)?.slice(0, 300)}`
  if (op === '=') expect(norm(texto(real)), rotulo).toBe(norm(esperado))
  else if (op === '!=') expect(norm(texto(real)), rotulo).not.toBe(norm(esperado))
  else if (op === '~') expect(norm(texto(real)), rotulo).toContain(norm(esperado))
  else expect(norm(texto(real)), rotulo).not.toContain(norm(esperado))
}

const ITENS = lerItens()

describe.skipIf(ITENS.length === 0)('conferência completa com os livros', () => {
  beforeAll(() => {
    for (const livro of LIVROS_DA_NUVEM) {
      const arquivo = join(PASTA, 'nuvem', `${livro}.json`)
      if (existsSync(arquivo)) registrarLivro(livro, JSON.parse(readFileSync(arquivo, 'utf8')) as DadosDoLivro)
    }
  })

  for (const item of ITENS) {
    const nome = `${item.onde} p${item.pagina} ${Object.values(item.contexto).join('/')} n${item.nivel} ${item.nome}${item.diferenca ? ` [diferença ${item.diferenca}]` : ''}`
    const corpo = () => {
      if (item.habilidade) {
        expect(habilidadesComNome(item.contexto, item.nivel, item.nomeNoSite).length, `não aparece no nível ${item.nivel}`).toBeGreaterThan(0)
        if (item.nivel > 1 && !item.contexto.talento && !item.repetida)
          expect(habilidadesComNome(item.contexto, item.nivel - 1, item.nomeNoSite).length, `já aparece no nível ${item.nivel - 1}`).toBe(0)
      }
      for (const a of item.asserts) conferir(item, a)
    }
    if (item.diferenca) it.fails(nome, corpo)
    else it(nome, corpo)
  }
})
