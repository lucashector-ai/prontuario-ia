# Prompt para o Claude Code

Copie a pasta `clinical360` para a raiz do projeto (por exemplo em `design/clinical360`) e cole o texto abaixo no Claude Code.

---

Você vai implementar o novo design da **Clinical 360**, um SaaS para clínicas (Next.js 14, TypeScript, Tailwind, Supabase, Vercel), e depois criar as telas que ainda não foram desenhadas, no mesmo estilo.

O material está em `design/clinical360`:

- `DESIGN.md`: as regras. Leia inteiro antes de escrever código.
- `design-system/`: `tokens.css`, preset do Tailwind, componentes em CSS e uma página que mostra tudo.
- `sistema/`: 22 telas do produto em HTML, que abrem no navegador e respondem a cliques.
- `site/`: a página de vendas completa em HTML, CSS e JS.
- `icones/`: os SVGs, em contorno e em versão ativa.
- `referencias/`: imagem de cada tela em 1440px.

`sistema/`, `site/`, `icones/` e `referencias/` vieram no pacote do design e não estão no repositório.

## Regras

1. **O HTML é referência visual, não código de produção.** Refaça em componentes React. Não copie os estilos inline, o `prototipo.js` nem as tags `sc-if` e `sc-for`.
2. **Não mude o que funciona.** Mantenha rotas, consultas, políticas de RLS, autenticação, integrações (Memed, WhatsApp, transcrição, WebRTC) e regras de negócio. Esta tarefa é de interface. Se uma tela exigir mudança no banco, pare e me pergunte.
3. **Os dados do HTML são fictícios.** Ligue cada tela aos dados reais. Se o protótipo mostra algo que o produto não tem, não invente: deixe de fora e me avise na lista final.
4. **Aproveite o design system que já existe no projeto.** Troque os valores dos tokens atuais pelos de `tokens.css` e atualize os componentes existentes. Não crie uma segunda biblioteca ao lado.
5. Trabalhe em um branch. Faça um commit por etapa, com `build` e `lint` passando. Não faça deploy.

## O modo azul

É a assinatura do produto. A maior parte do sistema é clara, neutra e densa. Quando a pessoa entra em um **momento de uma coisa só**, a tela inteira fica azul e lisa: um título grande, uma ação branca e o resto translúcido.

Abra estas cinco telas antes de começar, porque elas definem o padrão: `sistema/entrar.html`, `sistema/primeiro-acesso.html`, `sistema/consulta-ouvindo.html`, `sistema/painel-tv.html` e `sistema/totem.html`. O login é a melhor referência de tom.

Crie um conjunto pequeno de componentes e monte todas as telas azuis com ele:

- `TelaAzul`: fundo, margens, logo, rodapé e as composições dividida, ao vivo, chamada e vertical.
- `TituloAzul`, `NumeroAzul`, `OpcaoAzul` (com `principal`), `CampoAzul`, `AcaoAzul`, `ProgressoAzul`, `OndaDeVoz`, `ControleDeChamada`.

Teste para decidir: é uma coisa só, cabe em um título e até quatro opções, e é um momento? Se sim, azul. Se precisa de tabela, filtro ou formulário longo, é clara. Nunca use as duas linguagens misturadas na mesma área.

## Etapas

**1. Base.** Leia o projeto e me mostre um mapa: rotas atuais, componentes que já existem e a qual tela do protótipo cada rota corresponde. Aplique tokens, fonte, ícones, menu lateral, cabeçalho, botões, campos, abas, tabela, situação, busca com Ctrl K e avisos.

**2. Telas prontas.** Implemente as 22 telas de `sistema/`, nesta ordem: login, início, agenda, consulta (ouvindo, prontuário e encerramento), fila e salas, painel da TV, totem, teleconsulta, pacientes e ficha, mensagens, e depois as demais.

**3. Telas azuis novas.** Ainda não existem no protótipo. Crie seguindo as especificações abaixo.

**4. Telas claras que faltam.** Meu consultório, Equipe, Convênios (TISS), Minha clínica, Modelos, Dicionário da IA, Agenda online, Planos e créditos, Meu perfil, Personalizar menu, Assistente de IA e qualquer outra rota que você encontrar no projeto. Use os mesmos padrões de Pacientes, Financeiro e Configurações.

**5. Site.** Implemente `site/index.html` como a página inicial pública, com o movimento de `site.js`. O rodapé tem campos entre colchetes (razão social, CNPJ e endereço): deixe visíveis e me lembre deles.

## Telas azuis novas

### Entrada
- **Criar conta:** a mesma composição do login. Título "Crie a sua clínica". Nome, e-mail e senha.
- **Esqueci a senha:** título "Vamos recuperar o acesso", um campo e uma ação. Depois do envio, a mesma tela muda para "Olhe o seu e-mail".
- **Código de verificação:** seis casas brancas, como as do totem.
- **Convite da equipe:** "Dra. Maria convidou você para a Clínica São Paulo", com Aceitar em branco.
- **Tela bloqueada:** depois de um tempo sem uso no computador da recepção. Hora gigante, nome de quem está logado e campo de senha.
- **Escolher a clínica:** para quem atende em mais de uma. Até quatro opções. Acima disso, com campo de busca.

