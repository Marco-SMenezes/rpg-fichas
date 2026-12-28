import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, participante } from './nuvem-simulada'

test.describe('escudo do mestre', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }] })
    await page.goto('#/c/c1/escudo')
  })

  test('abre na parte Mesa, com rolagens secretas (sem anotações), e troca para Consulta', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Rolagens secretas' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Anotações' })).toHaveCount(0)
    await expect(page.getByRole('searchbox', { name: 'Buscar regra' })).toBeHidden()
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Buscar regra' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Rolagens secretas' })).toBeHidden()
  })

  test('os cartões abrem um de cada vez; fixar mantém aberto', async ({ page }) => {
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    const condicoes = page.getByRole('button', { name: 'Condições', exact: true })
    const armas = page.getByRole('button', { name: 'Armas', exact: true })
    await expect(condicoes).toHaveAttribute('aria-expanded', 'false')
    await condicoes.click()
    await expect(condicoes).toHaveAttribute('aria-expanded', 'true')
    await armas.click()
    await expect(armas).toHaveAttribute('aria-expanded', 'true')
    await expect(condicoes).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('button', { name: 'Manter Armas aberto' }).click()
    await condicoes.click()
    await expect(condicoes).toHaveAttribute('aria-expanded', 'true')
    await expect(armas).toHaveAttribute('aria-expanded', 'true')
  })

  test('a busca mostra só a linha que bate, sem acento nem maiúsculas', async ({ page }) => {
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Buscar regra' }).fill('AGARRADO')
    await expect(page.getByRole('button', { name: 'Condições', exact: true })).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('cell', { name: 'Agarrado', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Amedrontado', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Armas', exact: true })).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Buscar regra' }).fill('zzzz-nada')
    await expect(page.getByText('Nada encontrado')).toBeVisible()
  })

  test('as rolagens secretas mostram três e o resto atrás de "Ver todas"', async ({ page }) => {
    await page.getByRole('button', { name: 'Dados', exact: true }).click()
    const rolador = page.getByRole('dialog', { name: 'Rolador de dados' })
    for (let i = 0; i < 5; i++) await rolador.getByRole('button', { name: 'd20', exact: true }).first().click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: /Ver todas/ })).toBeVisible()
    await expect(page.locator('.escudo__secretas li')).toHaveCount(3)
    await page.getByRole('button', { name: /Ver todas/ }).click()
    await expect(page.locator('.escudo__secretas li')).toHaveCount(5)
  })

  test('rolagem feita antes de a campanha terminar de carregar também é secreta', async ({ page }) => {
    await page.route(/rest\/v1\/campanhas/, async (r) => {
      await new Promise((ok) => setTimeout(ok, 2000))
      await r.fallback()
    })
    await page.reload()
    await page.getByRole('button', { name: 'Dados', exact: true }).click()
    await page.getByRole('dialog', { name: 'Rolador de dados' }).getByRole('button', { name: 'd20', exact: true }).first().click()
    await page.keyboard.press('Escape')
    await expect(page.locator('.escudo__secretas li')).toHaveCount(1)
  })

  test('os cartões padrão incluem Ações em combate, Luz e visão e Viagem e ritmo', async ({ page }) => {
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    for (const nome of ['Ações em combate', 'Luz e visão', 'Viagem e ritmo']) await expect(page.getByRole('button', { name: nome, exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Ações em combate', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'Esquivar', exact: true })).toBeVisible()
  })
})

test.describe('escudo de quem já tinha cartões salvos', () => {
  test('recebe os cartões novos uma vez, no fim; apagar um não o traz de volta', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }] })
    nuvem.tabela('notas_mestre').push({ campanha_id: 'c1', texto: '', cartoes: [{ id: 'padrao-cds', titulo: 'CDs típicas', texto: 'Dificuldade | CD\nFácil | 10', oculto: false }] })
    await page.goto('#/c/c1/escudo')
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    for (const nome of ['CDs típicas', 'Ações em combate', 'Luz e visão', 'Viagem e ritmo']) await expect(page.getByRole('button', { name: nome, exact: true })).toBeVisible()
    await expect.poll(() => (nuvem.tabela('notas_mestre')[0]!.cartoes as { id: string }[]).map((x) => x.id)).toEqual(['padrao-cds', 'padrao-acoes', 'padrao-luz', 'padrao-viagem'])
    // Apaga a Luz e visão e recarrega: ela não volta.
    await page.getByRole('button', { name: 'Personalizar' }).click()
    await page.getByRole('button', { name: 'Apagar Luz e visão' }).click()
    await expect.poll(() => (nuvem.tabela('notas_mestre')[0]!.cartoes as { id: string }[]).map((x) => x.id)).toEqual(['padrao-cds', 'padrao-acoes', 'padrao-viagem'])
    await page.reload()
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Viagem e ritmo', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Luz e visão', exact: true })).toHaveCount(0)
  })
})

