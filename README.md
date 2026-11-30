# RPV Barbearia Shop — Sistema de Gestão e Agenda

Sistema completo de recepção, agendamento e administração multi-barbearias (**Matriz e Filiais**), composto por:

- **Back-end (`sistema-barbearia/`):** API REST em NestJS 12, TypeScript 6, Prisma 7 (`@prisma/adapter-mariadb`), MySQL 8.4 (ou modo em memória), Vitest 4, Supertest 7 e Oxlint.
- **Front-end (`frontend/`):** Painel operacional e administrativo em React 19, React Router 7, Vite 6, TypeScript 5.8, Tailwind CSS v4 e Lucide React.

---

## Estrutura do Repositório

```text
.
├── frontend/                     # Aplicação React + Vite + Tailwind CSS v4
│   ├── public/logo-rpv.png       # Identidade visual RPV Barbearia Shop
│   ├── src/pages/                # Telas de seleção, recepção e painel ADM
│   └── src/components/           # Agenda, disponibilidade, imprevistos e modais
├── sistema-barbearia/            # API NestJS + Prisma 7 + Vitest
│   ├── prisma/                   # schema.prisma, migrations e seed.ts (MySQL)
│   ├── src/                      # Módulos (admin, empresas, clientes, profissionais, servicos, agendamentos)
│   ├── test/                     # Testes E2E (app.e2e-spec.ts)
│   ├── docker-compose.yml        # Container MySQL 8.4
│   └── routes.http               # Coleção de requisições HTTP da API
├── PLANEJAMENTO_PRODUTO_E_GAPS.md
└── README.md
```

---

## Pré-requisitos

- **Node.js** `>= 20` (testado com Node 22 e Node 24)
- **pnpm** (`corepack enable` ou `corepack pnpm`)
- **Docker + Docker Compose** ou **MySQL 8+** local *(dispensável se usar o modo em memória)*

> Os arquivos `pnpm-workspace.yaml` de `sistema-barbearia/` e `frontend/` já trazem `allowBuilds` configurado para `@prisma/engines`, `esbuild` e `prisma` no pnpm 12+.

---

## Como rodar o projeto do zero

### Opção 1: Modo Rápido em Memória (Sem MySQL / Docker)

Ideal para testar e demonstrar todo o sistema imediatamente com dados fictícios pré-carregados em memória:

1. **Back-end (`sistema-barbearia/`):**
   ```bash
   cd sistema-barbearia
   cp .env.example .env
   pnpm install
   pnpm prisma:generate
   ```
   - **Linux / macOS:**
     ```bash
     pnpm run start:dev:memory
     ```
   - **Windows (PowerShell):** defina `USE_MEMORY_DB="true"` no arquivo `sistema-barbearia/.env` (ou na sessão com `$env:USE_MEMORY_DB="true"`) e execute:
     ```powershell
     pnpm run start:dev
     ```
     *(Os scripts `start:memory` e `start:dev:memory` do `package.json` utilizam sintaxe POSIX `USE_MEMORY_DB=true ...`, que não é aceita diretamente no PowerShell/cmd.)*

2. **Front-end (`frontend/`), em outro terminal:**
   ```bash
   cd frontend
   cp .env.example .env
   pnpm install
   pnpm dev
   ```

3. **Acessos:**
   - **Recepção / Atendente:** http://localhost:5173
   - **Painel Administrativo:** http://localhost:5173/admin (PIN padrão: `1234`)
   - **API / Health Check:** http://localhost:3000/health

---

### Opção 2: Modo Completo com MySQL (Docker ou Local)

#### 1. Preparar o banco de dados MySQL
```bash
cd sistema-barbearia
cp .env.example .env
```

- **Usando Docker Compose:**
  ```bash
  docker compose up -d
  ```
  O `docker-compose.yml` sobe uma instância `mysql:8.4` na porta `3306` com banco `sistema_barbearia`, usuário `barbearia` (`barbearia123`) e senha `root` para `root`. Ajuste a `DATABASE_URL` em `sistema-barbearia/.env`:
  ```env
  USE_MEMORY_DB="false"
  DATABASE_URL="mysql://barbearia:barbearia123@localhost:3306/sistema_barbearia"
  ```

- **Usando um MySQL local já instalado:**
  Garanta que o banco exista (`CREATE DATABASE IF NOT EXISTS sistema_barbearia;`) e preencha `DATABASE_URL` em `sistema-barbearia/.env` com usuário, senha, host e porta do seu servidor MySQL.

#### 2. Instalar dependências, aplicar migrations e rodar o seed
```bash
cd sistema-barbearia
pnpm install
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm db:seed
```

#### 3. Iniciar a API (porta `3000`)
```bash
cd sistema-barbearia
pnpm run start:dev
```

#### 4. Iniciar o Front-end (porta `5173`)
Em outro terminal:
```bash
cd frontend
cp .env.example .env
pnpm install
pnpm dev
```

---

## Variáveis de Ambiente

### Back-end (`sistema-barbearia/.env`)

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

## Dados Iniciais (Modo em Memória vs. Seed MySQL)

Os dois modos pré-populam cenários completos para testes de agenda, turnos, histórico e isolamento entre unidades:

- **Modo em memória (`USE_MEMORY_DB="true"` — `sistema-barbearia/src/prisma/seed-memory.ts`):**
  - Marca **RPV Barbearia Shop**: **Matriz Savassi** (8 profissionais em 2 turnos), **Filial Centro** (4 profissionais em 2 turnos) e **Filial Lourdes** (4 profissionais em 2 turnos, com atendimento também aos domingos).
  - Catálogo com 6 serviços (`Corte`, `Barba`, `Sobrancelha` e combos), histórico de reajuste de preço (`R$ 35,00 → R$ 40,00`), atendimento passado com preço congelado, pendência vencida de ontem (`AGENDADO`), agenda de hoje/próximos dias e **1 imprevisto/bloqueio** cadastrado para amanhã.

