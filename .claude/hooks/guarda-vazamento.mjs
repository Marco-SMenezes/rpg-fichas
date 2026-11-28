#!/usr/bin/env node
// Hook PreToolUse (Bash): antes de um `git commit`, confere o que vai entrar e recusa se achar algo que não pode ir
// para um repositório público: chave secreta do Supabase, e-mail em migração, PDF, arquivo .env ou chave privada.
// Olha o que mudou em relação ao último commit (inclusive o que o próprio comando ainda vai adicionar com `git add`).
// Sai com código 2 para bloquear, e a mensagem vai para o Claude, que corrige.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

let entrada
try {
  entrada = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

const comando = entrada?.tool_input?.command
if (entrada?.tool_name !== 'Bash' || typeof comando !== 'string' || !/\bgit\s+(?:-\S+\s+)*commit\b/.test(comando)) process.exit(0)

const raiz = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd())
const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return ''
  }
}

// Padrões de valor, não de palavra: escrever "service_role" num texto não é vazamento; uma chave de verdade é.
const CHAVE_SECRETA = /sb_secret_[A-Za-z0-9_-]{16,}/
const JWT = /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/
const NOME_PROIBIDO = [
  [/\.pdf$/i, 'PDF (o repositório é público e não leva livros)'],
  [/\.(pem|key|p12|pfx)$/i, 'chave privada ou certificado'],
  [/^\.env(\..+)?$/, 'arquivo .env (segredos)'],
]

const problemas = []
const sujeitos = git('diff', 'HEAD', '--name-only').split('\n').filter(Boolean)
const novos = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)

for (const arquivo of [...new Set([...sujeitos, ...novos])]) {
  const nome = basename(arquivo)
  if (nome === '.env.example') continue
  for (const [padrao, motivo] of NOME_PROIBIDO) if (padrao.test(nome)) problemas.push(`${arquivo}: ${motivo}`)

  // Só as linhas que estão entrando; um arquivo novo conta inteiro.
  let adicionadas
  if (novos.includes(arquivo)) {
    try {
      adicionadas = readFileSync(resolve(raiz, arquivo), 'utf8').split('\n')
    } catch {
      continue
    }
    if (adicionadas.join('\n').length > 2_000_000) continue
  } else {
    adicionadas = git('diff', 'HEAD', '-U0', '--', arquivo)
      .split('\n')
      .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
      .map((l) => l.slice(1))
  }
  for (const linha of adicionadas) {
    if (CHAVE_SECRETA.test(linha)) problemas.push(`${arquivo}: parece uma chave secreta do Supabase (sb_secret_…)`)
    else if (JWT.test(linha)) problemas.push(`${arquivo}: parece um token JWT (chaves service_role são JWT)`)
    else if (arquivo.startsWith('supabase/') && EMAIL.test(linha)) problemas.push(`${arquivo}: e-mail numa migração ou teste do banco (repositório público)`)
  }
}

if (problemas.length === 0) process.exit(0)
const unicos = [...new Set(problemas)]
process.stderr.write(
  `Commit bloqueado: o repositório é público e isto não pode entrar.\n${unicos.map((p) => `  - ${p}`).join('\n')}\n` +
    'Tire isso do commit (ou use a chave publicável) e tente de novo.\n',
)
process.exit(2)
