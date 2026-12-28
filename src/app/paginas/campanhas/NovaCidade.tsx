/** A janela de criar uma cidade: gerar ao acaso ou começar do zero. */
import { useState } from 'react'
import { TAMANHOS_DE_CIDADE, VISOES, cidadeVazia, gerarCidade, type Cidade, type TamanhoDeCidade, type VisaoDaCidade } from '../../../mapas/cidade'
import { Dialogo } from '../../componentes/Dialogo'

export const sortear = () => Math.floor(Math.random() * 1_000_000) + 1

interface Props {
  aberto: boolean
  tamanhoInicial?: TamanhoDeCidade
  visaoInicial?: VisaoDaCidade
  aoFechar: () => void
  aoCriar: (cidade: Cidade) => void
}

export function NovaCidade({ aberto, tamanhoInicial = 'vila', visaoInicial = 'pintado', aoFechar, aoCriar }: Props) {
  const [tamanho, setTamanho] = useState<TamanhoDeCidade>(tamanhoInicial)
  const [visao, setVisao] = useState<VisaoDaCidade>(visaoInicial)
  const [muralha, setMuralha] = useState(false)
  const [rio, setRio] = useState(true)
  return (
    <Dialogo
      aberto={aberto}
      titulo="Nova cidade"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={() => aoCriar(cidadeVazia(visao))}>
            Começar do zero
          </button>
          <button type="button" className="botao botao--primario" onClick={() => aoCriar(gerarCidade({ tamanho, muralha, rio, visao }, sortear()))}>
            Gerar
          </button>
        </>
      }
    >
      <div className="regiao__campos">
        <label>
          Tamanho
          <select value={tamanho} onChange={(e) => setTamanho(e.target.value as TamanhoDeCidade)}>
            {TAMANHOS_DE_CIDADE.map((t) => (
              <option key={t.tipo} value={t.tipo}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Visual
          <select value={visao} onChange={(e) => setVisao(e.target.value as VisaoDaCidade)}>
            {VISOES.map((v) => (
              <option key={v.tipo} value={v.tipo}>
                {v.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="mapa__marca">
          <input type="checkbox" checked={muralha} onChange={(e) => setMuralha(e.target.checked)} />
          Com muralha
        </label>
        <label className="mapa__marca">
          <input type="checkbox" checked={rio} onChange={(e) => setRio(e.target.checked)} />
          Com rio
        </label>
      </div>
    </Dialogo>
  )
}
