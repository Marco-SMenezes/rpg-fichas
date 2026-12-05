# Travas de regra: magias e evolução (design)

Data: 05/12/2026 · Status: aprovado pelo Marco · Base: commit c963ec0

## Intenção

Hoje o Tomo mostra os limites de magia, mas não os impõe: dá para marcar quantas magias quiser e trocar tudo a qualquer hora. O pedido do Marco: travar truques, magias preparadas, troca de magias, Grimório do Mago, restrição de escola e Arcana Mística de acordo com o nível, e fazer o mesmo com habilidade, talento, classe "e tudo".

## Objetivos

- A mesma trava no motor (`src/regras/dnd5e/motor/`) e nas três telas (criação, ficha, subir de nível).
- O mestre pode liberar exceções, quantas vezes quiser.
- Feito pensando em mais sistemas no site: liberação do mestre e opção de campanha não presumem D&D 5e.

## Não objetivos

- Anti-trapaça: a ficha continua morando no aparelho; quem editar o arquivo à mão contorna a trava.
- Telas de criação que peçam as magias nível por nível: a trava de círculo é feita por contagem.
- Lugar próprio para o truque do alto elfo e os três truques do Pacto do Tomo.
- Multiclasse, outras regras opcionais, converter fichas antigas.
- Criar um sistema novo, ou um mecanismo de plugins para sistemas.
- Generalizar o XP automático, já entregue só para D&D 5e, ou renomear a tabela `ajustes_de_nivel`.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Apagar magia sozinho.
- Prender o jogador sem saída dentro de uma campanha.
- Impedir o que o livro permite (preparar de novo, trocar uma magia ao subir).

## Decisões do Marco

| Tema | Decisão |
|---|---|
| Ficha acima do limite | Avisa, não deixa adicionar, deixa desmarcar só o excesso. As fichas atuais são de teste: sem conversão. |
| Exceções | O mestre libera "editar magias", quantas vezes quiser. Fora de campanha não há liberação. |
| Alcance | Toda ficha D&D 5e. |
| Cópia no grimório | Só com liberação do mestre, com custo de ouro e tempo do livro, quantas vezes ele quiser. |
| Troca de truques | Opção da campanha: ligada, um truque por subida de nível. |
| Preparar | Livre a qualquer momento, dentro do limite. |
| Ficha de nível alto em campanha com XP | Entra normalmente; importar apaga a subida liberada. |
| Subir sem resposta da nuvem | Conta conectada: trava até a nuvem responder. Sem conta: livre. |
| Encher vida, devolver espaço ou recurso | Continuam, com confirmação. |

## Abordagens

1. **Comparar antes e depois (escolhida).** O motor recebe a ficha, as magias de referência e o contexto (criação, ficha, subida) e diz por que uma mudança não pode. Não muda o formato das magias além de uma marca de "copiada".
2. Pedir as magias nível por nível. Fiel ao livro, mas muda muito a criação; a contagem da seção "Círculo por nível" dá a mesma trava.
3. Travar só na tela. Mais curto, mas o pedido exige a trava nas regras.

## Mais sistemas

Três formas de preparar as liberações e a opção de campanha:

1. **Chaves genéricas e uma lista por sistema (escolhida).** O banco guarda chaves de texto; cada sistema declara quais opções e liberações tem. Um sistema novo não pede coluna nova para isso.
2. Uma coluna por regra (`troca_de_truques`, `magias`, `copia`). Mais simples agora, mas cada sistema novo pede migração.
3. Um mecanismo completo de plugins de sistema. Cedo demais: sem um segundo sistema, o formato seria adivinhação.

| Parte | Onde mora | Presume 5e? |
|---|---|---|
| Regras de magia e evolução | `src/regras/dnd5e/motor/` | sim |
| Opções e liberações do 5e (chaves e textos) | `src/regras/dnd5e/campanha.ts` | sim |
| Lista por sistema; sistema desconhecido ou sem lista não tem nada | `src/regras/sistemas.ts` | não |
| Somar, consultar e encerrar liberação numa ficha | `src/regras/liberacoes.ts` | não |
| Colunas no banco, telas da mesa e da campanha | genéricas, desenhadas a partir da lista | não |

Para um sistema novo entrar ainda será preciso: aceitá-lo em `campanhas.sistema` (migração), escrever as regras dele e declarar a lista.

## Regras

**Quantidades.** Truques e magias conhecidas não passam de `limitesDeMagia`. Preparadas não passam do limite; o que sobra fica na lista sem preparar. Segredos Mágicos não passam do total do nível.

**Truques fora da tabela.** O limite ganha 1 para o alto elfo que usa a lista de mago e 3 para o bruxo com Pacto do Tomo (do 3º nível em diante), escolhidos na lista da ficha. Truques de outras classes seguem sem lugar (não objetivo).

**O que sai e quando.**

| Contexto | Truques | Conhecidas (bardo, bruxo, feiticeiro, patrulheiro, Cavaleiro e Trapaceiro Arcano) | Grimório | Lista de clérigo, druida, paladino |
|---|---|---|---|---|
| Criação | livre | livre | livre | livre |
| Ficha | só preenche vaga | só preenche vaga | só preenche vaga | truque como ao lado; magia livre |
| Subida de nível | só preenche vaga (com a opção da campanha, troca **um**) | preenche vaga e troca **uma** | só preenche vaga | magia livre; truque como ao lado |
| Liberado pelo mestre | livre | livre | livre | livre |

Dentro da mesma abertura da janela, o que foi marcado nela pode ser desmarcado. Na subida, a magia que entra na troca precisa ser de um círculo com espaço. Liberação do mestre permite desmarcar e trocar, **nunca** passar dos limites.

