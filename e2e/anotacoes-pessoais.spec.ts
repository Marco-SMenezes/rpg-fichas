import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test.describe('anotações pessoais, na página principal', () => {
  test('a aba Anotações guarda pastas e notas sem campanha, e ligar uma nota a uma campanha a leva para lá', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/')
    await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Anotações' }).click()
    await expect(page.getByRole('heading', { name: 'Anotações', level: 1 })).toBeVisible()
    await expect(page.getByLabel('Compartilhar com a mesa')).toHaveCount(0)
    // Os comandos ficam em cima, e a lista vem embaixo com o título "Anotações avulsas".
    const comando = (await page.getByRole('button', { name: 'Nova anotação' }).boundingBox())!
    const titulo = (await page.getByRole('heading', { name: 'Anotações avulsas' }).boundingBox())!
    expect(comando.y).toBeLessThan(titulo.y)

    await page.getByRole('button', { name: 'Nova pasta' }).click()
    await page.getByLabel('Nome da pasta').fill('Ideias')
    await page.getByRole('button', { name: 'Criar pasta' }).click()
    await expect.poll(() => nuvem.tabela('pastas_anotacoes')[0]).toMatchObject({ nome: 'Ideias', campanha_id: null })

    await page.getByRole('button', { name: 'Nova anotação' }).click()
    await page.getByLabel('Título').fill('Vilão')
    await page.getByRole('textbox', { name: 'Texto da anotação' }).fill('Um mago sombrio.')
    await page.getByRole('textbox', { name: 'Texto da anotação' }).blur()
    await expect(page.getByText('Salvo.')).toBeVisible()
    await expect.poll(() => nuvem.tabela('anotacoes')[0]).toMatchObject({ titulo: 'Vilão', campanha_id: null, pasta_id: null })

    // Ligar à campanha: sai das pessoais.
    await page.getByLabel('Ligar a uma campanha').selectOption({ label: 'A Mina Perdida' })
    await expect(page.getByText(/ligada à campanha A Mina Perdida/)).toBeVisible()
    await expect.poll(() => nuvem.tabela('anotacoes')[0]).toMatchObject({ campanha_id: 'c1', pasta_id: null })
    await expect(page.getByRole('button', { name: /Vilão/ })).toHaveCount(0)

    // As anotações da campanha aparecem no grupo dela, na lista da própria página, e abrem no mesmo painel.
    await page.getByRole('button', { name: /^A Mina Perdida/ }).click()
    await page.getByRole('button', { name: /Vilão/ }).click()
    await expect(page.getByLabel('Título')).toHaveValue('Vilão')
  })

  test('as anotações de uma campanha ficam no grupo dela, separadas das pessoais, e abrem no mesmo painel', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: 'c1', pasta_id: null, autor: EU, titulo: 'Da campanha', texto: 'Segredo.', compartilhada: false })
    nuvem.tabela('anotacoes').push({ id: 'n2', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Pessoal', texto: '', compartilhada: false })
    await page.goto('#/anotacoes')
    await expect(page.getByRole('button', { name: /Pessoal/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Da campanha/ })).toHaveCount(0)

    await page.getByRole('button', { name: /^A Mina Perdida/ }).click()
    await page.getByRole('button', { name: /Da campanha/ }).click()
    await expect(page).toHaveURL(/#\/anotacoes$/)
    await expect(page.getByLabel('Título')).toHaveValue('Da campanha')
    await expect(page.getByRole('textbox', { name: 'Texto da anotação' })).toContainText('Segredo.')
    // Anotação de campanha de que sou autor também mostra o compartilhar com a mesa.
    await expect(page.getByLabel('Compartilhar com a mesa')).toBeVisible()
  })
})
