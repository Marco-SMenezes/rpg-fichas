import { expect, test, type Page } from '@playwright/test'
import { abrirAjustes, EU, ligarNuvem, OUTRO, vigiarErros } from './nuvem-simulada'

type Regiao = { estilo: string; terreno: string; rios: unknown[]; lugares: { nome: string; tipo: string }[] }

async function arrastar(page: Page, de: [number, number], ate: [number, number]) {
  const tela = page.getByRole('img', { name: 'Mapa Região 1' })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * de[0], q.y + q.height * de[1])
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * ate[0], q.y + q.height * ate[1], { steps: 6 })
  await page.mouse.up()
}

test('o mestre faz um mapa de região: mar, rio, um lugar e os três estilos', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Regiao }).dados

  await arrastar(page, [0.8, 0.1], [0.8, 0.4])
  await expect.poll(() => dados().terreno.includes('a')).toBe(true)
  await page.getByRole('button', { name: 'Rio', exact: true }).click()
  await arrastar(page, [0.2, 0.2], [0.7, 0.3])
  await expect.poll(() => dados().rios.length).toBe(1)

  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await arrastar(page, [0.4, 0.5], [0.4, 0.5])
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect.poll(() => dados().lugares).toMatchObject([{ nome: 'Pedravale', tipo: 'vila' }])

  // O canvas é grande para não borrar no zoom; levando um lugar ele desenha menor, e volta ao soltar.
  const tela = page.locator('canvas.regiao__tela')
  await expect(tela).toHaveJSProperty('width', 3000)
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * 0.4, q.y + q.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * 0.6, q.y + q.height * 0.6, { steps: 5 })
  await expect(tela).toHaveJSProperty('width', 1200)
  await page.mouse.up()
  await expect(tela).toHaveJSProperty('width', 3000)
  // O lugar fica onde o dedo soltou (60% da largura do mapa de 40 casas).
  await expect.poll(() => (dados().lugares[0] as unknown as { x: number }).x).toBeCloseTo(24, 0)

  await abrirAjustes(page)
  for (const [botao, estilo] of [
    ['Pergaminho', 'pergaminho'],
    ['Hexágonos', 'hexagonos'],
    ['Pintado', 'pintado'],
  ]) {
    await page.getByRole('button', { name: botao!, exact: true }).click()
    await expect.poll(() => dados().estilo).toBe(estilo)
  }
  await page.getByRole('button', { name: 'De cima', exact: true }).click()
  await expect.poll(() => (dados() as { casas?: string }).casas).toBe('cima')
  await page.getByRole('button', { name: 'Desenhadas', exact: true }).click()
  await expect.poll(() => (dados() as { montanhas?: string }).montanhas).toBe('desenhadas')

  // Pedras por cima do que já está pintado, sem trocar o terreno. No computador a escolha fica no menu.
  // As opções só abrem no segundo toque na ferramenta. No celular a gaveta fica embaixo; no computador, ao lado.
  const terreno = page.getByRole('button', { name: 'Terreno', exact: true })
  await terreno.click()
  await expect(page.getByRole('button', { name: 'Pedras', exact: true })).toHaveCount(0)
  await terreno.click()
  await page.getByRole('button', { name: 'Pedras', exact: true }).click()
  const antes = dados().terreno
  await arrastar(page, [0.3, 0.7], [0.6, 0.7])
  await expect.poll(() => (dados() as { porCima?: string }).porCima ?? '').toContain('8')
  expect(dados().terreno).toBe(antes)

  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await arrastar(page, [0.6, 0.6], [0.6, 0.6])
  await expect(page.getByRole('region', { name: 'Pedravale' })).toBeVisible()

  // Volta à lista: o de região aparece com o nome, e não vira mapa de batalha.
  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  await expect(page.getByRole('link', { name: /Região 1/ })).toContainText('Região')
  expect(erros).toEqual([])
})

test('os jogadores veem só o que o mestre libera', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  for (const [y, nome, revelado] of [
    [0.3, 'Pedravale', true],
    [0.6, 'Cripta secreta', false],
  ] as const) {
    await arrastar(page, [0.4, y], [0.4, y])
    await page.getByLabel('Nome do lugar').fill(nome)
    if (revelado) await page.getByLabel('Revelado para os jogadores').check()
    await page.getByRole('button', { name: 'Guardar' }).click()
  }
  const publicada = () => nuvem.tabela('regioes_dos_jogadores')[0] as { dados: { lugares: { nome: string }[] } } | undefined
  const nomes = () => publicada()?.dados.lugares.map((l) => l.nome)

  await abrirAjustes(page)
  await page.getByLabel('Os jogadores podem ver este mapa').check()
  await expect.poll(nomes).toEqual(['Pedravale'])
  await page.getByLabel('Mostrar o mapa todo').check()
  await expect.poll(nomes).toEqual(['Pedravale', 'Cripta secreta'])
  await page.getByLabel('Os jogadores podem ver este mapa').uncheck()
  await expect.poll(() => nuvem.tabela('regioes_dos_jogadores').length).toBe(0)
  expect(erros).toEqual([])
})

