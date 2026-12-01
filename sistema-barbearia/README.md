# Back-end — Sistema de Barbearia (NestJS + Prisma + MySQL)

API REST multi-empresa para gestão de barbearias (matrizes e filiais), clientes, profissionais, serviços e agendamentos.

Consulte também o [README principal na raiz do projeto](../README.md) para instruções integradas com o front-end (`frontend/`) e decisões de produto.

## Setup rápido

### Modo em memória (sem MySQL)

```bash
cp .env.example .env
pnpm install
pnpm run prisma:generate
pnpm run start:dev:memory
```

### Modo completo com MySQL (Docker ou local)

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm run prisma:generate
pnpm exec prisma db push --config prisma7.config.ts
pnpm run db:seed
pnpm run start:dev
```

## Endpoints principais

- `GET /health` — Verificação de disponibilidade da API
- `POST /admin/verificar-pin` — Valida o PIN do modo administrador (`ADMIN_PIN`, padrão `1234`)
- `GET /empresas`, `GET /empresas/:id`, `POST /empresas`, `PATCH /empresas/:id`, `DELETE /empresas/:id`
- `GET /clientes?busca=...`, `GET /clientes/:id`, `POST /clientes`, `PATCH /clientes/:id`, `DELETE /clientes/:id` *(header `x-empresa-id`)*
- `GET /profissionais`, `GET /profissionais/:id`, `POST /profissionais`, `PATCH /profissionais/:id`, `DELETE /profissionais/:id`, `GET /profissionais/:id/pre-inativacao`, `POST /profissionais/:id/inativar`, `GET /profissionais/imprevistos`, `POST /profissionais/:id/imprevistos`, `DELETE /profissionais/imprevistos/:bloqueioId` *(header `x-empresa-id`)*
- `GET /servicos`, `GET /servicos/:id`, `GET /servicos/:id/historico-precos`, `POST /servicos`, `PATCH /servicos/:id`, `DELETE /servicos/:id` *(header `x-empresa-id`)*
- `GET /agendamentos/dashboard`, `GET /agendamentos/disponibilidade`, `GET /agendamentos`, `GET /agendamentos/:id`, `POST /agendamentos`, `PATCH /agendamentos/:id`, `PATCH /agendamentos/:id/status`, `PATCH /agendamentos/:id/reabrir` *(header `x-empresa-id`)*

## Testes e qualidade

```bash
pnpm run lint
pnpm test
pnpm run test:e2e
pnpm run build
```
