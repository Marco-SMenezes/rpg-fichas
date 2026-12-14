import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorDeTexto, type ImagemNova } from '../../../anotacoes/EditorDeTexto'
import { ETIQUETAS, type EtiquetaId } from '../../../anotacoes/etiquetas'
import type { Alvos } from '../../../anotacoes/formatacao'
import type { Termo } from '../../../anotacoes/termos'
import { lerImagemDeAnotacao } from '../../../imagem/retrato'
import {
  adicionarImagem,
  apagarImagem,
  LIMITE_DA_IMAGEM,
  LIMITE_DE_IMAGENS,
  LIMITE_DO_TEXTO,
  listarImagens,
  type Anotacao,
  type ImagemDeAnotacao,
  type PastaDeAnotacoes,
} from '../../../nuvem/anotacoes'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { ResumoDeTermo } from '../../componentes/ResumoDeTermo'

/** A anotação aberta: título e texto se escrevem direto (o texto formata enquanto se digita) e salvam sozinhos. */
export function EditorDeAnotacao({
  nota,
  alvos,
  editavel,
  pastas,
  compartilhada,
  pessoal,
  campanhas,
  aoLigar,
  podeSubir,
  podeDescer,
  aoReordenar,
  podeApagar,
  aoSalvar,
  aoMudar,
  aoApagar,
}: {
  nota: Anotacao
  alvos: Alvos
  editavel: boolean
  /** Pastas minhas, para onde posso mover. */
  pastas: PastaDeAnotacoes[]
  compartilhada: boolean
  pessoal: boolean
  /** Campanhas a que posso ligar uma anotação pessoal. */
  campanhas: MinhaCampanha[]
  aoLigar: (campanhaId: string) => void
  podeSubir: boolean
  podeDescer: boolean
  aoReordenar: (direcao: -1 | 1) => void
  podeApagar: boolean
  aoSalvar: (titulo: string, texto: string) => Promise<void>
  aoMudar: (m: Partial<Pick<Anotacao, 'pasta_id' | 'compartilhada' | 'etiqueta'>>) => void
  aoApagar: () => void
}) {
  const [titulo, setTitulo] = useState(nota.titulo)
  const [estado, setEstado] = useState('')
  // O que já está guardado, para não salvar à toa.
  const guardado = useRef({ titulo: nota.titulo, texto: nota.texto })
  const tituloAtual = useRef(titulo)
  tituloAtual.current = titulo
  const textoAtual = useRef(nota.texto)

  const gravar = (t: string, x: string) => {
    if (t === guardado.current.titulo && x === guardado.current.texto) return
    if (x.length > LIMITE_DO_TEXTO) return setEstado('Anotação longa demais (máximo de 20 mil caracteres).')
    guardado.current = { titulo: t, texto: x }
    setEstado('Salvando…')
    aoSalvar(t, x)
      .then(() => setEstado('Salvo.'))
      .catch((e: Error) => setEstado(e.message))
  }

  const [imagens, setImagens] = useState<ImagemDeAnotacao[] | null>(null)
  const [imagemAberta, setImagemAberta] = useState<{ url: string; legenda: string } | null>(null)
  const [termoAberto, setTermoAberto] = useState<Termo | null>(null)
  useEffect(() => {
    let vivo = true
    listarImagens(nota.id)
      .then((l) => vivo && setImagens(l))
      .catch(() => vivo && setImagens([]))
    return () => {
      vivo = false
    }
  }, [nota.id])
  const mapaDeImagens = useMemo(() => (imagens ? new Map(imagens.map((x) => [x.id, x.imagem])) : undefined), [imagens])

  const escolherImagem = async (arquivo: File): Promise<ImagemNova | null> => {
    if ((imagens?.length ?? 0) >= LIMITE_DE_IMAGENS) {
      setEstado(`Limite de ${LIMITE_DE_IMAGENS} imagens por anotação.`)
      return null
    }
    try {
      setEstado('Preparando a imagem…')
      const url = await lerImagemDeAnotacao(arquivo, LIMITE_DA_IMAGEM)
      const legenda = arquivo.name.replace(/\.[^.]+$/, '').slice(0, 80)
      const nova = await adicionarImagem(nota.id, url, legenda)
      setImagens((l) => [...(l ?? []), nova])
      setEstado('')
      return { id: nova.id, legenda }
    } catch (e) {
      setEstado(e instanceof Error ? e.message : 'Não foi possível guardar a imagem.')
      return null
    }
  }
  const removerImagem = (img: ImagemDeAnotacao) => {
    apagarImagem(img.id)
      .then(() => setImagens((l) => (l ?? []).filter((x) => x.id !== img.id)))
      .catch((e: Error) => setEstado(e.message))
  }

  return (
    <div className="anotacoes__editor">
      {editavel && (
        <div className="anotacoes__barra anotacoes__barra--propriedades">
          {(podeSubir || podeDescer) && (
            <span className="anotacoes__ordem" role="group" aria-label="Ordem na lista">
              <button type="button" className="botao" disabled={!podeSubir} onClick={() => aoReordenar(-1)}>
                <span aria-hidden="true">↑</span> Subir
              </button>
              <button type="button" className="botao" disabled={!podeDescer} onClick={() => aoReordenar(1)}>
                <span aria-hidden="true">↓</span> Descer
              </button>
            </span>
          )}
          {nota.pasta_id && (
            <button type="button" className="botao" onClick={() => aoMudar({ pasta_id: null })}>
              <Icone nome="subir" />
              Tirar da pasta
            </button>
          )}
          <label className="campo anotacoes__mover">
            <span className="rotulo">Pasta</span>
            <select value={nota.pasta_id ?? ''} onChange={(e) => aoMudar({ pasta_id: e.target.value || null })}>
              <option value="">Solta (sem pasta)</option>
              {pastas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="campo anotacoes__mover">
            <span className="rotulo">Etiqueta</span>
            <select value={nota.etiqueta ?? ''} onChange={(e) => aoMudar({ etiqueta: (e.target.value || null) as EtiquetaId | null })}>
              <option value="">Sem etiqueta</option>
              {ETIQUETAS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          </label>
          {pessoal && campanhas.length > 0 && (
            <label className="campo anotacoes__mover">
              <span className="rotulo">Ligar a uma campanha</span>
              <select value="" onChange={(e) => e.target.value && aoLigar(e.target.value)}>
                <option value="">Só pessoal</option>
                {campanhas.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!pessoal && !nota.pasta_id && (
            <label className="opcao">
              <input type="checkbox" checked={compartilhada} onChange={(e) => aoMudar({ compartilhada: e.target.checked })} />
              <span>Compartilhar com a mesa</span>
            </label>
          )}
        </div>
      )}
      <div className="anotacoes__linha-titulo">
        <label className="campo">
          <span className="rotulo anotacoes__titulo-oculto">Título</span>
          <input
            value={titulo}
            maxLength={80}
            placeholder="Título da anotação"
            readOnly={!editavel}
            onChange={(e) => setTitulo(e.target.value)}
            onBlur={() => gravar(titulo, textoAtual.current)}
          />
        </label>
        {podeApagar && (
          <div className="anotacoes__editor-topo">
            <button
              type="button"
              className="botao botao--fantasma botao--icone"
              onClick={aoApagar}
              aria-label="Apagar anotação"
              title="Apagar anotação"
            >
              <Icone nome="lixo" />
            </button>
          </div>
        )}
      </div>
      <div className="campo">
        <span className="rotulo anotacoes__titulo-oculto" id={`texto-${nota.id}`}>
          Texto
        </span>
        <EditorDeTexto
          valorInicial={nota.texto}
          editavel={editavel}
          alvos={alvos}
          imagens={mapaDeImagens}
          aoSalvar={(texto) => {
            textoAtual.current = texto
            gravar(tituloAtual.current, texto)
          }}
          aoAbrirTermo={setTermoAberto}
          aoAbrirImagem={(url, legenda) => setImagemAberta({ url, legenda })}
          aoEscolherImagem={escolherImagem}
        />
        <span className="campo__ajuda" aria-live="polite">
          {estado || (editavel ? 'Salva sozinha enquanto você escreve.' : '')}
        </span>
        {editavel && (imagens?.length ?? 0) > 0 && (
          <div className="imagens-da-nota">
            {(imagens ?? []).map((img) => (
              <span key={img.id} className="imagens-da-nota__item">
                <img src={img.imagem} alt={img.legenda} />
                <button
                  type="button"
                  className="botao botao--fantasma botao--icone"
                  onClick={() => removerImagem(img)}
                  aria-label={`Apagar imagem ${img.legenda}`}
                >
                  <Icone nome="lixo" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
      <Dialogo aberto={!!imagemAberta} titulo={imagemAberta?.legenda || 'Imagem'} aoFechar={() => setImagemAberta(null)} larga>
        {imagemAberta && <img className="imagem-ampliada" src={imagemAberta.url} alt={imagemAberta.legenda} />}
      </Dialogo>
      <ResumoDeTermo termo={termoAberto} aoFechar={() => setTermoAberto(null)} />
    </div>
  )
}
