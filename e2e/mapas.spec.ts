import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { abrirAjustes, EU, ligarNuvem, OUTRO, participante, vigiarErros } from './nuvem-simulada'

/** Toca no meio de uma casa do mapa (contando de 0). */
async function casa(page: Page, nome: string, x: number, y: number) {
  const svg = page.getByRole('group', { name: nome })
  const caixa = (await svg.boundingBox())!
  const lado = caixa.width / 20
  await svg.click({ position: { x: (x + 0.5) * lado, y: (y + 0.5) * lado } })
}

async function arrastar(page: Page, nome: string, de: [number, number], ate: [number, number]) {
  const svg = page.getByRole('group', { name: nome })
  await svg.scrollIntoViewIfNeeded()
  const caixa = (await svg.boundingBox())!
  const lado = caixa.width / 20
  await page.mouse.move(caixa.x + (de[0] + 0.5) * lado, caixa.y + (de[1] + 0.5) * lado)
  await page.mouse.down()
  await page.mouse.move(caixa.x + (ate[0] + 0.5) * lado, caixa.y + (ate[1] + 0.5) * lado, { steps: 3 })
  await page.mouse.up()
}

/** O primeiro toque só escolhe a ferramenta; as opções abrem no toque sobre a que já está escolhida. */
async function abrirOpcoes(page: Page, nome: string) {
  const botao = page.getByRole('group', { name: 'Ferramentas' }).getByRole('button', { name: nome, exact: true })
  if ((await botao.getAttribute('aria-pressed')) !== 'true') await botao.click()
  await botao.click()
}

test('no mapa de batalha, as opções só abrem ao tocar na ferramenta já escolhida', async ({ page }) => {
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const botao = page.getByRole('group', { name: 'Ferramentas' }).getByRole('button', { name: 'Porta', exact: true })
  const opcoes = page.getByRole('group', { name: 'Porta', exact: true })
  await botao.click()
  await expect(botao).toHaveAttribute('aria-pressed', 'true')
  await expect(opcoes).toBeHidden()
  await botao.click()
  await expect(opcoes).toBeVisible()
  await botao.click()
  await expect(opcoes).toBeHidden()
})

test('o mestre desenha um mapa, leva ao combate, posiciona fichas e revela áreas', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }],
    combates: [{}],
    participantes: [{ id: 'p1', nome: 'Lia', usuario: OUTRO }],
  })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await page.getByLabel('Nome').fill('Cripta')
  await arrastar(page, 'Mapa Cripta', [4, 1], [8, 4])
  await expect.poll(() => (nuvem.tabela('mapas')[0] as { dados: { chao: string } }).dados.chao.split('p').length - 1).toBe(20)
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Usar no combate' }).click()

  await expect(page).toHaveURL(/#\/c\/c1\/combate/)
  const mapa = page.getByRole('region', { name: 'Mapa do combate' })
  await mapa.getByRole('button', { name: 'Lia', exact: true }).click()
  await casa(page, 'Mapa Cripta', 5, 2)
  await expect(mapa.getByRole('button', { name: 'Lia, coluna 6, linha 3' })).toBeVisible()
  expect(nuvem.tabela('posicoes_no_mapa')).toMatchObject([{ participante_id: 'p1', x: 5, y: 2 }])

  await mapa.getByLabel('Esconder áreas').check()
  const vista = () => (nuvem.tabela('mapas_na_mesa')[0] as { dados: { chao: string } }).dados.chao
  await expect.poll(vista).toBe('?'.repeat(400))
  await mapa.getByRole('button', { name: 'Revelar' }).click()
  await arrastar(page, 'Mapa Cripta', [4, 1], [5, 2])
  await expect.poll(() => vista().split('p').length - 1).toBe(4)
  expect(erros).toEqual([])
})