### Onboarding
Uma pergunta por tela, com a barra de progresso embaixo e "Voltar" e "Fazer depois" discretos. O fundo não muda entre os passos, só o conteúdo.
1. "Como se chama a sua clínica?" Nome e cidade.
2. "Quem vai atender?" Só eu, Até 3 médicos, De 4 a 10, Mais de 10.
3. "Qual é a especialidade?" Campo de busca com até quatro sugestões.
4. "Quando você atende?" Dias em botões redondos, início e fim.
5. "Quer trazer os seus pacientes?" Enviar planilha, Deixar com a nossa equipe, Começar do zero.
6. "Vamos ligar o WhatsApp?" QR code em um cartão branco à direita.
7. "Faça uma consulta de teste." Leva para a tela ouvindo.
8. "Tudo pronto, Dr. Lucas." Ir para o início.

Salve cada passo na hora, para a pessoa sair e continuar depois. A tela `primeiro-acesso.html` é o resumo dos passos e aparece enquanto faltar algum.

### Vídeo chamada
- **Antes de entrar (médico):** à esquerda, "Paulo entra às 15:20". À direita, a prévia da câmera com raio 20 e, embaixo, microfone, câmera e consentimento. "Abrir a sala" em branco.
- **Espera do paciente (celular, pelo link):** composição vertical. "Oi, Paulo. O Dr. Lucas já vem." Prévia da câmera, teste de microfone e o horário. Peça o consentimento antes de entrar.
- **Sala aberta, esperando:** nome do paciente gigante sobre o azul, tempo de espera e "Avisar no WhatsApp".
- **Em chamada:** o vídeo do paciente ocupa a tela, com cantos de 20px e uma margem azul de 12px em volta. Se a câmera dele estiver desligada, fica o azul com o nome gigante. A sua câmera fica em um quadro pequeno no canto. Controles redondos embaixo, no centro: microfone, câmera, tela, prontuário e encerrar em vermelho. Eles somem depois de 3 segundos sem movimento e voltam com o mouse, o toque ou o teclado.
- **Prontuário durante a chamada:** painel branco de 420px que entra pela direita e empurra o vídeo, com a transcrição e o texto da IA. É claro, porque é trabalho.
- **Conexão ruim:** faixa discreta "A conexão oscilou, reconectando". Se cair: "A chamada caiu", com Entrar de novo em branco e Ligar por telefone.
- **Chamada encerrada:** igual ao encerramento da consulta. Para o paciente: "Obrigado, Paulo", com a receita e o retorno.

### Consulta
- **Antes de começar:** "Maria está pronta", motivo e alergia em destaque, e "Começar a ouvir" em branco. Só na primeira vez, peça a permissão do microfone aqui.
- **A IA está escrevendo:** depois de encerrar. "Escrevendo o prontuário", com as quatro partes (queixa, exame, avaliação, conduta) sendo marcadas uma a uma conforme ficam prontas de verdade. Não simule progresso.
- **Ditado em tela cheia:** a mesma tela ouvindo, sem paciente.

### Outros momentos
- **Totem:** ler QR code, paciente não encontrado, chegou cedo demais, atualizar convênio e volta sozinho ao início depois de 30 segundos parado.
- **TV sem chamada:** hora gigante e "Bem-vindo à Clínica São Paulo".
- **Assinar com certificado digital, plano contratado, lote enviado:** confirmações curtas com o próximo passo em branco.
- **Sem internet, erro e página não encontrada:** título humano, o que aconteceu e uma ação.

## Cuidados

- **Privacidade:** o totem e a TV ficam em área pública. Mostre só o primeiro nome e a inicial do sobrenome, e nunca motivo, exame ou convênio. Os quatro números do celular no totem são só o visual: confirme comigo como o paciente será identificado e trate o caso de dois pacientes com os mesmos números.
- **IA:** nada entra no prontuário sem o médico revisar e assinar. Mantenha o aviso visível.
- **Alergia e medicamento em uso** aparecem sempre com texto, nunca só com cor.
- **Acessibilidade:** teclado em tudo, foco visível (azul no claro, branco no azul), nome em todo botão de ícone, `aria-live` em chamada, cronômetro e avisos, e movimento reduzido respeitado. O cronômetro não deve ser lido a cada segundo.
- **Tamanhos:** confira em 1440, 1024 e 390px. Totem em 1080x1920. TV em 1920x1080, legível a cinco metros.

## Como conferir

Ao terminar cada tela, abra a sua versão e a imagem em `referencias/` lado a lado, no mesmo tamanho, e corrija espaço, peso, cor e raio até baterem. Confira também os estados vazio, carregando e com erro, que o protótipo nem sempre mostra.

Comece pela etapa 1. Antes de mudar qualquer arquivo, me mostre o mapa das rotas e o que você pretende alterar.

---
