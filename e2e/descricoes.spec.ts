import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

// Quem está começando precisa ver o que cada opção faz antes de escolher (talentos, kits e perícias).

const proximo = (page: Page) => page.getByRole('button', { name: 'Próximo' }).click()

async function irParaRaca(page: Page) {
  await ligarNuvem(page, { logado: false })
  await page.goto('#/novo')
  await page.getByLabel('Nome do personagem').fill('Teste')
  await proximo(page)
}

test('a lista de talentos do humano variante mostra o que cada talento faz antes da escolha', async ({ page }) => {
  await irParaRaca(page)
  await page.getByRole('radio', { name: /^Humano \(variante\)/ }).check()
  const grupo = page.getByRole('group', { name: 'Talento do humano variante' })
  const lista = grupo.getByRole('radiogroup')
  await expect(lista.getByText(/\+5 na iniciativa/)).toBeVisible()

  // Com a lista cheia (rolando dentro da caixa), a descrição fica dentro do próprio cartão.
  const cartoes = lista.locator('label.opcao')
  const [c1, c2] = [await cartoes.nth(0).boundingBox(), await cartoes.nth(1).boundingBox()]
  const detalhe = await cartoes.nth(0).locator('.opcao__detalhe').last().boundingBox()
  expect(detalhe!.y + detalhe!.height).toBeLessThanOrEqual(c1!.y + c1!.height + 1)
  expect(c1!.y + c1!.height).toBeLessThanOrEqual(c2!.y + 1)

  // A busca filtra pelo nome ou pelo efeito.
  await grupo.getByLabel('Procurar talento').fill('iniciativa')
  await expect(lista.getByRole('radio', { name: /^Alerta/ })).toBeVisible()
  await expect(lista.getByRole('radio', { name: /^Poliglota/ })).toHaveCount(0)

  // Escolhido, o talento aparece com a descrição e pode ser trocado.
  await lista.getByRole('radio', { name: /^Alerta/ }).click()
  await expect(grupo.getByRole('radiogroup')).toHaveCount(0)
  await expect(grupo.getByText(/\+5 na iniciativa/)).toBeVisible()
  await grupo.getByRole('button', { name: 'Trocar talento' }).click()
  await expect(grupo.getByRole('radiogroup')).toBeVisible()
})

test('o kit de jogo e as ferramentas do antecedente vêm com o que cada um faz', async ({ page }) => {
  await irParaRaca(page)
  await page.getByRole('radio', { name: /^Humano \+1/ }).check()
  await proximo(page)
  await page.getByRole('radio', { name: /^Ladino/ }).check()
  await proximo(page)
  await page.getByRole('radio', { name: /^Criminoso/ }).check()
  const kits = page.getByRole('group', { name: 'Um tipo de kit de jogo' })
  await expect(kits.getByText(/perceber dados viciados/)).toBeVisible()
  await expect(page.getByText(/Abrir fechaduras e desarmar armadilhas/).first()).toBeVisible()
})

test('as perícias à escolha do meio-elfo mostram para que serve cada uma', async ({ page }) => {
  await irParaRaca(page)
  await page.getByRole('radio', { name: /^Meio-elfo/ }).check()
  await expect(page.getByText(/Andar sem ser visto nem ouvido/).first()).toBeVisible()
})
