/** Cria uma ficha de cada classe clicando, sobe do nível 1 ao 20 e confere cada passo, a ficha pronta e o PDF. */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, type Locator, type Page } from '@playwright/test'
import { camposDoPdf } from '../src/exportacao/camposDoPdf'
import { usarLivroDeTeste } from '../src/regras/dnd5e/testes/livroDeTeste'
import type { Personagem } from '../src/regras/dnd5e/tipos'
import { anotar, ligarLivros, registrarLivrosNoNode, registrarUso, SAIDA, vigiar } from './apoio'
import { conferir, type Onde } from './regras'

usarLivroDeTeste()
registrarLivrosNoNode()

const C14 = [
  'Bárbaro',
  'Bardo',
  'Bruxo',
  'Clérigo',
  'Druida',
  'Feiticeiro',
  'Guerreiro',
  'Ladino',
  'Mago',
  'Monge',
  'Paladino',
  'Patrulheiro',
  'Artífice',
]
const C24 = ['Bárbaro', 'Bardo', 'Bruxo', 'Clérigo', 'Druida', 'Feiticeiro', 'Guerreiro', 'Ladino', 'Mago', 'Monge', 'Paladino', 'Guardião']

/** Preenche o que falta dentro de `raiz`. `vez` escolhe opções diferentes a cada rodada. Devolve true se mexeu em algo. */
async function preencher(page: Page, raiz: Locator, vez: number): Promise<boolean> {
  const painel = raiz.locator('.escolha-painel button.botao:not(.botao--fantasma)[aria-haspopup=dialog]:visible')
  if (await painel.count()) {
    await painel.first().click()
    const r = page.locator('dialog[open]').last().locator('.escolha-painel__lista input[type=radio]:not([disabled])')
    const n = await r.count()
    if (!n) throw new Error('painel sem opção')
    await r.nth(vez % n).click()
    return true
  }
  const fez = await raiz.evaluate((el, vez) => {
    const vis = (e: Element) => (e as HTMLElement).offsetParent !== null || e.getClientRects().length > 0
    const grupos: Record<string, HTMLInputElement[]> = {}
    for (const r of el.querySelectorAll<HTMLInputElement>('input[type=radio]'))
      if (vis(r.closest('label') || r) && !r.closest('.escolha-painel__lista')) (grupos[r.name] ||= []).push(r)
    for (const g of Object.values(grupos)) {
      const nome = g[0]!.name
      const par = nome.endsWith('-grupo') ? nome.slice(0, -6) : nome + '-grupo'
      if (!g.some((r) => r.checked) && !el.querySelector(`input[name="${par}"]:checked`)) {
        const livres = g.filter((x) => !x.disabled)
        if (livres.length) {
          livres[vez % livres.length]!.click()
          return 'radio'
        }
      }
    }
    const usados = new Set([...el.querySelectorAll('select')].map((s) => s.value))
    for (const s of el.querySelectorAll('select')) {
      if (s.value !== '' || s.disabled || !vis(s) || s.options[0]?.textContent?.includes('Não trocar')) continue
      const livres = [...s.options].filter((x) => x.value && !x.disabled && !usados.has(x.value))
      if (livres.length) {
        s.setAttribute('data-robo', livres[vez % livres.length]!.value)
        return 'select'
      }
    }
    return null
  }, vez)
  if (fez === 'select') {
    const s = raiz.locator('select[data-robo]').first()
    await s.selectOption((await s.getAttribute('data-robo'))!)
    await s.evaluate((e) => e.removeAttribute('data-robo'))
    return true
  }
  if (fez) return true
  const campos = raiz.locator('input[type=text]:visible, input:not([type]):visible')
  for (let i = 0; i < (await campos.count()); i++) {
    const c = campos.nth(i)
    if ((await c.inputValue()) === '' && (await c.isEditable())) {
      await c.fill('Ferramentas de ferreiro' + (i ? ' ' + i : ''))
      return true
    }
  }
  const inc = raiz.locator('.incrementos')
  if (await inc.count()) {
    const b = inc.getByRole('button', { name: /^Aumentar/ })
    const n = await b.count()
    for (let i = 0; i < n; i++)
      if (await b.nth((i + vez) % n).isEnabled()) {
        await b.nth((i + vez) % n).click()
        return true
      }
  }
  return false
}