test('o jogador abre a aba Mapas e toca num lugar', async ({ page }) => {
  const erros = vigiarErros(page)
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: OUTRO }], membros: [{ campanha_id: 'c1', usuario: EU }] })
  await page.route(/rest\/v1\/regioes_dos_jogadores/, (rota) =>
    rota.fulfill({
      json: [{ mapa_id: 'r1', campanha_id: 'c1', nome: 'Reino', dados: { regiao: 1, lugares: [{ x: 20, y: 26, tipo: 'vila', nome: 'Pedravale' }] } }],
    }),
  )
  await page.goto('#/c/c1')
  await page.getByRole('navigation', { name: 'Partes da campanha' }).getByRole('link', { name: 'Mapas' }).click()
  // A vila está no meio do mapa; sem a posição, o clique iria no meio só do pedaço à vista.
  await page.getByRole('link', { name: /Reino/ }).click()
  const tela = page.getByRole('img', { name: 'Mapa Reino' })
  const q = (await tela.boundingBox())!
  await tela.click({ position: { x: q.width / 2, y: q.height / 2 } })
  await expect(page.getByRole('region', { name: 'Pedravale' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nova região' })).toHaveCount(0)
  expect(erros).toEqual([])
})

test('no computador, a rodinha dá zoom na região e a ferramenta Mover arrasta', async ({ page }, info) => {
  test.skip(info.project.name !== 'computador', 'é do mouse')
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const caixa = async () => (await tela.boundingBox())!
  const antes = await caixa()
  await page.mouse.move(antes.x + 300, antes.y + 200)
  await page.mouse.wheel(0, -200)
  await expect.poll(async () => (await caixa()).width).toBeGreaterThan(antes.width * 1.3)
  const perto = await caixa()
  await page.mouse.down()
  await page.mouse.move(antes.x + 360, antes.y + 240, { steps: 4 })
  await page.mouse.up()
  const andado = await caixa()
  expect(andado.x - perto.x).toBeCloseTo(60, 0)
  expect(andado.y - perto.y).toBeCloseTo(40, 0)
  await page.mouse.wheel(0, 200)
  await page.mouse.wheel(0, 200)
  await expect.poll(async () => Math.round((await caixa()).x)).toBe(Math.round(antes.x))
})

test('na região, dois dedos dão zoom sem pintar nem abrir lugar, e dois toques aproximam', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const largura = async () => (await tela.boundingBox())!.width
  const antes = await largura()
  // Um dedo encosta e o segundo entra: é pinça.
  await tela.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dedo = (n: number, x: number) => new Touch({ identifier: n, target: el, clientX: r.left + x, clientY: r.top + 100 })
    const enviar = (tipo: string, dedos: Touch[]) => el.dispatchEvent(new TouchEvent(tipo, { touches: dedos, bubbles: true, cancelable: true }))
    const ponteiro = (tipo: string) =>
      el.dispatchEvent(
        new PointerEvent(tipo, {
          pointerId: 1,
          isPrimary: true,
          pointerType: 'touch',
          button: 0,
          clientX: r.left + 100,
          clientY: r.top + 100,
          bubbles: true,
        }),
      )
    // Sem ponteiro de verdade, não há o que capturar.
    el.setPointerCapture = () => {}
    ponteiro('pointerdown')
    enviar('touchstart', [dedo(1, 100), dedo(2, 160)])
    enviar('touchmove', [dedo(1, 70), dedo(2, 190)])
    enviar('touchend', [])
    ponteiro('pointerup')
  })
  await expect.poll(largura).toBeGreaterThan(antes * 1.8)
  await expect(page.getByRole('dialog', { name: 'Novo lugar' })).toBeHidden()
  expect((nuvem.tabela('mapas')[0] as { dados: { lugares: unknown[] } }).dados.lugares).toHaveLength(0)

  await page.getByRole('button', { name: 'Diminuir o zoom' }).click()
  await page.getByRole('button', { name: 'Diminuir o zoom' }).click()
  await expect.poll(largura).toBeCloseTo(antes, 0)
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.dblclick(q.x + 100, q.y + 100)
  await expect.poll(largura).toBeGreaterThan(antes * 2.4)
  await page.mouse.dblclick(q.x + 100, q.y + 100)
  await expect.poll(largura).toBeCloseTo(antes, 0)
  expect(erros).toEqual([])
})

