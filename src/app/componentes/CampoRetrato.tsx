import { useRef, useState } from 'react'
import { LADO_MAXIMO } from '../../imagem/retrato'
import { Icone } from './Icone'
import { RecortarImagem } from './RecortarImagem'

interface Props {
  valor: string | undefined
  aoMudar: (retrato: string | undefined) => void
  nome?: string
  rotulo?: string
  ajuda?: string
  /** Lado maior da imagem salva, em pixels. */
  lado?: number
  /** Formato com que o recorte abre (largura / altura): 1 é quadrado; 3/4, uma capa em pé. A pessoa pode trocar. */
  proporcao?: number
}

/** Foto do personagem (opcional): escolhe do aparelho, recorta do jeito que quiser, reduz e mostra a prévia. */
export function CampoRetrato({
  valor,
  aoMudar,
  nome,
  rotulo = 'Foto do personagem',
  ajuda = 'Opcional. A imagem é reduzida e fica salva junto com a ficha.',
  lado = LADO_MAXIMO,
  proporcao = 1,
}: Props) {
  const entrada = useRef<HTMLInputElement>(null)
  const [erro, setErro] = useState('')
  const [recortando, setRecortando] = useState<Blob | null>(null)

  function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) {
      setErro('Escolha um arquivo de imagem.')
      return
    }
    setErro('')
    setRecortando(arquivo)
  }

  /** Reabre o recorte com a imagem que já está salva (só dá para apertar o enquadramento, não recuperar o que ficou de fora). */
  async function ajustar() {
    if (!valor) return
    setErro('')
    try {
      setRecortando(await (await fetch(valor)).blob())
    } catch {
      setErro('Não deu para abrir a imagem salva. Escolha outra foto.')
    }
  }

  return (
    <div className="campo campo-retrato">
      <span className="rotulo">{rotulo}</span>
      <div className="campo-retrato__linha">
        <Retrato src={valor} nome={nome} tamanho={96} />
        <div className="campo-retrato__acoes">
          <div className="acoes">
            <button type="button" className="botao" onClick={() => entrada.current?.click()}>
              <Icone nome="foto" />
              {valor ? 'Trocar foto' : 'Escolher foto'}
            </button>
            {valor && (
              <button type="button" className="botao" onClick={() => void ajustar()}>
                Recortar
              </button>
            )}
            {valor && (
              <button type="button" className="botao botao--fantasma" onClick={() => aoMudar(undefined)}>
                Remover
              </button>
            )}
          </div>
          <span className="campo__ajuda">{ajuda}</span>
          {erro && (
            <span className="aviso" role="alert">
              {erro}
            </span>
          )}
        </div>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        className="visualmente-oculto"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          escolher(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <RecortarImagem
        fonte={recortando}
        proporcao={proporcao}
        lado={lado}
        aoCancelar={() => setRecortando(null)}
        aoConfirmar={(imagem) => {
          setRecortando(null)
          aoMudar(imagem)
        }}
      />
    </div>
  )
}

/** Foto do personagem ou a inicial do nome, quando não há foto. */
export function Retrato({ src, nome, tamanho = 48 }: { src?: string; nome?: string; tamanho?: number }) {
  const estilo = { inlineSize: tamanho, blockSize: tamanho }
  if (src) return <img className="retrato" src={src} alt={nome ? `Foto de ${nome}` : 'Foto do personagem'} style={estilo} />
  return (
    <span className="retrato retrato--vazio" style={estilo} aria-hidden="true">
      {nome?.trim()[0]?.toUpperCase() ?? <Icone nome="foto" />}
    </span>
  )
}
