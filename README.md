# RPV Barbearia Shop — Sistema de Gestão e Agenda

Produto completo de recepção, agenda estilo calendário com visão geral por turnos e gestão multi-unidades (**Matriz & Filiais**), desenvolvido para o desafio **Desafio de Produto — Sistema de Barbearia**.

- **Back-end ([`backend/`](./backend)):** API REST em NestJS 12, TypeScript 6, Prisma 7 (`@prisma/adapter-mariadb`), MySQL 8.4 (ou modo em memória pré-populado via `USE_MEMORY_DB="true"`), Vitest 4, Supertest 7 e Oxlint.
- **Front-end ([`frontend/`](./frontend)):** Aplicação operacional em React 19, React Router 7, Vite 6, TypeScript 5.8, Tailwind CSS v4 e Lucide React (**RPV Barbearia Shop — Since 2026**).

---

## Sumário

1. [Estrutura do Repositório](#estrutura-do-repositório)
2. [Como Rodar o Projeto do Zero](#como-rodar-o-projeto-do-zero)
3. [Variáveis de Ambiente](#variáveis-de-ambiente)
4. [Dados de Exemplo Pré-carregados (Seed)](#dados-de-exemplo-pré-carregados-seed)
5. [Aderência aos 4 Pontos Fixos do Desafio](#aderência-aos-4-pontos-fixos-do-desafio)
6. [Respostas às Perguntas de Produto](#respostas-às-perguntas-de-produto)
7. [O Que Foi Descartado e Por Quê](#o-que-foi-descartado-e-por-quê)
8. [Funcionalidades Extras e Problema Resolvido](#funcionalidades-extras-e-problema-resolvido)
9. [Revisão da API (5 Perguntas do Desafio)](#revisão-da-api-5-perguntas-do-desafio)
10. [Testes, Lint e Build](#testes-lint-e-build)

---

## Estrutura do Repositório

```text
.
├── backend/                               # API NestJS + Prisma 7 + Vitest
│   ├── prisma/                            # schema.prisma, migrations e seed.ts (MySQL)
│   ├── src/                               # Módulos (admin, empresas, clientes, profissionais, servicos, agendamentos)
│   ├── test/                              # Testes E2E (app.e2e-spec.ts)
│   ├── docker-compose.yml                 # Container MySQL 8.4
│   └── routes.http                        # Coleção de requisições HTTP da API
├── frontend/                              # Aplicação React + Vite + Tailwind CSS v4
│   ├── public/logo-rpv.svg                # Identidade visual minimalista RPV Barbearia Shop
│   ├── src/pages/                         # Seleção de unidade, dashboard, agenda, clientes, equipe, serviços e admin
│   └── src/components/                    # Calendário, visão geral, gráfico, imprevistos e modais
├── docs/prints/                           # Capturas de tela do sistema
├── GUIA_APRESENTACAO_E_CONFORMIDADE.md    # Guia completo de estudo e conformidade
├── RESUMO_ALTERACOES_ESTUDO.md            # Resumo rápido das alterações para apresentação
└── README.md
```

---

## Como Rodar o Projeto do Zero

### Pré-requisitos

- **Node.js** `>= 20` (testado com Node 22)
- **pnpm** (`corepack enable` ou `corepack pnpm`)
- **Docker + Docker Compose** ou **MySQL 8+ / MariaDB** local *(dispensável se usar o modo em memória)*

> Os arquivos `pnpm-workspace.yaml` de `backend/` e `frontend/` já trazem `allowBuilds` configurado para `@prisma/engines`, `esbuild` e `prisma` no pnpm 12+.

### Opção 1: Modo Rápido em Memória (Sem Banco de Dados Externo)

Ideal para testar imediatamente todas as telas e dados de exemplo em **Linux, macOS e Windows PowerShell** sem precisar subir MySQL:

```bash
# Terminal 1 — Back-end em memória pré-populado (porta 3000)
cd backend
cp .env.example .env
# (Opcional) No .env, defina USE_MEMORY_DB="true" para usar `pnpm run start:dev` direto
pnpm install
pnpm run prisma:generate
pnpm run start:dev:memory

# Terminal 2 — Front-end (porta 5173)
cd frontend
cp .env.example .env
pnpm install
pnpm run dev
```

- **Recepção / Atendente:** http://localhost:5173
- **Painel Administrativo:** http://localhost:5173/admin *(PIN padrão: `1234`)*
- **API / Health Check:** http://localhost:3000/health

### Opção 2: Modo Completo com MySQL (Docker ou Local)

#### 1. Preparar o banco de dados (MySQL)

```bash
cd backend
cp .env.example .env
docker compose up -d
```

O `docker-compose.yml` sobe uma instância `mysql:8.4` na porta `3306` com banco `sistema_barbearia`, usuário `barbearia` (`barbearia123`) e senha `root` para `root`. Ajuste `backend/.env` (ou aponte `DATABASE_URL` para seu MySQL local):

```env
USE_MEMORY_DB="false"
DATABASE_URL="mysql://barbearia:barbearia123@localhost:3306/sistema_barbearia"
```

#### 2. Instalar dependências, sincronizar schema e popular dados (`Seed`)

```bash
cd backend
pnpm install
pnpm run prisma:generate
pnpm exec prisma db push --config prisma7.config.ts
pnpm run db:seed
```

#### 3. Iniciar a API (porta `3000`) e o Front-end (porta `5173`)

```bash
# Terminal 1 — Back-end
cd backend
pnpm run start:dev

# Terminal 2 — Front-end
cd frontend
cp .env.example .env
pnpm install
pnpm run dev
```

Acesse no navegador: **http://localhost:5173**.

---

## Variáveis de Ambiente

### Back-end (`backend/.env`)

| Variável | Padrão (`.env.example`) | Descrição |
|---|---|---|
| `USE_MEMORY_DB` | `"false"` | Se `"true"` (ou se `DATABASE_URL` estiver vazia), roda com `InMemoryPrismaService` |
| `DATABASE_URL` | `mysql://usuario:senha@localhost:3306/sistema_barbearia` | String de conexão MySQL/MariaDB |
| `PORT` | `3000` | Porta HTTP da API NestJS |
| `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Origens permitidas no CORS (separadas por vírgula) |
| `ADMIN_PIN` | `""` *(assume `1234`)* | PIN validado por `POST /admin/verificar-pin` e pelo `AdminGuard` (`x-admin-pin`) |

### Front-end (`frontend/.env`)

| Variável | Padrão (`.env.example`) | Descrição |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000` | URL base da API consumida pelo painel web |

---

## Dados de Exemplo Pré-carregados (Seed)

Tanto o modo em memória ([`backend/src/prisma/seed-memory.ts`](backend/src/prisma/seed-memory.ts)) quanto o seed do MySQL ([`backend/prisma/seed.ts`](backend/prisma/seed.ts)) criam exatamente o mesmo conjunto realista de dados para teste imediato sem cadastro manual:

- **Rede RPV Barbearia Shop (`08:00` às `20:00`, intervalo de `60` min):**
  - **Matriz Savassi:** 8 barbeiros (4 no 1º turno `08h–14h` e 4 no 2º turno `14h–20h`).
  - **Filial Centro:** 4 barbeiros (2 no 1º turno e 2 no 2º turno).
  - **Filial Lourdes:** 4 barbeiros (2 no 1º turno e 2 no 2º turno).
- **Catálogo de serviços (duração padrão de 60 min):**
  - `Corte` (R$ 40,00 — com histórico de reajuste de R$ 35,00 para R$ 40,00)
  - `Barba` (R$ 25,00)
  - `Sobrancelha` (R$ 15,00)
  - `Combo Corte + Sobrancelha` (R$ 45,00)
  - `Combo Corte + Barba` (R$ 55,00)
  - `Combo Corte + Barba + Sobrancelha` (R$ 70,00)
- **Movimentação realista:** clientes com `nome`, `sobrenome` e `telefone` normalizado, bloqueio por imprevisto de exemplo, agendamentos concluídos no passado preservando o preço antigo (`R$ 35,00`), pendências atrasadas para testar baixa imediata no Dashboard e horários futuros ocupados/livres.

---

## Aderência aos 4 Pontos Fixos do Desafio

1. **Escolha inicial da empresa:** O sistema abre em `/` (`SelectEmpresaPage`), exibindo a **RPV Barbearia Shop** dividida entre **Matriz Savassi** e **Filiais (Centro e Lourdes)**, sem tela de login bloqueante.
2. **Dashboard inicial com agendamentos não finalizados:** Ao escolher uma unidade, o sistema navega imediatamente para `/empresa/:empresaId/dashboard` (`DashboardPage`), destacando todos os **agendamentos ainda não finalizados (`AGENDADO`)** — com filtro de `Atrasados urgentes`, valor em aberto e botões de baixa (`Concluir`, `Faltou`, `Cancelar`) protegidos por modal de confirmação —, além dos indicadores do dia e do gráfico de disponibilidade.
3. **Menu lateral completo:** Dá acesso direto a **Dashboard**, **Agendamento**, **Cliente**, **Profissional** e **Serviço** dentro da unidade operada (`AppShell`). *(A rota `/admin` permanece separada para gestão estrutural de Matrizes/Filiais com PIN `1234`.)*
4. **Alterar empresa no final do menu:** No rodapé do menu lateral existe o botão **`Alterar empresa`**, que retorna à tela de escolha (`/`).

---

## Respostas às Perguntas de Produto

### 1. O Atendente

- **Quem é essa pessoa, quantos atendimentos registra por dia e o que mais atrapalha o trabalho dela?**
  - É o(a) recepcionista da rede **RPV Barbearia Shop**, que atende solicitações por telefone, WhatsApp e presencialmente no balcão, registrando em média **25 a 60 movimentações diárias** (marcações, remarcações, confirmações de conclusão e faltas).
  - O que mais atrapalha no dia a dia: (1) perder tempo testando barbeiro por barbeiro para achar horário vago, (2) precisar sair da tela de agendamento para cadastrar um cliente novo no meio da ligação, (3) esquecer atendimentos antigos sem baixa e (4) lançar dados na unidade errada.
- **Ela está com o cliente no telefone enquanto usa o sistema. O que isso muda na forma de desenhar as telas?**
  - Tudo foi pensado para fluxo rápido em **uma única tela**: clicar em um horário verde na **Visão Geral** abre o drawer lateral (`AgendamentoFormDrawer`) já com barbeiro, data e hora preenchidos.
  - A busca de cliente usa **autocomplete** (sem lista gigante exposta) e oferece **mini-cadastro inline** aproveitando o que já foi digitado.
  - Os serviços têm **duração padrão de 60 min** e **valor único** calculado na hora no rodapé, com botões bloqueados durante o salvamento (`Salvando...`) para evitar duplo clique.
- **Como ela sabe, a todo momento, em qual empresa está trabalhando? O que acontece se ela errar de empresa?**
  - A barra lateral escura (`AppShell`) fixa o card **"Unidade em operação"** e o cabeçalho exibe a unidade ativa e seu expediente (`08:00–20:00`). Além disso, a rota da URL (`/empresa/:empresaId/...`) e o subtítulo do formulário de agendamento reforçam a unidade ativa, permitindo até operar unidades diferentes em abas separadas sem colisão.
  - Se o atendente perceber que lançou na unidade errada, como os dados são isolados por `empresaId`, ele **cancela** o agendamento na unidade incorreta (liberando a vaga), clica em **`Alterar empresa`** no final do menu, entra na unidade certa e registra lá.

### 2. Dashboard

- **O que o atendente precisa ver primeiro quando abre o sistema de manhã? E no meio da tarde?**
  - **De manhã:** pendências de dias anteriores que ficaram sem baixa + visão dos horários livres do 1º Turno (`08h–14h`) e 2º Turno (`14h–20h`) para encaixar as primeiras ligações.
  - **No meio da tarde:** atendimentos atrasados do próprio dia que ainda estão como `AGENDADO` e apenas os blocos futuros ainda válidos (horários anteriores ao momento atual ficam automaticamente marcados como encerrados, respeitando `15` min de tolerância para encaixes de balcão).
- **O que significa, na prática, um agendamento "pendente de finalização"? O que deveria acontecer com ele?**
  - É todo registro com status **`AGENDADO`**. Antes da hora marcada, ele pode ser editado/reagendado ou cancelado; após o horário de término (`fim`), o back-end o marca como `atrasado: true` até receber um desfecho definitivo (**`CONCLUIDO`**, **`FALTOU`** ou **`CANCELADO`**).
- **Existe algo no dashboard que pede uma ação urgente? Como isso se destaca?**
  - Sim: os **agendamentos vencidos ainda em aberto (`atrasados`)**. Eles aparecem logo na entrada no `DashboardPage` com filtro dedicado **`Atrasados urgentes`**, destaque em âmbar (`border-l-amber-500`), total financeiro em aberto e ações imediatas de baixa; na tela de **Agendamento**, a aba **`Pendências`** também exibe um badge numérico âmbar sempre que há atrasos.

### 3. Cliente

- **Como o atendente encontra um cliente que já veio antes, sabendo só parte da informação?**
  - O campo de busca (`GET /clientes?busca=...`) divide o termo em palavras (`AND`) e procura simultaneamente em **`nome`**, **`sobrenome`** e dígitos normalizados do **`telefone`** (`ClientesService.findAll`). Digitar `"lima"` ou `"1122"` já encontra o cliente, exibindo também o telefone formatado e a data do último atendimento para desempatar homônimos.
- **Quando o cliente é novo, onde e quando o cadastro acontece?**
  - **Principalmente inline dentro do próprio `AgendamentoFormDrawer`:** se a busca não encontrar correspondência, o atendente abre o cadastro rápido ali mesmo (aproveitando o nome ou telefone já digitado), informa `Nome`, `Sobrenome` e `Telefone` obrigatórios e segue no agendamento sem perder data, hora ou barbeiro. Se o telefone já existir na unidade (`409`), o sistema sugere usar o cadastro existente.
  - **Secundariamente na tela `Cliente`:** para cadastros avulsos, edição e consulta ao histórico completo em **pop-up** ao clicar na linha do cliente.

### 4. Profissional e Serviço

- **O que acontece com um profissional que saiu da barbearia mas tem histórico de atendimentos?**
  - Nunca é excluído fisicamente (`DELETE`), preservando o histórico passado via **soft delete (`ativo = false`)**.
  - Se não tiver agendamentos futuros `AGENDADO`, é inativado após confirmação. Se tiver atendimentos futuros em aberto, a API bloqueia a inativação direta (`409`) e abre o modal **"Realocar Agendamentos ao Inativar"** (`GET /profissionais/:id/pre-inativacao` + `POST /profissionais/:id/inativar`), listando barbeiros ativos elegíveis (por turno, conflito e imprevisto) e transferindo tudo dentro de uma transação (`$transaction`).
- **O preço de um serviço mudou. O que deve acontecer com os agendamentos antigos?**
  - **Agendamentos antigos nunca mudam de valor.** No ato da criação (ou troca de serviço), o servidor grava o preço vigente congelado em `AgendamentoServico.precoCobrado`.
  - Toda alteração de preço em `PATCH /servicos/:id` grava automaticamente na tabela `HistoricoPrecoServico` (`precoAnterior`, `precoNovo`, `motivo`, `alteradoEm`), visível no botão **`Histórico`** da tela de Serviços.

### 5. Agendamento

- **Quantos cliques ou passos são aceitáveis para marcar um horário com alguém esperando na linha?**
  - **3 a 4 interações rápidas:** (1) clicar no horário verde livre na Visão Geral, (2) digitar/selecionar o cliente (ou cadastrar inline), (3) selecionar o serviço/combo e (4) confirmar.
- **Como o atendente descobre um horário livre antes de oferecer ao cliente?**
  - Pela **Visão Geral** abaixo do calendário (todos os barbeiros por turno com blocos coloridos clicáveis), pelo **Gráfico Metrificado** no Dashboard e pelo endpoint `GET /agendamentos/disponibilidade`, que já considera duração, turno, tolerância de passado e bloqueios.
- **O que pode dar errado ao marcar, e como o sistema avisa?**
  - Conflito com outro agendamento do barbeiro (`409`), conflito simultâneo do mesmo cliente (`409`), profissional com imprevisto no horário (`409`), horário fora do turno/expediente ou dia fechado (`400`), horário no passado além de `15` min (`400`) e entidade inativa ou de outra unidade (`400`/`404`). Todas as mensagens são exibidas em português claro no banner do formulário sem apagar os campos preenchidos.
- **Um agendamento termina de quantas formas diferentes? Quem decide isso, e quando?**
  - Nasce como **`AGENDADO`** e termina de **3 formas** (`StatusAgendamento`): **`CONCLUIDO`** (ao finalizar o atendimento no balcão), **`FALTOU`** (após esgotar tolerância de espera) ou **`CANCELADO`** (desistência prévia, liberando a vaga na hora). Todas são decididas pelo atendente e tornam-se terminais na recepção (apenas `/admin` pode reabrir via `PATCH /agendamentos/:id/reabrir` revalidando conflitos).

### 6. Erros e Casos Estranhos

- **O que o atendente vê quando a API está fora do ar, demora ou recusa uma operação?**
  - **Fora do ar / erro 503:** o `AppShell` monitora `GET /health` a cada `30s` e falhas nas requisições, exibindo o status **`Sem conexão com o servidor`** e o banner `ApiErrorBanner` com botão **`Tentar novamente`**, preservando o que já foi digitado nos formulários.
  - **Lentidão:** o cliente HTTP (`frontend/src/lib/api.ts`) aplica `AbortController` com timeout de **12 segundos**, exibindo mensagem amigável em vez de loading infinito.
  - **Recusa (`400`/`403`/`404`/`409`):** `AllExceptionsFilter` traduz exceções de validação e erros do Prisma (`P2002`, `P2003`, `P2025`, `P1001`/`P1002`) para frases humanas orientando o atendente.
- **Quais ações não podem ser desfeitas, e como o sistema protege o atendente de um clique errado?**
  - Baixa de agendamentos (`CONCLUIDO`, `FALTOU`, `CANCELADO`), inativação de unidades/profissionais/serviços e exclusão de cliente sem histórico passam obrigatoriamente pelo **`ConfirmModal`** exibindo os dados do registro antes de confirmar.
  - A API bloqueia exclusão física de agendamentos (`DELETE /agendamentos/:id` retorna `400`) e de clientes com histórico (`DELETE /clientes/:id` retorna `409`), além de isolar a gestão estrutural de empresas na rota `/admin`.

---

## O Que Foi Descartado e Por Quê

1. **Login bloqueante para o atendente:** descartado porque o desafio define que *"o atendente não faz login"* e precisa agilidade imediata ao atender ligações.
2. **Cadastro separado de "Cadeiras":** descartado por duplicar o controle de equipe, já que cada barbeiro ativo no turno representa 1 posto simultâneo de atendimento.
3. **Soma livre de serviços avulsos na recepção:** no front-end (`AgendamentoFormDrawer`), optou-se por seleção única de serviço ou combo fechado de 60 min para evitar cobrar R$ 65 (`Corte` R$ 40 + `Barba` R$ 25) quando o preço único do combo é R$ 55 *(mantendo a tabela N:N `AgendamentoServico` compatível no back-end)*.
4. **Card redundante de "Capacidade da equipe" e card fixo de instruções em Clientes:** removidos na revisão de UX porque o Gráfico Metrificado já detalha a disponibilidade por barbeiro e o clique na linha do cliente já abre um pop-up focado no histórico.
5. **Exclusão física (`DELETE`) de histórico operacional:** descartada para impedir perda de auditoria financeira e histórica de clientes, barbeiros e serviços.

---

## Funcionalidades Extras e Problema Resolvido

- **Visão Geral de Horários por Turno (`08h–14h` / `14h–20h`):** elimina a necessidade de testar barbeiro por barbeiro em um `<select>` enquanto o cliente espera na linha.
- **Gráfico Metrificado no Dashboard:** mostra em segundos a carga de cada barbeiro no dia e permite clicar direto para agendar nos horários livres.
- **Controle de Imprevistos (`BloqueioProfissional`):** permite bloquear rapidamente saídas médicas ou emergências e já retorna os clientes afetados para remarcação.
- **Inativação de Profissional com Realocação Transacional:** resolve a saída de um barbeiro sem deixar clientes agendados sem atendimento e sem apagar histórico.
- **Seletor de Filial no Formulário de Agendamento:** permite redirecionar o atendimento para outra filial sem fechar o fluxo quando a unidade atual estiver lotada.
- **Área `/admin` separada por PIN (`1234`):** protege criação/desativação de unidades e reabertura excepcional sem poluir o menu diário da recepção.

---

## Revisão da API (5 Perguntas do Desafio)

1. **O front consegue conversar com a API rodando em outra porta?**
   - **Sim.** `backend/src/main.ts` habilita `app.enableCors()` para `http://localhost:5173` e `http://127.0.0.1:5173`, liberando os headers `Content-Type`, `Authorization`, `x-empresa-id` e `x-admin-pin`.
2. **As regras de negócio estão protegidas na API, ou só no front?**
   - **Na API.** `ValidationPipe({ whitelist: true, transform: true })`, transações `$transaction`, bloqueio de conflito de barbeiro/cliente/imprevisto, validação de turno e expediente em `America/Sao_Paulo`, cálculo de `fim` e congelamento de `precoCobrado` rodam integralmente no servidor.
3. **Uma empresa consegue, de algum jeito, enxergar dados de outra?**
   - **Não.** Todos os endpoints operacionais exigem `@EmpresaId()` (`x-empresa-id` numérico `> 0`), filtram queries por `empresaId` e validam vínculo de cliente, profissional, bloqueio e serviços na mesma unidade.
4. **O que já existe funciona mesmo? Cada rota foi testada?**
   - **Sim.** Além da coleção manual [`backend/routes.http`](backend/routes.http), a suíte E2E em [`backend/test/app.e2e-spec.ts`](backend/test/app.e2e-spec.ts) valida ponta a ponta health check, PIN admin, Matriz/Filiais, isolamento multi-empresa, busca parcial, histórico e congelamento de preços, imprevistos, turnos, realocação na inativação e dashboard.
5. **As mensagens de erro da API servem para ser mostradas ao atendente?**
   - **Sim.** DTOs com mensagens em português e o filtro global [`AllExceptionsFilter`](backend/src/common/http-exception.filter.ts) convertem erros técnicos e códigos do Prisma (`P2002`, `P2003`, `P2025`, `P1001`/`P1002`) em orientações claras para a recepção.

---

## Testes, Lint e Build

### Back-end (`backend/`)

```bash
cd backend
pnpm run lint       # oxlint src/ test/
pnpm test           # testes unitários (vitest run)
pnpm run test:e2e   # testes E2E (vitest run --config ./vitest.config.e2e.ts)
pnpm run build      # nest build
```

### Front-end (`frontend/`)

```bash
cd frontend
pnpm run lint       # tsc -b --noEmit
pnpm run build      # tsc -b && vite build
```
