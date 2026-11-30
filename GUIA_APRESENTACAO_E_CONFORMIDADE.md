# Guia de Conformidade, Decisões de Produto e Preparação para Apresentação — RPV Barbearia Shop

> **Base documental utilizada:** PDF *Desafio de Produto — Sistema de Barbearia*, histórico Git do repositório (`3118334..86b28a7` até `591d922` / `44be639`) e auditoria direta do código-fonte atual em [`sistema-barbearia/`](./sistema-barbearia) e [`frontend/`](./frontend).

Este guia foi estruturado em **etapas de leitura** para que você e seu grupo consigam:
1. Enxergar **tudo o que mudou** desde a API iniciada em aula até o produto atual;
2. Conferir **ponto a ponto** o que condiz integralmente com o PDF, o que foi adaptado estrategicamente e **quais pontos de atenção** precisam de alinhamento antes da banca;
3. Consultar **todas as perguntas do PDF já respondidas** com base no que realmente está implementado no código;
4. Entender **cada funcionalidade e o porquê de cada escolha** (inclusive o que foi removido ou reorganizado);
5. Treinar com um **simulado completo de perguntas difíceis do professor** e um **roteiro sugerido de apresentação em grupo**.

---

## Resumo Executivo: Do Projeto de Aula ao Produto Final

Quando o repositório foi iniciado em aula (até o commit `86b28a7`), existia apenas o esqueleto inicial do back-end NestJS + Prisma:
- O schema (`prisma/schema.prisma`) tinha as 6 tabelas básicas (`Empresa`, `Cliente`, `Profissional`, `Servico`, `Agendamento`, `AgendamentoServico`), **sem** `preco` nem `duracaoMinutos` em `Servico`, **com** chaves estrangeiras anuláveis (`Int?`) em tabelas multi-tenant e `precoCobrado` como `Float`;
- Apenas `Empresas` (CRUD parcial) e `Clientes.create` tinham implementação real; os módulos `Profissionais`, `Servicos` e `Agendamentos` eram templates vazios gerados pelo CLI do NestJS;
- Não havia CORS, filtro global de erros em português, seed de dados de exemplo, testes de regras de negócio nem front-end.

A partir dessa base, foi construído um **sistema completo ponta a ponta**:
- **Back-end (`sistema-barbearia/`):** API REST em NestJS 12 + TypeScript + Prisma 7 com isolamento multi-unidade (`@EmpresaId()` / header `x-empresa-id`), CORS habilitado, filtro global `AllExceptionsFilter`, modo MySQL via Docker e modo em memória (`USE_MEMORY_DB=true` com `InMemoryPrismaService` e `popularDadosEmMemoria`) já pré-populado, além de suíte E2E (`test/app.e2e-spec.ts`) validando regras de negócio.
- **Front-end (`frontend/`):** Aplicação React 19 + Vite + TypeScript + Tailwind CSS com identidade visual própria (**RPV Barbearia Shop**), rotas separadas entre **Recepção** (`/empresa/:empresaId/*`) e **Painel Administrativo** (`/admin/*`), agenda mensal + semanal + visão geral por turno/profissional, gráfico SVG metrificado de disponibilidade, busca estilo autocomplete de clientes, controle de imprevistos, histórico de preços e realocação de atendimentos ao inativar profissionais.

---

## Etapa 1 — Conformidade com o PDF: O Que Condiz, O Que Mudou e Pontos de Atenção

O PDF define **4 Pontos Fixos**, **5 Perguntas de Revisão da API** e **4 Critérios de Entrega e Avaliação**. Veja abaixo a análise honesta do estado atual em relação a cada item.

### 1.1. Os 4 Pontos Fixos do PDF ("O que já está definido")

| Ponto Fixo no PDF | O que existe hoje no código | Status | Análise e como justificar na apresentação |
|---|---|---|---|
| **1. "O sistema começa com a escolha de qual empresa será operada."** (e *"o atendente não faz login"*) | A rota `/` (`SelectEmpresaPage.tsx`) abre diretamente a tela de seleção de unidades da **RPV Barbearia Shop** (`Matriz Savassi`, `Filial Centro` e `Filial Lourdes`), **sem login bloqueante**. | ✅ **100% Conforme** | Permite que o atendente comece o turno em 1 clique ao atender o telefone. As filiais pertencem à matriz visualmente, mas operam com `empresaId` isolado. |
| **2. "Depois da escolha, a tela inicial é um dashboard com os agendamentos que ainda não foram finalizados."** | Ao clicar na unidade, `SelectEmpresaPage.tsx` e `App.tsx` redirecionam diretamente para `/empresa/:empresaId/dashboard` (`DashboardPage.tsx`), que exibe em destaque a seção **Agendamentos Ainda Não Finalizados** (`AGENDADO`, com filtro para todos em aberto, atrasados urgentes e da data, além de botões `Concluir`, `Faltou`, `Cancelar`), mais os 3 KPIs do dia e o **Gráfico Metrificado**. | ✅ **100% Conforme** | Cumpre literalmente o Ponto Fixo 2: assim que seleciona a unidade, o atendente já vê e resolve tudo o que ainda está em aberto, mantendo a um clique o atalho para `Calendário & Visão Geral`. |
| **3. "Um menu lateral dá acesso aos cenários do sistema, com submenus: Cliente, Profissional, Serviço e Agendamento, além de outros que julgarem ser necessários."** | O menu lateral principal (`AppShell.tsx`) dá acesso direto a **Dashboard**, **Agendamento**, **Cliente**, **Profissional** e **Serviço** dentro da unidade operada, sem exigir login bloqueante. *(A rota isolada `/admin` permanece opcional para gestão estrutural de novas Matrizes/Filiais com PIN `1234`.)* | ✅ **100% Conforme** | Cumpre literalmente o Ponto Fixo 3: todos os submenus exigidos pelo PDF aparecem no menu lateral principal e operam ponta a ponta mantendo proteções contra erro acidental (`ConfirmModal`, soft delete, realocação na inativação e histórico de preços). |
| **4. "No final do menu existe a opção de alterar a empresa, que leva de volta à tela de escolha."** | O rodapé do menu lateral de `AppShell.tsx` traz o botão **`Alterar empresa`**, que executa `navigate('/')` e devolve à tela inicial de escolha. | ✅ **100% Conforme** | Nomenclatura e comportamento 100% alinhados ao texto do PDF. |