test('o menu de ícones escolhe o objeto e se esconde', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await arrastar(page, 'Mapa Mapa 1', [4, 1], [8, 4])
  await abrirOpcoes(page, 'Objeto')
  const objetos = page.getByRole('group', { name: 'Objeto', exact: true })
  await objetos.getByRole('button', { name: 'Tocha' }).click()
  await expect(objetos).toHaveCount(0)
  await casa(page, 'Mapa Mapa 1', 5, 1)
  await expect
    .poll(() => (nuvem.tabela('mapas')[0] as { dados: { objetos: unknown[] } }).dados.objetos)
    .toMatchObject([{ x: 5, y: 1, tipo: 'tocha' }])
  await page.getByRole('button', { name: 'Esconder o menu' }).click()
  await expect(page.getByRole('button', { name: 'Sala', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar o menu' }).click()
  await expect(page.getByRole('button', { name: 'Sala', exact: true })).toBeVisible()
  expect(erros).toEqual([])
})

test('o mestre troca o fundo do mapa', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await page.getByRole('button', { name: 'Fundo', exact: true }).click()
  const fundos = page.getByRole('group', { name: 'Fundo', exact: true })
  await fundos.getByRole('button', { name: 'Grama' }).click()
  await expect(fundos).toHaveCount(0)
  await expect.poll(() => (nuvem.tabela('mapas')[0] as { dados: { fundo?: string } }).dados.fundo).toBe('grama')
  expect(erros).toEqual([])
})

test('o mestre escolhe o chão, o líquido e a parede', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const escolher = async (ferramenta: string, grupo: string, opcao: string) => {
    await abrirOpcoes(page, ferramenta)
    await page.getByRole('group', { name: grupo, exact: true }).getByRole('button', { name: opcao, exact: true }).click()
  }
  await escolher('Parede', 'Parede', 'Tijolo')
  await escolher('Sala', 'Chão', 'Madeira')
  await arrastar(page, 'Mapa Mapa 1', [5, 1], [8, 4])
  await escolher('Líquido', 'Líquido', 'Lava')
  await arrastar(page, 'Mapa Mapa 1', [9, 1], [10, 2])
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { materiais?: string; muros?: Record<string, string> } }).dados
  // A parede escolhida vale para os muros novos.
  await expect.poll(() => Object.values(dados().muros ?? {})).toContain('tijolo')
  expect(dados().materiais?.split('m').length).toBe(17)
  expect(dados().materiais?.split('l').length).toBe(5)
  expect(erros).toEqual([])
})

test('o mestre põe uma porta de ferro, abre e tira', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await arrastar(page, 'Mapa Mapa 1', [5, 1], [8, 4])
  const escolher = async (opcao: string) => {
    await abrirOpcoes(page, 'Porta')
    await page.getByRole('group', { name: 'Porta', exact: true }).getByRole('button', { name: opcao, exact: true }).click()
  }
  const tocarNaBorda = async () => {
    const svg = page.getByRole('group', { name: 'Mapa Mapa 1' })
    const lado = (await svg.boundingBox())!.width / 20
    await svg.click({ position: { x: 6.5 * lado, y: 1.08 * lado } })
  }
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { bordas: object; portas?: object } }).dados
  await escolher('Ferro')
  await tocarNaBorda()
  await expect.poll(() => dados().portas).toEqual({ '6,1,h': { tipo: 'ferro' } })
  await tocarNaBorda()
  await expect.poll(() => dados().portas).toEqual({ '6,1,h': { tipo: 'ferro', aberta: true } })
  // Quem tira porta e janela é a ferramenta Apagar.
  await page.getByRole('button', { name: 'Porta', exact: true }).first().click()
  await expect(page.getByRole('group', { name: 'Porta', exact: true }).getByRole('button')).toHaveCount(5)
  await page.getByRole('button', { name: 'Apagar', exact: true }).click()
  await tocarNaBorda()
  await expect.poll(() => dados().bordas).toEqual({})
  expect(erros).toEqual([])
})