test.describe('escudo com combate rolando', () => {
  test('a Mesa mostra a rodada, a vez e o atalho para o combate', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{ vez: 'lia', rodada: 4 }],
      participantes: [participante({ id: 'lia', nome: 'Capitã Lia', usuario: null, personagem_id: null, iniciativa: 15 })],
    })
    await page.goto('#/c/c1/escudo')
    await expect(page.getByText('Combate em andamento')).toBeVisible()
    await expect(page.getByText('Rodada 4 · vez de Capitã Lia')).toBeVisible()
    await page.getByRole('link', { name: 'Ir para o combate' }).click()
    await expect(page).toHaveURL(/#\/c\/c1\/combate/)
  })
})

test.describe('personalizar a Mesa do escudo', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }] })
    await page.goto('#/c/c1/escudo')
  })
  const titulos = (page: import('@playwright/test').Page) => page.locator('.escudo__parte:visible h2').allTextContents()

  test('oculta um bloco; a escolha fica depois de recarregar', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Rolagens secretas' })).toBeVisible()
    expect(await titulos(page)).toEqual(['Rolagens secretas'])
    await page.getByRole('button', { name: 'Personalizar' }).click()
    await page.getByRole('button', { name: 'Ocultar Rolagens secretas' }).click()
    // Em modo personalizar, o oculto continua à vista (apagado) para poder voltar.
    await expect(page.getByRole('button', { name: 'Mostrar Rolagens secretas' })).toBeVisible()
    await page.getByRole('button', { name: 'Pronto' }).click()
    expect(await titulos(page)).toEqual([])
    await page.reload()
    expect(await titulos(page)).toEqual([])
    await page.getByRole('button', { name: 'Personalizar' }).click()
    await page.getByRole('button', { name: 'Mostrar Rolagens secretas' }).click()
    await page.getByRole('button', { name: 'Pronto' }).click()
    expect(await titulos(page)).toEqual(['Rolagens secretas'])
  })

  test('o primeiro não sobe e o último não desce', async ({ page }) => {
    await page.getByRole('button', { name: 'Personalizar' }).click()
    await expect(page.getByRole('button', { name: 'Subir Combate em andamento' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Descer Rolagens secretas' })).toBeDisabled()
  })

  test('o botão Personalizar é o mesmo nas duas partes e a barra de ajuste também', async ({ page }) => {
    const botao = page.getByRole('button', { name: /^(Personalizar|Pronto)$/ })
    await expect(botao).toHaveCount(1)
    await botao.click()
    await expect(page.getByRole('group', { name: 'Ajustar Rolagens secretas' }).getByRole('button', { name: 'Subir Rolagens secretas' })).toBeVisible()
    // Na Consulta, o mesmo botão (ainda em "Pronto") liga os cartões no mesmo padrão: subir, descer, ocultar e apagar.
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Pronto' })).toHaveCount(1)
    const barra = page.getByRole('group', { name: 'Ajustar CDs típicas' })
    for (const nome of ['Subir CDs típicas', 'Descer CDs típicas', 'Ocultar CDs típicas', 'Apagar CDs típicas']) await expect(barra.getByRole('button', { name: nome })).toBeVisible()
    await page.getByRole('button', { name: 'Pronto' }).click()
    await expect(page.getByRole('group', { name: 'Ajustar CDs típicas' })).toHaveCount(0)
  })
})

