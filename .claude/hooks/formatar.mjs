#!/usr/bin/env node
// Hook PostToolUse (Edit, Write, MultiEdit): formata o arquivo que acabou de ser editado com o Prettier do projeto.
// As regras estão em .prettierrc.json; os arquivos que já estavam fora do padrão estão em .prettierignore e são pulados
// em silêncio (assim o hook nunca reformata Combate.tsx, Vitais.tsx, os dados do jogo etc.). Nunca falha a ferramenta.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'

const EXTENSOES = new Set(['.ts', '.tsx', '.css'])

let entrada
try {
  entrada = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

const arquivo = entrada?.tool_input?.file_path
if (typeof arquivo !== 'string' || !EXTENSOES.has(extname(arquivo))) process.exit(0)

const raiz = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd())
const caminho = resolve(arquivo)
// Só arquivos do próprio projeto, fora de node_modules e dist.
if (!caminho.startsWith(raiz + sep) || /[\\/](node_modules|dist)[\\/]/.test(caminho) || !existsSync(caminho)) process.exit(0)

const prettier = resolve(raiz, 'node_modules', '.bin', 'prettier')
if (!existsSync(prettier)) process.exit(0)

try {
  execFileSync(prettier, ['--write', '--log-level', 'silent', caminho], { cwd: raiz, stdio: 'ignore', timeout: 20000 })
} catch {
  // Erro de sintaxe no meio de uma edição, por exemplo: deixa para a próxima edição.
}
process.exit(0)
