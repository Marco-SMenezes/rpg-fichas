import { useState } from 'react'
import { alterarCampanha, type MinhaCampanha } from '../../../nuvem/campanhas'
import { regrasDeCampanha } from '../../../regras/sistemas'

/** As opções de regra que o sistema da campanha oferece: nascem desligadas e o mestre liga e desliga quando quiser. */
export function OpcoesDeRegra({ c, aoMudar }: { c: MinhaCampanha; aoMudar: (c: MinhaCampanha) => void }) {
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  async function mudar(chave: string, ligada: boolean) {
    setOcupado(true)
    setErro('')
    const opcoes = { ...c.opcoes, [chave]: ligada }
    try {
      await alterarCampanha(c.id, { opcoes })
      aoMudar({ ...c, opcoes })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar a opção.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <>
      {regrasDeCampanha(c.sistema).opcoes.map((o) => (
        <label key={o.chave} className="opcao">
          <input type="checkbox" checked={c.opcoes[o.chave] === true} disabled={ocupado} onChange={(e) => void mudar(o.chave, e.target.checked)} />
          <span className="opcao__texto">
            <span className="opcao__titulo">{o.rotulo}</span>
            <span className="opcao__detalhe">{o.ajuda}</span>
          </span>
        </label>
      ))}
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
    </>
  )
}
