#!/usr/bin/env node
// Hook SessionStart: ao abrir (ou retomar) uma sessão, imprime um quadro curto para o Claude já nascer orientado:
// branch, últimos commits, o que está sem commit e o começo de docs/passagem.md (escrito pela skill /passagem).
// A saída vai para o contexto, então fica enxuta de propósito (uns 25 linhas).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const raiz = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd())
const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\s+$/, '')
  } catch {
    return ''
  }
}

const linhas = ['## Orientação do Tomo (hook SessionStart)']
linhas.push(`Branch: ${git('branch', '--show-current') || '(destacada)'}`)

const commits = git('log', '--oneline', '-5')
if (commits) linhas.push('Últimos commits:', ...commits.split('\n').map((l) => `  ${l}`))

const mudancas = git('status', '--short').split('\n').filter(Boolean)
linhas.push(mudancas.length ? `Sem commit (${mudancas.length}):` : 'Árvore limpa (nada sem commit).')
linhas.push(...mudancas.slice(0, 8).map((l) => `  ${l}`))
if (mudancas.length > 8) linhas.push(`  … e mais ${mudancas.length - 8}`)

const passagem = resolve(raiz, 'docs/passagem.md')
if (existsSync(passagem)) {
  const texto = readFileSync(passagem, 'utf8').split('\n').slice(0, 30).join('\n').trim()
  linhas.push('', '### docs/passagem.md (começo)', texto)
} else {
  linhas.push('', 'Ainda não há docs/passagem.md. Ao fim do trabalho, o usuário pode pedir /passagem para criar.')
}
linhas.push('', 'Arquivos grandes (magias.ts, frases.json, monstros/srd, paginas.css, Combate.tsx): use Grep ou leia por trecho.')

process.stdout.write(linhas.join('\n') + '\n')
