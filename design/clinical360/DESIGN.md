# Design system da Clinical 360

Fonte da verdade visual. Os valores estão em `design-system/tokens.css`, os componentes em `design-system/componentes.css` e a página `design-system/index.html` mostra tudo junto.

## 1. A ideia

A Clinical 360 tem dois modos, e a força do design vem do contraste entre eles.

| | Modo claro | Modo azul |
|---|---|---|
| Para | Trabalhar: consultar, comparar, editar | Fazer uma coisa só, com atenção total |
| Fundo | Quase branco, neutro | Azul liso, tela inteira |
| Densidade | Alta: tabelas, painéis, texto de 13,5px | Mínima: um título grande e até quatro opções |
| Exemplos | Agenda, Pacientes, Financeiro | Login, onboarding, consulta ao vivo, chamada, totem, TV |

O modo azul só impressiona porque é raro. Se tudo ficar azul, nada fica.

## 2. Cor

- A interface é neutra. O azul `#3F6BDA` marca ação principal, item ativo e foco.
- Verde, laranja e vermelho só aparecem para informar situação, sempre com ponto e texto.
- As iniciais de pacientes são cinza. Ícones são cinza em repouso.
- O fundo do modo claro não leva tom azulado, luz colorida nem degradê forte.

## 3. Tipografia

Inter, com `opsz` automático. Pesos 400, 500 e 600.

| Uso | Tamanho | Peso | Espaço entre letras |
|---|---|---|---|
| Número da tela azul | clamp(96px, 17vw, 236px) | 500 | -0.065em |
| Título da tela azul | clamp(38px, 5vw, 72px), até 92px no login | 500 | -0.045em |
| Nome em destaque | 26px | 500 | -0.035em |
| Valor em cartão | 24px | 600 | -0.02em |
| Título da página | 17px | 600 | -0.022em |
| Título do cartão | 15px | 600 | -0.011em |
| Texto | 13,5px | 400 | -0.011em |
| Rótulo | 12,5px | 400 | -0.011em |

Números em tabela usam `font-variant-numeric: tabular-nums`. Rótulos nunca vão em caixa-alta.

## 4. Espaço, raio e sombra

- Espaço entre blocos: 16px. Dentro do cartão: 20px. Dentro de tabela: 12px.
- Raios: 8 em aba, 10 em botão e campo, 16 em cartão, 20 no painel principal, 16 em opção da tela azul.
- Cartões têm borda de 1px e nenhuma sombra. Sombra só em janela que flutua, como a busca.
- Vidro (desfoque) só atrás da busca aberta. O resto é liso.

## 5. Estrutura do modo claro

- Menu lateral de 232px: logo, busca (Ctrl K), grupos, Configurações e perfil no rodapé.
- Painel de trabalho com raio 20, margem de 8px, cabeçalho de 60px com título à esquerda e ações à direita.
- Só um botão principal por tela.
- Coluna de apoio à direita: 312px.
- Linhas de tabela: 41 a 44px. Cabeçalho: 34px, fundo apagado, cantos arredondados.
- Abaixo de 860px: menu vira faixa horizontal, colunas empilham, tabelas escondem colunas secundárias, botões vão a 40px.

## 6. Ícones

Família **Solar** (480 Design). Os SVGs usados estão em `icones/linha` (repouso) e `icones/ativo` (item ativo, em azul). No React, `@solar-icons/react` traz a família inteira:

```tsx
import { CalendarMinimalisticIcon } from '@solar-icons/react/linear';
import { CalendarMinimalisticIcon as CalendarAtivo } from '@solar-icons/react/bold-duotone';
```

- O microfone foi simplificado e o avião de envio não tem o mesmo nome na biblioteca. Para esses dois, use `Microfone` e `Aviao` de `components/icones` (desenhados em `components/icones/base.tsx`).
- Tamanhos: 17 em botão, 19 no menu, 24 na tela azul. Traço 1.6.
- Setas simples, X, mais, menos e o check solto vêm do Lucide.
- Ícone nunca fica dentro de quadradinho colorido.
- Licença CC BY 4.0: o produto precisa creditar "Ícones Solar, por 480 Design" em uma página como Termos.