test('apagar risca em cor e corta o rio só por onde passa', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Regiao }).dados

  await page.getByRole('button', { name: 'Rio', exact: true }).click()
  await arrastar(page, [0.1, 0.4], [0.9, 0.4])
  await expect.poll(() => dados().rios.length).toBe(1)

  await page.getByRole('button', { name: 'Apagar', exact: true }).click()
  const tela = page.getByRole('img', { name: 'Mapa Região 1' })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * 0.5, q.y + q.height * 0.3)
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * 0.5, q.y + q.height * 0.5, { steps: 6 })
  await expect(page.locator('.regiao__risco polyline')).toHaveCount(1)
  await page.screenshot({ path: `test-results/apagar-${test.info().project.name}.png` })
  await page.mouse.up()

  await expect.poll(() => dados().rios.length).toBe(2)
  await expect(page.locator('.regiao__risco polyline')).toHaveCount(0)
  expect(erros).toEqual([])
})

test('a Estrada liga dois lugares tocados, no traçado escolhido', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const estradas = () => (nuvem.tabela('mapas')[0] as { dados: { estradas: unknown[][] } }).dados.estradas
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  for (const [x, nome] of [
    [0.25, 'Pedravale'],
    [0.75, 'Portoalto'],
  ] as const) {
    await arrastar(page, [x, 0.5], [x, 0.5])
    await page.getByLabel('Nome do lugar').fill(nome)
    await page.getByRole('button', { name: 'Guardar' }).click()
  }

  const estrada = page.getByRole('button', { name: 'Estrada', exact: true })
  await estrada.click()
  await estrada.click()
  await page.getByRole('button', { name: 'Reta', exact: true }).click()
  await arrastar(page, [0.25, 0.5], [0.25, 0.5])
  await arrastar(page, [0.75, 0.5], [0.75, 0.5])
  await expect.poll(() => estradas().length).toBe(1)
  expect(estradas()[0]).toHaveLength(2)

  await estrada.click()
  await page.getByRole('button', { name: 'Com curvas', exact: true }).click()
  await arrastar(page, [0.25, 0.5], [0.25, 0.5])
  await arrastar(page, [0.75, 0.5], [0.75, 0.5])
  await expect.poll(() => estradas().length).toBe(2)
  expect(estradas()[1]!.length).toBeGreaterThan(2)

  // À mão livre, o risco que começa e termina perto dos lugares gruda neles.
  await estrada.click()
  await page.getByRole('button', { name: 'À mão livre', exact: true }).click()
  await arrastar(page, [0.28, 0.52], [0.72, 0.52])
  await expect.poll(() => estradas().length).toBe(3)
  expect([estradas()[2]![0], estradas()[2]!.at(-1)]).toEqual([estradas()[0]![0], estradas()[0]![1]])
  expect(erros).toEqual([])
})

test('com o quadriculado ligado, o lugar fica no meio do quadrado', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { grade?: boolean; lugares: { x: number; y: number }[] } }).dados

  await page
    .getByLabel('Quadriculado')
    .or(page.getByRole('button', { name: 'Quadriculado' }))
    .click()
  await expect.poll(() => dados().grade).toBe(true)
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await arrastar(page, [0.41, 0.53], [0.41, 0.53])
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  // Quadrados de 2 células: o centro cai sempre num número ímpar.
  await expect.poll(() => dados().lugares.map((l) => [l.x % 2, l.y % 2])).toEqual([[1, 1]])

  // A estrada e o rio riscados também andam pelo meio dos quadrados.
  const tracos = () => dados() as unknown as { estradas: { x: number; y: number }[][]; rios: { x: number; y: number }[][] }
  // O segundo clique na ferramenta abre as opções dela.
  const estrada = page.getByRole('button', { name: 'Estrada', exact: true })
  await estrada.click()
  await estrada.click()
  await page.getByRole('button', { name: 'À mão livre', exact: true }).click()
  await arrastar(page, [0.2, 0.2], [0.7, 0.35])
  await page.getByRole('button', { name: 'Rio', exact: true }).click()
  await arrastar(page, [0.2, 0.7], [0.8, 0.85])
  await expect.poll(() => [tracos().estradas.length, tracos().rios.length]).toEqual([1, 1])
  for (const p of [...tracos().estradas[0]!, ...tracos().rios[0]!]) expect([p.x % 2, p.y % 2]).toEqual([1, 1])
  await page.screenshot({ path: `/tmp/fotos/grade-travada-${test.info().project.name}.png` })
  expect(erros).toEqual([])
})

