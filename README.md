# Corte & Prumo — Sistema de Gestão de Barbearias

Produto completo de recepção, agenda estilo Outlook e administração multi-barbearias (Matriz e Filiais), composto por:
- **Back-end (`sistema-barbearia/`):** API REST em NestJS 12, TypeScript, Prisma 7 e MySQL.
- **Front-end (`frontend/`):** Painel operacional em React 19, Vite, TypeScript e Tailwind CSS.

---

## Como rodar o projeto do zero

### Opção Rápida (Sem Banco de Dados / Dados Fictícios em Memória)
Ideal para validar todas as telas e regras no front-end sem precisar subir MySQL ou Docker:

```bash
# Terminal 1 — Back-end em memória já pré-populado
cd sistema-barbearia
cp .env.example .env
pnpm install
pnpm prisma:generate
pnpm run start:dev:memory

# Terminal 2 — Front-end
cd frontend
cp .env.example .env
pnpm install
pnpm dev
```

Acesse **http://localhost:5173** (PIN do Painel ADM: `1234`).

---

### Opção Completa (Com MySQL via Docker)

### Pré-requisitos
- **Node.js** `>= 20` (testado com Node 24)
- **pnpm** (`corepack enable` ou `corepack pnpm`)
- **Docker + Docker Compose** (ou um servidor MySQL 8 / MariaDB acessível)

### 1. Subir o banco de dados (MySQL)
```bash
cd sistema-barbearia
cp .env.example .env
docker compose up -d
```
> Se estiver usando um MySQL já existente fora do Docker, ajuste apenas a variável `DATABASE_URL` no arquivo `sistema-barbearia/.env`.

### 2. Instalar dependências, aplicar migrations e popular dados de exemplo (Seed)
```bash
cd sistema-barbearia
pnpm install
pnpm prisma:generate
pnpm exec prisma migrate deploy
pnpm db:seed
```

### 3. Iniciar a API (porta `3000`)
```bash
cd sistema-barbearia
pnpm run start:dev
```
A API estará disponível em `http://localhost:3000` (health check em `GET /health`).

### 4. Iniciar o Front-end (porta `5173`)
Em outro terminal:
```bash
cd frontend
cp .env.example .env
pnpm install
pnpm dev
```
Acesse no navegador: **http://localhost:5173**

---

## Dados de Exemplo (Seed) e Acesso ADM

Ao executar `pnpm db:seed`, o banco já inicia pronto para testes com:
- **Barbearia Dom Bigode** (Matriz Savassi + Filial Centro + Filial Lourdes)
- **Navalha & Brasa Atelier** (Unidade independente)
- Barbeiros ativos e **1 barbeiro inativo com histórico** (para testar preservação de atendimentos passados)
- Serviços com preço e duração em minutos
- **Agendamentos de ontem ainda em aberto (`AGENDADO`)** para aparecerem imediatamente como **Pendências urgentes** no topo do Dashboard, além de atendimentos de hoje (concluídos, pendentes, faltas e cancelados), agendamentos futuros e um atendimento passado com `precoCobrado` antigo diferente do preço atual do catálogo.

### Modo Recepção vs. Modo Administrador (ADM)
- **Recepção / Atendente:** entra diretamente na unidade escolhida, **sem login**, para atender ligações e WhatsApp sem fricção.
- **Painel ADM:** protege cadastros estruturais (Barbearias/Matrizes/Filiais, Barbeiros, Serviços e reabertura de atendimentos finalizados) tanto no front quanto na API (`AdminGuard`).
  - **PIN padrão de demonstração:** `1234` (configurável em `ADMIN_PIN` no `.env` do back-end).

---

## Decisões de Produto (Respostas ao Desafio + O que foi descartado)

1. **Primeira tela sem login bloqueante para o atendente:**
   - **Decisão:** O sistema abre direto na seleção de **Matriz / Filiais**, permitindo começar a operar em 1 clique. O **Painel ADM** fica acessível via PIN opcional na tela inicial e no menu lateral.
   - **O que foi descartado:** Tela inicial de Login obrigatório com usuário/senha para o atendente, pois contrariaria a premissa do desafio (*"o atendente não faz login"*) e atrasaria o início do turno na recepção.

2. **Dashboard estilo Agenda do Outlook + Pendências no topo:**
   - **Decisão:** Logo após escolher a unidade, o atendente vê os **agendamentos atrasados aguardando finalização** no topo com botões rápidos (`Concluir`, `Faltou`, `Cancelar` — protegidos por modal de confirmação) e a **grade horária por barbeiro** filtrada por padrão nos atendimentos ainda **não finalizados** (com alternância de 1 clique para ver todo o dia ou a semana).
   - **O que foi descartado:** Lista tabular simples sem noção de tempo entre barbeiros, porque com o cliente na linha o atendente precisa bater o olho e enxergar espaços vazios imediatamente.

3. **Cadastro inline do cliente durante o agendamento:**
   - **Decisão:** Clicar em qualquer horário vazio da grade abre o drawer de agendamento já com barbeiro, data e hora preenchidos. O campo de cliente faz busca parcial em tempo real (nome ou dígitos do telefone) e, se não encontrar, permite cadastrar em 2 campos sem perder os serviços ou o horário selecionados. Se o telefone já existir (`409`), o sistema oferece selecionar o cliente já cadastrado.
   - **O que foi descartado:** Obrigar o atendente a sair da agenda, ir para a aba Clientes, cadastrar e depois voltar para agendar.

4. **Submenu `Agendamento` como Histórico e Gestão Completa:**
   - **Decisão:** Como o agendamento rápido já acontece direto na grade do Dashboard, o submenu `Agendamento` no menu lateral concentra a busca histórica (todos os status, intervalo de datas, barbeiro, cliente) + criação rápida.
   - **O que foi descartado:** Uma tela separada redundante contendo apenas um formulário isolado de agendamento.

5. **Isolamento multi-unidade e preservação histórica:**
   - **Decisão:** Toda operação na API exige `x-empresa-id` e valida vínculo na mesma empresa (`Matriz` e `Filiais` são unidades operacionais independentes agrupadas visualmente na seleção). Barbeiros e serviços usam **soft delete** (`ativo = false`), agendamentos não permitem exclusão física e `AgendamentoServico.precoCobrado` congela o preço vigente no momento da marcação.
   - **O que foi descartado:** Compartilhamento automático de clientes entre filiais e exclusão física (`DELETE`) no banco, que comprometeriam isolamento e auditoria financeira.

---

## Testes Automatizados (Back-end)

```bash
cd sistema-barbearia
pnpm run lint
pnpm test
pnpm run test:e2e
pnpm run build
```
