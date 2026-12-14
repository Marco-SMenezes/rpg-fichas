import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, OUTRO } from './nuvem-simulada'

test.describe('anotações da campanha em pastas', () => {
  test('o mestre cria pasta, escreve uma anotação e compartilha com a mesa', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1/anotacoes')
    await expect(page.getByText('Nenhuma pasta ainda')).toBeVisible()
    await page.getByLabel('Nova pasta').fill('Lugares')
    await page.getByRole('button', { name: 'Criar pasta' }).click()
    await expect(page.getByLabel('Nome da pasta')).toHaveValue('Lugares')
    await page.getByRole('button', { name: 'Nova anotação' }).click()
    await page.getByLabel('Título').fill('A vila')
    await page.getByLabel('Texto').fill('Há uma taverna na entrada.')
    await page.getByLabel('Texto').blur()
    await expect(page.getByText('Salvo.')).toBeVisible()
    expect(nuvem.tabela('anotacoes')[0]).toMatchObject({ titulo: 'A vila', texto: 'Há uma taverna na entrada.' })
    await page.getByLabel('Compartilhar com a mesa').check()
    await expect.poll(() => nuvem.tabela('pastas_anotacoes')[0]?.compartilhada).toBe(true)
  })

  test('jogador lê a pasta compartilhada do mestre sem poder editar, e apagar a pasta leva as notas', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: OUTRO }],
      membros: [{ campanha_id: 'c1', usuario: EU }],
    })
    nuvem.tabela('pastas_anotacoes').push({ id: 'p1', campanha_id: 'c1', autor: OUTRO, nome: 'Lugares', compartilhada: true })
    nuvem
      .tabela('anotacoes')
      .push({ id: 'n1', campanha_id: 'c1', pasta_id: 'p1', autor: OUTRO, titulo: 'A vila', texto: 'Segredo aberto', atualizado_em: '' })
    await page.goto('#/c/c1/anotacoes')
    await page.getByRole('button', { name: /Lugares/ }).click()
    await expect(page.getByText('Pasta de Mestre, só leitura.')).toBeVisible()
    await page.getByRole('button', { name: /A vila/ }).click()
    await expect(page.getByLabel('Texto')).toHaveValue('Segredo aberto')
    await expect(page.getByLabel('Texto')).not.toBeEditable()
    await expect(page.getByRole('button', { name: 'Apagar anotação' })).toHaveCount(0)

    await page.getByLabel('Nova pasta').fill('Meu diário')
    await page.getByRole('button', { name: 'Criar pasta' }).click()
    await page.getByRole('button', { name: 'Apagar pasta' }).click()
    await page.getByRole('dialog', { name: 'Apagar pasta' }).getByRole('button', { name: 'Apagar' }).click()
    await expect(page.getByRole('button', { name: /Meu diário/ })).toHaveCount(0)
    expect(nuvem.tabela('pastas_anotacoes')).toHaveLength(1)
  })
})
