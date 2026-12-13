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

test('o talento do humano variante abre um painel que mostra o que cada talento faz', async ({ page }) => {
  await irParaRaca(page)
  await page.getByRole('radio', { name: /^Humano \(variante\)/ }).check()
  const grupo = page.getByRole('group', { name: 'Talento do humano variante' })
  await grupo.getByRole('button', { name: 'Escolher talento' }).click()
  const painel = page.getByRole('dialog', { name: 'Escolher talento' })
  const lista = painel.getByRole('radiogroup')
  await expect(lista.getByText('Alerta', { exact: true })).toBeVisible()

  // A descrição fica dentro do próprio cartão (também com duas colunas no computador).
  const cartoes = lista.locator('label.opcao')
  for (let i = 0; i < 4; i++) {
    const cartao = (await cartoes.nth(i).boundingBox())!
    const detalhe = (await cartoes.nth(i).locator('.opcao__detalhe').last().boundingBox())!
    expect(detalhe.y + detalhe.height).toBeLessThanOrEqual(cartao.y + cartao.height + 1)
  }

  // A busca filtra pelo nome ou pelo efeito (o livro de teste só tem nomes; o texto de verdade vem da nuvem).
  await painel.getByLabel('Procurar talento').fill('alert')
  await expect(lista.getByRole('radio', { name: /^Alerta/ })).toBeVisible()
  await expect(lista.getByRole('radio', { name: /^Poliglota/ })).toHaveCount(0)

  // Escolher fecha o painel; o talento aparece com a descrição e pode ser trocado.
  await lista.getByRole('radio', { name: /^Alerta/ }).click()
  await expect(painel).toBeHidden()
  await expect(grupo.getByText(/Texto de teste/)).toBeVisible()
  await grupo.getByRole('button', { name: 'Trocar talento' }).click()
  await expect(page.getByRole('dialog', { name: 'Escolher talento' })).toBeVisible()
})

test('a ferramenta de artesão do antecedente abre um painel com o que cada uma faz', async ({ page }) => {
  await irParaRaca(page)
  await page.getByRole('radio', { name: /^Humano \+1/ }).check()
  await proximo(page)
  await page.getByRole('radio', { name: /^Ladino/ }).check()
  await proximo(page)
  await page.getByRole('radio', { name: /^Artesão de guilda/ }).check()
  const grupo = page.getByRole('group', { name: 'Ferramenta de artesão' })
  await grupo.getByRole('button', { name: 'Escolher ferramenta de artesão' }).click()
  const painel = page.getByRole('dialog', { name: 'Ferramenta de artesão' })
  const primeira = painel.getByRole('radio').first()
  await expect(painel.locator('label.opcao').first().locator('.opcao__detalhe')).not.toBeEmpty()
  const nome = (await painel.locator('label.opcao .opcao__titulo').first().textContent())!
  await primeira.click()
  await expect(painel).toBeHidden()
  await expect(grupo.getByText(nome, { exact: true })).toBeVisible()
  await expect(grupo.getByRole('button', { name: 'Trocar' })).toBeVisible()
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
