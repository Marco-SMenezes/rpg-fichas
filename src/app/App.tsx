import { useCallback, useEffect } from 'react'
import { carregarLivrosDaNuvem } from '../nuvem/livros'
import { useNuvem } from './estado'
import { aoRolarIniciativa } from '../combate/ponte'
import { compartilharRolagemDaFicha, compartilharRolagemNaCampanha } from '../nuvem/campanhas'
import type { Rolagem } from '../rolagem/rolagem'
import { RoladorProvider } from './componentes/Rolador'
import { PlayerDeTrilhas } from '../trilhas/PlayerDeTrilhas'
import { Topo } from './componentes/Topo'
import { SenhaNova } from './componentes/SenhaNova'
import { listarPersonagens } from '../armazenamento/personagens'
import { listarFichasLivres } from '../universal/armazenamento'
import { Campanha } from './paginas/campanhas/Campanha'
import { Campanhas } from './paginas/campanhas/Campanhas'
import { PaginaDeAnotacoes } from './paginas/anotacoes/Anotacoes'
import { Dados } from './paginas/Dados'
import { Contas } from './paginas/Contas'
import { Guia } from './paginas/Guia'
import { EditorModelo } from './paginas/livre/EditorModelo'
import { PaginaFichaLivre } from './paginas/livre/FichaLivre'
import { Modelos } from './paginas/livre/Modelos'
import { Bestiario } from './paginas/bestiario/Bestiario'
import { MeusPersonagens } from './paginas/bestiario/MeusPersonagens'
import { EditorMonstro } from './paginas/bestiario/EditorMonstro'
import { FichaMesa } from './paginas/campanhas/FichaMesa'
import { Criacao, EditarFicha } from './paginas/criacao/Criacao'
import { Ficha } from './paginas/ficha/Ficha'
import { Lista } from './paginas/Lista'
import { caminho, useRota } from './rotas'

export function App() {
  const rota = useRota()
  // Os livros além do Livro do Jogador vêm da nuvem, só para contas aprovadas.
  const { status } = useNuvem()
  useEffect(() => {
    if (status === 'logado') void carregarLivrosDaNuvem()
  }, [status])
  const rotaId = rota.nome === 'ficha' || rota.nome === 'campanha' || rota.nome === 'livre' ? rota.id : null
  // Ao abrir outra página, a tela começa no topo (o celular mantinha a posição da página anterior). Trocar de aba dentro da
  // mesma ficha ou campanha não conta como outra página.
  const chaveDaPagina =
    rota.nome === 'ficha-mesa' ? `${rota.nome}/${rota.campanhaId}/${rota.personagemId}` : 'id' in rota ? `${rota.nome}/${rota.id}` : rota.nome
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [chaveDaPagina])
  // Rolagens na ficha vinculada vão para a mesa; na tela da campanha, o mestre rola para todos.
  const aoRolar = useCallback(
    (r: Rolagem) => {
      if (!rotaId || r.secreta) return
      const lista = listarPersonagens()
      const livres = listarFichasLivres()
      const nomeDe = (id: string) => lista.find((p) => p.id === id)?.nome ?? livres.find((f) => f.id === id)?.nome
      if (rota.nome === 'campanha') compartilharRolagemNaCampanha(rotaId, r, nomeDe)
      else if (rota.nome === 'livre') {
        const f = livres.find((x) => x.id === rotaId)
        if (f) compartilharRolagemDaFicha(f, r)
      } else {
        const p = lista.find((x) => x.id === rotaId)
        if (p) compartilharRolagemDaFicha(p, r)
        if (p && r.rotulo === 'Iniciativa') void aoRolarIniciativa(p.id, r.total)
      }
    },
    [rota.nome, rotaId],
  )
  return (
    <RoladorProvider
      mostrarBarra={rota.nome === 'ficha' || rota.nome === 'campanha' || rota.nome === 'ficha-mesa' || rota.nome === 'livre'}
      aoRolar={aoRolar}
      chaveDaTela={`${rota.nome}:${rotaId ?? ''}`}
    >
      <a
        className="pular"
        href="#conteudo"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('conteudo')?.focus()
        }}
      >
        Pular para o conteúdo
      </a>
      {rota.nome === 'lista' && <Lista />}
      {rota.nome === 'criacao' && <Criacao />}
      {rota.nome === 'ficha' && <Ficha id={rota.id} />}
      {rota.nome === 'editar-ficha' && <EditarFicha id={rota.id} />}
      {rota.nome === 'campanhas' && <Campanhas />}
      {rota.nome === 'anotacoes' && <PaginaDeAnotacoes nota={rota.nota} />}
      {rota.nome === 'dados' && <Dados />}
      {rota.nome === 'contas' && <Contas />}
      {rota.nome === 'guia' && <Guia />}
      {rota.nome === 'modelos' && <Modelos />}
      {rota.nome === 'bestiario' && <Bestiario />}
      {rota.nome === 'meus-personagens' && <MeusPersonagens />}
      {rota.nome === 'monstro' && <EditorMonstro id={rota.id} />}
      {rota.nome === 'modelo' && <EditorModelo id={rota.id} />}
      {rota.nome === 'livre' && <PaginaFichaLivre id={rota.id} />}
      {rota.nome === 'campanha' && <Campanha id={rota.id} aba={rota.aba} nota={rota.nota} />}
      {rota.nome === 'ficha-mesa' && <FichaMesa campanhaId={rota.campanhaId} personagemId={rota.personagemId} />}
      {rota.nome === 'nao-encontrada' && (
        <>
          <Topo />
          <main id="conteudo" tabIndex={-1} className="pagina vazio">
            <h1>Página não encontrada</h1>
            <a className="botao" href={caminho.lista()}>
              Ver personagens
            </a>
          </main>
        </>
      )}
      <PlayerDeTrilhas />
      <SenhaNova />
    </RoladorProvider>
  )
}
