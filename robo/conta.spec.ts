/**
 * Entra no site publicado com a conta só de teste e confere o que a nuvem simulada não alcança: login, gravação,
 * o que volta em outro aparelho e as regras de acesso de verdade.
 *
 * Só roda com TOMO_TESTE_EMAIL e TOMO_TESTE_SENHA no ambiente (nunca no repositório, que é público).
 * TRAVA: a conta de teste só pode enxergar o que ela mesma criou. Se aparecer qualquer campanha sem a marca do robô ou
 * qualquer ficha que não seja do robô, o teste para sem tocar em nada.
 */
import { expect, test, type Browser, type Page } from '@playwright/test'
import { guerreiro } from '../e2e/fichas'
import { EU, NuvemSimulada } from '../e2e/nuvem-simulada'
import { anotar, registrarUso, vigiar } from './apoio'
import { conferir } from './regras'

// Ensaio sem conta nenhuma (para mexer neste arquivo): TOMO_ENSAIO=1 usa a nuvem simulada e o site local.
const ENSAIO = process.env.TOMO_ENSAIO ? new NuvemSimulada() : null
const EMAIL = ENSAIO ? 'mestre@exemplo.com' : process.env.TOMO_TESTE_EMAIL
const SENHA = ENSAIO ? 'Ensaio123' : process.env.TOMO_TESTE_SENHA
const SITE = ENSAIO ? 'http://localhost:4173/rpg-fichas/' : (process.env.TOMO_SITE ?? 'https://marco-smenezes.github.io/rpg-fichas/')
const MARCA = '[robô]'
const CAMPANHA = `${MARCA} Campanha de teste`
const FICHA = 'Robô da nuvem'

async function entrar(browser: Browser, comFicha: boolean) {
  const proxy = ENSAIO ? undefined : process.env.HTTPS_PROXY
  const ctx = await browser.newContext({
    baseURL: SITE,
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
    ...(proxy ? { proxy: { server: proxy } } : {}),
  })
  if (ENSAIO) {
    await ctx.route(/\.supabase\.co\//, (r) => ENSAIO.atender(r))
    await ctx.routeWebSocket(/\.supabase\.co\//, () => {})
  }
  const page = await ctx.newPage()
  page.setDefaultTimeout(15_000)
  const erros = vigiar(page)
  if (comFicha)
    await page.addInitScript(
      (p) => {
        if (!localStorage.getItem('tomo:personagens:v1')) localStorage.setItem('tomo:personagens:v1', JSON.stringify([p]))
      },
      { ...guerreiro(5), id: 'robo-da-nuvem', nome: FICHA },
    )
  await page.goto('#/campanhas')
  await page.getByRole('button', { name: 'Conta e nuvem' }).click()
  const janela = page.getByRole('dialog', { name: 'Conta' })
  await janela.getByRole('textbox', { name: 'E-mail' }).fill(EMAIL!)
  await janela.locator('input[name="senha"]').fill(SENHA!)
  await janela.locator('form').getByRole('button', { name: 'Entrar' }).click()
  await expect(janela.getByText('Conectado como')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Você mestra' })).toBeVisible()
  return { ctx, page, erros }
}

/** Para tudo se a conta enxergar algo que não é do robô. */
async function trava(page: Page) {
  await page.waitForLoadState('networkidle')
  const nomes = await page.locator('main a[href^="#/c/"]').allInnerTexts()
  const alheias = nomes.filter((n) => !n.includes(MARCA))
  if (alheias.length) throw new Error(`TRAVA: a conta de teste enxerga ${alheias.length} campanha(s) que não são do robô. Nada foi alterado.`)
  const fichas = await page.evaluate(() => (JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]') as { nome: string }[]).map((p) => p.nome))
  const deOutros = fichas.filter((n) => !n.startsWith('Robô'))
  if (deOutros.length) throw new Error(`TRAVA: a conta de teste tem ${deOutros.length} ficha(s) que não são do robô. Nada foi alterado.`)
}

test('conta de teste: entrar, gravar e receber de volta em outro aparelho', async ({ browser }, info) => {
  test.skip(!EMAIL || !SENHA, 'sem TOMO_TESTE_EMAIL e TOMO_TESTE_SENHA neste ambiente')
  test.skip(info.project.name !== 'computador', 'uma vez basta')
  const onde = { tela: 'Conta de teste', aparelho: 'computador' }
  let passos = 'entrar'
  const a = await entrar(browser, true)
  try {
    await trava(a.page)
    await conferir(a.page, { ...onde, passos }, a.erros)

    passos = 'criar a campanha do robô'
    if (!(await a.page.locator('main a[href^="#/c/"]').filter({ hasText: CAMPANHA }).count())) {
      await a.page.getByRole('button', { name: 'Criar campanha' }).click()
      await a.page.getByLabel('Nome', { exact: true }).fill(CAMPANHA)
      await a.page.getByRole('button', { name: 'Criar como mestre' }).click()
    } else await a.page.locator('main a[href^="#/c/"]').filter({ hasText: CAMPANHA }).first().click()
    await expect(a.page.getByRole('heading', { level: 1, name: CAMPANHA })).toBeVisible()
    const campanha = new URL(a.page.url()).hash

    for (const aba of ['', '/combate', '/anotacoes', '/escudo', '/trilhas', '/mapas']) {
      passos = `campanha${aba || '/início'}`
      await a.page.goto(campanha + aba)
      await a.page.waitForLoadState('networkidle')
      await conferir(a.page, { ...onde, passos }, a.erros)
    }

    passos = 'subir a ficha para a nuvem'
    await a.page.goto('#/')
    await a.page.getByRole('button', { name: 'Conta e nuvem' }).click()
    await a.page.getByRole('button', { name: 'Sincronizar agora' }).click()
    await expect(a.page.getByText(/Sincronizado às/)).toBeVisible()

    passos = 'abrir em outro aparelho'
    // O banco preenche o dono sozinho; a nuvem simulada não.
    ENSAIO?.tabela('personagens').forEach((l) => (l.dono ??= EU))
    const b = await entrar(browser, false)
    try {
      await trava(b.page)
      await b.page.goto('#/')
      await expect(b.page.getByText(FICHA).first()).toBeVisible()
      await b.page.goto('#/campanhas')
      await expect(b.page.locator('main a[href^="#/c/"]').filter({ hasText: CAMPANHA }).first()).toBeVisible()
      await conferir(b.page, { ...onde, passos }, b.erros)
    } finally {
      await b.ctx.close()
    }
    registrarUso({ ...onde, controle: 'entrar, criar campanha, abas, gravar e abrir em outro aparelho', situacao: 'ok' })
  } catch (e) {
    await anotar(a.page, {
      regra: 'conta-de-teste',
      ...onde,
      passos,
      detalhe: (e as Error).message.replaceAll(EMAIL!, '<conta>').split('\n')[0]!.slice(0, 300),
    })
    throw e
  } finally {
    await a.ctx.close()
  }
})
