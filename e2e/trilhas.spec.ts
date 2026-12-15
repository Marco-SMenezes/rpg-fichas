import { expect, test } from '@playwright/test'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

const trilhas = {
  cenas: [
    {
      id: 'ce1',
      nome: 'Taverna',
      faixas: [
        { id: 'f1', nome: 'Taverna animada', url: 'https://youtu.be/dQw4w9WgXcQ', servico: 'youtube', recurso: 'dQw4w9WgXcQ' },
        {
          id: 'f2',
          nome: 'Bardo ao fundo',
          url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
          servico: 'spotify',
          recurso: 'track:4uLU6hMCjMI75M1A2tKUQC',
        },
        { id: 'f3', nome: 'Briga de bar', url: 'https://youtu.be/aaaaaaaaaaa', servico: 'youtube', recurso: 'aaaaaaaaaaa' },
      ],
    },
    { id: 'ce2', nome: 'Combate na ponte', faixas: [] },
  ],
}

async function abrir(page: import('@playwright/test').Page) {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c-minha', nome: 'Minha mesa' }] })
  nuvem.tabela('notas_mestre').push({ campanha_id: 'c-minha', trilhas })
  await page.goto('#/c/c-minha/trilhas')
  // No celular a lista de cenas vem primeiro; no computador a cena já aparece ao lado.
  const cena = page.getByRole('navigation', { name: 'Cenas' }).getByRole('button', { name: /Taverna/ })
  await expect(cena).toBeVisible()
  await cena.click()
  await expect(page.getByLabel('Nome da cena', { exact: true })).toHaveValue('Taverna')
  return nuvem
}

/** No celular a lista de cenas e a cena não cabem juntas: o botão Cenas traz a lista de volta. */
async function verLista(page: import('@playwright/test').Page) {
  const voltar = page.getByRole('button', { name: 'Cenas', exact: true })
  if (await voltar.isVisible()) await voltar.click()
  return page.getByRole('navigation', { name: 'Cenas' })
}

const gravadas = (nuvem: Awaited<ReturnType<typeof ligarNuvem>>) =>
  (nuvem.tabela('notas_mestre')[0]!.trilhas as typeof trilhas).cenas.map((c) => [c.nome, c.faixas.map((f) => f.id)])

test.describe('Trilhas em cenas', () => {
  test('as cenas são pastas: abrir mostra as faixas, e o contador acompanha', async ({ page }) => {
    const erros = vigiarErros(page)
    await abrir(page)
    await expect(page.getByRole('button', { name: 'Tocar Briga de bar' })).toBeVisible()
    const lista = await verLista(page)
    await expect(lista.getByRole('button', { name: /Taverna/ })).toContainText('3')
    await expect(lista.getByRole('button', { name: /Combate na ponte/ })).toContainText('0')
    expect(erros).toEqual([])
  })

  test('mover uma faixa para outra cena pelo menu', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.getByRole('button', { name: 'Mais ações de Bardo ao fundo' }).click()
    await page.getByRole('menuitem', { name: 'Mover para Combate na ponte' }).click()
    await expect(page.getByRole('button', { name: 'Tocar Bardo ao fundo' })).toHaveCount(0)
    await expect((await verLista(page)).getByRole('button', { name: /Combate na ponte/ })).toContainText('1')
    await expect
      .poll(() => gravadas(nuvem))
      .toEqual([
        ['Taverna', ['f1', 'f3']],
        ['Combate na ponte', ['f2']],
      ])
  })

  test('nova cena, adicionar link e renomear a faixa', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.getByRole('button', { name: 'Nova cena' }).click()
    await page.getByLabel('Nome da nova cena').fill('Floresta')
    await page.getByRole('button', { name: 'Criar', exact: true }).click()
    await page.getByLabel('Link da música na cena Floresta').fill('https://youtu.be/bbbbbbbbbbb')
    await page.getByRole('button', { name: 'Adicionar faixa na cena Floresta' }).click()
    await page.getByRole('button', { name: /Mais ações de/ }).click()
    await page.getByRole('menuitem', { name: 'Renomear' }).click()
    await page.getByLabel(/Novo nome de/).fill('Folhas ao vento')
    await page.getByLabel(/Novo nome de/).press('Enter')
    await expect(page.getByRole('button', { name: 'Tocar Folhas ao vento' })).toBeVisible()
    await expect.poll(() => gravadas(nuvem).at(-1)).toEqual(['Floresta', [expect.any(String)]])
  })

  test('apagar cena pede confirmação no menu', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.getByRole('button', { name: 'Mais ações da cena Taverna' }).click()
    await page.getByRole('menuitem', { name: 'Apagar cena' }).click()
    await page.getByRole('menuitem', { name: 'Apagar mesmo?' }).click()
    await expect.poll(() => gravadas(nuvem)).toEqual([['Combate na ponte', []]])
  })

  test('arrastar uma faixa sobre a lista de cenas muda de cena', async ({ page }, info) => {
    test.skip(info.project.name !== 'computador', 'arrastar com o mouse vale só no computador')
    const nuvem = await abrir(page)
    const alca = page.getByRole('button', { name: 'Arrastar Briga de bar' })
    const destino = page.getByRole('navigation', { name: 'Cenas' }).getByRole('button', { name: /Combate na ponte/ })
    const a = (await alca.boundingBox())!
    const d = (await destino.boundingBox())!
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x + 20, a.y + 10, { steps: 4 })
    await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 12 })
    await page.mouse.up()
    await expect
      .poll(() => gravadas(nuvem))
      .toEqual([
        ['Taverna', ['f1', 'f2']],
        ['Combate na ponte', ['f3']],
      ])
  })

  test('arrastar uma faixa sobre outra reordena', async ({ page }, info) => {
    test.skip(info.project.name !== 'computador', 'arrastar com o mouse vale só no computador')
    const nuvem = await abrir(page)
    const alca = page.getByRole('button', { name: 'Arrastar Briga de bar' })
    const alvo = page.getByRole('button', { name: 'Arrastar Taverna animada' })
    const a = (await alca.boundingBox())!
    const d = (await alvo.boundingBox())!
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x + 5, a.y - 10, { steps: 4 })
    await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 12 })
    await page.mouse.up()
    await expect.poll(() => gravadas(nuvem)[0]).toEqual(['Taverna', ['f3', 'f1', 'f2']])
  })
})