test('o jogador vê só o revelado e não mexe em nada', async ({ page }) => {
  const erros = vigiarErros(page)
  const ficha = guerreiro(1)
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: OUTRO }],
    membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: ficha.id }],
    combates: [{}],
    participantes: [
      {
        id: 'p1',
        nome: 'Bruna',
        personagem_id: ficha.id,
        foto: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
      },
      participante({ id: 'p2', nome: 'Goblin', tipo: 'monstro', usuario: null, pv: null }),
    ],
  })
  const chao = 'pppp' + '?'.repeat(396)
  nuvem
    .tabela('mapas_na_mesa')
    .push({ combate_id: 'cb1', mapa_id: 'm1', dados: { largura: 20, altura: 20, chao, bordas: {}, objetos: [], revelado: '1111' + '0'.repeat(396) } })
  nuvem.tabela('posicoes_no_mapa').push({ participante_id: 'p1', combate_id: 'cb1', x: 0, y: 0 })
  await guardarFichas(page, [ficha])
  await page.goto('#/c/c1/combate')
  const mapa = page.getByRole('region', { name: 'Mapa do combate' })
  await expect(mapa.locator('.mapa__nevoa')).toHaveCount(396)
  await expect(mapa.getByRole('combobox')).toHaveCount(0)
  // Quem tem foto aparece com ela na ficha do mapa; quem não tem continua com as letras.
  await expect(mapa.getByRole('img', { name: 'Bruna, coluna 1, linha 1' }).locator('image')).toHaveCount(1)
  await expect(mapa.locator('.mapa__ficha image')).toHaveCount(1)
  // O jogador só olha: a ficha não é botão, tocar no mapa não move nada; o zoom é só da tela dele.
  await expect(mapa.getByRole('button', { name: /Bruna/ })).toHaveCount(0)
  await mapa.getByRole('img', { name: 'Bruna, coluna 1, linha 1' }).click()
  await expect(mapa.locator('.mapa__alcance')).toHaveCount(0)
  await casa(page, 'Mapa', 2, 0)
  await expect(mapa.getByRole('img', { name: 'Bruna, coluna 1, linha 1' })).toBeVisible()
  expect(nuvem.tabela('posicoes_no_mapa')[0]).toMatchObject({ x: 0, y: 0 })
  await mapa.getByRole('button', { name: 'Aumentar o zoom' }).click()
  expect(erros).toEqual([])
})

test('o mestre monta uma casa com ladrilho, janela, pilares e canto na diagonal', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const nome = 'Mapa Mapa 1'
  const escolher = async (ferramenta: string, opcao: string) => {
    await abrirOpcoes(page, ferramenta)
    await page
      .getByRole('group', { name: ferramenta === 'Sala' ? 'Chão' : ferramenta, exact: true })
      .getByRole('button', { name: opcao, exact: true })
      .click()
  }
  const tocar = async (x: number, y: number) => {
    const svg = page.getByRole('group', { name: nome, exact: true })
    await svg.scrollIntoViewIfNeeded()
    const lado = (await svg.boundingBox())!.width / 20
    await svg.click({ position: { x: x * lado, y: y * lado } })
  }
  await escolher('Parede', 'Pedra com pilares')
  await escolher('Sala', 'Tábuas corridas')
  await arrastar(page, nome, [4, 2], [12, 11])
  await escolher('Sala', 'Ladrilho')
  await arrastar(page, nome, [9, 8], [12, 11])
  await escolher('Parede', 'Pedra com pilares')
  for (const [x, y] of [
    [4.5, 2.5],
    [12.5, 2.5],
  ])
    await tocar(x!, y!)
  // Parede por dentro, separando a cozinha.
  for (const y of [8.5, 10.5, 11.5]) await tocar(9.08, y)
  for (const x of [9.5, 10.5, 11.5, 12.5]) await tocar(x, 8.08)
  await escolher('Janela', 'Janela em arco')
  for (const [x, y] of [
    [6.5, 2.08],
    [10.5, 2.08],
    [4.08, 5.5],
    [4.08, 9.5],
    [12.92, 5.5],
    [10.5, 11.92],
  ])
    await tocar(x!, y!)
  await escolher('Porta', 'Madeira')
  await tocar(7.5, 11.92)
  const dados = () =>
    (nuvem.tabela('mapas')[0] as { dados: { cantos?: string[]; bordas: Record<string, string>; muros?: Record<string, string> } }).dados
  await expect.poll(() => dados().cantos).toEqual(['4,2', '12,2'])
  await expect.poll(() => Object.values(dados().bordas).filter((v) => v === 'janela').length).toBe(6)
  expect(Object.values(dados().muros ?? {})).toContain('cantaria')
  await expect(page.getByRole('group', { name: nome, exact: true }).locator('.mapa__janela')).toHaveCount(6)
  await expect(page.locator('.mapa__canto')).toHaveCount(2)
  await page.screenshot({ path: 'test-results/casa.png' })
  await page.locator('.mapa__quadro').screenshot({ path: `/tmp/fotos/casa-${test.info().project.name}.png` })
  expect(erros).toEqual([])
})

