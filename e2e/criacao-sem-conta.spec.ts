import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

// Sem conta o aparelho não tem o Livro do Jogador da nuvem: só o SRD.
test.use({ storageState: { cookies: [], origins: [] } })

const proximo = (page: Page) => page.getByRole('button', { name: 'Próximo' }).click()
const titulo = (page: Page) => page.locator('h1')

test.beforeEach(async ({ page }) => {
  await ligarNuvem(page, { logado: false })
})

async function criarDoInicioAoFim(page: Page) {
  await page.getByLabel('Nome do personagem').fill('TESTE')
  await proximo(page)
  await expect(titulo(page)).toHaveText('Raça')
  await proximo(page)
  await expect(titulo(page)).toHaveText('Classe')
  await page.getByRole('radio', { name: /^Guerreiro/ }).check()
  await page.getByRole('radio', { name: /^Defesa/ }).check()
  await proximo(page)
  await expect(titulo(page)).toHaveText('Antecedente')
  for (let i = 1; i <= 3; i++) {
    const idioma = page.getByLabel(`Idioma ${i}`)
    if (await idioma.count()) await idioma.selectOption({ index: 1 })
  }
  await proximo(page)
  await expect(titulo(page)).toHaveText('Atributos')
  await proximo(page)
  await expect(titulo(page)).toHaveText('Perícias')
  const caixas = page.getByRole('checkbox')
  for (let i = 0; i < (await caixas.count()); i++) {
    if (await caixas.nth(i).isEnabled()) await caixas.nth(i).check()
  }
  await proximo(page)
  // A raça que já vem marcada é o alto elfo, que tem um truque de mago (LdJ p. 24) mesmo sendo guerreiro ou ladino.
  await expect(titulo(page)).toHaveText('Magias')
  await page.screenshot({ path: 'test-results/alto-elfo-magias.png', fullPage: true })
  await proximo(page)
  for (const passo of ['Equipamento', 'História']) {
    await expect(titulo(page)).toHaveText(passo)
    await proximo(page)
  }
  await expect(titulo(page)).toHaveText('Revisão')
  await page.getByRole('button', { name: 'Criar personagem' }).click()
  await expect(page).toHaveURL(/#\/p\//)
}

test('sem conta, cria e salva uma ficha do início ao fim', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('#/novo')
  await criarDoInicioAoFim(page)
  const salvos = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]'))
  expect(salvos).toHaveLength(1)
  expect(salvos[0].nome).toBe('TESTE')
  expect(erros).toEqual([])
})

test('sem conta, um rascunho antigo com "criminoso" abre e termina', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.addInitScript(() => {
    if (!localStorage.getItem('tomo:rascunho:v1'))
      localStorage.setItem('tomo:rascunho:v1', JSON.stringify({ antecedenteId: 'criminoso', subracaId: 'elfo-floresta', racaId: 'elfo', classeId: 'ladino', nome: 'TESTE' }))
  })
  await page.goto('#/novo')
  await expect(page.getByLabel('Nome do personagem')).toHaveValue('TESTE')
  await criarDoInicioAoFim(page)
  expect(erros).toEqual([])
})