---

### 1.2. As 5 Perguntas de Revisão da API (Página 3 do PDF)

| Pergunta do PDF | Situação no código atual | Onde está implementado no projeto |
|---|---|---|
| **1. O front consegue conversar com a API rodando em outra porta?** | ✅ Sim | Em `sistema-barbearia/src/main.ts`, `app.enableCors()` aceita `CORS_ORIGIN` (padrão `http://localhost:5173,http://127.0.0.1:5173`) e libera explicitamente os headers `x-empresa-id` e `x-admin-pin`, com front rodando na porta `5173` e API na `3000`. |
| **2. As regras de negócio estão protegidas na API, ou só no front?** | ✅ Na API (e refletidas no front) | `AgendamentosService`, `ProfissionaisService`, `ServicosService`, `ClientesService` e `EmpresasService` validam tudo no back-end com `ValidationPipe({ whitelist: true, transform: true })` e transações (`$transaction`): conflito de horário do barbeiro e do cliente, turno (`PRIMEIRO_TURNO` / `SEGUNDO_TURNO` / `INTEGRAL`), bloqueio por imprevisto, cálculo server-side de `fim` e congelamento de `precoCobrado`, máquina de estados de `StatusAgendamento`, bloqueio de exclusão física e `AdminGuard`. |
| **3. Uma empresa consegue enxergar dados de outra?** | ✅ Nunca | Todos os controllers de domínio exigem `@EmpresaId()` (`x-empresa-id` numérico > 0). Todas as queries filtram por `empresaId` e `AgendamentosService` valida que cliente, profissional e **todos** os serviços pertencem à mesma `empresaId` antes de gravar (retornando `404` em caso de acesso cruzado). |
| **4. O que já existe funciona mesmo? Testem cada rota antes de confiar nela.** | ✅ Validado com suíte E2E e `.http` | A suíte [`sistema-barbearia/test/app.e2e-spec.ts`](./sistema-barbearia/test/app.e2e-spec.ts) testa ponta a ponta `/`, `/health`, autenticação admin por PIN, Matriz/Filiais, isolamento multi-empresa, busca parcial de cliente, preço congelado, histórico de preços, imprevistos, turnos, soft delete, realocação na inativação e dashboard; além da coleção manual [`sistema-barbearia/routes.http`](./sistema-barbearia/routes.http). |
| **5. As mensagens de erro da API servem para ser mostradas ao atendente?** | ✅ Sim, 100% em linguagem humana | [`AllExceptionsFilter`](./sistema-barbearia/src/common/http-exception.filter.ts) intercepta erros do Prisma (`P2002`, `P2003`, `P2025`, `P1001`/`P1002`), erros de conexão e mensagens de DTO (`class-validator` em PT-BR), convertendo códigos técnicos em frases claras para a recepção. No front, [`api.ts`](./frontend/src/lib/api.ts) e [`ApiErrorBanner.tsx`](./frontend/src/components/ui/ApiErrorBanner.tsx) traduzem quedas de rede e timeouts (`12s`). |

---

### 1.3. Pontos de Atenção Críticos Antes da Apresentação (Página 3 do PDF)

O PDF exige na entrega:
- *Repositório com back-end e front-end, rodando a partir das instruções do README*;
- *README com as respostas do grupo às perguntas de produto que mais pesaram no projeto, incluindo o que foi descartado e por quê*;
- *Dados de exemplo para que o sistema possa ser testado sem cadastrar tudo à mão*;
- *Apresentação do sistema onde todos do grupo deverão obrigatoriamente apresentar*.

Na auditoria atual, o sistema e o [`README.md`](./README.md) foram alinhados aos **4 pontos fixos do PDF**, restando apenas **2 pontos operacionais** para observar na apresentação:

1. **Diferença entre o seed em memória (`seed-memory.ts`) e o seed MySQL (`prisma/seed.ts`):**
   - [`seed-memory.ts`](./sistema-barbearia/src/prisma/seed-memory.ts) (usado quando `USE_MEMORY_DB="true"`) está **100% atualizado** com **RPV Barbearia Shop**: Matriz Savassi (8 barbeiros: 4 no 1º turno + 4 no 2º turno), Filial Centro (4 barbeiros: 2 + 2), Filial Lourdes (4 barbeiros: 2 + 2), expediente `08:00`–`20:00`, atendimentos de 60 min, tabela com os preços exatos (`Corte` R$ 40, `Barba` R$ 25, `Sobrancelha` R$ 15, combos R$ 45 / R$ 55 / R$ 70), histórico de preço (R$ 35 -> R$ 40), clientes com `sobrenome` e imprevisto de exemplo.
   - Já [`prisma/seed.ts`](./sistema-barbearia/prisma/seed.ts) (executado por `pnpm db:seed` no MySQL real) ainda contém o dataset anterior (*Barbearia Dom Bigode*, *Navalha & Brasa Atelier*, clientes sem `sobrenome` explícito e 4 barbeiros sem turnos divididos).
   - **Recomendação:** Para apresentar exatamente os dados atuais da RPV Barbearia Shop sem surpresas, rode em modo memória (`USE_MEMORY_DB=true`) ou atualize `prisma/seed.ts` para espelhar `seed-memory.ts` caso vá demonstrar no MySQL.
2. **Diferença entre "seleção única de serviço/combo" no Front e suporte N:N no Back:**
   - O banco (`AgendamentoServico`) e `CreateAgendamentoDto` (`servicoIds: number[]`) continuam aceitando múltiplos serviços. No front (`AgendamentoFormDrawer.tsx`), foi escolhida **seleção única** por atendimento (`selecionarServicoUnico`) porque cada serviço e cada combo já possuem **valor único e duração fechada de 1 hora (60 min)** — evitando que o atendente marque `Corte (R$ 40)` + `Barba (R$ 25)` separadamente por R$ 65 quando o correto no catálogo é o `Combo Corte + Barba` por **R$ 55**.

---

## Etapa 2 — Perguntas de Produto do PDF: Respostas Baseadas no Sistema Desenvolvido