async function marcarCaixa(raiz: Locator) {
  const c = raiz.locator('input[type=checkbox]:not(:checked):not([disabled]):visible')
  if (!(await c.count())) return false
  await c.first().check()
  return true
}

const alerta = async (raiz: Locator) => (await raiz.locator('[role=alert]:visible').allInnerTexts()).join(' ').trim()

/** A conta que aparece na ficha tem de ser a mesma que sai no PDF. */
async function compararComPdf(page: Page, p: Personagem, onde: Onde) {
  const { texto } = camposDoPdf(p)
  const tela = await page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('.bloco-ficha')].flatMap((b) => {
        const t = b.querySelector('h2')?.textContent?.trim()
        const v = b.querySelector('.valor__numero')?.textContent?.trim()
        return t && v ? [[t, v]] : []
      }),
    ),
  )
  const pares: [string, string][] = [
    ['CA', 'Classe de Armadura'],
    ['Iniciativa', 'Iniciativa'],
    ['Proficiência', 'Bônus de Proficiência'],
  ]
  for (const [naTela, noPdf] of pares) {
    const a = tela[naTela]
    const b = texto[noPdf]
    if (a !== undefined && b !== undefined && a.replace(/\s/g, '').replace('−', '-') !== b.replace(/\s/g, '').replace('−', '-'))
      await anotar(page, { regra: 'ficha-diferente-do-pdf', ...onde, detalhe: `${naTela}: a ficha mostra ${a} e o PDF leva ${b}` })
    if (a === undefined) registrarUso({ tela: onde.tela, aparelho: onde.aparelho, controle: naTela, situacao: 'não achei na tela para comparar' })
  }
}

const casos = [...C14.map((c) => [c, '2014'] as const), ...C24.map((c) => [c, '2024'] as const)]
const RODADA = Number(process.env.TOMO_RODADA ?? Math.floor(Date.now() / 604_800_000))

