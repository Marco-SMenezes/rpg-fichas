import { useState } from 'react'
import type { MembroDaMesa } from '../../../nuvem/campanhas'
import { enviarLiberacaoDoMestre, type RecadoDeNivel } from '../../../nuvem/nivel'
import type { LiberacaoDoMestre } from '../../../regras/sistemas'

/** Os botões de liberação do mestre para um jogador da mesa. Cada toque vale uma liberação a mais. */
export function AcoesDeLiberacao({
  membro,
  campanhaId,
  liberacoes,
  pendentes,
  avisarEspera,
  aoMudar,
}: {
  membro: MembroDaMesa
  campanhaId: string
  liberacoes: LiberacaoDoMestre[]
  pendentes: RecadoDeNivel[]
  avisarEspera: boolean
  /** Depois de enviar: quem chama relê os recados pendentes. */
  aoMudar: () => void | Promise<void>
}) {
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const nome = membro.apelido || membro.personagem_nome || 'jogador'
  const aguardando = pendentes.some((p) => p.usuario === membro.usuario && p.personagem_id === membro.personagem_id)

  if (liberacoes.length === 0) return null

  async function liberar(chave: string) {
    setOcupado(true)
    setAviso('')
    try {
      await enviarLiberacaoDoMestre(campanhaId, membro.usuario, membro.personagem_id!, chave)
      await aoMudar()
    } catch {
      setAviso('Não foi possível enviar a liberação.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="mesa__nivel">
      {avisarEspera && aguardando && <p className="suave mesa__nivel-dados">aguardando o aparelho de {nome}</p>}
      <div className="mesa__nivel-form">
        {liberacoes.map((x) => (
          <button
            key={x.chave}
            type="button"
            className="botao botao--fantasma"
            disabled={ocupado}
            aria-label={`${x.rotulo} de ${nome}`}
            onClick={() => void liberar(x.chave)}
          >
            {x.rotulo}
          </button>
        ))}
      </div>
      {aviso && (
        <p className="aviso" role="alert">
          {aviso}
        </p>
      )}
    </div>
  )
}
