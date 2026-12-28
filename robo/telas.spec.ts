/**
 * Abre cada tela e usa cada botão, um de cada vez, a partir da tela recém-carregada (e os de dentro das janelas que abrirem).
 * De listas compridas (centenas de magias, monstros) usa uma amostra, que muda a cada semana.
 */
import { test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { usarLivroDeTeste } from '../src/regras/dnd5e/testes/livroDeTeste'
import { anotar, registrarLivrosNoNode, registrarUso, vigiar } from './apoio'
import { conferir } from './regras'
import { telas, type Tela } from './telas'

usarLivroDeTeste()
registrarLivrosNoNode()

const POR_GRUPO = 3
const POR_TELA = 40
const POR_JANELA = 10
const RODADA = Number(process.env.TOMO_RODADA ?? Math.floor(Date.now() / 604_800_000))

interface Controle {
  chave: string
  nome: string
}

/** Marca e devolve os controles visíveis da tela (ou da janela aberta por cima). */
async function controles(page: Page, rodada: number, limite: number, comTopo: boolean): Promise<{ lista: Controle[]; total: number }> {
  return page.evaluate(
    ([rodada, porGrupo, limite, comTopo]) => {
      const raiz = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
      const grupos = new Map<string, { el: Element; nome: string }[]>()
      let total = 0
      for (const el of raiz.querySelectorAll(
        'button, a[href^="#"], summary, select, input[type=checkbox], input[type=radio], [role=button], [role=tab], [role=menuitem]',
      )) {
        const r = el.getBoundingClientRect()
        const alvo = el.matches('input') ? (el.closest('label') ?? el) : el
        const ra = alvo.getBoundingClientRect()
        if ((r.width < 2 && ra.width < 2) || !alvo.checkVisibility({ visibilityProperty: true }) || (el as HTMLButtonElement).disabled) continue
        if (el.matches('.pular') || (!comTopo && el.closest('.topo'))) continue
        const nome = (
          el.getAttribute('aria-label') ||
          (el as HTMLInputElement).labels?.[0]?.textContent ||
          el.textContent ||
          el.getAttribute('title') ||
          el.tagName
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60)
        const grupo = `${el.tagName}|${el.className}|${el.parentElement?.className}|${el.parentElement?.parentElement?.className}`
        ;(grupos.get(grupo) ?? grupos.set(grupo, []).get(grupo)!).push({ el, nome })
        total++
      }
      document.querySelectorAll('[data-robo]').forEach((e) => e.removeAttribute('data-robo'))
      const lista: { chave: string; nome: string }[] = []
      let g = 0
      for (const itens of grupos.values()) {
        const passo = Math.max(1, Math.floor(itens.length / porGrupo!))
        const inicio = rodada! % passo
        itens
          .filter((_, i) => itens.length <= porGrupo! || (i % passo === inicio && i / passo < porGrupo!))
          .forEach((x, i) => {
            const chave = `${g}.${i}`
            x.el.setAttribute('data-robo', chave)
            lista.push({ chave, nome: x.nome })
          })
        g++
      }
      return { lista: lista.slice(0, limite!), total }
    },
    [rodada, POR_GRUPO, limite, Number(comTopo)],
  )
}

const estado = (page: Page) =>
  page.evaluate(() => `${location.hash}|${document.body.innerHTML}|${document.body.innerText}|${JSON.stringify(localStorage)}|${scrollY}`)

async function abrir(browser: Browser, opcoes: BrowserContextOptions, t: Tela) {
  const ctx = await browser.newContext(opcoes)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  await ctx.route(
    (u) => !u.href.startsWith('http://localhost') && !/supabase\.co/.test(u.href),
    (r) => r.abort(),
  )
  const page = await ctx.newPage()
  const erros = vigiar(page)
  page.on('dialog', (d) => void d.accept().catch(() => {}))
  await t.preparar(page)
  await page.goto(t.rota)
  await page.locator('main').first().waitFor()
  await page.waitForTimeout(300)
  return { ctx, page, erros }
}

async function clicar(page: Page, chave: string) {
  const el = page.locator(`[data-robo="${chave}"]`).first()
  if ((await el.evaluate((e) => e.tagName)) === 'SELECT') {
    const valor = await el.evaluate((e) => [...(e as HTMLSelectElement).options].find((o) => !o.selected && !o.disabled)?.value)
    if (valor !== undefined) await el.selectOption(valor)
    return
  }
  // Caixas e bolinhas escondidas atrás do desenho: clica no rótulo, como a pessoa faz.
  const alvo = (await el.evaluate((e) => e.matches('input') && !!e.closest('label'))) ? el.locator('xpath=ancestor::label[1]') : el
  await alvo.click({ timeout: 3000 })
}

const rolagens = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tomo:historico:v1') ?? '[]') as unknown[]).length)

for (const t of telas()) {
  test(`tela: ${t.nome}`, async ({ browser, contextOptions, viewport, userAgent, hasTouch, isMobile, deviceScaleFactor, baseURL }, info) => {
    const aparelho = info.project.name
    const opcoes: BrowserContextOptions = {
      ...contextOptions,
      viewport,
      userAgent,
      hasTouch,
      isMobile,
      deviceScaleFactor,
      baseURL,
      reducedMotion: 'reduce',
    }
    const onde = { tela: t.nome, aparelho }
    // O topo (conta, livros, tema, abas) é o mesmo em toda tela: usado só nas duas listas.
    const comTopo = t.nome.startsWith('Lista')

    const inicial = await abrir(browser, opcoes, t)
    await conferir(inicial.page, { ...onde, passos: 'ao abrir' }, inicial.erros)
    const { lista, total } = await controles(inicial.page, RODADA, POR_TELA, comTopo)
    registrarUso({ ...onde, controle: '(tela)', situacao: `aberta, ${total} controles, ${lista.length} usados` })
    await inicial.ctx.close()

    /** Abre a tela, faz o caminho de cliques e confere o resultado do último. */
    const percorrer = async (caminho: Controle[]) => {
      const { ctx, page, erros } = await abrir(browser, opcoes, t)
      const passos = caminho.map((c) => `"${c.nome}"`).join(' › ')
      let dentro: Controle[] = []
      try {
        for (const [i, c] of caminho.entries()) {
          const atuais = await controles(page, RODADA, i ? POR_JANELA : POR_TELA, comTopo)
          if (!atuais.lista.some((x) => x.chave === c.chave)) return dentro
          const ultimo = i === caminho.length - 1
          const antes = ultimo ? await estado(page) : ''
          const jaMarcado = await page
            .locator(`[data-robo="${c.chave}"]`)
            .first()
            .evaluate((e) => e.matches('[aria-pressed=true], [aria-current], [aria-selected=true], input:checked'))
          const r0 = await rolagens(page)
          const janelas = await page.locator('dialog[open]').count()
          let baixou = false
          let escolheuArquivo = false
          page.once('download', () => (baixou = true))
          page.once('filechooser', () => (escolheuArquivo = true))
          try {
            await clicar(page, c.chave)
          } catch (e) {
            await anotar(page, {
              regra: 'nao-deu-para-clicar',
              ...onde,
              passos,
              detalhe: `${c.nome}: ${(e as Error).message.split('\n').find((l) => /intercepts|outside|not stable|visible/.test(l)) ?? 'não respondeu'}`,
            })
            registrarUso({ ...onde, controle: passos, situacao: 'não deu para clicar' })
            return dentro
          }
          await page.waitForTimeout(/exportar|baixar|pdf|importar/i.test(c.nome) ? 1500 : 250)
          if ((await rolagens(page)) - r0 > 1) await anotar(page, { regra: 'rolagem-em-dobro', ...onde, passos, detalhe: c.nome })
          if (!ultimo) continue
          await conferir(page, { ...onde, passos }, erros)
          const semEfeito = !baixou && !escolheuArquivo && !jaMarcado && (await estado(page)) === antes
          if (semEfeito) await anotar(page, { regra: 'botao-sem-efeito', ...onde, passos, detalhe: c.nome })
          registrarUso({ ...onde, controle: passos, situacao: semEfeito ? 'sem efeito visível' : 'ok' })
          if ((await page.locator('dialog[open]').count()) > janelas) dentro = (await controles(page, RODADA, POR_JANELA, comTopo)).lista
        }
        return dentro
      } finally {
        await ctx.close()
      }
    }

    for (const c of lista) {
      const dentro = await percorrer([c])
      for (const d of dentro) await percorrer([c, d])
    }
  })
}
