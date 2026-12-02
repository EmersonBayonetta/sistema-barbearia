# Resumo das Alterações para Estudo da Apresentação — RPV Barbearia Shop

Guia direto do **que foi implementado/alterado**, **por que foi feito** e **onde está no código**, pronto para consulta rápida durante a apresentação.

---

## 1. Alinhamento do Fluxo ao Desafio do PDF (Branch `Emerson`)

| O que foi feito | Por que foi feito | Onde foi feito |
|---|---|---|
| **Escolha da empresa sem login e redirecionamento para o Dashboard** | O desafio exige que o sistema comece pela escolha da unidade, sem login do atendente, abrindo direto um dashboard com os atendimentos não finalizados. | [`frontend/src/pages/SelectEmpresaPage.tsx`](./frontend/src/pages/SelectEmpresaPage.tsx) (`entrarNaUnidade`), [`frontend/src/App.tsx`](./frontend/src/App.tsx) |
| **Listagem de `Agendamentos Ainda Não Finalizados` no Dashboard** | Garantir que a recepção veja logo ao entrar todos os agendamentos ainda com status `AGENDADO` (inclusive atrasados ou de outros dias), com filtros e baixa rápida (`Concluir`, `Faltou`, `Cancelar`). | [`sistema-barbearia/src/agendamentos/agendamentos.service.ts`](./sistema-barbearia/src/agendamentos/agendamentos.service.ts) (`dashboard`), [`frontend/src/types/api.ts`](./frontend/src/types/api.ts), [`frontend/src/pages/DashboardPage.tsx`](./frontend/src/pages/DashboardPage.tsx) |
| **Menu lateral completo da recepção + botão `Alterar empresa`** | O desafio define um menu lateral com `Agendamento`, `Cliente`, `Profissional`, `Serviço` e a opção `Alterar empresa` no final para voltar à tela de escolha. | [`frontend/src/components/layout/AppShell.tsx`](./frontend/src/components/layout/AppShell.tsx) |
| **Liberação de Profissionais e Serviços para o menu principal** | Antes, criar/editar/inativar profissionais e serviços exigia `AdminGuard` (PIN). Como esses submenus foram movidos para o fluxo principal sem login, a trava foi removida dessas rotas da recepção (o `/admin` ficou apenas para gestão estrutural de unidades com PIN). | [`sistema-barbearia/src/profissionais/profissionais.controller.ts`](./sistema-barbearia/src/profissionais/profissionais.controller.ts), [`sistema-barbearia/src/servicos/servicos.controller.ts`](./sistema-barbearia/src/servicos/servicos.controller.ts), [`frontend/src/components/layout/AdminShell.tsx`](./frontend/src/components/layout/AdminShell.tsx) |
| **Input de seleção de Filial dentro do Agendamento** | Permitir que o atendente troque a filial diretamente no formulário de novo agendamento (quando uma unidade está lotada ou o cliente prefere outra), recarregando clientes, serviços, barbeiros e horários da filial via `x-empresa-id` sem sair da tela e mantendo o isolamento multi-empresa. | [`frontend/src/components/agenda/AgendamentoFormDrawer.tsx`](./frontend/src/components/agenda/AgendamentoFormDrawer.tsx) |

---

## 2. Nova Identidade Visual Minimalista (Merge da `branche-vitor`)

| O que foi feito | Por que foi feito | Onde foi feito |
|---|---|---|
| **Troca da paleta e tipografia para o padrão minimalista** | Substituir o visual retrô anterior (fundo `#F8F5E3` bege e fonte `Oswald`) por uma interface limpa e de leitura rápida para operação contínua na recepção (fundo `#F8FAFC`, sidebar escura `#0F1318`, destaque `#111827`, fontes `Inter`, `Plus Jakarta Sans` e `JetBrains Mono`). | [`frontend/index.html`](./frontend/index.html), [`frontend/src/index.css`](./frontend/src/index.css) |
| **Novo logotipo vetorial e componentes visuais base** | Atualizar a marca para `/logo-rpv.svg` e simplificar divisores, cards e badges de status com melhor contraste visual. | [`frontend/public/logo-rpv.svg`](./frontend/public/logo-rpv.svg), [`frontend/src/components/ui/BrandMark.tsx`](./frontend/src/components/ui/BrandMark.tsx), [`frontend/src/components/ui/StatusBadge.tsx`](./frontend/src/components/ui/StatusBadge.tsx) |
| **Padronização dos cards da tela inicial** | Uniformizar Matriz e Filiais em cards iguais com fundo preto (`#0F1318`), `cursor-pointer` em todo o card e hover em tom mais claro (`#1E252E`). | [`frontend/src/pages/SelectEmpresaPage.tsx`](./frontend/src/pages/SelectEmpresaPage.tsx) |
| **Aplicação do visual em todas as telas sem perder as regras da `Emerson`** | No merge (`2f69256`), foram resolvidos os conflitos mantendo a navegação, o `DashboardPage` com não finalizados e o botão `Alterar empresa`, vestindo 25 arquivos de UI com o tema minimalista. | [`frontend/src/components/layout/AppShell.tsx`](./frontend/src/components/layout/AppShell.tsx), [`frontend/src/components/layout/AdminShell.tsx`](./frontend/src/components/layout/AdminShell.tsx), [`frontend/src/pages/`](./frontend/src/pages) e [`frontend/src/components/`](./frontend/src/components) |

