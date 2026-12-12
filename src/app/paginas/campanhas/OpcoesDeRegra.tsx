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

  const opcoes = regrasDeCampanha(c.sistema).opcoes
  const ligada = (o: (typeof opcoes)[number]) => c.opcoes[o.chave] ?? o.padrao ?? false
  // Em um grupo, a última opção ligada não pode ser desligada: a campanha precisa aceitar alguma edição.
  const ultimaDoGrupo = (o: (typeof opcoes)[number]) =>
    !!o.grupoComUma && ligada(o) && opcoes.filter((x) => x.grupoComUma === o.grupoComUma && ligada(x)).length === 1

  return (
    <>
      {opcoes.map((o) => (
        <label key={o.chave} className="opcao">
          <input type="checkbox" checked={ligada(o)} disabled={ocupado || ultimaDoGrupo(o)} onChange={(e) => void mudar(o.chave, e.target.checked)} />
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
