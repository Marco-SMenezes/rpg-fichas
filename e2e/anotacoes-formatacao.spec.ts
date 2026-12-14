import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

const campo = (page: import('@playwright/test').Page) => page.getByRole('textbox', { name: 'Texto da anotação' })

test('a anotação abre pronta para escrever, formata enquanto se digita e salva sozinha', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem
    .tabela('anotacoes')
    .push({
      id: 'n1',
      campanha_id: null,
      pasta_id: null,
      autor: EU,
      titulo: 'Plano',
      texto: '# Passos\nAo **forte** ataque\n- [ ] achar o mapa\n- [x] falar com o taverneiro',
      compartilhada: false,
      etiqueta: null,
    })
  await page.goto('#/anotacoes/n1')
  await expect(page.getByRole('heading', { name: 'Passos' })).toBeVisible()
  await expect(campo(page).locator('strong')).toHaveText('forte')
  await expect(campo(page)).toBeEditable()

  // Caixa de marcar: um toque marca e salva.
  await campo(page).getByRole('checkbox').first().check()
  await expect.poll(() => nuvem.tabela('anotacoes')[0].texto).toContain('- [x] achar o mapa')

  // Digitar ** vira negrito na hora, e o texto guardado continua com as marcas.
  await campo(page).click()
  await page.keyboard.press('Control+End')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.type('um **perigo** aqui')
  await expect(campo(page).locator('strong').last()).toHaveText('perigo')
  await expect.poll(() => nuvem.tabela('anotacoes')[0].texto).toContain('um **perigo** aqui')

  // Barra de formatação: Negrito na palavra selecionada.
  await page.keyboard.type(' ouro')
  await page.keyboard.press('Shift+Control+ArrowLeft')
  await page.getByRole('button', { name: 'Itálico' }).click()
  await expect.poll(() => nuvem.tabela('anotacoes')[0].texto).toContain('*ouro*')
})

test('quem só lê não consegue editar nem marcar caixas', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina', mestre: 'outro' }] })
  nuvem
    .tabela('anotacoes')
    .push({ id: 'n1', campanha_id: 'c1', pasta_id: null, autor: 'outro', titulo: 'Aviso', texto: '- [ ] algo', compartilhada: true, etiqueta: null })
  await page.goto('#/c/c1/anotacoes/n1')
  await expect(campo(page)).toHaveAttribute('contenteditable', 'false')
  await expect(page.getByRole('toolbar', { name: 'Formatação' })).toHaveCount(0)
})