- **Seed do MySQL (`pnpm db:seed` — `sistema-barbearia/prisma/seed.ts`):**
  - **Barbearia Dom Bigode** (**Matriz Savassi**, **Filial Centro** e **Filial Lourdes**) e **Navalha & Brasa Atelier** (Unidade Única).
  - Profissionais ativos + **1 barbeiro inativo com histórico** por unidade com agenda rica, serviço inativo (`Pigmentação Tradicional`), pendências atrasadas de ontem (`AGENDADO`), atendimentos de hoje (`CONCLUIDO`, `FALTOU`, `CANCELADO`, `AGENDADO`), agenda de amanhã e atendimento de 7 dias atrás preservando `precoCobrado` antigo (`R$ 55,00` vs. `R$ 65,00` atual).

---

## Telas e Fluxos do Sistema

### Recepção / Atendente (sem login bloqueante)

- **`/` — Seleção de Unidade (`SelectEmpresaPage`):** lista matrizes e filiais agrupadas com busca por nome/apelido/endereço/CNPJ, filtro de unidades inativas e status de abertura em tempo real.
- **`/empresa/:empresaId/agendamentos` — Agendamentos & Calendário *(tela inicial da unidade)*:**
  - Alterna entre **Calendário** (mensal), **Semana**, **Histórico** (filtros por busca, status, profissional e período) e **Pendências** (atrasados com baixa rápida em 1 clique para `Concluído`, `Faltou` ou `Cancelar`, protegida por modal de confirmação).
  - Exibe a **Visão Geral de Disponibilidade** do dia por profissional/turno e permite registrar ou remover **imprevistos/bloqueios** (`BloqueioProfissional`).
  - O drawer de agendamento busca clientes em tempo real por nome/sobrenome/telefone e oferece **cadastro inline** (`nome`, `sobrenome`, `telefone` obrigatórios + `observacoes` opcionais), além de reaproveitar cliente existente em caso de telefone duplicado (`409`).
- **`/empresa/:empresaId/clientes` — Clientes:** busca parcial em tempo real, cadastro/edição, visualização do histórico completo de atendimentos/faltas e bloqueio de exclusão caso possua agendamentos.
- **`/empresa/:empresaId/dashboard` — Dashboard & Disponibilidade:** resumo operacional e financeiro do dia (pendentes/previsto, concluídos/realizado, faltas/cancelados), alerta para pendências vencidas e **gráfico metrificado de disponibilidade por profissional** filtrável por serviço de referência.
- **Alterar unidade:** botão dedicado no rodapé do menu lateral para retornar à seleção (`/`).

### Painel Administrativo (`/admin`, protegido por PIN)

A interface da recepção não expõe botões administrativos; a gestão é acessada pela rota dedicada `/admin` (PIN padrão `1234`):

- **`/admin/unidades` — Unidades (Matriz & Filiais):** criação, edição e ativação/inativação de matrizes e filiais, validando CNPJ alfanumérico normalizado, horário de funcionamento, intervalo da grade (`10`, `15`, `20`, `30` ou `60` min) e dias da semana (`0–6`).
- **`/admin/empresa/:empresaId/profissionais` — Profissionais:** cadastro por turno (`PRIMEIRO_TURNO` 08h–14h, `SEGUNDO_TURNO` 14h–20h ou `INTEGRAL`), registro de imprevistos e **inativação guiada com realocação de agendamentos futuros** para outros profissionais elegíveis.
- **`/admin/empresa/:empresaId/servicos` — Serviços:** cadastro, alteração com registro automático em `HistoricoPrecoServico` (motivo opcional) e soft delete (`ativo = false`) sem afetar `AgendamentoServico.precoCobrado`.

---

## Regras de Negócio e Arquitetura da API

- **Isolamento multi-unidade:** rotas operacionais exigem o header `x-empresa-id` e validam vínculo de clientes, profissionais, bloqueios e serviços na mesma unidade.
- **Fuso horário:** regras de expediente, turnos e filtros diários utilizam `America/Sao_Paulo` (`UTC-3`), com tolerância de `15` minutos no passado para registros imediatos de balcão.
- **Integridade de agenda:** duração e `precoCobrado` são calculados no servidor dentro de transação (`$transaction`), bloqueando conflitos de horário do profissional, do cliente e bloqueios de imprevisto.
- **Preservação de histórico:** empresas, profissionais e serviços usam soft delete (`ativo = false`); agendamentos não permitem exclusão física (`DELETE /agendamentos/:id` retorna erro) e só podem ser reabertos por administrador (`PATCH /agendamentos/:id/reabrir`).

---

## Testes, Lint e Build

### Back-end (`sistema-barbearia/`)
```bash
cd sistema-barbearia
pnpm run lint       # oxlint src/ test/
pnpm test           # testes unitários (vitest run)
pnpm run test:e2e   # testes E2E (vitest run --config ./vitest.config.e2e.ts, usa InMemoryPrismaService)
pnpm run build      # nest build
```

> Para testes manuais dos endpoints da API, consulte [sistema-barbearia/routes.http](sistema-barbearia/routes.http) e a documentação detalhada em [sistema-barbearia/README.md](sistema-barbearia/README.md).

### Front-end (`frontend/`)
```bash
cd frontend
pnpm run lint       # tsc -b --noEmit
pnpm run build      # tsc -b && vite build
```
