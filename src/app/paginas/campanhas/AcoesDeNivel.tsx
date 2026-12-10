import { useRef, useState } from 'react'
import type { MembroDaMesa } from '../../../nuvem/campanhas'
import { enviarLiberacao, enviarXp, type RecadoDeNivel } from '../../../nuvem/nivel'

const XP_MAXIMO = 1_000_000

/** Dar XP e liberar a subida de nível de um jogador da mesa (só o mestre, em campanha com XP automático). */
export function AcoesDeNivel({
  membro,
  campanhaId,
  pendentes,
  aoMudar,
}: {
  membro: MembroDaMesa
  campanhaId: string
  pendentes: RecadoDeNivel[]
  /** Depois de enviar: quem chama relê os recados pendentes. */
  aoMudar: () => void | Promise<void>
}) {
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const nome = membro.apelido || membro.personagem_nome || 'jogador'
  const idAviso = `aviso-xp-${membro.usuario}`
  const doMembro = pendentes.filter((p) => p.usuario === membro.usuario && p.personagem_id === membro.personagem_id)
  const aguardando = doMembro.length > 0
  // Já liberada (na ficha ou num recado ainda não aplicado): outro toque só criaria um recado repetido.
  const jaLiberada = membro.subida_liberada === true || doMembro.some((p) => p.liberar === true)

  async function enviar(tarefa: () => Promise<void>, falha: string) {
    setOcupado(true)
    setAviso('')
    try {
      await tarefa()
    } catch {
      setAviso(falha)
      setOcupado(false)
      return
    }
    setOcupado(false)
    try {
      await aoMudar()
    } catch {
      // O recado já foi enviado; só a lista de pendentes não atualizou.
    }
  }

  function darXp() {
    const valor = texto.trim()
    const n = Number(valor)
    if (!/^\d+$/.test(valor) || n < 1 || n > XP_MAXIMO) {
      setAviso('Digite um número inteiro de 1 a 1.000.000.')
      campo.current?.focus()
      return
    }
    void enviar(async () => {
      await enviarXp(campanhaId, membro.usuario, membro.personagem_id!, n)
      setTexto('')
    }, 'Não foi possível enviar o XP.')
  }

  return (
    <div className="mesa__nivel">
      <p className="suave mesa__nivel-dados">
        {[membro.nivel != null && `Nível ${membro.nivel}`, membro.xp != null && `${membro.xp.toLocaleString('pt-BR')} XP`]
          .filter(Boolean)
          .join(' · ')}
        {aguardando && <span> · aguardando o aparelho de {nome}</span>}
      </p>
      <div className="mesa__nivel-form">
        <label className="mesa__nivel-campo">
          <span className="sr-only">XP para {nome}</span>
          <input
            ref={campo}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="XP"
            value={texto}
            disabled={ocupado}
            aria-invalid={aviso.startsWith('Digite') || undefined}
            aria-describedby={aviso ? idAviso : undefined}
            onChange={(e) => {
              setTexto(e.target.value)
              setAviso('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') darXp()
            }}
          />
        </label>
        <button type="button" className="botao" disabled={ocupado} aria-label={`Dar XP a ${nome}`} onClick={darXp}>
          Dar XP
        </button>
        <button
          type="button"
          className="botao botao--fantasma"
          disabled={ocupado || jaLiberada}
          aria-label={`Liberar subida de ${nome}`}
          title={jaLiberada ? 'A subida já está liberada.' : undefined}
          onClick={() => void enviar(() => enviarLiberacao(campanhaId, membro.usuario, membro.personagem_id!), 'Não foi possível liberar a subida.')}
        >
          {jaLiberada ? 'Subida liberada' : 'Liberar subida'}
        </button>
      </div>
      {ocupado && (
        <p className="suave" role="status">
          Enviando…
        </p>
      )}
      {aviso && (
        <p id={idAviso} className="aviso" role="alert">
          {aviso}
        </p>
      )}
    </div>
  )
}
