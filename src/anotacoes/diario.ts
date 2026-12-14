/** Modelo de diário de sessão: o texto já vem com data, número, presentes e as partes a preencher. */

export function dataBr(d: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0')
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Próximo número de sessão: um a mais que o maior "Sessão N" já existente nos títulos. */
export function proximaSessao(titulos: string[]): number {
  let maior = 0
  for (const t of titulos) {
    const m = /^sess[aã]o\s+(\d+)/i.exec(t.trim())
    if (m) maior = Math.max(maior, Number(m[1]))
  }
  return maior + 1
}

export function modeloDeSessao({ numero, data, presentes }: { numero: number; data: string; presentes: string[] }): {
  titulo: string
  texto: string
} {
  const quem = presentes.length ? presentes.map((n) => `@${n.trim()}`).join(', ') : ''
  return {
    titulo: `Sessão ${numero} - ${data}`,
    texto: [
      `**Sessão:** ${numero}`,
      `**Data:** ${data}`,
      `**Presentes:** ${quem}`,
      '',
      '## Resumo',
      '',
      '## O que aconteceu',
      '- ',
      '',
      '## Pendências',
      '- [ ] ',
      '',
    ].join('\n'),
  }
}