Abaixo estão **todas as perguntas da Página 1 e Página 2 do PDF**, com a resposta que o grupo adotou e a comprovação exata de onde isso vive no código.

### 2.1. O Atendente

1. **Quem é essa pessoa, quantos atendimentos ela registra por dia e o que mais atrapalha o trabalho dela?**
   - **Resposta de produto:** É o(a) recepcionista central da rede **RPV Barbearia Shop** (Matriz e Filiais), que atende pedidos pelo telefone, WhatsApp e presencialmente no balcão, em média **25 a 60 movimentações diárias** (novos horários, remarcações, confirmações de conclusão e faltas).
   - **O que mais atrapalha e como resolvemos:**
     - *Demora para saber quem está livre:* resolvida pela **Visão Geral de Horários por Profissional** (separada por 1º e 2º turno, com botões verdes clicáveis) na própria tela inicial de `Agendamentos` e pelo **Gráfico Metrificado** no `Dashboard`.
     - *Perder dados ao cadastrar cliente novo no meio da ligação:* resolvido com **cadastro rápido inline** dentro do `AgendamentoFormDrawer.tsx`, aproveitando o texto já digitado no campo de busca.
     - *Confundir unidades ou mexer em configurações administrativas por engano:* resolvido pelo isolamento por `empresaId`, identificação visual permanente no header/sidebar e separação estrita da rota `/admin`.

2. **Ela está com o cliente no telefone enquanto usa o sistema. O que isso muda na forma de desenhar as telas?**
   - **Fluxo enxuto sem troca de página:** A recepção abre direto em `AgendamentosPage`. Clicar no horário verde livre da `Visão Geral` abre o drawer `AgendamentoFormDrawer.tsx` já com **barbeiro, data e horário preenchidos**.
   - **Busca por autocomplete sem lista gigante:** O campo de cliente só abre sugestões conforme o atendente digita nome, sobrenome ou parte do telefone — deixando a tela limpa e rápida.
   - **Valor único e duração automática:** Ao escolher um dos 6 itens do catálogo (Corte, Barba, Sobrancelha ou Combos de 1 hora), o sistema calcula o término (`+60 min`) e exibe o valor total instantaneamente no rodapé do drawer.
   - **Bloqueio de duplo clique:** Botões exibem `"Salvando..."` / `"Processando..."` e ficam `disabled` enquanto a requisição está em curso.

3. **Como ela sabe, a todo momento, em qual empresa está trabalhando? O que acontece se ela errar de empresa?**
   - **Identificação permanente:** No `AppShell.tsx`, a sidebar exibe o bloco fixo `"Unidade em operação"` com borda dourada `#F1B014` (`Matriz Savassi`, `Filial Centro` ou `Filial Lourdes`), e o cabeçalho fixo no topo exibe o badge da unidade e o expediente (`08:00–20:00 · 1º Turno 08h–14h · 2º Turno 14h–20h`). Além disso, o subtítulo do `AgendamentoFormDrawer` reforça `"Unidade ativa: ..."` e a URL carrega `/empresa/:empresaId/...` (permitindo inclusive trabalhar em abas distintas sem colisão de estado).
   - **Se errar de empresa:** Por segurança e isolamento multi-tenant, **não existe transferência entre empresas diferentes**. O atendente não encontrará o barbeiro da outra filial; se já tiver lançado errado, ele **cancela** o agendamento na unidade incorreta (liberando o horário), clica em **`Alterar unidade`** no rodapé do menu lateral, seleciona a unidade certa e registra lá.

---

### 2.2. Dashboard (e Tela Operacional Inicial)

1. **O que o atendente precisa ver primeiro quando abre o sistema de manhã? E no meio da tarde?**
   - **De manhã (abertura às 08h):** Visualiza o **Calendário mensal** + o dia selecionado + a **Visão Geral** agrupada em **1º Turno (08:00–14:00)** e **2º Turno (14:00–20:00)** para preencher rapidamente os encaixes da manhã, além do **badge de Pendências** caso algum atendimento do dia anterior tenha ficado sem baixa.
   - **No meio da tarde:** Slots anteriores ao momento atual (respeitando tolerância de 15 minutos) ficam automaticamente marcados como **`Já encerrado`** (cinza hachurado/apagado), destacando apenas os blocos realmente disponíveis no restante do 2º turno ou eventuais **imprevistos/saídas** em vermelho. No `DashboardPage`, os 3 cards de resumo mostram em tempo real `Pendentes na data` (e faturamento previsto), `Concluídos na data` (faturamento realizado) e `Faltas / Cancelados`.

2. **O que significa, na prática, um agendamento "pendente de finalização"? O que deveria acontecer com ele?**
   - Na modelagem (`StatusAgendamento`), é todo registro ainda com status **`AGENDADO`**.
   - **Ciclo esperado:** Antes do horário acontecer, pode ser **reagendado/editado** (trocando horário, barbeiro ou serviço) ou **cancelado**. Depois que o horário de término (`fim`) passa sem que ninguém dê baixa, ele passa a ser flagado pela API com `atrasado: true`, entra na lista `atrasados` do endpoint `GET /agendamentos/dashboard` e precisa receber um desfecho definitivo do atendente: **`CONCLUIDO`**, **`FALTOU`** ou **`CANCELADO`**.

3. **Existe algo no dashboard que pede uma ação urgente? Como isso se destaca?**
   - **Sim:** os **atendimentos vencidos ainda em aberto (`atrasados`)**.
   - **Como se destacam hoje no sistema:**
     - Na barra de navegação de `AgendamentosPage`, a aba **`Pendências`** exibe um **badge numérico âmbar/laranja** sempre que `dashboard.atrasados.length > 0`, concentrando os cards urgentes com resumo de valor financeiro pendente e botões diretos de baixa (`Concluir`, `Faltou`, `Cancelar`), todos protegidos por `ConfirmModal`.
     - No `DashboardPage`, se houver atrasados, surge automaticamente no topo um **faixa de alerta dourada/âmbar** informando a quantidade, o valor acumulado sem baixa e o botão **`Resolver na aba Pendências`**.

---

### 2.3. Cliente

