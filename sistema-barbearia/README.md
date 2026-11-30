# Back-end — RPV Barbearia Shop (NestJS + Prisma 7 + MySQL)

API REST multi-empresa para gestão de barbearias (**matrizes e filiais**), clientes, profissionais (turnos e bloqueios/imprevistos), serviços (com histórico de preços) e agendamentos.

Consulte também o [README principal na raiz do projeto](../README.md) para instruções integradas com o front-end (`frontend/`) e fluxos das telas.

---

## Stack Principal

- **NestJS 12** + **TypeScript 6**
- **Prisma 7** (`7.10.1`) com `@prisma/adapter-mariadb`
- **MySQL 8.4** (via `docker-compose.yml` ou local) ou **Modo em Memória** (`InMemoryPrismaService`)
- **class-validator** / **class-transformer** + filtro global de exceções (`AllExceptionsFilter`)
- **Vitest 4** + **Supertest 7** + **Oxlint**

---

## Setup Rápido

### Com MySQL (Docker Compose ou Local)

```bash
cp .env.example .env
docker compose up -d
```

> O `docker-compose.yml` sobe `mysql:8.4` com banco `sistema_barbearia`, usuário `barbearia` (`barbearia123`) e `root` (`root`). Ajuste `DATABASE_URL` no `.env` para `mysql://barbearia:barbearia123@localhost:3306/sistema_barbearia` (ou para as credenciais do seu MySQL local, garantindo que o banco `sistema_barbearia` exista).

```bash
pnpm install
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm db:seed
pnpm run start:dev
```

### Modo em Memória (Sem Banco de Dados)

Quando `USE_MEMORY_DB="true"` (ou `DATABASE_URL` não está definida), a API inicializa `InMemoryPrismaService` já populado por `src/prisma/seed-memory.ts`.

- **Linux / macOS:**
  ```bash
  cp .env.example .env
  pnpm install
  pnpm prisma:generate
  pnpm run start:dev:memory
  ```
- **Windows (PowerShell):** defina `USE_MEMORY_DB="true"` no `.env` (ou `$env:USE_MEMORY_DB="true"`) e execute `pnpm run start:dev`.

---

## Variáveis de Ambiente (`.env`)

