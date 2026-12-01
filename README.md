# RPV Barbearia Shop — Sistema de Gestão de Barbearias

Produto completo de recepção, agenda estilo calendário + visão geral por turnos e gestão multi-unidades (**Matriz & Filiais**) construído a partir do desafio *Desafio de Produto — Sistema de Barbearia*:
- **Back-end ([`sistema-barbearia/`](./sistema-barbearia)):** API REST em NestJS 12, TypeScript, Prisma 7 e MySQL (com suporte opcional a modo em memória pré-populado via `USE_MEMORY_DB=true`).
- **Front-end ([`frontend/`](./frontend)):** Painel operacional em React 19, Vite, TypeScript e Tailwind CSS com identidade visual minimalista (**RPV Barbearia Shop — Since 2026**).

---

## Como rodar o projeto do zero

### Opção Rápida (Modo em Memória — Sem Banco de Dados Externo)
Ideal para validar imediatamente todas as telas, 8+4+4 barbeiros por turno, histórico de preços, imprevistos e pendências sem precisar subir MySQL:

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

Acesse **http://localhost:5173**.

---

### Opção Completa (Com MySQL via Docker ou MariaDB local)

#### Pré-requisitos
- **Node.js** `>= 20` (testado com Node 22/24)
- **pnpm**
- **Docker + Docker Compose** (ou MySQL 8 / MariaDB local na porta `3306`)

#### 1. Subir o banco de dados (MySQL)
```bash
cd sistema-barbearia
cp .env.example .env
docker compose up -d
```
> Se estiver usando um MySQL/MariaDB local fora do Docker, ajuste apenas `DATABASE_URL` e defina `USE_MEMORY_DB="false"` em `sistema-barbearia/.env`.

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

## Aderência aos 4 Pontos Fixos do PDF

1. **Escolha inicial da empresa:** O sistema abre direto em `/` (`SelectEmpresaPage`), exibindo a **RPV Barbearia Shop** dividida em **Matriz Savassi** e **Filiais (Centro e Lourdes)** sem tela de login bloqueante.
2. **Dashboard inicial com agendamentos não finalizados:** Ao selecionar uma unidade, o sistema navega para `/empresa/:empresaId/dashboard` exibindo imediatamente todos os **agendamentos ainda não finalizados (`AGENDADO`)** — destacando atrasados urgentes com total pendente e botões de baixa (`Concluir`, `Faltou`, `Cancelar` protegidos por modal de confirmação) —, além dos 3 KPIs do dia e do **Gráfico Metrificado de Horários Disponíveis por Funcionário**.
3. **Menu lateral completo:** Dá acesso direto a **Dashboard**, **Agendamento**, **Cliente**, **Profissional** e **Serviço** dentro da unidade operada. *(A rota `/admin` segue disponível separadamente para criação estrutural de novas Matrizes/Filiais com PIN `1234`.)*
4. **Alterar empresa no final do menu:** No rodapé do menu lateral existe o botão **`Alterar empresa`**, retornando imediatamente à tela de escolha (`/`).

---

## Decisões de Produto e O Que Foi Descartado

1. **Sem login bloqueante para o atendente:**
   - **Decisão:** Entrada em 1 clique após selecionar a unidade.
   - **Descartado:** Tela inicial de login com usuário/senha, que contrariaria a premissa do PDF (*"o atendente não faz login"*) e atrasaria ligações.
2. **Visão Geral por Turnos (`08h–14h` / `14h–20h`) + Calendário em `Agendamento`:**
   - **Decisão:** Na tela `Agendamento`, o **Calendário Mensal** (com abas `Semana`, `Histórico` e `Pendências`) fica no topo e a **Visão Geral de horários disponíveis por barbeiro e turno** fica logo abaixo, permitindo clicar diretamente num horário verde livre sem precisar trocar de profissional em um `<select>`.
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

## Testes Automatizados (Back-end)

```bash
cd sistema-barbearia
pnpm test
pnpm run test:e2e
pnpm run build
```