1. **Como o atendente encontra um cliente que já veio antes, sabendo só parte da informação?**
   - Tanto na aba **Clientes** (`ClientesPage.tsx`) quanto no input de busca dentro do **Novo Agendamento** (`AgendamentoFormDrawer.tsx`), a pesquisa dispara `GET /clientes?busca=...`.
   - No back-end (`ClientesService.findAll`), o texto é quebrado em palavras (`AND`), e cada palavra busca simultaneamente (`OR`, case-insensitive no InMemory e `contains` no Prisma) em **`nome`**, **`sobrenome`** e dígitos normalizados do **`telefone`** (então digitar `"Carlos Lima"`, `"lima"` ou apenas `"1122"` encontra `(31) 99842-1122`).
   - Cada resultado já mostra **Nome completo + Telefone formatado + data/hora do último atendimento** para desempatar nomes parecidos na hora da ligação.

2. **Quando o cliente é novo, onde e quando o cadastro acontece?**
   - **Principalmente inline durante o próprio agendamento (`AgendamentoFormDrawer.tsx`):** Se o autocomplete não encontrar o cliente (ou ao clicar em `Novo cliente`), abre-se um card dentro do mesmo drawer já pré-preenchendo **Nome**, **Sobrenome** (se digitou texto) ou **Telefone** (se digitou números). Os 3 campos são **obrigatórios** (`nome`, `sobrenome`, `telefone`). Ao salvar, o cliente é selecionado automaticamente no agendamento sem perder serviço, data ou barbeiro. Se o telefone já existir naquela unidade (`409 Conflict`), aparece o botão **"Usar cliente já cadastrado: ..."**.
   - **Secundariamente na tela `Clientes`:** Para cadastros antecipados, edição de dados ou consulta do histórico completo em **pop-up** ao clicar sobre qualquer cliente da lista.

---

### 2.4. Profissional e Serviço

1. **O que acontece com um profissional que saiu da barbearia mas tem histórico de atendimentos?**
   - **Nunca é excluído fisicamente (`DELETE` no banco)** — usa-se **soft delete (`ativo = false`)** para preservar integridade referencial e auditoria de atendimentos passados.
   - **Regra inteligente de inativação com realocação (`ProfissionaisService`):**
     - Ao clicar em **Inativar** no painel `/admin`, o front consulta `GET /profissionais/:id/pre-inativacao`.
     - Se **não houver agendamentos futuros `AGENDADO`**, inativa diretamente com `ConfirmModal` (`DELETE /profissionais/:id`).
     - Se **houver agendamentos futuros em aberto**, a API bloqueia a inativação direta (`409 Conflict`) e abre o modal **"Realocar Agendamentos ao Inativar"** (`POST /profissionais/:id/inativar`): lista cada atendimento futuro com os barbeiros ativos substitutos, **filtrando e sinalizando automaticamente quem cabe no mesmo horário/turno, quem está livre e quem tem imprevisto ou choque**. Só permite inativar após realocar todos os atendimentos futuros dentro de uma transação atômica (`$transaction`), mantendo o histórico passado vinculado ao barbeiro que saiu.

2. **O preço de um serviço mudou. O que deve acontecer com os agendamentos antigos?**
   - **Agendamentos antigos nunca mudam de valor.**
   - Quando um agendamento é criado (ou editado nos serviços), o servidor busca `servico.preco` no banco e grava uma **cópia congelada** em `AgendamentoServico.precoCobrado` (`Decimal(10, 2)`).
   - Além disso, o sistema possui a tabela **`HistoricoPrecoServico`** (`historico_precos_servicos`): toda vez que um administrador cria um serviço ou altera seu preço (`PATCH /servicos/:id`), a API grava automaticamente `precoAnterior`, `precoNovo`, `motivo` e data/hora (`alteradoEm`), exibidos na tela de Serviços através do modal **`Histórico`**. No `seed-memory.ts`, o `Corte` já traz um exemplo real: reajuste de R$ 35 para R$ 40, com atendimento antigo de R$ 35 preservado.

---

### 2.5. Agendamento

1. **Quantos cliques ou passos são aceitáveis para marcar um horário com alguém esperando na linha?**
   - **3 a 4 interações rápidas (menos de 20 segundos):**
     1. Clicar no botão verde do horário livre diretamente na **Visão Geral** (já preenche barbeiro, data e hora);
     2. Digitar nome ou telefone no input de **Cliente** e clicar no resultado (ou cadastrar ali mesmo);
     3. Escolher o **Serviço / Combo** (1 clique);
     4. Clicar em **`Confirmar Agendamento`**.

2. **Como o atendente descobre um horário livre antes de oferecer ao cliente?**
   - De **3 formas integradas**:
     1. **Visão Geral (`VisaoGeralDisponibilidade.tsx`)** abaixo do calendário: exibe todos os barbeiros ativos da unidade separados por **1º Turno** e **2º Turno** com todos os seus horários coloridos (**Verde** = livre, **Preto/Dourado** = ocupado, **Vermelho riscado** = imprevisto, **Cinza** = já encerrado) sem precisar trocar de barbeiro um por um;
     2. **Gráfico Metrificado no Dashboard (`DisponibilidadeProfissionaisChart.tsx`)**: compara a disponibilidade numérica e percentual por funcionário em cada janela de horário do dia;
     3. **Endpoint dedicado `GET /agendamentos/disponibilidade`:** retorna exatamente os slots compatíveis com a duração do serviço, o turno do barbeiro, a tolerância de passado e os bloqueios por imprevisto.

3. **O que pode dar errado ao marcar, e como o sistema avisa?**
   - Todas as barreiras existem na API (`AgendamentosService`) e retornam mensagens claras exibidas no banner vermelho do `AgendamentoFormDrawer`:
     - **Conflito com outro agendamento do barbeiro (`409`):** *"Conflito de horário: este profissional já possui agendamento das XX:XX às YY:YY (Nome)."*
     - **Conflito com agendamento simultâneo do mesmo cliente (`409`):** *"Conflito de horário: o cliente já possui outro agendamento das XX:XX às YY:YY nesta barbearia."*
     - **Profissional ausente por imprevisto (`409`):** *"Profissional indisponível das XX:XX às YY:YY por imprevisto (Motivo)."*
     - **Fora do turno do barbeiro ou fora do expediente/dia fechado (`400`):** *"Fulano atende no 1º Turno (08:00 às 14:00). Escolha um horário dentro do turno."* ou aviso de horário ultrapassado.
     - **Horário no passado (`400`):** bloqueia horários anteriores a `agora - 15 min` (mantendo 15 min de tolerância para cliente chegando no balcão).
     - **Entidade inativa ou de outra unidade (`400`/`404`):** impede agendar barbeiro/serviço inativo ou recurso de outra filial.

