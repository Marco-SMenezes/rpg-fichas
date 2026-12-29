import { expect, test, type Page } from '@playwright/test'
import { abrirAjustes, EU, OUTRO, ligarNuvem, vigiarErros } from './nuvem-simulada'

type Cidade = { visao: string; ruas: unknown[]; pecas: { tipo: string; telhado?: number; formato: string; giro: number; nome: string }[] }

async function tocar(page: Page, x: number, y: number) {
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await tela.click({ position: { x: q.width * x, y: q.height * y } })
}

test('o mestre gera uma cidade, personaliza uma casa e desfaz', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Cidade }).dados
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  expect(dados().pecas.length).toBeGreaterThan(30)

  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Gerar de novo' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible()

  // Numa cidade em branco, o toque sempre constrói (na gerada, pode cair sobre uma árvore sorteada).
  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Cidade 2' })).toBeVisible()
  const dela = () => (nuvem.tabela('mapas')[1] as { dados: Cidade }).dados
  await tocar(page, 0.5, 0.5)
  await expect.poll(() => dela().pecas.length).toBe(1)

  const ficha = page.getByRole('region', { name: 'Casa' })
  await ficha.getByRole('button', { name: 'Azul' }).click()
  await ficha.getByRole('button', { name: 'Sobrado' }).click()
  await ficha.getByRole('button', { name: 'Girar ↻' }).click()
  await ficha.getByLabel('Nome', { exact: true }).fill('Casa do ferreiro')
  await expect.poll(() => dela().pecas.at(-1)).toMatchObject({ telhado: 4, formato: 'sobrado', giro: 15, nome: 'Casa do ferreiro' })

  await page.getByRole('button', { name: 'Desfazer' }).click()
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Vista de cima', exact: true }).click()
  await expect.poll(() => dela().visao).toBe('cima')
  expect(erros).toEqual([])
})

test('a cidade nasce do lugar no mapa de região e abre por ele', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByRole('button', { name: 'Criar a cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Pedravale' })).toBeVisible()
  await expect.poll(() => (nuvem.tabela('mapas')[0] as { dados: { lugares: { cidadeId?: string }[] } }).dados.lugares[0]?.cidadeId).toBeTruthy()

  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  await page.getByRole('link', { name: /Região 1/ }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByRole('link', { name: 'Abrir a cidade' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Pedravale' })).toBeVisible()
  expect(erros).toEqual([])
})

test('o mestre libera a cidade, e o nome só vai quando revelado', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByRole('region', { name: 'Casa' }).getByLabel('Nome', { exact: true }).fill('Esconderijo')
  const publicada = () => nuvem.tabela('regioes_dos_jogadores')[0] as { dados: Cidade } | undefined
  const nomes = () => publicada()?.dados.pecas.map((p) => p.nome)

  await abrirAjustes(page)
  await page.getByLabel('Os jogadores podem ver este mapa').check()
  await expect.poll(nomes).toEqual([''])
  await page.getByLabel('Nome e descrição revelados aos jogadores').check()
  await expect.poll(nomes).toEqual(['Esconderijo'])
  await page.getByLabel('Os jogadores podem ver este mapa').uncheck()
  await expect.poll(() => nuvem.tabela('regioes_dos_jogadores').length).toBe(0)
  expect(erros).toEqual([])
})

test('o jogador vê a cidade liberada e toca numa casa revelada', async ({ page }) => {
  const erros = vigiarErros(page)
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: OUTRO }], membros: [{ campanha_id: 'c1', usuario: EU }] })
  const casa = { x: 500, y: 650, tipo: 'taverna', giro: 0, formato: 'simples', tamanho: 'g', nome: 'O Javali', semente: 1 }
  await page.route(/rest\/v1\/regioes_dos_jogadores/, (rota) =>
    rota.fulfill({ json: [{ mapa_id: 'm1', campanha_id: 'c1', nome: 'Pedravale', dados: { cidade: 1, pecas: [casa] } }] }),
  )
  await page.goto('#/c/c1')
  await page.getByRole('navigation', { name: 'Partes da campanha' }).getByRole('link', { name: 'Mapas' }).click()
  await page.getByRole('link', { name: /Pedravale/ }).click()
  const tela = page.getByRole('img', { name: 'Mapa Pedravale' })
  const q = (await tela.boundingBox())!
  await tela.click({ position: { x: q.width / 2, y: q.height / 2 } })
  await expect(page.getByRole('region', { name: 'O Javali' })).toBeVisible()
  expect(erros).toEqual([])
})

test('no quadriculado a construção e a rua se prendem aos quadrados, e o livre volta ao de antes', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  type Presa = { grade?: boolean; pecas: { x: number; y: number }[]; ruas: { x: number; y: number }[][] }
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Presa }).dados
  await page.getByRole('button', { name: 'Quadriculado', exact: true }).click()

  await tocar(page, 0.31, 0.29)
  await expect.poll(() => dados().pecas.map((p) => [p.x % 50, p.y % 50])).toEqual([[25, 25]])

  await page.getByRole('button', { name: 'Rua', exact: true }).click()
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * 0.1, q.y + q.height * 0.6)
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * 0.6, q.y + q.height * 0.62, { steps: 8 })
  await page.mouse.move(q.x + q.width * 0.62, q.y + q.height * 0.8, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => dados().ruas.length).toBe(1)
  expect(dados().ruas[0]!.every((p) => p.x % 50 === 25 && p.y % 50 === 25)).toBe(true)

  await page.getByRole('button', { name: 'Livre', exact: true }).click()
  await page.getByRole('button', { name: 'Construir', exact: true }).click()
  await tocar(page, 0.713, 0.317)
  await expect.poll(() => dados().pecas.length).toBe(2)
  expect(dados().pecas[1]!.x % 50).not.toBe(25)
  expect(dados().grade).toBeUndefined()
  expect(erros).toEqual([])
})