| Tela | Ícone | Tela | Ícone |
|---|---|---|---|
| Início | widget-2 | Pacientes | users-group-rounded |
| Agenda | calendar-minimalistic | Retornos | undo-left-round |
| Mensagens | chat-round-line | Orçamentos | calculator-minimalistic |
| Fila e salas | armchair-2 | Formulários | clipboard-list |
| Nova consulta | add-circle | Financeiro, convênios | document-text |
| Teleconsulta | videocamera | Estoque | box-minimalistic |
| Exames | document-medicine | Relatórios | chart-square |
| Ditado | microphone | Configurações | tuning-2 |
| Meu consultório | stethoscope | Equipe | users-group-two-rounded |
| Minha clínica | hospital | Modelos | documents-minimalistic |
| Dicionário da IA | book-bookmark | Agenda online | calendar-check |
| Planos e créditos | card | Meu perfil | user-circle |

## 7. Modo azul

### Quando usar
Use quando as três respostas forem sim:
1. A pessoa está fazendo **uma coisa só** agora?
2. Cabe em **um título e até quatro opções**?
3. É um **momento**: entrar, começar, esperar, falar, concluir?

Se a tela precisa de tabela, filtro, formulário longo ou comparação, ela é clara.

### Como é feito
- Fundo: `linear-gradient(180deg, #4C74DE, #3F62C4)`, liso, tela inteira. Sem brilho, borda, sombra, vidro, foto de fundo ou ilustração.
- Título: peso 500, grande, alinhado à esquerda, curto (até 8 palavras). Frase de gente: "Vamos atender?", "Consulta encerrada".
- **Uma** opção branca (`#FFFFFF`, texto `#1D2A44`, ícone azul): o próximo passo recomendado. As outras são `rgba(255,255,255,0.14)` com texto branco.
- Opção: altura mínima 68px, raio 16, ícone 24 à esquerda, seta à direita. No totem: 92px, raio 20, texto 23px.
- Campo: 64px de altura. O campo em foco da tarefa é branco e os demais são translúcidos.
- Botão escuro `#10192B` só quando já existe um campo branco na mesma coluna, como no login.
- Logo branca no topo esquerdo. Informação discreta no rodapé.
- Margem lateral: `clamp(20px, 5vw, 72px)`.
- Coluna escura `#1A2130` ao lado do azul quando há uma lista de apoio, como na TV.
- Progresso: barra de 4px, trilho branco a 22%.
- Vermelho só no botão de encerrar chamada.

### Composições
1. **Dividida:** título à esquerda, opções ou campos à direita. Login, onboarding, encerramento.
2. **Ao vivo:** número gigante, onda de voz, uma frase e dois botões embaixo. Consulta gravando.
3. **Chamada:** nome gigante, contexto curto. TV, espera da teleconsulta.
4. **Vertical:** logo, título, opções empilhadas. Totem e celular.
5. **Dentro do claro:** um bloco azul por tela, com raio 16, para o que é "agora". Próximo paciente no Início, encerramento dentro da consulta.

### Transição
Entrar no azul: o conteúdo sobe 14px e aparece em 0,65s, com 0,09s entre as opções. Sair: 0,2s. Entre passos do onboarding, só o conteúdo troca, o fundo não pisca.

### Contraste
Branco sobre o azul dá 4,3:1 no topo e 5,6:1 na base. Dentro da opção translúcida dá de 3,4:1 a 4,2:1, por isso o texto ali tem no mínimo 17px em peso 500 e o apoio 14,5px. Se a clínica exigir WCAG AA em tudo, troque o degradê para `#3B61C4` a `#3558B4` e a opção para 10% de branco, e meça de novo.

## 8. Movimento

- Curva: `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Botão sobe 1px ao passar e encolhe 3% ao clicar.
- Movimento contínuo só na onda de voz, no ponto de gravação e no cronômetro.
- Respeite `prefers-reduced-motion`.

## 9. Texto

- Português do Brasil, frase normal, sem caixa-alta e sem exclamação.
- O botão diz o que acontece: "Assinar e finalizar", "Chamar Renata Prado". O aviso repete o mesmo verbo.
- Erro diz o que houve e como resolver.
- Tela vazia convida para a próxima ação.

## 10. O que não fazer

- Fundo azulado ou com manchas de luz no modo claro.
- Ícone em quadradinho colorido, avatar colorido, cartão com sombra.
- Mais de um bloco azul na mesma tela clara.
- Degradê com brilho, vidro ou borda dentro do modo azul.
- Texto pequeno ou tabela no azul.
- Roxo: a versão antiga era roxa e foi aposentada.
