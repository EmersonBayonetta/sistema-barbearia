# RPV Barbearia Shop — Sistema de Gestão e Agenda

Produto completo de recepção, agenda estilo calendário + visão geral por turnos e gestão multi-unidades (**Matriz & Filiais**) construído a partir do desafio *Desafio de Produto — Sistema de Barbearia*:

- **Back-end ([`sistema-barbearia/`](./sistema-barbearia)):** API REST em NestJS 12, TypeScript 6, Prisma 7 (`@prisma/adapter-mariadb`), MySQL 8.4 (ou modo em memória pré-populado via `USE_MEMORY_DB="true"`), Vitest 4, Supertest 7 e Oxlint.
- **Front-end ([`frontend/`](./frontend)):** Painel operacional em React 19, React Router 7, Vite 6, TypeScript 5.8, Tailwind CSS v4 e Lucide React com identidade visual minimalista (**RPV Barbearia Shop — Since 2026**).

---

## Estrutura do Repositório

```text
.
├── frontend/                              # Aplicação React + Vite + Tailwind CSS v4
│   ├── public/logo-rpv.svg                # Identidade visual minimalista RPV Barbearia Shop
│   ├── src/pages/                         # Telas de seleção, dashboard, recepção e painel ADM
│   └── src/components/                    # Agenda, disponibilidade, imprevistos e modais
├── sistema-barbearia/                     # API NestJS + Prisma 7 + Vitest
│   ├── prisma/                            # schema.prisma, migrations e seed.ts (MySQL)
│   ├── src/                               # Módulos (admin, empresas, clientes, profissionais, servicos, agendamentos)
│   ├── test/                              # Testes E2E (app.e2e-spec.ts)
│   ├── docker-compose.yml                 # Container MySQL 8.4
│   └── routes.http                        # Coleção de requisições HTTP da API
├── docs/prints/                           # Capturas de tela utilizadas na apresentação
├── APRESENTACAO_RPV_BARBEARIA.html        # Apresentação detalhada (14 slides)
├── APRESENTACAO_RPV_BARBEARIA.pdf         # Apresentação detalhada em PDF
├── APRESENTACAO_RPV_RESUMIDA.html         # Apresentação resumida (8 slides)
├── APRESENTACAO_RPV_RESUMIDA.pdf          # Apresentação resumida em PDF (8 páginas)
├── GUIA_APRESENTACAO_E_CONFORMIDADE.md    # Guia completo de conformidade e roteiro
├── PLANEJAMENTO_PRODUTO_E_GAPS.md         # Planejamento de produto e gaps iniciais
├── RESUMO_ALTERACOES_ESTUDO.md            # Resumo direto das alterações (o quê, por quê e onde)
└── README.md
```

---

## Pré-requisitos

- **Node.js** `>= 20` (testado com Node 22 e Node 24)
- **pnpm** (`corepack enable` ou `corepack pnpm`)
- **Docker + Docker Compose** ou **MySQL 8+ / MariaDB** local *(dispensável se usar o modo em memória)*

> Os arquivos `pnpm-workspace.yaml` de `sistema-barbearia/` e `frontend/` já trazem `allowBuilds` configurado para `@prisma/engines`, `esbuild` e `prisma` no pnpm 12+.

---

## Como rodar o projeto do zero

### Opção 1: Modo Rápido em Memória (Sem Banco de Dados Externo)

Ideal para validar imediatamente todas as telas, 8+4+4 barbeiros por turno, histórico de preços, imprevistos e pendências sem precisar subir MySQL (funciona diretamente em **Linux, macOS e Windows PowerShell**):

```bash
# Terminal 1 — Back-end em memória pré-populado (porta 3000)
cd sistema-barbearia
cp .env.example .env
# (Opcional) No .env, defina USE_MEMORY_DB="true" se quiser usar `pnpm run start:dev`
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

---

### Opção 2: Modo Completo com MySQL (Docker ou Local)

#### 1. Subir / preparar o banco de dados (MySQL)

```bash
cd sistema-barbearia
cp .env.example .env
```

- **Usando Docker Compose:**
  ```bash
  docker compose up -d
  ```
  O `docker-compose.yml` sobe uma instância `mysql:8.4` na porta `3306` com banco `sistema_barbearia`, usuário `barbearia` (`barbearia123`) e senha `root` para `root`. Ajuste `sistema-barbearia/.env`:
  ```env
  USE_MEMORY_DB="false"
  DATABASE_URL="mysql://barbearia:barbearia123@localhost:3306/sistema_barbearia"
  ```
- **Usando MySQL / MariaDB local:** ajuste apenas `DATABASE_URL` e defina `USE_MEMORY_DB="false"` em `sistema-barbearia/.env`.

#### 2. Instalar dependências, sincronizar schema e popular dados (`Seed`)

```bash
cd sistema-barbearia
pnpm install
pnpm run prisma:generate
pnpm exec prisma db push --config prisma7.config.ts
pnpm run db:seed
```
> O `prisma/seed.ts` popula no MySQL exatamente o mesmo conjunto de dados da **RPV Barbearia Shop** usado no modo em memória (`Matriz Savassi` com 8 barbeiros + `Filial Centro` e `Filial Lourdes` com 4 barbeiros cada).

#### 3. Iniciar a API (porta `3000`) e Front-end (porta `5173`)

```bash
# Terminal 1 — Back-end
cd sistema-barbearia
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