4. **Um agendamento termina de quantas formas diferentes? Quem decide isso, e quando?**
   - Todos nascem como **`AGENDADO`** e terminam de **3 formas diferentes** (`StatusAgendamento`):
     1. **`CONCLUIDO`**: decidido pelo atendente ao término do serviço / acerto no balcão;
     2. **`FALTOU`**: decidido pelo atendente quando o cliente não comparece após a tolerância (libera a vaga futura caso ainda haja tempo e contabiliza falta no histórico do cliente);
     3. **`CANCELADO`**: decidido pelo atendente quando o cliente ou barbearia avisa desistência antes do horário (libera a vaga imediatamente para encaixe).
   - Após finalizado, o status torna-se terminal na recepção (`409` na API se tentar alterar novamente via `/status`). Apenas o administrador possui rota controlada (`PATCH /agendamentos/:id/reabrir` com `AdminGuard`) caso precise corrigir um erro excepcional.

---

### 2.6. Erros e Casos Estranhos

1. **O que o atendente vê quando a API está fora do ar, demora ou recusa uma operação?**
   - **API fora do ar / queda de servidor / erro 503:** O `AppShell` monitora `GET /health` a cada 30s e escuta falhas de requisição (`subscribeApiHealth`), exibindo o indicador **`Sem conexão com o servidor`** no cabeçalho e o componente `ApiErrorBanner` (*"Não foi possível conectar ao servidor / Sem conexão com o servidor no momento. Verifique sua internet ou tente novamente em instantes."*) com botão **`Tentar novamente`**. No formulário, **os dados digitados não são apagados**.
   - **API demora (lentidão):** O helper `request()` em `frontend/src/lib/api.ts` aplica **`AbortController` com timeout de 12 segundos**, exibindo *"O sistema demorou mais que o esperado para responder. Tente novamente."* — evitando spinner infinito — e desabilita botões durante o envio.
   - **API recusa (400 / 403 / 404 / 409):** O erro devolvido pelo back-end já vem humanizado via DTO + `AllExceptionsFilter` (ex.: nenhum código `P2002`, stacktrace ou jargão HTTP cru é exposto ao usuário).

2. **Quais ações não podem ser desfeitas, e como o sistema protege o atendente de um clique errado?**
   - **Ações críticas/irreversíveis:**
     - Finalizar um agendamento como **`CONCLUIDO`**, **`FALTOU`** ou **`CANCELADO`** (bloqueia alterações comuns depois na recepção);
     - **Inativar** unidade, serviço ou profissional (especialmente quando há realocação em lote);
     - **Excluir cliente sem agendamentos** ou **liberar bloqueio de imprevisto**.
   - **Proteções implementadas:**
     - **`ConfirmModal.tsx`** explícito com resumo (nome do cliente, data, hora, barbeiro e valor) antes de concluir, marcar falta ou cancelar, e antes de inativar unidades/profissionais/serviços;
     - **Proibição de exclusão física** na API para agendamentos (`DELETE /agendamentos/:id` retorna `400`), clientes com histórico (`DELETE /clientes/:id` retorna `409`), serviços e barbeiros (soft delete);
     - **Separação da rota `/admin`** impedindo que a recepção apague/altere profissionais, serviços ou unidades acidentalmente.

---

## Etapa 3 — Detalhamento de Cada Funcionalidade e o Porquê das Alterações

### 3.1. Identidade Visual e Nomenclatura (`RPV Barbearia Shop`)
- **O que foi feito:** Identidade visual inspirada na referência *Haridade Barber Shop* adaptada com o logotipo oficial enviado (`/logo-rpv.png`), batizando a marca de **RPV Barbearia Shop — Since 2026**, com paleta **Cosmic Latte (`#F8F5E3`)**, **Walnut Brown (`#605C4E`)**, **Obsidian (`#211C0D`)** e **Dourado/Âmbar (`#F1B014`)**, além das fontes **Oswald** (títulos editoriais), **Plus Jakarta Sans** (leitura operacional) e **JetBrains Mono** (horários e preços tabulares em `tabular-nums-mono`).
- **Por que alteramos:** A primeira identidade era genérica e não refletia o posicionamento visual de barbearia pedido pelo grupo. Além disso, o termo genérico "Filial / Empresa" foi padronizado como **Unidade** dentro da mesma rede `RPV Barbearia Shop` (`Matriz Savassi`, `Filial Centro`, `Filial Lourdes`) para refletir como o atendente fala na prática.

### 3.2. Tela Padrão em `Agendamentos` + Troca de Ordem (`Calendário` primeiro, `Visão Geral` abaixo) + Aba `Pendências`
- **O que foi feito:**
  - `/empresa/:empresaId` redireciona para `/empresa/:empresaId/agendamentos` (`AgendamentosPage.tsx`).
  - A barra superior de abas oferece **`Calendário`** (padrão), **`Semana`**, **`Histórico`** e **`Pendências`** (com badge de contagem de vencidos).
  - Abaixo do calendário mensal (ou da semana/histórico) aparece a seção **`Visão Geral — Horários Disponíveis por Profissional`**.
  - A antiga noção de **"Cadeiras"** foi removida por ser redundante.
- **Por que alteramos:**
  - Colocar `Agendamentos` como tela padrão coloca o atendente imediatamente no fluxo principal de atendimento ao telefone.
  - Inverter para **`Calendário` em cima e `Visão Geral` embaixo** dá primeiro a noção macro do mês/semana e, logo abaixo, o detalhe operacional clicável por turno e barbeiro — sem precisar trocar de profissional em um `<select>` para descobrir quem tem horário livre.
  - Mover os atrasados para uma **aba separada `Pendências`** evitou que um bloco grande de alertas empurrasse o calendário para baixo todos os dias, mantendo a urgência visível pelo badge numérico.
  - Remover **"Cadeiras"** eliminou redundância, já que cada barbeiro ativo já representa 1 posto de atendimento simultâneo naquele horário.