| Variável | Exemplo (`.env.example`) | Uso |
|---|---|---|
| `USE_MEMORY_DB` | `"false"` | `"true"` ativa o banco fictício em memória |
| `DATABASE_URL` | `mysql://usuario:senha@localhost:3306/sistema_barbearia` | Conexão MySQL/MariaDB |
| `PORT` | `3000` | Porta HTTP da aplicação |
| `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Origens liberadas no CORS (cabeçalhos permitidos: `Content-Type`, `Authorization`, `x-empresa-id`, `x-admin-pin`) |
| `ADMIN_PIN` | `""` *(padrão `1234`)* | PIN exigido pelo `AdminGuard` |

---

## Modelo de Dados (`prisma/schema.prisma`)

- `Empresa`: matrizes e filiais (`matrizId`), expediente (`horarioAbertura`, `horarioFechamento`, `intervaloMinutos`, `diasFuncionamento`) e status `ativa`.
- `Cliente`: `nome`, `sobrenome`, `telefone` (único por `empresaId`) e `observacoes`.
- `Profissional`: `turno` (`PRIMEIRO_TURNO`, `SEGUNDO_TURNO`, `INTEGRAL`), `especialidade`, `ativo`.
- `BloqueioProfissional`: bloqueios por imprevisto (`inicio`, `fim`, `motivo`).
- `Servico`: `preco` (`Decimal(10, 2)`), `duracaoMinutos` (`5–480`), `ativo`.
- `HistoricoPrecoServico`: trilha automática de criação e reajustes de preço.
- `Agendamento` & `AgendamentoServico`: status (`AGENDADO`, `CONCLUIDO`, `CANCELADO`, `FALTOU`) e `precoCobrado` congelado por serviço no ato do agendamento.

---

## Endpoints da API

Rotas multi-tenant exigem o header **`x-empresa-id`**. Rotas protegidas pelo `AdminGuard` exigem o header **`x-admin-pin`**.

### Sistema & Administrador
- `GET /` — Mensagem básica da API
- `GET /health` — Health check (`{ status: 'ok', timestamp }`)
- `POST /admin/verificar-pin` — Valida `{ pin }` contra `ADMIN_PIN` (padrão `1234`)

### Empresas (`/empresas`)
- `GET /empresas?apenasAtivas=true` — Lista matrizes e filiais
- `GET /empresas/:id` — Detalha unidade
- `POST /empresas` *(ADM: `x-admin-pin`)* — Cria matriz ou filial
- `PATCH /empresas/:id` *(ADM: `x-admin-pin`)* — Atualiza dados/expediente/status
- `DELETE /empresas/:id` *(ADM: `x-admin-pin`)* — Inativa unidade (bloqueia se houver agendamentos futuros `AGENDADO`)

### Clientes (`/clientes` — requer `x-empresa-id`)
- `GET /clientes?busca=...` — Busca parcial por nome, sobrenome ou telefone
- `GET /clientes/:id` — Detalhe do cliente com histórico de agendamentos
- `POST /clientes` — Cadastra cliente (`nome`, `sobrenome`, `telefone`, `observacoes?`)
- `PATCH /clientes/:id` — Atualiza cliente
- `DELETE /clientes/:id` — Exclui fisicamente apenas se não houver agendamentos vinculados

### Profissionais (`/profissionais` — requer `x-empresa-id`)
- `GET /profissionais?apenasAtivos=true` — Lista equipe com bloqueios futuros
- `GET /profissionais/:id` — Detalha profissional e histórico de bloqueios
- `POST /profissionais` *(ADM: `x-admin-pin`)* — Cadastra profissional e turno
- `PATCH /profissionais/:id` *(ADM: `x-admin-pin`)* — Atualiza profissional
- `DELETE /profissionais/:id` *(ADM: `x-admin-pin`)* — Soft delete (`ativo = false`, valida ausência de agendamentos futuros)
- `GET /profissionais/:id/pre-inativacao` *(ADM: `x-admin-pin`)* — Lista agendamentos futuros em aberto e substitutos elegíveis
- `POST /profissionais/:id/inativar` *(ADM: `x-admin-pin`)* — Inativa profissional realocando agendamentos futuros em transação
- `GET /profissionais/imprevistos?data=...&profissionalId=...` — Lista bloqueios de imprevisto
- `POST /profissionais/:id/imprevistos` — Registra bloqueio (`inicio`, `fim`, `motivo`)
- `DELETE /profissionais/imprevistos/:bloqueioId` — Remove bloqueio

### Serviços (`/servicos` — requer `x-empresa-id`)
- `GET /servicos?apenasAtivos=true` — Lista catálogo com histórico de preços
- `GET /servicos/:id` — Detalha serviço
- `GET /servicos/:id/historico-precos` — Lista histórico de reajustes de preço
- `POST /servicos` *(ADM: `x-admin-pin`)* — Cria serviço e registra preço inicial
- `PATCH /servicos/:id` *(ADM: `x-admin-pin`)* — Atualiza serviço (registra `HistoricoPrecoServico` se o preço mudar)
- `DELETE /servicos/:id` *(ADM: `x-admin-pin`)* — Soft delete (`ativo = false`)

### Agendamentos (`/agendamentos` — requer `x-empresa-id`)
- `GET /agendamentos/dashboard?data=YYYY-MM-DD` — Resumo financeiro/operacional, pendências atrasadas, agendamentos e bloqueios do dia
- `GET /agendamentos/disponibilidade?data=YYYY-MM-DD&servicoIds=1,2&duracaoMinutos=...&profissionalId=...&ignorarAgendamentoId=...` — Slots livres por profissional e turno
- `GET /agendamentos?data=...&dataInicio=...&dataFim=...&status=...&apenasPendentes=true&profissionalId=...&clienteId=...&busca=...` — Listagem com filtros
- `GET /agendamentos/:id` — Detalha agendamento
- `POST /agendamentos` — Cria agendamento em transação (calcula duração, congela `precoCobrado`, valida expediente, turnos, bloqueios e conflitos)
- `PATCH /agendamentos/:id` — Edita/reagenda atendimento enquanto `AGENDADO`
- `PATCH /agendamentos/:id/status` — Finaliza para `CONCLUIDO`, `CANCELADO` ou `FALTOU`
- `PATCH /agendamentos/:id/reabrir` *(ADM: `x-admin-pin`)* — Reabre atendimento finalizado para `AGENDADO` revalidando conflitos
- `DELETE /agendamentos/:id` — Bloqueado (`400`) para preservar histórico (use cancelamento via `/status`)

> Exemplos prontos de chamadas estão disponíveis em [`routes.http`](./routes.http).

---

## Testes e Qualidade

```bash
pnpm run lint       # oxlint src/ test/
pnpm test           # testes unitários (vitest run)
pnpm run test:e2e   # testes E2E (vitest run --config ./vitest.config.e2e.ts)
pnpm run build      # nest build
```