test('os nomes em três modos: arrumados, números com lista e só os grandes de longe', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { nomes?: string; lugares: unknown[] } }).dados

  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await arrastar(page, [0.4, 0.5], [0.4, 0.5])
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect.poll(() => dados().lugares.length).toBe(1)

  await abrirAjustes(page)
  const lista = page.getByRole('list', { name: 'Lugares do mapa' })
  await expect(lista).toHaveCount(0)
  await page.getByRole('button', { name: 'Números', exact: true }).click()
  await expect.poll(() => dados().nomes).toBe('numeros')
  await lista.getByRole('button', { name: /Pedravale/ }).click()
  await expect(page.getByRole('region', { name: 'Pedravale' })).toBeAttached()
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Ao aproximar', exact: true }).click()
  await expect.poll(() => dados().nomes).toBe('zoom')
  await expect(lista).toHaveCount(0)
  await page.getByRole('button', { name: 'Arrumados', exact: true }).click()
  await expect.poll(() => dados().nomes).toBeUndefined()
  expect(erros).toEqual([])
})

test('aproximar e escolher um lugar não redesenham o mapa de região inteiro', async ({ page }) => {
  // Cada redesenho inteiro cria telas do tamanho do mapa: no celular é a travada no zoom.
  await page.addInitScript(() => {
    const criar = document.createElement.bind(document)
    ;(window as unknown as { telas: number }).telas = 0
    document.createElement = ((nome: string, o?: ElementCreationOptions) => {
      if (nome === 'canvas') (window as unknown as { telas: number }).telas++
      return criar(nome, o)
    }) as typeof document.createElement
  })
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await arrastar(page, [0.4, 0.5], [0.4, 0.5])
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()

  const telas = () => page.evaluate(() => (window as unknown as { telas: number }).telas)
  const imagem = () => page.locator('canvas.regiao__tela').evaluate((c: HTMLCanvasElement) => c.toDataURL('image/jpeg', 0.5))
  await page.waitForTimeout(500)
  const antes = await telas()
  const semMarca = await imagem()
  const mais = page.getByRole('button', { name: 'Aumentar o zoom' })
  await arrastar(page, [0.4, 0.5], [0.4, 0.5])
  await page.waitForTimeout(500)
  expect(await imagem()).not.toBe(semMarca)
  await mais.click()
  await mais.click()
  await page.waitForTimeout(500)
  expect(await telas()).toBe(antes)
})

test('a cidade criada num lugar nasce com o rio da região, e o que muda nela volta', async ({ page }) => {
  // Dois mapas grandes desenhados um depois do outro.
  test.slow()
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  type Linha = { dados: { regiao?: 1; cidade?: 1; rios: { x: number; y: number }[][]; mar?: string; terreno: string } }
  const linha = (qual: 'regiao' | 'cidade') => (nuvem.tabela('mapas') as Linha[]).find((m) => m.dados[qual])!.dados

  await page.getByRole('button', { name: 'Rio', exact: true }).click()
  await arrastar(page, [0.45, 0.2], [0.45, 0.8])
  await expect.poll(() => linha('regiao').rios.length).toBe(1)
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await arrastar(page, [0.5, 0.5], [0.5, 0.5])
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await arrastar(page, [0.5, 0.5], [0.5, 0.5])
  await page.getByRole('button', { name: 'Criar a cidade' }).click()
  await expect(page.getByText('O rio, o mar e as estradas vêm do mapa de região.')).toBeVisible()
  await page.getByRole('button', { name: 'Gerar' }).click()
  await expect.poll(() => linha('cidade')?.rios.length).toBe(1)
  // À esquerda do lugar, como na região.
  expect(linha('cidade').rios[0]!.every((p) => p.x < 500)).toBe(true)

  // O mar posto na cidade aparece na região.
  await expect(page.getByRole('img', { name: 'Mapa Pedravale' })).toBeVisible()
  await abrirAjustes(page)
  await page.getByRole('group', { name: 'Mar' }).getByRole('button', { name: 'Direita' }).click()
  await expect.poll(() => linha('regiao').terreno.includes('a')).toBe(true)
  expect(erros).toEqual([])
})

test('a rosa dos ventos fica no canto da janela, do mesmo tamanho, com qualquer zoom', async ({ page }) => {
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const canto = async () => {
    const r = (await page.locator('.regiao__rosa').boundingBox())!
    const j = (await page.locator('.regiao__quadro').boundingBox())!
    return [j.x + j.width - r.x - r.width, j.y + j.height - r.y - r.height, r.width].map(Math.round)
  }
  await expect(page.locator('.regiao__rosa')).toBeVisible()
  const antes = await canto()
  expect(antes[0]).toBeLessThan(40)
  expect(antes[1]).toBeLessThan(40)
  await page.getByRole('button', { name: 'Aumentar o zoom' }).click()
  await page.getByRole('button', { name: 'Aumentar o zoom' }).click()
  await page.locator('.regiao__quadro').evaluate((q) => q.scrollTo(150, 200))
  await expect.poll(canto).toEqual(antes)
})
