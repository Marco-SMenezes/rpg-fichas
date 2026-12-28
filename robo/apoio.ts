/** O que o robô usa em todo lugar: livros, achados, mapa do que foi usado. */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Page } from '@playwright/test'
import { registrarLivro, type DadosDoLivro } from '../src/regras/dnd5e/registroDeLivros'
import type { LivroId } from '../src/regras/dnd5e/livros'

export const SAIDA = resolve(process.env.TOMO_SAIDA ?? join(import.meta.dirname, 'saida'))
mkdirSync(join(SAIDA, 'prints'), { recursive: true })
mkdirSync(join(SAIDA, 'fichas'), { recursive: true })

const PASTA_DOS_LIVROS = process.env.TOMO_LIVROS ?? '/mnt/project-files/conferencia/nuvem'

/** Livros da nuvem guardados numa pasta fora do repositório (um .json por livro). Vazio: o robô anda só com o SRD e o livro de teste. */
export const LIVROS: Record<string, DadosDoLivro> = {}
if (existsSync(PASTA_DOS_LIVROS))
  for (const a of readdirSync(PASTA_DOS_LIVROS).filter((x) => x.endsWith('.json')))
    LIVROS[a.slice(0, -5)] = JSON.parse(readFileSync(join(PASTA_DOS_LIVROS, a), 'utf8'))
if (!LIVROS.phb14) LIVROS.phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

/** Põe os mesmos livros no motor que roda aqui no Node (para comparar com o que a tela mostra). */
export function registrarLivrosNoNode() {
  for (const [id, dados] of Object.entries(LIVROS)) registrarLivro(id as LivroId, dados)
}

/** Guarda os livros no "aparelho" e liga todos, sem sair da máquina. Chame antes do primeiro goto. */
export async function ligarLivros(page: Page) {
  await page.addInitScript((livros) => {
    for (const [k, v] of Object.entries(livros)) localStorage.setItem('tomo:livro:' + k, JSON.stringify({ versao: 999, dados: v }))
    if (!localStorage.getItem('tomo:meus-livros'))
      localStorage.setItem('tomo:meus-livros', JSON.stringify(Object.fromEntries(Object.keys(livros).map((k) => ['livro-' + k, true]))))
  }, LIVROS)
}

export interface Achado {
  regra: string
  tela: string
  aparelho: string
  detalhe: string
  /** Como chegar lá: o que foi clicado. */
  passos?: string
  print?: string
}

const jaTirou = new Set<string>()

export async function anotar(page: Page, a: Achado) {
  const chave = `${a.regra}|${a.tela}|${a.aparelho}|${a.detalhe.replace(/\d+/g, '#')}`
  if (jaTirou.has(chave)) return
  jaTirou.add(chave)
  const nome = `${a.regra}-${a.aparelho}-${jaTirou.size}-${process.pid}.png`
  await page.screenshot({ path: join(SAIDA, 'prints', nome) }).catch(() => {})
  appendFileSync(join(SAIDA, 'achados.jsonl'), JSON.stringify({ ...a, print: nome }) + '\n')
}

export function registrarUso(uso: { tela: string; aparelho: string; controle: string; situacao: string }) {
  appendFileSync(join(SAIDA, 'mapa.jsonl'), JSON.stringify(uso) + '\n')
}

/** Erros de JavaScript e de console da página (menos os de rede cortada de propósito). */
export function vigiar(page: Page): string[] {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/net::ERR|Failed to load resource|WebSocket/i.test(m.text())) erros.push(m.text().slice(0, 300))
  })
  return erros
}
