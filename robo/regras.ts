/** Regras que nunca podem falhar, conferidas em toda tela que o robô abre. */
import type { Page } from '@playwright/test'
import { anotar } from './apoio'

export interface Onde {
  tela: string
  aparelho: string
  passos?: string
}

export async function conferir(page: Page, onde: Onde, erros: string[] = []) {
  for (const e of erros.splice(0)) await anotar(page, { regra: 'erro-de-programa', ...onde, detalhe: e })
  const achados = await page.evaluate(() => {
    const achados: { regra: string; detalhe: string }[] = []
    const por = (regra: string, detalhe: string) => achados.push({ regra, detalhe: detalhe.replace(/\s+/g, ' ').slice(0, 200) })
    const visivel = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.width > 1 && r.height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    }
    const nomeDe = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].join('.') : ''} "${(el.textContent ?? '').trim().slice(0, 60)}"`
    const texto = document.body.innerText
    if (texto.includes('Algo deu errado nesta tela')) por('tela-quebrada', texto.slice(0, 200))
    for (const m of texto.matchAll(/\bundefined\b|\bNaN\b|\[object \w+\]|(?<![\p{L}])null(?![\p{L}])/gu))
      por('texto-estragado', texto.slice(Math.max(0, m.index - 60), m.index + 40))
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder]'))
      for (const at of ['aria-label', 'title', 'placeholder']) {
        const v = el.getAttribute(at)
        if (v && /\bundefined\b|\bNaN\b|\[object /.test(v)) por('texto-estragado', `${at}="${v}"`)
      }

    // Nada pode sair da largura da tela (a não ser dentro de uma área que rola de lado).
    const largura = document.documentElement.clientWidth
    const contido = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true
      return false
    }
    if (document.documentElement.scrollWidth > largura + 1) {
      const culpados = [...document.body.querySelectorAll('*')].filter(
        (el) => visivel(el) && el.getBoundingClientRect().right > largura + 1 && !contido(el),
      )
      por(
        'passa-da-tela',
        culpados.length ? nomeDe(culpados[0]!) : `a página rola de lado (${document.documentElement.scrollWidth}px em ${largura}px)`,
      )
    }

    for (const el of document.body.querySelectorAll('*')) {
      if (!visivel(el) || !(el instanceof HTMLElement) || el.clientWidth <= 1) continue
      const temTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      if (!temTexto || el.matches('textarea, input, select, option')) continue
      const s = getComputedStyle(el)
      const cortaLado = /hidden|clip/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 2
      const cortaAlto = /hidden|clip/.test(s.overflowY) && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 4
      const estoura = el.matches('button, .botao, .etiqueta') && s.overflowX === 'visible' && el.scrollWidth > el.clientWidth + 3
      if (cortaLado || cortaAlto || estoura)
        por(s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' ? 'texto-com-reticencias' : 'texto-cortado', nomeDe(el))
    }

    for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button]')) {
      if (!visivel(el)) continue
      const i = el as HTMLInputElement
      const nome =
        el.getAttribute('aria-label') ||
        (el.getAttribute('aria-labelledby') && 'sim') ||
        el.getAttribute('title') ||
        el.textContent?.trim() ||
        i.labels?.[0]?.textContent?.trim() ||
        i.placeholder ||
        el.querySelector('img[alt]:not([alt=""]), svg[aria-label]')
      if (!nome) por('controle-sem-nome', el.outerHTML.slice(0, 160))
    }

    const ids = new Map<string, number>()
    for (const el of document.querySelectorAll('[id]')) ids.set(el.id, (ids.get(el.id) ?? 0) + 1)
    for (const [id, n] of ids) if (n > 1) por('id-repetido', `${id} aparece ${n} vezes`)

    for (const img of document.images) if (visivel(img) && img.complete && !img.naturalWidth) por('imagem-quebrada', img.alt || img.src.slice(0, 80))

    // Habilidade, traço ou ação com o mesmo nome duas vezes na mesma lista.
    for (const lista of document.querySelectorAll('ul, ol, dl')) {
      const nomes = [...lista.children]
        .filter(visivel)
        .map((li) => li.querySelector('h3, h4, dt')?.textContent?.trim() ?? '')
        .filter(Boolean)
      for (const n of new Set(nomes.filter((n, i) => nomes.indexOf(n) !== i))) por('nome-repetido', `"${n}" em ${lista.className || lista.tagName}`)
    }

    const d = [...document.querySelectorAll('dialog[open]')].at(-1)
    if (d) {
      const r = d.getBoundingClientRect()
      const rola = [d, ...d.querySelectorAll('*')].some((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight)
      if ((r.bottom > innerHeight + 2 || r.top < -2) && !rola) por('janela-fora-da-tela', nomeDe(d))
    }
    return achados
  })
  for (const a of achados) await anotar(page, { ...a, ...onde })
}
