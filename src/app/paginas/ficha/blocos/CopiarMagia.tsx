import { useState } from 'react'
import { LIBERAR_COPIA } from '../../../../regras/dnd5e/campanha'
import { filtrarPorLivros } from '../../../../regras/dnd5e/livros'
import { magiasDisponiveis } from '../../../../regras/dnd5e/motor/magias'
import { copiarParaGrimorio, custoDaCopia, motivoParaCopiar } from '../../../../regras/dnd5e/motor/travas'
import { temLiberacao } from '../../../../regras/liberacoes'
import type { Personagem } from '../../../../regras/dnd5e/tipos'
import { Dialogo } from '../../../componentes/Dialogo'
import { useLivrosDaFicha } from '../../../livros'
import { useRegrasDaCampanha } from '../useRegrasDaCampanha'

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Copiar uma magia para o grimório do mago (LdJ p. 114): só com cópia liberada pelo mestre, pagando ouro e tempo. */
export function CopiarMagia({ p, atualizar }: { p: Personagem; atualizar: (novo: Personagem) => void }) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const ativos = useLivrosDaFicha(p, useRegrasDaCampanha(p.id, false).opcoes)
  const liberadas = p.liberacoes?.[LIBERAR_COPIA] ?? 0
  const tem = new Set(p.magias.map((x) => x.id))
  const termo = semAcento(busca.trim())
  const lista = aberto ? filtrarPorLivros(magiasDisponiveis(p), ativos).filter((m) => m.nivel > 0 && !tem.has(m.id) && (!termo || semAcento(m.nome).includes(termo))) : []
  const custo = escolhida ? custoDaCopia(p, escolhida) : null
  const motivo = escolhida ? motivoParaCopiar(p, escolhida) : 'Escolha a magia que vai copiar.'

  const fechar = () => {
    setAberto(false)
    setEscolhida(null)
    setBusca('')
  }

  return (
    <>
      {temLiberacao(p, LIBERAR_COPIA) && (
        <button type="button" className="botao so-edicao" onClick={() => setAberto(true)}>
          Copiar para o grimório
        </button>
      )}
      <Dialogo
        aberto={aberto}
        titulo="Copiar para o grimório"
        aoFechar={fechar}
        rodape={
          <>
            {/* O custo e o motivo ficam junto do botão: a lista é longa e no celular o resto rola para fora. */}
            <div role="status" style={{ flexBasis: '100%' }}>
              {custo && (
                <p className="numeros">
                  Custa {custo.po} po e leva {custo.horas} h.
                </p>
              )}
              {motivo && <p className="campo__ajuda">{motivo}</p>}
            </div>
            <button
              type="button"
              className="botao botao--primario"
              disabled={motivo !== null}
              onClick={() => {
                atualizar(copiarParaGrimorio(p, escolhida!))
                fechar()
              }}
            >
              Copiar
            </button>
          </>
        }
      >
        <p className="suave numeros">
          Seu ouro: {p.moedas.po} po · Cópias liberadas: {liberadas}
        </p>
        <label className="campo">
          <span className="rotulo">Buscar</span>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <div className="lista-opcoes">
          {lista.map((m) => (
            <label key={m.id} className="opcao">
              <input type="radio" name="copiar-magia" checked={escolhida === m.id} onChange={() => setEscolhida(m.id)} />
              <span className="opcao__texto">
                <span className="opcao__titulo">
                  {m.nome} <span className="suave">{m.nivel}º</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </Dialogo>
    </>
  )
}
