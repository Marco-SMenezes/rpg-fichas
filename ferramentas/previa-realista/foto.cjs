// Com o vite no ar: node ferramentas/previa-realista/foto.cjs <pasta> [semente]
// As texturas (tex/, fora do git) são as de 1k da Poly Haven; os nomes estão em desenho.ts.
const { chromium } = require('playwright')
const fs = require('fs')

;(async () => {
  const [pasta, semente = '12', visao = 'cima'] = process.argv.slice(2)
  fs.mkdirSync(pasta, { recursive: true })
  const navegador = await chromium.launch()
  const pagina = await navegador.newPage()
  pagina.on('pageerror', (e) => console.log(String(e)))
  await pagina.goto('http://localhost:5199/rpg-fichas/')
  const saida = await pagina.evaluate(async ([semente, visao]) => {
    const m = await import('/rpg-fichas/ferramentas/previa-realista/desenho.ts')
    const { atual, novo, ms } = await m.previa(semente, undefined, visao)
    const recorte = (origem, x, y, l, a, largura) => {
      const c = document.createElement('canvas')
      c.width = largura
      c.height = Math.round((largura * a) / l)
      const k = origem.width / 1000
      const g = c.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.drawImage(origem, x * k, y * k, l * k, a * k, 0, 0, c.width, c.height)
      return c
    }
    const lado = (x, y, l, a) => {
      const c = document.createElement('canvas')
      const [e, d] = [recorte(atual, x, y, l, a, 800), recorte(novo, x, y, l, a, 800)]
      c.width = 1620
      c.height = e.height + 70
      const g = c.getContext('2d')
      g.fillStyle = '#14120f'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(e, 0, 70)
      g.drawImage(d, 820, 70)
      g.fillStyle = '#f3ecdc'
      g.font = '600 34px sans-serif'
      g.textAlign = 'center'
      g.fillText('Como está', 400, 47)
      g.fillText('Teste no estilo da imagem', 1220, 47)
      return c
    }
    return {
      ms,
      fotos: {
        'novo-inteiro.jpg': novo.toDataURL('image/jpeg', 0.9),
        'novo-perto.jpg': recorte(novo, 290, 420, 420, 520, 1260).toDataURL('image/jpeg', 0.92),
        'lado-a-lado.jpg': lado(190, 300, 620, 760).toDataURL('image/jpeg', 0.92),
      },
    }
  }, [Number(semente), visao])
  console.log('ms', saida.ms)
  for (const [n, d] of Object.entries(saida.fotos)) fs.writeFileSync(`${pasta}/${n}`, Buffer.from(d.split(',')[1], 'base64'))
  await navegador.close()
})()