for (const [n, [classe, ed]] of casos.entries()) {
  test(`${classe} ${ed}: criar e subir ao 20`, async ({ page, context }, info) => {
    const aparelho = info.project.name
    // No celular, metade das classes basta (as contas são as mesmas; o que muda é o desenho das janelas).
    test.skip(aparelho === 'celular' && n % 2 !== RODADA % 2, 'as outras classes vão na semana que vem')
    // Cada semana o robô escolhe outras opções (raça, subclasse, talento, magias), para andar por caminhos novos.
    const vez = RODADA + n
    await context.route(
      (u) => !u.href.startsWith('http://localhost'),
      (r) => r.abort(),
    )
    await ligarLivros(page)
    const erros = vigiar(page)
    const tela = `${classe} ${ed}`
    let passo = 'início'
    const onde = (): Onde => ({ tela, aparelho, passos: `${passo} (rodada ${RODADA})` })
    try {
      await page.goto('#/novo')
      await page.getByLabel('Nome do personagem').fill(`Robô ${classe} ${ed}`)
      const main = page.locator('form.criacao__corpo')
      const h1 = page.locator('h1')
      for (let volta = 0; volta < 15; volta++) {
        const t = await h1.innerText()
        passo = 'criação/' + t
        await conferir(page, onde(), erros)
        if (t === 'Revisão') break
        if (t === 'Raça') {
          const racas = main.locator('input[type=radio]:visible')
          const total = await racas.count()
          if (total)
            await racas
              .nth((vez * 7) % total)
              .check()
              .catch(() => {})
        }
        if (t === 'Classe') {
          await page
            .getByRole('radio', { name: new RegExp('^' + classe) })
            .first()
            .check()
          const v = page
            .locator('fieldset.versoes__versao')
            .filter({ hasText: 'Versão de ' + classe })
            .locator('input[type=radio]')
          if (await v.count()) await v.nth(ed === '2024' ? 1 : 0).check()
        }
        let ok = false
        for (let i = 0; i < 80; i++) {
          if (await preencher(page, main, vez)) continue
          await page.getByRole('button', { name: 'Próximo' }).click()
          await page.waitForTimeout(60)
          if ((await h1.innerText()) !== t) {
            ok = true
            break
          }
          if (!(await marcarCaixa(main))) throw new Error('travou: ' + (await alerta(page.locator('body'))))
        }
        if (!ok) throw new Error('não avançou: ' + (await alerta(page.locator('body'))))
      }
      await page.getByRole('button', { name: 'Criar personagem' }).click()
      await page.waitForURL(/#\/p\//)
      const ler = () => page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0] as Personagem)
      for (let nivel = 2; nivel <= 20; nivel++) {
        passo = 'subir para o nível ' + nivel
        await page.getByRole('button', { name: 'Subir de nível' }).first().click()
        const d = page.locator('dialog[open]').first()
        const botao = d.getByRole('button', { name: /^Subir para o/ })
        let ok = false
        for (let i = 0; i < 80; i++) {
          if (await preencher(page, d, vez + nivel)) continue
          await conferir(page, onde(), erros)
          await botao.click()
          await page.waitForTimeout(60)
          if (!(await botao.isVisible())) {
            ok = true
            break
          }
          const a = await alerta(d)
          if (!(await marcarCaixa(d))) throw new Error('travou: ' + a)
        }
        if (!ok) throw new Error('não subiu: ' + (await alerta(d)))
        const p = await ler()
        if (p.nivel !== nivel) throw new Error(`gravou o nível ${p.nivel}`)
        // Níveis de marco: a ficha inteira, aba por aba.
        if ([3, 5, 11, 17, 20].includes(nivel)) {
          const id = p.id
          for (const aba of ['geral', 'combate', 'pericias', 'magias', 'habilidades', 'inventario', 'historia']) {
            passo = `ficha no nível ${nivel}, aba ${aba}`
            await page.goto(`#/p/${id}/${aba}`)
            await page.waitForTimeout(80)
            await conferir(page, onde(), erros)
          }
          passo = `ficha no nível ${nivel}`
          await page.goto(`#/p/${id}/geral`)
          await page.waitForTimeout(80)
          await compararComPdf(page, await ler(), onde())
        }
      }
      passo = 'ficha no nível 20'
      const p = await ler()
      writeFileSync(join(SAIDA, 'fichas', `${p.classeId}.json`), JSON.stringify(p))
      const pendentes = page.locator('section.pendentes')
      await page.goto(`#/p/${p.id}`)
      if (await pendentes.count())
        await anotar(page, { regra: 'escolha-faltando', ...onde(), detalhe: (await pendentes.innerText()).replace(/\n+/g, ' | ').slice(0, 300) })
      passo = 'exportar PDF'
      await page.goto('#/')
      const baixar = page.getByRole('button', { name: 'Exportar', exact: true }).first()
      if (!(await baixar.isVisible())) await page.getByText(`Robô ${classe} ${ed}`).first().click()
      if (await baixar.isVisible()) {
        const espera = page.waitForEvent('download', { timeout: 15_000 })
        await baixar.click()
        await espera
      } else registrarUso({ tela, aparelho, controle: 'Exportar PDF', situacao: 'não achei o botão direto na lista' })
      await conferir(page, onde(), erros)
      registrarUso({ tela: 'criar e subir', aparelho, controle: `${classe} ${ed} (${p.subclasseId}, ${p.racaId})`, situacao: 'chegou ao 20' })
    } catch (e) {
      await anotar(page, { regra: 'robo-travou', ...onde(), detalhe: (e as Error).message.slice(0, 300) })
      throw e
    }
  })
}