test('o mestre mobília uma sala, gira um móvel e tira', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const nome = 'Mapa Mapa 1'
  const escolher = async (ferramenta: string, opcao: string) => {
    const lista = ferramenta === 'Sala' ? 'Chão' : ferramenta
    await abrirOpcoes(page, ferramenta)
    await page.getByRole('group', { name: lista, exact: true }).getByRole('button', { name: opcao, exact: true }).click()
  }
  const tocar = async (x: number, y: number) => {
    const svg = page.getByRole('group', { name: nome, exact: true })
    await svg.scrollIntoViewIfNeeded()
    const lado = (await svg.boundingBox())!.width / 20
    await svg.click({ position: { x: (x + 0.5) * lado, y: (y + 0.5) * lado } })
  }
  await escolher('Parede', 'Pedra com pilares')
  await escolher('Sala', 'Tábuas corridas')
  await arrastar(page, nome, [4, 2], [12, 11])
  const moveis: [string, [number, number][]][] = [
    ['Tapete', [[4, 8]]],
    ['Mesa', [[5, 9]]],
    ['Mesa redonda', [[5, 3]]],
    ['Mesa comprida', [[8, 9]]],
    ['Lareira', [[8, 2]]],
    [
      'Balcão',
      [
        [10, 6],
        [11, 6],
        [12, 6],
      ],
    ],
    ['Canto do balcão', [[9, 6]]],
    [
      'Banqueta',
      [
        [9, 5],
        [10, 5],
        [11, 5],
      ],
    ],
    ['Estante', [[10, 2]]],
    [
      'Vaso de planta',
      [
        [4, 2],
        [12, 11],
      ],
    ],
    ['Poltrona', [[4, 6]]],
    ['Cadeira', [[7, 6]]],
    ['Cadeira de nobre', [[7, 5]]],
    ['Cadeira rústica', [[8, 6]]],
    ['Banco', [[8, 11]]],
    [
      'Barril',
      [
        [12, 2],
        [12, 3],
      ],
    ],
  ]
  for (const [movel, casas] of moveis) {
    await escolher('Objeto', movel)
    for (const [x, y] of casas) await tocar(x, y)
  }
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { objetos: { tipo: string; giro?: number }[] } }).dados.objetos
  await expect.poll(() => dados().length).toBe(22)
  await escolher('Objeto', 'Canto do balcão')
  for (let i = 0; i < 3; i++) await tocar(9, 6)
  await expect.poll(() => dados().find((o) => o.tipo === 'balcao-canto')?.giro).toBe(3)
  await page.screenshot({ path: 'test-results/moveis.png' })
  await abrirOpcoes(page, 'Objeto')
  await page.screenshot({ path: `/tmp/fotos/lista-${test.info().project.name}.png` })
  await page.getByRole('group', { name: 'Objeto', exact: true }).getByRole('button', { name: 'Tirar objeto' }).click()
  await tocar(12, 3)
  await expect.poll(() => dados().length).toBe(21)
  expect(erros).toEqual([])
})

