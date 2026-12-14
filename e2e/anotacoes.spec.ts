import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, OUTRO } from './nuvem-simulada'

test.describe('anotações da campanha, como um gerenciador de arquivos', () => {
  test('o mestre cria pasta e anotação solta, abre a pasta, escreve dentro e compartilha', async ({ page }, info) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1/anotacoes')
    await expect(page.getByText('Nada aqui ainda')).toBeVisible()

    await page.getByRole('button', { name: 'Nova pasta' }).click()
    await page.getByLabel('Nome da pasta').fill('Lugares')
    await page.getByRole('button', { name: 'Criar pasta' }).click()
    await expect(page.getByRole('button', { name: /^Lugares/ })).toBeVisible()

    // Anotação solta, na raiz.
    await page.getByRole('button', { name: 'Nova anotação' }).click()
    await page.getByLabel('Título').fill('Ideia solta')
    await page.getByRole('textbox', { name: 'Texto da anotação' }).fill('Um dragão no porão.')
    await page.getByRole('textbox', { name: 'Texto da anotação' }).blur()
    await expect(page.getByText('Salvo.')).toBeVisible()
    expect(nuvem.tabela('anotacoes')[0]).toMatchObject({ titulo: 'Ideia solta', pasta_id: null })
    await page.getByRole('button', { name: 'Anotações', exact: true }).click()
    await expect(page.getByRole('button', { name: /Ideia solta/ })).toBeVisible()

    // Abrir a pasta e escrever dentro.
    await page.getByRole('button', { name: /^Lugares/ }).click()
    await expect(page.getByText('Esta pasta está vazia.')).toBeVisible()
    await page.getByRole('button', { name: 'Nova anotação' }).click()
    await page.getByLabel('Título').fill('A vila')
    await page.getByRole('textbox', { name: 'Texto da anotação' }).fill('Há uma taverna na entrada.')
    await page.getByRole('textbox', { name: 'Texto da anotação' }).blur()
    await expect(page.getByText('Salvo.')).toBeVisible()
    expect(nuvem.tabela('anotacoes')[1]).toMatchObject({ titulo: 'A vila', pasta_id: nuvem.tabela('pastas_anotacoes')[0]!.id })

    // O botão Voltar leva da anotação para a pasta e da pasta para a raiz.
    await page.getByRole('button', { name: 'Voltar' }).click()
    await expect(page.getByText('Pasta de')).toHaveCount(0)
    await expect(page.getByLabel('Compartilhar com a mesa')).toBeVisible()
    await page.getByRole('button', { name: 'Voltar' }).click()
    await expect(page.getByRole('button', { name: 'Voltar' })).toHaveCount(0)
    // No computador a pasta continua aberta na coluna e apertar nela a fecha: fecha e abre de novo para ela virar a pasta atual.
    const lugares = page.getByRole('button', { name: /^Lugares/ }).first()
    if ((await lugares.getAttribute('aria-expanded')) === 'true') await lugares.click()
    await lugares.click()
    await page.getByLabel('Compartilhar com a mesa').check()
    await expect.poll(() => nuvem.tabela('pastas_anotacoes')[0]?.compartilhada).toBe(true)

    // Renomear fica escondido atrás de um botão. (No computador a pasta aparece na coluna e na trilha.)
    if ((await page.getByRole('button', { name: 'Renomear' }).count()) === 0) await page.getByRole('button', { name: /^Lugares/ }).first().click()
    await expect(page.getByLabel('Renomear pasta')).toHaveCount(0)
    await page.getByRole('button', { name: 'Renomear' }).click()
    await page.getByLabel('Renomear pasta').fill('Cidades')
    await page.getByLabel('Renomear pasta').press('Enter')
    await expect(page.getByRole('button', { name: 'Cidades', exact: true })).toBeVisible()
    expect(nuvem.tabela('pastas_anotacoes')[0]!.nome).toBe('Cidades')
    await page.getByRole('button', { name: 'Voltar' }).click()

    if (info.project.name === 'computador') {
      // Arrastar a solta para a pasta, e arrastar de dentro da pasta para o caminho "Anotações" para soltá-la.
      await page.getByRole('button', { name: /Ideia solta/ }).dragTo(page.getByRole('button', { name: /^Cidades/ }))
      await expect.poll(() => nuvem.tabela('anotacoes')[0]?.pasta_id).toBe(nuvem.tabela('pastas_anotacoes')[0]!.id)
      const cidades = page.getByRole('button', { name: /^Cidades/ }).first()
      if ((await cidades.getAttribute('aria-expanded')) !== 'true') await cidades.click()
      await page.getByRole('button', { name: /Ideia solta/ }).dragTo(page.getByRole('button', { name: 'Anotações', exact: true }))
      await expect.poll(() => nuvem.tabela('anotacoes')[0]?.pasta_id).toBe(null)
      await page.getByRole('button', { name: 'Anotações', exact: true }).click()
    }

    // Mover a solta para a pasta pelo seletor e tirá-la de lá por um botão, dentro da anotação.
    await page.getByRole('button', { name: 'Anotações', exact: true }).click()
    await page.getByRole('button', { name: /Ideia solta/ }).click()
    await page.getByRole('combobox', { name: /^Pasta/ }).selectOption({ label: 'Cidades' })
    await expect.poll(() => nuvem.tabela('anotacoes')[0]?.pasta_id).toBe(nuvem.tabela('pastas_anotacoes')[0]!.id)
    await page.getByRole('button', { name: 'Tirar da pasta' }).click()
    await expect.poll(() => nuvem.tabela('anotacoes')[0]?.pasta_id).toBe(null)
    await expect(page.getByRole('button', { name: 'Tirar da pasta' })).toHaveCount(0)
  })

  test('jogador lê a pasta do mestre sem editar, e apagar a própria pasta leva as notas', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: OUTRO }],
      membros: [{ campanha_id: 'c1', usuario: EU }],
    })
    nuvem.tabela('pastas_anotacoes').push({ id: 'p1', campanha_id: 'c1', autor: OUTRO, nome: 'Lugares', compartilhada: true })
    nuvem
      .tabela('anotacoes')
      .push({ id: 'n1', campanha_id: 'c1', pasta_id: 'p1', autor: OUTRO, titulo: 'A vila', texto: 'Segredo aberto', compartilhada: false })
    await page.goto('#/c/c1/anotacoes')
    await page.getByRole('button', { name: /^Lugares/ }).click()
    await expect(page.getByText('Pasta de Mestre, só leitura.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nova anotação' })).toHaveCount(0)
    await page.getByRole('button', { name: /A vila/ }).click()
    await expect(page.getByRole('textbox', { name: 'Texto da anotação' })).toContainText('Segredo aberto')
    await expect(page.getByRole('textbox', { name: 'Texto da anotação' })).toHaveAttribute('contenteditable', 'false')
    await expect(page.getByRole('button', { name: 'Editar texto' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Apagar anotação' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Anotações', exact: true }).click()
    await page.getByRole('button', { name: 'Nova pasta' }).click()
    await page.getByLabel('Nome da pasta').fill('Meu diário')
    await page.getByRole('button', { name: 'Criar pasta' }).click()
    await page.getByRole('button', { name: /^Meu diário/ }).click()
    await page.getByRole('button', { name: 'Apagar pasta' }).click()
    await page.getByRole('dialog', { name: 'Apagar pasta' }).getByRole('button', { name: 'Apagar' }).click()
    await expect(page.getByRole('button', { name: /^Meu diário/ })).toHaveCount(0)
    expect(nuvem.tabela('pastas_anotacoes')).toHaveLength(1)
  })

  test('no celular, segurar a anotação e arrastar com o dedo a leva para a pasta', async ({ page }, info) => {
    test.skip(info.project.name !== 'celular', 'o arrastar por toque só vale sem mouse')
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    nuvem.tabela('pastas_anotacoes').push({ id: 'p1', campanha_id: 'c1', autor: EU, nome: 'Lugares', compartilhada: false })
    nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: 'c1', pasta_id: null, autor: EU, titulo: 'Ideia solta', texto: '', compartilhada: false })
    await page.goto('#/c/c1/anotacoes')
    const nota = page.getByRole('button', { name: /Ideia solta/ })
    const pasta = page.getByRole('button', { name: /^Lugares/ })
    const de = (await nota.boundingBox())!
    const para = (await pasta.boundingBox())!
    // Um toque rápido ainda abre a anotação (não arrasta).
    await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2)
    await page.mouse.down()
    await page.mouse.up()
    await expect(page.getByRole('textbox', { name: 'Texto da anotação' })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar' }).click()
    // Segurar um instante e arrastar até a pasta.
    await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(500)
    await page.mouse.move(para.x + para.width / 2, para.y + para.height / 2, { steps: 5 })
    await page.mouse.up()
    await expect.poll(() => nuvem.tabela('anotacoes')[0]?.pasta_id).toBe('p1')
    await expect(page.getByRole('textbox', { name: 'Texto da anotação' })).toHaveCount(0)
  })

  test('apagar a anotação é um botão pequeno na linha do título, com confirmação', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: 'c1', pasta_id: null, autor: EU, titulo: 'Rascunho', texto: 'x', compartilhada: false })
    await page.goto('#/c/c1/anotacoes')
    await page.getByRole('button', { name: /Rascunho/ }).click()
    const apagar = page.getByRole('button', { name: 'Apagar anotação' })
    const campo = await page.getByLabel('Título').boundingBox()
    const botao = (await apagar.boundingBox())!
    // Na mesma linha do título, centralizada com ele.
    expect(Math.abs(botao.y + botao.height / 2 - (campo!.y + campo!.height / 2))).toBeLessThan(6)
    expect(botao.width).toBeLessThan(80)
    await apagar.click()
    await page.getByRole('dialog', { name: 'Apagar anotação' }).getByRole('button', { name: 'Apagar' }).click()
    await expect(page.getByRole('button', { name: /Rascunho/ })).toHaveCount(0)
    expect(nuvem.tabela('anotacoes')).toHaveLength(0)
  })
})