**Troca de truques (opção da campanha, chave `troca-de-truques` do 5e).** "Trocar um truque ao subir de nível", marcada pelo mestre. Com ela ligada, cada subida permite trocar um truque, além da troca de magia que a classe já tiver; vale para toda classe com truques. Truque exigido (Mãos Mágicas do Trapaceiro Arcano, o de uma invocação) não sai. A ficha pergunta à nuvem junto com a pergunta do XP e guarda a resposta no aparelho.

Nasce desligada; desligada, sem campanha ou sem resposta guardada vale o livro (truque não troca); o mestre pode ligar e desligar quando quiser; ficha em várias campanhas pode trocar se alguma tiver a opção.

**Grimório.** 6 + 2 × (nível − 1) magias de 1º círculo ou mais, sem contar as copiadas.

**Cópia** (LdJ p. 114). Só mago, só com cópia liberada (cada liberação vale uma magia), magia de mago de círculo que ele conjura e que não está no grimório. Custa 50 po e 2 h por círculo; metade na escola da subclasse a partir do 2º nível. O ouro sai de `moedas.po`; sem o bastante, não copia (o jogador converte moedas no inventário). A magia entra marcada `copiada` e pode ser preparada.

**Escola** (Cavaleiro Arcano: abjuração e evocação; Trapaceiro Arcano: encantamento e ilusão). Truques de qualquer escola. Magias de outras escolas: no máximo 1 a partir do 3º nível, 2 no 8º, 3 no 14º, 4 no 20º. O Trapaceiro Arcano tem Mãos Mágicas entre os truques: entra como magia exigida, que não se desmarca.

**Círculo por nível** (decisão do Marco: guardar e travar). Vale para quem conhece magias e para o grimório. Para cada círculo c ≥ 2, com L = primeiro nível que conjura c: magias de círculo ≥ c não passam de (limite no nível atual − limite no nível L − 1) + uma por subida de L ao atual, para quem pode trocar. Copiadas e Arcana Mística ficam fora. Cada magia nova anota em `aprendidaNo` o nível em que entrou.

**Escola na troca** (Cavaleiro e Trapaceiro Arcano): se a magia que sai é da escola obrigatória, ao menos uma das que entram naquela subida também é.

**Arcana Mística.** Bruxo: uma magia de 6º no 11º nível, 7º no 13º, 8º no 15º, 9º no 17º. Não conta em "conhecidas", não se prepara e só se troca com liberação.

**Excesso.** Quando a ficha já passa de um limite (ou tem magia fora da regra), aparece o aviso, nada novo entra naquela categoria e as magias dela podem ser desmarcadas até chegar ao limite. Nada é apagado sozinho, inclusive ao subir de nível: `magiasValidas` deixa de ser usada para podar a ficha na subida.

## Evolução

- `subirDeNivel` passa a recusar subclasse que não é da classe, especialização repetida ou sem proficiência e troca de magia fora da regra.
- Atributos, talentos, classe e subclasse continuam mudando só na criação e na subida. "Faltam escolhas" continua preenchendo o que está vazio.
- Importar ou duplicar uma ficha apaga `subidaLiberada` e `liberacoes`.
- "Subir de nível" com conta conectada e sem resposta guardada: desabilitado com "Conferindo a campanha…"; se a pergunta falhar, "Não deu para conferir a campanha. Verifique a internet." e nova tentativa ao voltar para a aba ou a conexão. Sem conta: livre. Com resposta guardada, vale a guardada.

## Liberações do mestre

- Migração `0026`: `campanhas` ganha `opcoes jsonb not null default '{}'` (um objeto; quem muda é o mestre). `ajustes_de_nivel` ganha `liberacao text` (letras minúsculas, números e hífen, até 40); cada recado tem exatamente um de `xp`, `liberar` ou `liberacao`. `xp` e `liberar` seguem exigindo XP automático; `liberacao` vale em qualquer campanha, para membro com aquela ficha vinculada. O banco não conhece as chaves de nenhum sistema.
- Chaves do 5e: `editar-magias` (qualquer ficha) e `copiar-magia` (só mago).
- Mesa (só o mestre): um botão por liberação da lista do sistema que valha para a ficha do jogador: "Liberar editar magias", "Liberar cópia".
- Ficha: `liberacoes` conta as liberações recebidas por chave. `editar-magias` vale até o jogador tocar em "Concluir edição", que zera a chave; `copiar-magia` gasta uma por cópia, e o botão "Copiar para o grimório" aparece enquanto houver.
- Aplicação uma vez só, anotada em `liberacoesAplicadas`, e confirmada por rpc própria (`confirmar_liberacao_do_mestre`): uma aba com a versão antiga do app não consome liberação. Chave que esta versão do app não conhece fica pendente, sem confirmar.

## Confirmações

"Encher vida", devolver espaço de magia gasto e devolver uso de recurso abrem uma confirmação curta ("Isso normalmente só volta com descanso."). Gastar continua em um toque.

## Escolhas minhas (confira)

- Cada liberação de cópia vale uma magia.
- Sem ouro em `po`, a cópia é recusada em vez de converter moedas sozinha.
- Mãos Mágicas travada no Trapaceiro Arcano.
- O botão + de vida continua sem confirmação (é cura de jogo).

## Restrições

Repositório público (só SRD, sem dado pessoal). Migração idempotente, testes de RLS antes, aplicada no Supabase só com autorização do Marco e **antes** de publicar o código. Celular primeiro; botão desabilitado sempre com o motivo em texto visível.