test('o mestre põe objetos em cima da mesa onde toca e tira um só', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const nome = 'Mapa Mapa 1'
  await arrastar(page, nome, [4, 2], [12, 11])
  const escolher = async (aba: string, opcao: string) => {
    await abrirOpcoes(page, 'Objeto')
    const lista = page.getByRole('group', { name: 'Objeto', exact: true })
    await lista.getByRole('button', { name: aba, exact: true }).click()
    await lista.getByRole('button', { name: opcao, exact: true }).click()
  }
  /** `x` e `y` em casas, com fração: o miúdo entra no quadrado do toque. */
  const tocar = async (x: number, y: number) => {
    const svg = page.getByRole('group', { name: nome, exact: true })
    await svg.scrollIntoViewIfNeeded()
    const lado = (await svg.boundingBox())!.width / 20
    await svg.click({ position: { x: x * lado, y: y * lado } })
  }
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { objetos: { tipo: string; x: number; y: number }[] } }).dados.objetos
  await escolher('Móveis', 'Mesa comprida')
  await tocar(6.5, 4.5)
  await escolher('Na mesa', 'Caneca')
  await tocar(7.5, 5.5)
  await escolher('Na mesa', 'Vela')
  await tocar(8.5, 5.5)
  await escolher('Na mesa', 'Pergaminho')
  await tocar(9.5, 5.5)
  await expect.poll(() => dados().map((o) => o.tipo)).toEqual(['mesa-comprida', 'caneca', 'vela', 'pergaminho'])
  // No meio do quadrado tocado.
  expect(dados()[1]).toMatchObject({ x: 7, y: 5 })
  await page.screenshot({ path: `/tmp/fotos/miudos-${test.info().project.name}.png` })
  await abrirOpcoes(page, 'Objeto')
  await page.screenshot({ path: `/tmp/fotos/namesa-${test.info().project.name}.png` })
  await page.getByRole('group', { name: 'Objeto', exact: true }).getByRole('button', { name: 'Tirar objeto' }).click()
  await tocar(7.5, 5.5)
  await expect.poll(() => dados().map((o) => o.tipo)).toEqual(['mesa-comprida', 'vela', 'pergaminho'])
  expect(erros).toEqual([])
})

test('a definição escolhida troca as imagens e fica guardada no aparelho', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  nuvem.tabela('mapas').push({
    id: 'm1',
    campanha_id: 'c1',
    nome: 'Sala',
    dados: { largura: 4, altura: 4, chao: 'p'.repeat(16), bordas: {}, objetos: [{ tipo: 'pilar', x: 1, y: 1 }] },
    criado_em: '2026-12-01',
  })
  await page.goto('#/c/c1/mapas/m1')
  const pilar = page.locator('.mapa__desenho image[href*="pilar"]')
  await expect(pilar).toHaveAttribute('href', /mapas\/pintado\/pilar\.webp$/)
  await abrirAjustes(page)
  const opcao = (nome: string) => page.getByRole('group', { name: 'Definição' }).getByRole('button', { name: nome })
  await expect(opcao('Média')).toHaveAttribute('aria-pressed', 'true')
  await opcao('Baixa').click()
  await expect(pilar).toHaveAttribute('href', /mapas\/pintado\/baixa\/pilar\.webp$/)
  await opcao('Alta').click()
  await expect(opcao('Alta')).toHaveAttribute('aria-pressed', 'true')
  await expect(pilar).toHaveAttribute('href', /mapas\/pintado\/alta\/pilar\.webp$/)
  await page.reload()
  await expect(pilar).toHaveAttribute('href', /alta\/pilar\.webp$/)
})