---

## 3. Banco de Dados, Scripts de Execução e Material de Apresentação

| O que foi feito | Por que foi feito | Onde foi feito |
|---|---|---|
| **Sincronização do seed MySQL com o modo em memória** | O seed do MySQL usava dados diferentes do banco em memória. Agora ambos criam a mesma base realista: `RPV Barbearia Shop`, `Matriz Savassi` (8 barbeiros), `Filial Centro` (4) e `Filial Lourdes` (4), 6 serviços/combos com histórico de preços, clientes, bloqueios por imprevisto e agendamentos. | [`sistema-barbearia/prisma/seed.ts`](./sistema-barbearia/prisma/seed.ts) (espelhando [`sistema-barbearia/src/prisma/seed-memory.ts`](./sistema-barbearia/src/prisma/seed-memory.ts)) |
| **Correção dos scripts `start:memory` / `start:dev:memory` para Windows** | Os scripts antigos usavam `env USE_MEMORY_DB=true ...`, que falha no Windows. Foram trocados por `node` `spawn` multiplataforma e o `prisma:generate` passou a usar `--config prisma7.config.ts`. | [`sistema-barbearia/package.json`](./sistema-barbearia/package.json) |
| **Liberação de builds nativos no `pnpm` v12** | Evitar bloqueio do `esbuild` e das engines do Prisma ao instalar dependências com `pnpm`. | [`sistema-barbearia/pnpm-workspace.yaml`](./sistema-barbearia/pnpm-workspace.yaml), [`frontend/pnpm-workspace.yaml`](./frontend/pnpm-workspace.yaml) |
| **Alinhamento dos READMEs e atualização dos prints/slides** | Garantir que qualquer avaliador rode o projeto do zero seguindo o README e que o guia e as apresentações em PDF (completa em 14 slides e resumida em 8 páginas) reflitam a interface minimalista e o fluxo final real. | [`README.md`](./README.md), [`sistema-barbearia/README.md`](./sistema-barbearia/README.md), [`GUIA_APRESENTACAO_E_CONFORMIDADE.md`](./GUIA_APRESENTACAO_E_CONFORMIDADE.md), [`docs/prints/`](./docs/prints), [`APRESENTACAO_RPV_BARBEARIA.html`](./APRESENTACAO_RPV_BARBEARIA.html), [`APRESENTACAO_RPV_BARBEARIA.pdf`](./APRESENTACAO_RPV_BARBEARIA.pdf), [`APRESENTACAO_RPV_RESUMIDA.html`](./APRESENTACAO_RPV_RESUMIDA.html), [`APRESENTACAO_RPV_RESUMIDA.pdf`](./APRESENTACAO_RPV_RESUMIDA.pdf) |

---

## 4. Resumo de Bolso para Falar na Banca (30 segundos)

1. **O que garante o funcionamento (Back-end):** Multi-empresa isolada por `x-empresa-id`, conflito de horário, turno, imprevisto, cálculo automático de duração/preço no servidor, histórico de preços e realocação de agenda ao inativar barbeiro — validados na API em `NestJS + Prisma`.
2. **O que o atendente vê (Front-end):** Escolhe a unidade sem login → cai direto no **Dashboard de Agendamentos Não Finalizados** e disponibilidade do dia → navega pelo menu lateral (`Dashboard`, `Agendamento`, `Cliente`, `Profissional`, `Serviço`) → troca de unidade pelo botão **`Alterar empresa`**.
3. **O que foi polido por último:** Unificamos a identidade visual minimalista da `branche-vitor` sobre as regras da `Emerson`, igualamos o seed MySQL ao modo em memória, corrigimos os scripts para rodar no Windows e atualizamos toda a documentação, prints e PDF.
