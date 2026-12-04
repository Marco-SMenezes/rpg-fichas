#!/usr/bin/env node
// Hook SessionStart: ao abrir (ou retomar) uma sessão, imprime um quadro curto para o Claude já nascer orientado:
// branch, últimos commits e o que está sem commit. O estado do projeto (status, pendências, decisões) vive no
// segundo cérebro (Drive: SegundoCerebro/Projetos/site-fichas), não no repositório público.
// A saída vai para o contexto, então fica enxuta de propósito (uns 15 linhas).
import { execFileSync } from 'node:child_process'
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

linhas.push('', 'Estado e decisões do projeto: leia Projetos/site-fichas/contexto.md no Drive (SegundoCerebro). Ao fim do trabalho, peça para atualizar o contexto.md.')
linhas.push('', 'Arquivos grandes (magias.ts, frases.json, monstros/srd, paginas.css, Combate.tsx): use Grep ou leia por trecho.')

process.stdout.write(linhas.join('\n') + '\n')