async function mapaDeTeste(page: Page) {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  nuvem.tabela('mapas').push({
    id: 'm1',
    campanha_id: 'c1',
    nome: 'Sala',
    dados: { largura: 20, altura: 20, chao: 'p'.repeat(400), bordas: {}, objetos: [] },
    criado_em: '2026-12-01',
  })
  await page.goto('#/c/c1/mapas/m1')
  const svg = page.locator('.mapa__desenho')
  await expect(svg).toHaveAttribute('width', '600')
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { chao: string; objetos: unknown[] } }).dados
  return { svg, dados }
}

test('dois toques aproximam o mapa e mais dois voltam', async ({ page, hasTouch }) => {
  const { svg } = await mapaDeTeste(page)
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  const doisToques = async () => {
    const r = (await page.locator('.mapa__quadro').boundingBox())!
    const [x, y] = [r.x + r.width / 2, r.y + 150]
    if (!hasTouch) return page.mouse.dblclick(x, y)
    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
  }
  await doisToques()
  await expect(svg).toHaveAttribute('width', '1500')
  await page.waitForTimeout(400)
  await doisToques()
  await expect(svg).toHaveAttribute('width', '600')
})

test('a pinça aproxima o mapa sem desenhar nada', async ({ page }) => {
  const { svg, dados } = await mapaDeTeste(page)
  await page.getByRole('button', { name: 'Objeto', exact: true }).click()
  const r = (await page.locator('.mapa__quadro').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const x = r.x + r.width / 2
  const y = r.y + 100
  const toque = (type: 'touchStart' | 'touchMove' | 'touchEnd', abertura?: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        abertura === undefined
          ? []
          : [
              { x: x - abertura, y, id: 0 },
              { x: x + abertura, y, id: 1 },
            ],
    })
  await toque('touchStart', 30)
  for (const a of [40, 50, 60]) await toque('touchMove', a)
  await toque('touchEnd')
  await expect(svg).toHaveAttribute('width', '1200')
  await page.waitForTimeout(900)
  expect(dados().objetos).toEqual([])
})

test('ao mudar o tamanho, o mapa inteiro aparece no quadro', async ({ page }) => {
  const erros = vigiarErros(page)
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const svg = page.getByRole('group', { name: 'Mapa Mapa 1' })
  const quadro = page.locator('.mapa__quadro')
  const largura = async () => (await svg.boundingBox())!.width
  await abrirAjustes(page)
  for (const [rotulo, n] of [
    ['Largura', '30'],
    ['Altura', '35'],
  ] as const) {
    await page.getByLabel(rotulo).selectOption(n)
    await expect.poll(async () => (await largura()) <= (await quadro.boundingBox())!.width).toBe(true)
    await expect.poll(async () => (await svg.boundingBox())!.height <= (await quadro.boundingBox())!.height).toBe(true)
    await expect(quadro).toBeInViewport()
  }
  // Crescendo mais, as casas encolhem na tela: a mudança se vê.
  const antes = (await largura()) / 30
  await abrirAjustes(page)
  await page.getByLabel('Largura').selectOption('40')
  await page.getByLabel('Altura').selectOption('40')
  await expect.poll(async () => (await largura()) / 40).toBeLessThan(antes)
  expect(erros).toEqual([])
})