### 3.3. Catálogo de Serviços Padronizado (1h e Valor Único) + Histórico de Alteração de Preços
- **O que foi feito:**
  - Padronização do catálogo das unidades em **60 minutos** por atendimento e valores únicos:
    - `Corte`: **R$ 40,00**
    - `Barba`: **R$ 25,00**
    - `Sobrancelha`: **R$ 15,00**
    - `Combo Corte + Sobrancelha`: **R$ 45,00**
    - `Combo Corte + Barba`: **R$ 55,00**
    - `Combo Corte + Barba + Sobrancelha`: **R$ 70,00**
  - Criado o modelo `HistoricoPrecoServico` no Prisma (`schema.prisma`), o registro transacional em `ServicosService`, a rota `GET /servicos/:id/historico-precos` e o modal de linha do tempo de reajustes em `ServicosPage.tsx` (mostrando variação em R$, percentual e motivo).
- **Por que alteramos:** Preços fechados em combos e duração uniforme de 1h simplificam a comunicação por telefone, eliminam soma errada de valores no balcão (seleção única no front) e atendem com auditabilidade à pergunta do PDF sobre mudança de preços sem afetar `AgendamentoServico.precoCobrado` de atendimentos passados.

### 3.4. Expediente `08h–20h`, Dois Turnos (`08h–14h` / `14h–20h`), Dimensionamento da Equipe e Imprevistos
- **O que foi feito:**
  - `Empresa` recebeu `horarioAbertura` (`"08:00"`), `horarioFechamento` (`"20:00"`), `intervaloMinutos` (`60`) e `diasFuncionamento`.
  - `Profissional` recebeu o enum `TurnoProfissional` (`PRIMEIRO_TURNO` 08h–14h, `SEGUNDO_TURNO` 14h–20h, `INTEGRAL` 08h–20h).
  - O `seed-memory.ts` dimensiona a **Matriz Savassi com 8 funcionários** (4 no 1º turno + 4 no 2º turno) e **cada Filial (Centro e Lourdes) com 4 funcionários** (2 no 1º turno + 2 no 2º turno).
  - Criada a entidade `BloqueioProfissional` e as rotas `/profissionais/:id/imprevistos`, `/profissionais/imprevistos` e `ImprevistoModal.tsx` (com atalhos *Turno inteiro*, *Restante do dia* e *Personalizado*), bloqueando disponibilidade futura e avisando se já existirem clientes agendados na janela afetada.
- **Por que alteramos:** Sem turnos e sem imprevistos, o sistema ofereceria às 18h um barbeiro que só trabalha até 14h ou permitiria marcar clientes para um profissional que precisou ir ao médico ou sair mais cedo.

### 3.5. Gráfico Metrificado no Dashboard (Sem Card de Capacidade) e Pop-up em Clientes (Sem Card de Instrução)
- **O que foi feito:**
  - `DashboardPage.tsx` mantém 3 cards financeiros/operacionais objetivos e o componente `DisponibilidadeProfissionaisChart.tsx`, que desenha um **gráfico SVG de barras agrupadas metrificado no eixo Y** comparando horários livres vs. ocupados/imprevistos por funcionário, régua percentual `0%–100%` e matriz horária clicável. O antigo card de *"Capacidade da equipe"* foi removido.
  - `ClientesPage.tsx` removeu o card fixo de instrução e passou a abrir um **pop-up modal** ao clicar em qualquer cliente da lista, exibindo dados cadastrais, observações, contadores (total, concluídos, faltas) e histórico completo de atendimentos.
- **Por que alteramos:** O card de capacidade da equipe duplicava informações já visíveis com muito mais precisão no gráfico metrificado; e o card de instrução em Clientes ocupava espaço de tela desnecessário quando um clique na linha já resolve com um pop-up focado no histórico.

### 3.6. Busca por Input em Clientes, Campos Obrigatórios e Separação de Rotas (`/empresa` vs `/admin`)
- **O que foi feito:**
  - `AgendamentoFormDrawer.tsx` substituiu qualquer lista aberta fixa por um **input de busca estilo autocomplete** (só busca quando o atendente digita).
  - `CreateClienteDto` e formulários exigem **`nome`**, **`sobrenome`** e **`telefone`** válidos (10 ou 11 dígitos após normalização).
  - O menu lateral principal (`AppShell.tsx`) concentra os 4 cenários exigidos no PDF (`Agendamento`, `Cliente`, `Profissional`, `Serviço`) além do `Dashboard` inicial sem exigir login; a rota `/admin` (`AdminShell.tsx` + `AdminGuard`) permanece reservada à criação estrutural de novas Unidades/Filiais sem poluir a tela do atendente.
- **Por que alteramos:** Lista aberta de clientes exporia cadastros sem necessidade e poluiria o modal de agendamento; sobrenome e telefone obrigatórios evitam homônimos como dois "João"; e manter `Dashboard`, `Agendamento`, `Cliente`, `Profissional` e `Serviço` no menu lateral garante aderência literal aos 4 pontos fixos do PDF mantendo ações críticas protegidas por `ConfirmModal`.

### 3.7. Humanização de Erros Técnicos
- **O que foi feito:** Em todo o back-end (`AllExceptionsFilter` + DTOs + Services) e front-end (`api.ts` + `ApiErrorBanner.tsx`), códigos técnicos de banco/rede (`P2002`, `ECONNREFUSED`, `409 Conflict`, `AbortError`) foram traduzidos para mensagens humanas em português orientando a ação prática da recepção.
- **Por que alteramos:** O atendente da recepção não é usuário técnico e precisa entender na hora, durante uma ligação, se caiu a internet/servidor ou se apenas houve choque de horário.

---

## Etapa 4 — Possíveis Perguntas do Professor na Apresentação (e Como Responder)

### 4.1. Perguntas de Produto e Alinhamento com o PDF

