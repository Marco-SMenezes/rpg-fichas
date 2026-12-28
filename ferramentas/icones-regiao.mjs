// Ícones do menu do mapa de região, recortados do próprio desenho (um por estilo).
// Rodar com o `npx vite --port 5199` ligado: node ferramentas/icones-regiao.mjs
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const navegador = await chromium.launch()
const pagina = await navegador.newPage()
await pagina.goto('http://localhost:5199/rpg-fichas/')
const imagens = await pagina.evaluate(async () => {
  const { desenharRegiao } = await import('/rpg-fichas/src/mapas/desenhoRegiao.ts')
  const { COLUNAS, LINHAS, POR_CIMA, TERRENOS, ESTILOS_DE_REGIAO } = await import('/rpg-fichas/src/mapas/regiao.ts')
  const tela = document.createElement('canvas')
  const recorte = document.createElement('canvas')
  recorte.width = recorte.height = 84
  const saida = {}
  for (const { tipo: estilo } of ESTILOS_DE_REGIAO) {
    const desenhar = (nome, letra, extra = {}) => {
      const r = { regiao: 1, estilo, terreno: letra.repeat(COLUNAS * LINHAS), rios: [], estradas: [], lugares: [], ...extra }
      desenharRegiao(tela, r)
      const lado = (tela.width / COLUNAS) * 6
      // Longe da beira, da rosa dos ventos e dos letreiros.
      const [x, y] = [tela.width / 2 - lado / 2, tela.height / 2 - lado / 2]
      recorte.getContext('2d').drawImage(tela, x, y, lado, lado, 0, 0, 84, 84)
      saida[`${estilo}-${nome}`] = recorte.toDataURL('image/webp', 0.9)
    }
    for (const t of TERRENOS) desenhar(t.letra, t.letra)
    for (const p of POR_CIMA) if (p.bit) desenhar(p.tipo, 'c', { porCima: String.fromCharCode(48 + p.bit).repeat(COLUNAS * LINHAS) })
    const curva = [
      { x: 17, y: 22 },
      { x: 21, y: 25 },
      { x: 19, y: 27 },
      { x: 23, y: 30 },
    ]
    desenhar('rios', 'c', { rios: [curva] })
    desenhar('estradas', 'c', { estradas: [curva] })
  }
  return saida
})
for (const [nome, dados] of Object.entries(imagens)) writeFileSync(`public/mapas/regiao/icones/${nome}.webp`, Buffer.from(dados.split(',')[1], 'base64'))
await navegador.close()