test('o mestre ajusta: move e gira um objeto e desliza a porta pela parede', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { objetos: unknown[]; bordas: Record<string, string> } }).dados
  const item = async (ferramenta: string, opcao: string) => {
    await abrirOpcoes(page, ferramenta)
    await page.getByRole('group', { name: ferramenta, exact: true }).getByRole('button', { name: opcao, exact: true }).click()
  }
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await arrastar(page, 'Mapa Mapa 1', [6, 3], [12, 9])
  await item('Objeto', 'Cama')
  await casa(page, 'Mapa Mapa 1', 8, 4)
  await item('Porta', 'Ferro')
  const svg = page.getByRole('group', { name: 'Mapa Mapa 1' })
  const lado = (await svg.boundingBox())!.width / 20
  await svg.click({ position: { x: 9.5 * lado, y: 3.05 * lado } })
  await expect.poll(() => dados().bordas['9,3,h']).toBe('porta')

  await page.getByRole('button', { name: 'Ajustar', exact: true }).click()
  await arrastar(page, 'Mapa Mapa 1', [8, 4], [10, 6])
  await expect.poll(() => dados().objetos).toEqual([{ x: 10, y: 6, tipo: 'cama' }])
  await page.getByRole('button', { name: 'Girar' }).click()
  await expect.poll(() => dados().objetos).toEqual([{ x: 10, y: 6, tipo: 'cama', giro: 1 }])
  await page.getByRole('button', { name: 'Cor', exact: true }).click()
  await page.getByRole('button', { name: 'Azul', exact: true }).click()
  await expect.poll(() => dados().objetos).toEqual([{ x: 10, y: 6, tipo: 'cama', giro: 1, cor: 'azul' }])
  await page.getByRole('button', { name: 'Outra cor' }).click()
  await page.getByLabel('Tom', { exact: true }).fill('120')
  await expect.poll(() => (dados().objetos[0] as { cor: string }).cor).toMatch(/^#[0-9a-f]{6}$/)

  // A porta é pega junto da borda e escorrega até a parede mais perto do dedo.
  await svg.scrollIntoViewIfNeeded()
  const caixa = (await svg.boundingBox())!
  await page.mouse.move(caixa.x + 9.5 * lado, caixa.y + 3.05 * lado)
  await page.mouse.down()
  await page.mouse.move(caixa.x + 6.1 * lado, caixa.y + 5.5 * lado, { steps: 5 })
  await page.mouse.up()
  await expect.poll(() => dados().bordas).toEqual({ '6,5,v': 'porta' })
  await page.screenshot({ path: `test-results/ajustar-${test.info().project.name}.png` })

  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(() => dados().bordas).toEqual({ '9,3,h': 'porta' })
  expect(erros).toEqual([])
})

test('o mapa cresce por cima levando desenho e fichas, e avisa antes de cortar', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }],
    combates: [{}],
    participantes: [{ id: 'p1', nome: 'Lia', usuario: OUTRO }],
  })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await arrastar(page, 'Mapa Mapa 1', [4, 0], [6, 1])
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Usar no combate' }).click()
  await page.getByRole('region', { name: 'Mapa do combate' }).getByRole('button', { name: 'Lia', exact: true }).click()
  await casa(page, 'Mapa Mapa 1', 5, 1)
  await expect.poll(() => nuvem.tabela('posicoes_no_mapa')).toMatchObject([{ x: 5, y: 1 }])

  await page.goto('#/c/c1/mapas')
  await page
    .getByRole('button', { name: /^Mapa 1/ })
    .or(page.getByRole('link', { name: /^Mapa 1/ }))
    .click()
  const primeira = () => {
    const d = (nuvem.tabela('mapas')[0] as { dados: { largura: number; chao: string } }).dados
    return Math.floor(d.chao.indexOf('p') / d.largura)
  }
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Cima' }).click()
  await page.getByLabel('Altura').selectOption('30')
  await expect.poll(primeira).toBe(10)
  await expect.poll(() => nuvem.tabela('posicoes_no_mapa')).toMatchObject([{ x: 5, y: 11 }])
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(primeira).toBe(0)
  await expect.poll(() => nuvem.tabela('posicoes_no_mapa')).toMatchObject([{ x: 5, y: 1 }])

  // Diminuir por cima pegaria o chão: pergunta antes.
  await page.getByLabel('Altura').selectOption('15')
  const aviso = page.getByRole('dialog', { name: 'Diminuir apaga parte do desenho' })
  await aviso.getByRole('button', { name: 'Cancelar' }).click()
  await expect(aviso).toBeHidden()
  await expect(page.getByLabel('Altura')).toHaveValue('20')
  await page.getByLabel('Altura').selectOption('15')
  await aviso.getByRole('button', { name: 'Diminuir' }).click()
  await expect(page.getByLabel('Altura')).toHaveValue('15')
  expect(erros).toEqual([])
})