**1. "Como o sistema respeita os 4 pontos fixos definidos no PDF?"**
> **Como responder:**
> *"O sistema segue literalmente os 4 pontos fixos: (1) abre na seleção de unidade sem login (`SelectEmpresaPage`), (2) redireciona imediatamente para o `Dashboard` exibindo todos os agendamentos ainda não finalizados (`AGENDADO`), com destaque nos atrasados e botões rápidos de finalização, (3) oferece o menu lateral com `Dashboard`, `Agendamento`, `Cliente`, `Profissional` e `Serviço` operacionais na unidade, e (4) traz no rodapé do menu o botão `Alterar empresa` retornando à tela de escolha."*

**2. "Onde ficam os cadastros de novas Matrizes/Filiais (empresas)?"**
> **Como responder:**
> *"Na rota administrativa dedicada (`/admin`), protegida pelo `AdminGuard` (`x-admin-pin`), para não misturar a operação diária da unidade com alterações estruturais de CNPJ e criação de novas filiais da rede — mantendo o menu lateral da operação limpo e focado nos 4 pontos fixos do PDF."*

**3. "Para que serve o Gráfico Metrificado e a Visão Geral? Como eles atendem à regra do PDF de 'uma funcionalidade a mais só vale ponto se resolver um problema do atendente'?"**
> **Como responder:**
> *"No PDF, uma das principais perguntas é: 'Como o atendente descobre um horário livre com alguém esperando na linha sem atrapalhar o trabalho?'. Antes, seria necessário escolher um profissional por vez em um dropdown para testar horários. A **Visão Geral** resolve o atendimento imediato permitindo bater o olho em todos os barbeiros do 1º e 2º turno da unidade e clicar direto no horário verde livre. Já o **Gráfico Metrificado no Dashboard** resolve a visualização gerencial e de distribuição de carga da equipe, comparando quantos horários disponíveis e ocupados cada profissional ainda tem no dia — inclusive descontando imprevistos — e permitindo clicar direto para agendar."*

**4. "Por que vocês removeram a funcionalidade de Cadeiras, o card de Capacidade de Equipe e o card de Instruções em Clientes?"**
> **Como responder:**
> *"Durante a revisão de usabilidade, identificamos redundâncias que competiam pela atenção do atendente: cada barbeiro ativo no turno já representa uma posição real de atendimento simultâneo, então 'cadeiras' duplicava o conceito de profissionais; o 'card de capacidade' resumia mal o que o Gráfico Metrificado já mostra com precisão por barbeiro; e o 'card de instruções' em Clientes ocupava área útil quando clicar no cliente já abre diretamente o pop-up com suas informações e histórico."*

---

### 4.2. Perguntas de Regras de Negócio e Casos de Borda

**5. "Se eu alterar o preço do Corte de R$ 40 para R$ 50 hoje no Admin, o que acontece com o faturamento de quem já cortou na semana passada?"**
> **Como responder:**
> *"Nada é alterado nos agendamentos passados. A tabela intermediária `AgendamentoServico` possui a coluna `precoCobrado` (`Decimal(10, 2)`), gravada pelo back-end no instante em que o agendamento é criado. Além disso, a alteração de preço no `ServicosService` cria automaticamente um registro em `HistoricoPrecoServico` dentro de transação, registrando o preço anterior, o novo preço, a data e o motivo do reajuste para auditoria."*

**6. "E se um barbeiro pedir demissão ou sair da barbearia tendo 5 agendamentos marcados para os próximos dias?"**
> **Como responder:**
> *"Nunca fazemos exclusão física no banco para não quebrar o histórico passado. Ao tentar inativar pelo painel Admin, o sistema consulta `GET /profissionais/:id/pre-inativacao`. Se houver agendamentos futuros com status `AGENDADO`, a API bloqueia a inativação direta (`409`) e o modal exibe cada atendimento futuro junto com a lista de substitutos da mesma unidade, indicando quem é compatível com o horário e turno e quem já está livre (sem conflito de agenda nem imprevisto). Dentro de uma única transação (`$transaction`), todos os atendimentos são transferidos e o barbeiro passa a `ativo = false`."*

**7. "Como vocês tratam quando um barbeiro precisa ir embora no meio do expediente por uma emergência?"**
> **Como responder:**
> *"Implementamos o controle de **Imprevistos / Saídas** (`BloqueioProfissional`), acessível diretamente na Visão Geral para a recepção reagir rápido sem depender do Admin. Ao registrar um bloqueio (ex.: 15h às 20h, motivo médico), a API bloqueia imediatamente esses horários na disponibilidade e no `POST /agendamentos` (`409`), além de retornar na resposta quais clientes já estavam agendados naquela janela para a recepção entrar em contato e remarcar."*

**8. "Se duas recepções da mesma unidade clicarem no mesmo horário ao mesmo tempo, marca duplicado?"**
> **Como responder:**
> *"Não. A validação de conflito não fica apenas no front-end: `AgendamentosService.create` e `update` executam dentro de `this.prisma.$transaction`, checando sobreposição (`inicio < fim && fim > inicio`) contra outros agendamentos ativos (`AGENDADO` ou `CONCLUIDO`), contra `BloqueioProfissional` e também verificando se o próprio cliente não possui outro agendamento no mesmo horário na unidade. Quem confirmar por último recebe `409 Conflict` com uma frase clara informando o horário já ocupado."*

**9. "Uma filial consegue ver os clientes ou barbeiros da matriz?"**
> **Como responder:**
> *"Não. Embora `Matriz Savassi`, `Filial Centro` e `Filial Lourdes` compartilhem o nome da marca `RPV Barbearia Shop` e estejam ligadas visualmente via `matrizId`, cada unidade possui seu próprio `empresaId`. Toda rota operacional exige o header `x-empresa-id` via decorator `@EmpresaId()`, e todas as consultas e gravações garantem que cliente, profissional, bloqueio e serviço pertençam ao mesmo `empresaId`."*

---

### 4.3. Perguntas Técnicas de Back-end, Banco e Front-end