## Aderência aos 4 Pontos Fixos do PDF

1. **Escolha inicial da empresa:** O sistema abre direto em `/` (`SelectEmpresaPage`), exibindo a **RPV Barbearia Shop** dividida em **Matriz Savassi** e **Filiais (Centro e Lourdes)** sem tela de login bloqueante.
2. **Dashboard inicial com agendamentos não finalizados:** Ao selecionar uma unidade, o sistema navega para `/empresa/:empresaId/dashboard` exibindo imediatamente todos os **agendamentos ainda não finalizados (`AGENDADO`)** — destacando atrasados urgentes com total pendente e botões de baixa (`Concluir`, `Faltou`, `Cancelar` protegidos por modal de confirmação) —, além dos 3 KPIs do dia e do **Gráfico Metrificado de Horários Disponíveis por Funcionário**.
3. **Menu lateral completo:** Dá acesso direto a **Dashboard**, **Agendamento**, **Cliente**, **Profissional** e **Serviço** dentro da unidade operada. *(A rota `/admin` segue disponível separadamente para gestão estrutural de Matrizes/Filiais com PIN `1234`.)*
4. **Alterar empresa no final do menu:** No rodapé do menu lateral existe o botão **`Alterar empresa`**, retornando imediatamente à tela de escolha (`/`).

---

## Decisões de Produto e O Que Foi Descartado

1. **Sem login bloqueante para o atendente:**
   - **Decisão:** Entrada em 1 clique após selecionar a unidade.
   - **Descartado:** Tela inicial de login com usuário/senha, que contrariaria a premissa do PDF (*"o atendente não faz login"*) e atrasaria ligações.
2. **Visão Geral por Turnos (`08h–14h` / `14h–20h`) + Calendário em `Agendamento`:**
   - **Decisão:** Na tela `Agendamento`, o **Calendário Mensal** (com abas `Semana`, `Histórico` e `Pendências`) fica no topo e a **Visão Geral de horários disponíveis por barbeiro e turno** fica logo abaixo, permitindo clicar diretamente num horário livre sem precisar trocar de profissional em um `<select>`.
   - **Descartado:** Controle separado de **"Cadeiras"** (redundante, já que cada barbeiro ativo no turno representa 1 posto simultâneo de atendimento) e lista separada apenas com formulário isolado.
3. **Busca por autocomplete & cadastro inline em `Cliente` + Pop-up de histórico:**
   - **Decisão:** Input de busca parcial por `nome`, `sobrenome` e dígitos normalizados de `telefone` (sem exibir lista gigante fixa no modal de agendamento) e mini-cadastro obrigatório (`Nome`, `Sobrenome`, `Telefone`) sem sair do fluxo; na aba `Cliente`, clicar na linha abre um **pop-up** com dados e histórico completo.
   - **Descartado:** Card fixo de instruções ocupando espaço na tela de Clientes e fluxos que obrigassem sair da agenda para cadastrar um cliente novo.
4. **Catálogo de serviços de 1 hora com combos fechados, preço congelado e histórico:**
   - **Decisão:** Valores únicos (`Corte` R$ 40, `Barba` R$ 25, `Sobrancelha` R$ 15, `Combo Corte + Sobrancelha` R$ 45, `Combo Corte + Barba` R$ 55, `Combo Corte + Barba + Sobrancelha` R$ 70) com duração fixa de 60 minutos, congelamento de `precoCobrado` no servidor e registro automático na tabela `HistoricoPrecoServico`.
   - **Descartado:** Soma livre sem combos na recepção, evitando cobrar R$ 65 (Corte + Barba avulsos) quando há preço único de combo (R$ 55).
5. **Turnos, Imprevistos (`BloqueioProfissional`) e Inativação com Realocação:**
   - **Decisão:** Expediente `08:00–20:00` dividido em 2 turnos (`08h–14h` e `14h–20h`), bloqueio rápido de imprevistos/saídas na agenda, soft delete de profissionais (`ativo = false`) e transferência transacional de agendamentos futuros para substitutos elegíveis ao inativar um barbeiro.
   - **Descartado:** Exclusão física (`DELETE`) no banco para agendamentos, barbeiros, serviços ou clientes com histórico, além da remoção do antigo card redundante de *Capacidade da equipe* no Dashboard.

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