test('a peça aparece transparente antes de entrar, e só entra ao soltar', async ({ page, hasTouch }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  await arrastar(page, 'Mapa Mapa 1', [4, 1], [12, 8])
  await abrirOpcoes(page, 'Objeto')
  await page.getByRole('group', { name: 'Objeto', exact: true }).getByRole('button', { name: 'Mesa', exact: true }).click()

  const svg = page.getByRole('group', { name: 'Mapa Mapa 1' })
  await svg.scrollIntoViewIfNeeded()
  const caixa = (await svg.boundingBox())!
  const lado = caixa.width / 20
  const em = (x: number, y: number) => ({ x: caixa.x + (x + 0.5) * lado, y: caixa.y + (y + 0.5) * lado })
  const fantasma = page.locator('.mapa__fantasma')
  const objetos = () => (nuvem.tabela('mapas')[0] as { dados: { objetos: unknown[] } }).dados.objetos
  const cdp = hasTouch ? await page.context().newCDPSession(page) : null
  const toque = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] })

  // Segurando o dedo (ou passando o mouse), a prévia acompanha e nada é posto.
  if (cdp) {
    await toque('touchStart', em(5, 2))
    await toque('touchMove', em(8, 4))
  } else await page.mouse.move(em(8, 4).x, em(8, 4).y)
  await expect(fantasma).toBeVisible()
  await expect(fantasma.locator('.mapa__fantasma-caixa')).toHaveAttribute('x', String(8 * 30))
  await page.waitForTimeout(900)
  expect(objetos()).toEqual([])

  if (cdp) await toque('touchEnd')
  else {
    await page.mouse.down()
    await page.mouse.up()
  }
  await expect.poll(objetos).toMatchObject([{ x: 8, y: 4, tipo: 'mesa' }])
  await expect(fantasma).toHaveCount(0)
  expect(erros).toEqual([])
})

test('no computador, a rodinha dá zoom no mapa e a ferramenta Mover arrasta', async ({ page }, info) => {
  test.skip(info.project.name !== 'computador', 'é do mouse')
  const erros = vigiarErros(page)
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Novo mapa' }).click()
  const svg = page.getByRole('group', { name: 'Mapa Mapa 1' })
  await svg.scrollIntoViewIfNeeded()
  const caixa = async () => (await svg.boundingBox())!
  const antes = await caixa()
  const meio = { x: antes.x + antes.width / 2, y: antes.y + 200 }
  await page.mouse.move(meio.x, meio.y)
  await page.mouse.wheel(0, -300)
  await expect.poll(async () => (await caixa()).width).toBeGreaterThan(antes.width * 1.3)
  // O ponto embaixo do mouse continua nele.
  const perto = await caixa()
  expect(Math.abs((meio.x - perto.x) / perto.width - 0.5)).toBeLessThan(0.02)
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 200)
  await expect.poll(async () => (await caixa()).width).toBeLessThan(antes.width * 0.6)

  // O mapa cabe inteiro no quadro e mesmo assim sai do lugar.
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  const parado = await caixa()
  await page.mouse.move(parado.x + 100, parado.y + 50)
  await page.mouse.down()
  await page.mouse.move(parado.x + 220, parado.y + 110, { steps: 4 })
  await page.mouse.up()
  const andado = await caixa()
  expect(andado.x - parado.x).toBeCloseTo(120, 0)
  expect(andado.y - parado.y).toBeCloseTo(60, 0)
  expect(erros).toEqual([])
})