**10. "Como vocês garantiram que `Hoje` ou horários das 20h no Brasil não quebrem por causa do fuso horário UTC no servidor?"**
> **Como responder:**
> *"Em vez de depender da timezone da máquina onde o servidor roda, centralizamos o cálculo no módulo [`timezone.ts`](./sistema-barbearia/src/common/timezone.ts) fixado para `America/Sao_Paulo` (`UTC-3`). Tanto a construção do intervalo do dia (`obterIntervaloDiaBrasil`) quanto a verificação de turnos (`08:00–14:00` e `14:00–20:00`) e a exibição no front usam exatamente o horário civil brasileiro."*

**11. "Por que existe um `InMemoryPrismaService` além do `PrismaService` com MySQL?"**
> **Como responder:**
> *"Para que o projeto possa ser testado, validado em suíte E2E (`vitest`) e apresentado em qualquer computador em segundos via `USE_MEMORY_DB=true` sem depender de Docker ou MySQL instalado na máquina, mantendo a mesma interface de queries, transações (`$transaction`) e regras de negócio do `PrismaService` real."*

**12. "Como o back-end protege as rotas administrativas sem existir login de atendente?"**
> **Como responder:**
> *"Na API, criamos o [`AdminGuard`](./sistema-barbearia/src/common/admin.guard.ts), aplicado com `@UseGuards(AdminGuard)` nas rotas estruturais (`Empresas` escrita, `Profissionais` cadastro/edição/inativação, `Serviços` cadastro/edição/inativação e `PATCH /agendamentos/:id/reabrir`). Esse guard valida o header `x-admin-pin` contra `ADMIN_PIN` no ambiente (padrão `1234`), enquanto o endpoint `POST /admin/verificar-pin` autentica o PIN digitado no `AdminShell` e o salva em `sessionStorage` apenas durante a sessão do navegador."*

**13. "Por que usaram seleção única no modal de agendamento se o banco tem tabela N:N `AgendamentoServico`?"**
> **Como responder:**
> *"O banco e o back-end suportam N:N por preservação arquitetural e consistência com o schema da aula. No front-end, adotamos seleção única por atendimento porque a regra de negócio da barbearia definiu preço único e duração padrão de 1 hora por serviço ou combo fechado — por exemplo, se o cliente quer Corte + Barba, o atendente seleciona `Combo Corte + Barba` por R$ 55 em vez de somar R$ 40 + R$ 25 avulsos por R$ 65."*

**14. "Por que o cliente tem `sobrenome` separado e telefone normalizado?"**
> **Como responder:**
> *"Porque em agendas reais vários clientes têm o mesmo primeiro nome. Exigir `nome`, `sobrenome` e `telefone` no DTO (`CreateClienteDto`) e na UI evita ambiguidades. E o `normalizarDigitos` remove máscara no servidor antes de validar `^\d{10,11}$` e gravar o índice único `(empresaId, telefone)`, permitindo buscar por qualquer trecho do número sem o usuário ter que digitar parênteses ou hífen."*

---

## Etapa 5 — Roteiro Sugerido para Apresentação em Grupo

Como o PDF exige que **todos do grupo apresentem**, uma divisão objetiva em 4 blocos (aprox. 2–3 minutos por integrante) garante fluidez e demonstra domínio de ponta a ponta:

1. **Integrante 1 — Visão de Produto, Seleção de Unidade e Navegação:**
   - Explica o problema do atendente (sem login bloqueante, 1 clique para operar, RPV Barbearia Shop dividida em Matriz e Filiais, botão `Alterar unidade` no rodapé do menu).
   - Mostra o isolamento multi-unidade na prática (`x-empresa-id` e troca de unidade sem misturar clientes/barbeiros).
2. **Integrante 2 — Fluxo Principal na Recepção (Agendamentos, Visão Geral, Imprevistos e Clientes):**
   - Demonstra `Calendário` + `Visão Geral` por 1º Turno (08h–14h) e 2º Turno (14h–20h).
   - Clica num slot verde livre, demonstra busca autocomplete + cadastro rápido inline com sobrenome/telefone obrigatórios, seleciona um serviço/combo (R$ 40 / R$ 55 / R$ 70) e confirma.
   - Registra um **Imprevisto** na hora e mostra o bloqueio imediato no slot.
   - Abre a aba **Clientes** e clica em um cliente para exibir o **pop-up de histórico**.
3. **Integrante 3 — Pendências, Finalizações e Dashboard Metrificado:**
   - Abre a aba **Pendências**, explica o que significa `AGENDADO` vencido e dá baixa com `ConfirmModal` (`Concluir` / `Faltou` / `Cancelar`).
   - Navega para **Dashboard**, apresenta os 3 KPIs do dia e explica o **Gráfico SVG Metrificado** por profissional e a filtragem por duração de serviço.
4. **Integrante 4 — Painel Administrativo (`/admin`) e Arquitetura Back-end / Testes:**
   - Acessa `/admin` com PIN (`1234`), mostra a segregação de papéis (`AdminGuard`), cadastra/edita um serviço alterando preço e abre o **Histórico de Preços** provando que agendamentos antigos preservam `precoCobrado`.
   - Demonstra a **inativação de barbeiro com realocação** de agendamentos futuros dentro de transação.
   - Fecha apresentando rapidamente a arquitetura NestJS + Prisma + `AllExceptionsFilter` (erros em linguagem humana) + suíte E2E (`test/app.e2e-spec.ts`).

---

## Checklist Rápido Antes da Entrega Final

- [ ] Verificar se o [`README.md`](./README.md) na raiz será atualizado antes da banca para refletir a marca **RPV Barbearia Shop**, as rotas atuais (`/empresa/:id/agendamentos` e `/admin`), o catálogo de 1 hora e a lista do que foi descartado (cadeiras, card de capacidade, card de instrução em clientes, botão admin na recepção).
- [ ] Decidir se a demonstração rodará em modo memória (`USE_MEMORY_DB=true` — já alinhado 100% em [`seed-memory.ts`](./sistema-barbearia/src/prisma/seed-memory.ts)) ou MySQL real (neste caso, atualizar [`prisma/seed.ts`](./sistema-barbearia/prisma/seed.ts) para espelhar os mesmos dados da RPV Barbearia Shop).
- [ ] Testar antes de apresentar: subir a API (porta `3000`) e o Front-end (porta `5173`), conferir no navegador os cenários do roteiro acima e simular desconectar a API para mostrar a mensagem humana (`Sem conexão com o servidor`).
