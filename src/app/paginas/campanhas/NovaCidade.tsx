/** A janela de criar uma cidade: gerar ao acaso ou começar do zero. */
import { useState } from 'react'
import {
  DA_CIDADE_NOVA,
  LADOS_DO_MAR,
  TAMANHOS_DE_CIDADE,
  VISOES,
  VISTAS,
  cidadeVazia,
  gerarCidade,
  quantidadesDe,
  type Cidade,
  type Quantidades,
  type LadoDoMar,
  type TamanhoDeCidade,
  type VisaoDaCidade,
} from '../../../mapas/cidade'
import type { Entorno } from '../../../mapas/ligacao'
import { Dialogo } from '../../componentes/Dialogo'

export const sortear = () => Math.floor(Math.random() * 1_000_000) + 1

interface Props {
  aberto: boolean
  tamanhoInicial?: TamanhoDeCidade
  visaoInicial?: VisaoDaCidade
  deCimaInicial?: boolean
  /** Criada a partir de um lugar da região: o rio, o mar e as estradas vêm de lá. */
  da?: Entorno
  aoFechar: () => void
  aoCriar: (cidade: Cidade) => void
}

export function NovaCidade({ aberto, tamanhoInicial = 'vila', visaoInicial = 'pintado', deCimaInicial = false, da, aoFechar, aoCriar }: Props) {
  const [tamanho, setTamanho] = useState<TamanhoDeCidade>(tamanhoInicial)
  const [visao, setVisao] = useState<VisaoDaCidade>(visaoInicial)
  const [deCima, setDeCima] = useState(deCimaInicial)
  const [muralha, setMuralha] = useState(false)
  const [rio, setRio] = useState(true)
  const [mar, setMar] = useState<LadoDoMar | ''>('')
  // Só o que o mestre mexeu; o resto acompanha o tamanho e a muralha.
  const [pedidas, setPedidas] = useState<Partial<Quantidades>>({})
  const quantas = { ...quantidadesDe(tamanho, muralha), ...pedidas }
  const costa = mar || undefined
  return (
    <Dialogo
      aberto={aberto}
      titulo="Nova cidade"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={() => aoCriar({ ...cidadeVazia(visao), ...(deCima && { deCima }), ...(da ? { ligada: true, rios: da.rios, ruas: da.estradas, mar: da.mar } : { mar: costa }) })}>
            Começar do zero
          </button>
          <button type="button" className="botao botao--primario" onClick={() => aoCriar(gerarCidade({ tamanho, muralha, rio, mar: costa, visao, deCima, da, ...(Object.keys(pedidas).length && { quantas: pedidas }) }, sortear()))}>
            Gerar
          </button>
        </>
      }
    >
      <div className="regiao__campos">
        <label>
          Tamanho
          <select
            value={tamanho}
            onChange={(e) => {
              setTamanho(e.target.value as TamanhoDeCidade)
              setPedidas({})
            }}
          >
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
        <label>
          Vista
          <select value={deCima ? 'cima' : 'frente'} onChange={(e) => setDeCima(e.target.value === 'cima')}>
            {VISTAS.map((v) => (
              <option key={v.tipo} value={v.tipo}>
                {v.nome}
              </option>
            ))}
          </select>
        </label>
        {!da && (
        <label>
          Mar
          <select value={mar} onChange={(e) => setMar(e.target.value as LadoDoMar | '')}>
            <option value="">Sem mar</option>
            {LADOS_DO_MAR.map((l) => (
              <option key={l.tipo} value={l.tipo}>
                {l.nome}
              </option>
            ))}
          </select>
        </label>
        )}
        <label className="mapa__marca">
          <input type="checkbox" checked={muralha} onChange={(e) => setMuralha(e.target.checked)} />
          Com muralha
        </label>
        {da ? (
          <p>O rio, o mar e as estradas vêm do mapa de região.</p>
        ) : (
        <label className="mapa__marca">
          <input type="checkbox" checked={rio} onChange={(e) => setRio(e.target.checked)} />
          Com rio
        </label>
        )}
        <fieldset className="cidade__quantas">
          <legend>O que vai ter</legend>
          {DA_CIDADE_NOVA.map(({ tipo, nome, max }) => {
            const mudar = (n: number) => setPedidas((p) => ({ ...p, [tipo]: Math.max(0, Math.min(max, n)) }))
            return (
              <div key={tipo} role="group" aria-label={nome}>
                <span>{nome}</span>
                <span className="contador">
                  <button type="button" aria-label={`Menos ${nome.toLowerCase()}`} disabled={quantas[tipo] <= 0} onClick={() => mudar(quantas[tipo] - 1)}>
                    −
                  </button>
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={`Quantidade de ${nome.toLowerCase()}`}
                    value={quantas[tipo]}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => mudar(Number(e.target.value.replace(/\D/g, '')))}
                  />
                  <button type="button" aria-label={`Mais ${nome.toLowerCase()}`} disabled={quantas[tipo] >= max} onClick={() => mudar(quantas[tipo] + 1)}>
                    +
                  </button>
                </span>
              </div>
            )
          })}
        </fieldset>
      </div>
    </Dialogo>
  )
}
