# Análise de Produto, Respostas ao Desafio e Diagnóstico de Lacunas — Sistema de Barbearia

> **Status Atual:** Decisões alinhadas (**Opção 1 — Seleção de Matriz/Filiais sem login bloqueante + Painel ADM com PIN `1234`** e **Front-end em React + Vite + TypeScript**) e implementação completa concluída em [`sistema-barbearia/`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia) e [`frontend/`](file:///home/emerson/Projects/Trabalho-Daniel/frontend). Veja as instruções de execução no [`README.md`](file:///home/emerson/Projects/Trabalho-Daniel/README.md).

Este documento consolida:
1. As **respostas às perguntas de produto** solicitadas no PDF *Desafio de Produto — Sistema de Barbearia*;
2. A **auditoria técnica completa do projeto atual** (`sistema-barbearia`), sinalizando tudo o que já existe, o que está incompleto e o que ainda falta construir no back-end e no front-end;
3. Os **pontos de alinhamento, conflitos de escopo e cenários de borda** que precisamos decidir juntos antes de escrever código, para eliminar margem de questionamentos.

---

## Parte 1 — Respostas às Perguntas de Produto do PDF

### Contexto Base e os 4 Pontos Fixos
No PDF do desafio, **quatro pontos são fixos**:
1. O sistema começa com a **escolha de qual empresa será operada**.
2. Depois da escolha, a tela inicial é um **dashboard com os agendamentos que ainda não foram finalizados**.
3. Um **menu lateral** dá acesso aos cenários do sistema, com submenus: **Cliente, Profissional, Serviço e Agendamento**, além de outros que julgarem necessários.
4. No **final do menu** existe a opção de **alterar a empresa**, que leva de volta à tela de escolha.

> **Atenção:** O PDF também afirma explicitamente que o atendente **"pode atender mais de uma barbearia e não faz login"**. Veja na **Parte 3** a discussão sobre como conciliar a sua ideia de Login (Agendador / ADM) e de ocultar/reorganizar a tela de Agendamento sem quebrar esses requisitos da avaliação.

---

### 1. O Atendente

#### Quem é essa pessoa, quantos atendimentos ela registra por dia e o que mais atrapalha o trabalho dela?
- **Perfil:** É o(a) recepcionista ou atendente central que atende pedidos de uma barbearia (ou de uma rede com matriz e filiais) via telefone, WhatsApp e balcão presencial. Não é um usuário técnico; precisa de clareza visual imediata e respostas em segundos.
- **Volume:** Em uma barbearia movimentada com 3 a 6 barbeiros, registra em média **25 a 60 agendamentos por dia** (picos sexta/sábado e fim de tarde), além de remarcações, cancelamentos e baixas de conclusão/pagamento no balcão.
- **O que mais atrapalha o trabalho:**
  1. Ter que ficar perguntando/procurando em planilhas ou listas longas **qual barbeiro está livre em determinado horário**.
  2. Precisar **sair da tela de agendamento para cadastrar um cliente novo**, perdendo o horário ou os serviços que já estava preenchendo com a pessoa na linha.
  3. **Esquecer agendamentos antigos em aberto** (não finalizados) ou perder o controle de quem já chegou/concluiu/faltou.
  4. **Lançar dados na barbearia/filial errada** quando atende mais de uma unidade.
  5. Mensagens de erro genéricas ou falta de feedback quando algo dá conflito.

#### Ela está com o cliente no telefone enquanto usa o sistema. O que isso muda na forma de desenhar as telas?
- **Fluxo de "1 tela só" para agendar:** O atendente não pode navegar por 3 ou 4 páginas diferentes enquanto o cliente espera na linha. A consulta de disponibilidade e o agendamento precisam acontecer diretamente a partir da agenda/dashboard (clique no horário livre ou botão rápido).
- **Busca instantânea e cadastro inline de cliente:** Enquanto digita parte do nome ou do telefone, o sistema busca em tempo real. Se o cliente não existir, abre um mini-cadastro dentro do próprio fluxo (aproveitando o nome/telefone já digitado) e continua o agendamento sem perder o contexto.
- **Escaneabilidade e poucos campos obrigatórios:** Só pedir o essencial no momento do telefonema (Cliente, Profissional, Serviço(s), Data/Hora; observação opcional).
- **Cálculo automático de duração e preço:** Ao marcar os serviços (ex: Corte + Barba), o sistema soma automaticamente o tempo total e o valor estimado, sem o atendente ter que fazer conta de cabeça.
- **Prevenção contra duplo clique:** Botões desabilitam durante o salvamento para evitar agendamento duplicado em chamadas seguidas.

#### Como ela sabe, a todo momento, em qual empresa está trabalhando? O que acontece se ela errar de empresa?
- **Identificação permanente:**
  - Barra superior fixa (header) e destaque no topo do menu lateral exibindo o **nome da unidade atual** (e, se aplicável, o nome da **Matriz** + **Filial**, ex: `Barbearia Dom Bigode — Filial Centro`), além de cor/badge identificadora por unidade.
  - O ID da empresa ativa fica visível também na rota/contexto da aba (evitando que abrir duas abas em empresas diferentes misture os dados no `localStorage`).
- **Se ela errar de empresa:**
  - Como os dados são estritamente isolados por empresa (clientes, profissionais e serviços pertencem àquela unidade específica), **não existe transferência automática** entre empresas diferentes.
  - **O que acontece na prática:** ao perceber o erro (por exemplo, não encontrou o barbeiro da outra filial ou já lançou o agendamento na unidade errada), o atendente **cancela** o agendamento errado (para liberar o horário naquela unidade), clica em **"Alterar empresa"** no rodapé do menu lateral, escolhe a unidade correta e registra o agendamento lá.
  - Como prevenção, o sistema deve mostrar a unidade ativa dentro do próprio modal de confirmação/criação do agendamento (ex: *"Agendando na unidade: Filial Centro"*).

---

### 2. Dashboard

#### O que o atendente precisa ver primeiro quando abre o sistema de manhã? E no meio da tarde?
- **De manhã (abertura do expediente):**
  1. **Alertas de pendências anteriores:** Se houver agendamentos de dias passados que ficaram com status `AGENDADO` (esquecidos sem finalizar), eles aparecem logo no topo como alerta urgente para regularização.
  2. **Visão geral do dia (grade estilo agenda do Outlook):** Todos os horários livres e ocupados de hoje por barbeiro, para já atender os primeiros telefonemas/WhatsApps rapidamente.
  3. **Indicadores rápidos do dia:** Quantos agendamentos pendentes hoje, quantos já foram concluídos/cancelados e próximo horário em aberto.
- **No meio da tarde:**
  1. **Foco no "agora" (linha do tempo atual):** Destaque visual na hora atual na grade estilo Outlook, mostrando quem está sendo atendido agora, quem acaba de sair (pronto para marcar `Concluído`) e os próximos clientes a chegar.
  2. **Atrasos do próprio dia:** Agendamentos de hoje cujo horário de início/fim já passou e ainda constam como `AGENDADO` (sinalizando possível atraso no término ou `Faltou`).
  3. **Espaços vagos para encaixes imediatos:** Olhar a grade e responder em 2 segundos: *"Consigo te encaixar às 15h30 com o Marcos!"*.

#### O que significa, na prática, um agendamento "pendente de finalização"? O que deveria acontecer com ele?
- No modelo de dados (`StatusAgendamento`), significa todo agendamento com status **`AGENDADO`** — ou seja, já foi marcado, mas ainda não recebeu um desfecho definitivo.
- **O que deve acontecer com ele:**
  - Enquanto o horário ainda não chegou, ele permanece visível na agenda do dia/semana como compromisso futuro ativo (`AGENDADO`), permitindo **reagendar/editar** ou **cancelar**.
  - Quando o atendimento termina (ou passa da tolerância de espera), o atendente precisa **finalizá-lo** em um dos 3 estados finais:
    - **`CONCLUIDO`**: o serviço foi prestado (sai da lista de pendências e consolida o valor cobrado no histórico).
    - **`FALTOU`**: o cliente não apareceu dentro da tolerância (libera o horário na agenda caso ainda haja tempo útil e registra a falta no histórico do cliente).
    - **`CANCELADO`**: o cliente avisou que não virá (libera o horário imediatamente para outro cliente).

#### Existe algo no dashboard que pede uma ação urgente? Como isso se destaca?
- **Sim, dois tipos de situação urgente:**
  1. **Pendências vencidas (atrasadas):** Agendamentos `AGENDADO` cujo horário de término já passou (especialmente de dias anteriores ou mais de 15–30 min após o horário previsto). Devem aparecer em um **bloco fixo no topo do dashboard ("Pendências aguardando finalização")** com destaque em cor âmbar/vermelha, contagem total (badge) e botões rápidos de resolução (`Concluir` / `Faltou` / `Cancelar`).
  2. **Próximo cliente / em andamento com tolerância vencendo:** Agendamento cujo horário de início já começou há 10–15 min e não foi dado andamento/baixa, sinalizado na grade com etiqueta visual (ex: `"Atrasado"` ou `"Encerrado — confirmar"`).

---

### 3. Cliente

#### Como o atendente encontra um cliente que já veio antes, sabendo só parte da informação?
- O campo de busca (tanto no agendamento quanto na aba **Clientes**) realiza **busca parcial case-insensitive** no **nome** OU no **telefone** simultaneamente (ex: digitar `"carl"` encontra `"Carlos Eduardo"`; digitar `"9842"` encontra `"(31) 99842-1122"`).
- A busca normaliza dígitos do telefone (ignorando parênteses, espaços e hífen) e exibe resultados imediatos com **Nome + Telefone formatado + data do último atendimento** (ajudando a desempatar homônimos como dois "João Silva").

#### Quando o cliente é novo, onde e quando o cadastro acontece?
- **Principalmente dentro do próprio fluxo de agendamento (inline/modal rápido):**
  - Ao digitar o nome ou telefone do cliente e não encontrar correspondência, o sistema exibe o botão/card **"+ Cadastrar novo cliente"** já pré-preenchendo o nome ou telefone que o atendente acabou de digitar.
  - O atendente preenche apenas **Nome completo** e **Telefone (DDD + número)**, salva e o cliente já entra automaticamente selecionado no agendamento em andamento.
- **Secundariamente na aba `Clientes`:**
  - Para cadastros avulsos (ex: cliente no balcão que ainda não vai marcar ou atualização de telefone/nome de cliente antigo).

---

### 4. Profissional e Serviço

#### O que acontece com um profissional que saiu da barbearia mas tem histórico de atendimentos?
- **Nunca é excluído fisicamente do banco (`DELETE`)**, pois isso quebraria o histórico e os relatórios de agendamentos passados.
- É usado **soft delete (`ativo = false`)**:
  - Ele deixa de aparecer na seleção para **novos agendamentos** e na grade padrão de disponibilidade futura.
  - Continua aparecendo no histórico de agendamentos antigos e na aba Profissionais (em filtro de inativos / com badge `"Inativo"`), preservando integridade referencial e auditoria.
  - **Regra de proteção:** antes de inativar um profissional, a API verifica se ele possui agendamentos futuros com status `AGENDADO`. Se possuir, bloqueia a inativação (ou exige que o atendente/ADM cancele ou transfira aqueles horários futuros antes).

#### O preço de um serviço mudou. O que deve acontecer com os agendamentos antigos?
- **Os agendamentos antigos NÃO podem ter o valor alterado.**
- O modelo atual já prevê a tabela intermediária `AgendamentoServico` com o campo `precoCobrado`.
- **Regra de negócio:**
  - A tabela `Servico` mantém o **preço vigente do catálogo** (`preco`) e sua `duracaoMinutos`.
  - No momento em que o agendamento é criado, o **back-end** (nunca confiando no valor vindo do front-end) consulta o preço atual de cada serviço escolhido e grava uma cópia congelada em `AgendamentoServico.precoCobrado`.
  - Quando o administrador atualizar o preço de um serviço no catálogo, apenas **novos agendamentos** (e serviços recém-adicionados a um agendamento editado) passam a usar o novo preço. Todos os agendamentos concluídos, cancelados ou já firmados anteriormente mantêm intacto o `precoCobrado` da época.

---

### 5. Agendamento

#### Quantos cliques ou passos são aceitáveis para marcar um horário com alguém esperando na linha?
- **Meta: 3 a 5 interações rápidas na mesma tela (menos de 20–30 segundos):**
  1. Clicar diretamente no **slot livre da agenda estilo Outlook** (isso já preenche **Profissional + Data + Hora inicial** automaticamente!) — ou clicar em "+ Novo Agendamento".
  2. Digitar/selecionar o **Cliente** (ou cadastrá-lo ali mesmo em 2 campos).
  3. Marcar o(s) **Serviço(s)** (ex: `Corte` + `Barba`), com duração e valor calculados automaticamente.
  4. Clicar em **"Confirmar Agendamento"**.

#### Como o atendente descobre um horário livre antes de oferecer ao cliente?
- De **duas formas complementares**:
  1. **Visual (Agenda estilo Outlook no Dashboard):** Colunas por barbeiro ativo e linhas por faixa de horário (ex: intervalos de 30 min ou 15 min) mostram claramente os blocos ocupados e os espaços em branco.
  2. **Assistida por endpoint de disponibilidade (`GET /agendamentos/disponibilidade`):** Ao selecionar data, serviço(s) e profissional (ou "Qualquer profissional"), a API retorna exatamente os horários iniciais em que cabe a **duração total somada dos serviços** sem sobrepor outro agendamento nem ultrapassar o horário de fechamento da unidade.

#### O que pode dar errado ao marcar, e como o sistema avisa?
- **Erros possíveis (todos validados na API e exibidos com mensagem clara na tela):**
  1. **Conflito de horário:** O barbeiro já tem agendamento sobreposto naquele intervalo (inclusive se a soma de múltiplos serviços invadir o próximo atendimento) -> `409 Conflict` com mensagem informando o horário ocupado.
  2. **Horário no passado ou fora do expediente:** Tentativa de agendar antes da hora atual (além de eventual tolerância de balcão) ou fora do horário de funcionamento da barbearia -> `400 Bad Request`.
  3. **Entidade inativa ou de outra empresa:** Barbeiro inativo, serviço inativo, empresa inativa ou cliente/profissional/serviço pertencente a outra unidade -> `400/404`.
  4. **Dados incompletos/inválidos:** Telefone fora do padrão DDD + número, agendamento sem nenhum serviço selecionado -> `400 Bad Request` destacando os campos.
  5. **Concorrência (duas recepções marcando o mesmo horário simultaneamente):** O segundo clique recebe `409 Conflict` via transação no banco e a grade atualiza automaticamente para exibir o novo horário ocupado.

#### Um agendamento termina de quantas formas diferentes? Quem decide isso, e quando?
- Termina de **3 formas diferentes** (já previstas no enum `StatusAgendamento` do schema):
  1. **`CONCLUIDO`**: Atendimento realizado com sucesso. Decidido pelo atendente ao término do serviço / acerto no balcão.
  2. **`CANCELADO`**: Cancelado previamente pelo cliente ou pela barbearia antes do atendimento. Decidido pelo atendente assim que há o aviso.
  3. **`FALTOU`**: Cliente não compareceu e não avisou. Decidido pelo atendente após esgotar o tempo de tolerância da barbearia (ex: 15 minutos após o horário marcado).
- Todos partem do estado inicial **`AGENDADO`** e, uma vez encerrados (`CONCLUIDO`, `CANCELADO`, `FALTOU`), não voltam a ficar pendentes no dashboard.

---

### 6. Erros e Casos Estranhos

#### O que o atendente vê quando a API está fora do ar, demora ou recusa uma operação?
- **API fora do ar / queda de rede:**
  - Exibe um alerta claro em português no topo/modal (*"Não foi possível conectar ao servidor no momento. Verifique sua conexão ou se a API está em execução."*) com botão **"Tentar novamente"**.
  - **Importante:** O formulário **não limpa** o que o atendente já digitou, evitando retrabalho com o cliente na linha.
- **API demora (lentidão):**
  - Skeletons/spinners nas listas e estado de carregamento nos botões de envio (com botão bloqueado contra duplo envio).
  - Timeout configurável (ex: 10–15s) para não deixar o atendente travado em spinner infinito.
- **API recusa uma operação (400 / 404 / 409 / 422):**
  - Exibe a mensagem de negócio específica devolvida pelo back-end (ex: *"Conflito de horário: este profissional já possui atendimento das 14:00 às 14:30"*, *"Telefone já cadastrado nesta empresa"*), nunca códigos técnicos crus.

#### Quais ações não podem ser desfeitas, e como o sistema protege o atendente de um clique errado?
- **Ações irreversíveis ou de alto impacto:**
  1. Finalizar agendamento como **`CANCELADO`** ou **`FALTOU`** (libera vaga e altera histórico de comparecimento do cliente).
  2. Finalizar agendamento como **`CONCLUIDO`** (encerra pendência e consolida faturamento/histórico).
  3. **Inativar** um Profissional, Serviço ou Empresa/Filial.
  4. **Alterar/remover serviços** de um agendamento já existente ou excluir registros sem vínculo.
- **Mecanismos de proteção:**
  - **Modal de confirmação explícita** antes de cancelar, marcar falta, concluir ou inativar, mostrando resumo do cliente, barbeiro e horário para evitar erro por clique acidental.
  - **Ausência de exclusão física (`DELETE`)** para agendamentos, profissionais, serviços e clientes com histórico — preservando rastreabilidade.
  - **Bloqueio de edição pós-finalização** na interface e na API (status finais são terminais, ou só podem ser corrigidos via fluxo controlado se o grupo desejar prever estorno/reabertura).

---

### 7. Respostas às Perguntas de Revisão da API (Página 3 do PDF)

| Pergunta do PDF | Situação desejada no produto final | Situação atual no projeto |
|---|---|---|
| **O front consegue conversar com a API rodando em outra porta?** | Sim, CORS habilitado no NestJS para a origem do front-end + envio do header `x-empresa-id`. | **Falta:** `src/main.ts` ainda não chama `app.enableCors()`. |
| **As regras de negócio estão protegidas na API, ou só no front?** | Todas as regras (conflito de horário, duração, preço congelado, isolamento por empresa, transições de status, soft delete) garantidas no back-end. | **Falta quase tudo:** só `empresas` e `clientes.create` têm validações reais. |
| **Uma empresa consegue enxergar dados de outra?** | Nunca. Toda rota multi-tenant exige `@EmpresaId()` e filtra `where: { empresaId }`, validando vínculos cruzados antes de salvar. | **Vulnerável/Incompleto:** `profissionais`, `servicos`, `agendamentos` e leitura/edição de `clientes` ainda não usam `@EmpresaId()`. |
| **O que já existe funciona mesmo? Testem cada rota antes de confiar nela.** | Todas as rotas testadas via testes automatizados (unitários + e2e) e collection HTTP atualizada. | **Parcial:** `empresas` e `clientes.create` têm implementação real, mas há lacunas (ver Parte 2) e os outros 3 módulos são stubs vazios. |
| **As mensagens de erro da API servem para ser mostradas ao atendente?** | Sim, respostas HTTP em PT-BR claras, tratando inclusive erros do Prisma e arrays do `ValidationPipe`. | **Parcial:** mensagens dos DTOs atuais estão em PT-BR, mas não há filtro global para erros de Prisma/banco ou mensagens padrão do `class-validator`. |

---

## Parte 2 — Diagnóstico Completo: O Que Já Existe vs. O Que Falta no Projeto Atual

Baseado na leitura integral de `sistema-barbearia/`:

### 2.1. O que JÁ EXISTE hoje
1. **Stack base do Back-end (`sistema-barbearia/`):**
   - NestJS 12 + TypeScript + Prisma 7 (`@prisma/adapter-mariadb` / MySQL) + `class-validator` + `class-transformer` + Vitest.
   - `ValidationPipe({ whitelist: true, transform: true })` em [`src/main.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/main.ts).
   - Decorator `@EmpresaId()` em [`src/common/empresa-id.decorator.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/common/empresa-id.decorator.ts) extraindo e validando o header `x-empresa-id`.
2. **Banco de Dados (`prisma/schema.prisma` + 2 migrations):**
   - Tabelas `empresas`, `clientes`, `profissionais`, `servicos`, `agendamentos`, `agendamento_servicos` e enum `StatusAgendamento` (`AGENDADO`, `CONCLUIDO`, `CANCELADO`, `FALTOU`).
3. **Módulo `Empresas` (`src/empresas/`):**
   - Implementados: `POST /empresas`, `GET /empresas`, `GET /empresas/:id`, `PATCH /empresas/:id`.
   - Validação de CNPJ alfanumérico normalizado (`^[A-Z0-9]{12}\d{2}$`), verificação de unicidade de CNPJ e helper `validarEmpresaAtiva(id)`.
4. **Módulo `Clientes` (`src/clientes/`):**
   - Implementado apenas `POST /clientes` com `@EmpresaId()`, verificação de empresa ativa e unicidade de `(empresaId, telefone)`.

---

### 2.2. O que AINDA FALTA (ou precisa ser corrigido) no Projeto Atual

#### A. Infraestrutura, Setup e Qualidade (Back-end)
- [ ] **Front-end inexistente:** Não há aplicação front-end no repositório ainda.
- [ ] **CORS não configurado:** `app.enableCors()` ausente em [`src/main.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/main.ts) (bloqueia comunicação de outra porta, inclusive o header customizado `x-empresa-id`).
- [ ] **Seed de dados de exemplo:** Exigido pelo PDF (*"Dados de exemplo para que o sistema possa ser testado sem cadastrar tudo à mão"*). Hoje não existe `prisma/seed.ts` nem script de seed no `package.json`.
- [ ] **Setup local replicável:** Não há `.env` nem `docker-compose.yml` (para MySQL/MariaDB), nem instruções reais no [`README.md`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/README.md) (hoje é apenas o template padrão do NestJS).
- [ ] **Filtro Global de Exceções / Padronização de Erros:** Tratar erros do Prisma (`P2002` conflito único, `P2003` FK, `P2025` não encontrado, erro de conexão com banco) e garantir mensagens 100% amigáveis em português para o front exibir diretamente ao atendente.
- [ ] **Testes automatizados reais:** [`test/app.e2e-spec.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/test/app.e2e-spec.ts) e [`src/app.controller.spec.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/app.controller.spec.ts) testam apenas `"Hello World!"`. Não há testes de conflito de horário, isolamento multi-empresa, cálculo de preço ou validação de DTOs.

#### B. Lacunas Críticas no Schema do Banco ([`prisma/schema.prisma`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/prisma/schema.prisma))
- [ ] **`Servico` não tem `preco` nem `duracaoMinutos`!** Hoje só possui `id`, `nome`, `ativo`, `empresaId`. Sem `preco` não há como gravar `AgendamentoServico.precoCobrado` de forma confiável no back-end, e sem `duracaoMinutos` não há como calcular `Agendamento.fim` nem verificar horários livres!
- [ ] **Chaves estrangeiras opcionais (`Int?`) em tabelas multi-tenant:** `Cliente.empresaId`, `Profissional.empresaId`, `Servico.empresaId`, `Agendamento.empresaId`, `Agendamento.clienteId` e `Agendamento.profissionalId` estão todos nullable (`Int?`). Em MySQL, `UNIQUE(empresaId, telefone)` com `empresaId NULL` permite duplicatas e registros órfãos. Devem ser obrigatórios (`Int`).
- [ ] **Precisão financeira:** `AgendamentoServico.precoCobrado` está como `Float`. O ideal para dinheiro é `Decimal` (`@db.Decimal(10, 2)`) ou centavos (`Int`) para evitar imprecisões como `35.1 + 25.2 = 60.300000000000004`.
- [ ] **Campos de regra de negócio da barbearia / agenda:**
  - `Empresa`: faltam campos se houver **Matriz/Filiais** (`matrizId` auto-relacionamento, endereço/apelido da unidade) e **horário de funcionamento** (abertura, fechamento, dias de funcionamento, passo da grade em minutos).
  - `Agendamento`: falta campo opcional `observacoes` (e eventualmente `motivoCancelamento`).
  - `Cliente`: opcionalmente `observacoes`.
  - **Possível tabela de Usuário/Credencial** (somente se for mantida autenticação — ver discussão na Parte 3).

#### C. Lacunas e Bugs nos Módulos da API
1. **`Empresas` ([`empresas.controller.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/empresas/empresas.controller.ts) / [`empresas.service.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/empresas/empresas.service.ts)):**
   - `remove(id)` existe no service (desativa empresa com `ativa: false`), mas **não existe endpoint** no controller (`DELETE /empresas/:id` ou `PATCH /empresas/:id/status`).
   - `GET /empresas` não suporta filtro `?ativa=true` nem estrutura de Matriz/Filiais.
   - `CreateEmpresaDto` não valida/normaliza `telefone`, e `nome` não faz `.trim()`.
   - Desativar empresa não verifica/informa impactos em agendamentos futuros.
2. **`Clientes` ([`clientes.controller.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/clientes/clientes.controller.ts) / [`clientes.service.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/clientes/clientes.service.ts)):**
   - **`findAll`, `findOne`, `update` e `remove` não estão implementados** (são stubs vazios no controller e textos de template no service).
   - Falta `@EmpresaId()` e validação de pertencimento à empresa nas operações de listagem, detalhe, edição e remoção.
   - Falta busca parcial (`?busca=...`) por nome ou telefone.
   - `CreateClienteDto` exige só dígitos (`^\d{10,11}$`), mas não faz normalização automática para remover `( ) - espaço` caso venham na requisição (ao contrário do que já fizeram com `cnpj` em `CreateEmpresaDto`).
   - Falta proteger contra exclusão de cliente que possui histórico de agendamentos + rota/retorno de histórico do cliente.
3. **`Profissionais` ([`profissionais.controller.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/profissionais/profissionais.controller.ts) / [`profissionais.service.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/profissionais/profissionais.service.ts)):**
   - **100% não implementado** (boilerplate do NestJS; até os nomes de DTO/entity estão com typo `profissionai`).
   - Faltam: DTOs validados, `@EmpresaId()`, filtro `?ativo=true/false`, CRUD multi-tenant, soft delete (`ativo = false`) e verificação de agendamentos futuros antes de inativar.
4. **`Servicos` ([`servicos.controller.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/servicos/servicos.controller.ts) / [`servicos.service.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/servicos/servicos.service.ts)):**
   - **100% não implementado** (boilerplate do NestJS).
   - Faltam: DTOs com `nome`, `preco`, `duracaoMinutos`, `ativo`, `@EmpresaId()`, filtro `?ativo=true/false`, CRUD multi-tenant e soft delete (`ativo = false`) preservando `precoCobrado` dos agendamentos antigos.
5. **`Agendamentos` ([`agendamentos.controller.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/agendamentos/agendamentos.controller.ts) / [`agendamentos.service.ts`](file:///home/emerson/Projects/Trabalho-Daniel/sistema-barbearia/src/agendamentos/agendamentos.service.ts)):**
   - **100% não implementado** (boilerplate do NestJS).
   - Faltam:
     - `POST /agendamentos`: validar que empresa, cliente, profissional e todos os serviços estão ativos e pertencem à mesma `empresaId`; calcular `fim` pela soma de `duracaoMinutos`; congelar `precoCobrado` no servidor; validar horário de funcionamento e **bloqueio de conflito de horário dentro de transação**.
     - `GET /agendamentos`: filtros por `data`/`periodo`, `status` (incluindo busca de pendências `AGENDADO` e separação de atrasados), `profissionalId`, `clienteId`, ordenados por `inicio`, trazendo dados de cliente, profissional e serviços com `precoCobrado`.
     - `GET /agendamentos/disponibilidade`: cálculo de horários livres considerando duração dos serviços solicitados, horário de expediente e agendamentos já marcados.
     - `PATCH /agendamentos/:id`: reagendamento com recálculo de `fim` e checagem de conflito (ignorando o próprio ID), apenas enquanto `status === AGENDADO`.
     - `PATCH /agendamentos/:id/status` (ou `concluir`, `cancelar`, `faltou`): máquina de estados segura impedindo alterações inválidas após finalização.
     - `DELETE /agendamentos/:id`: remover ou bloquear exclusão física (agendamento deve ser `CANCELADO`, nunca apagado do banco).

---

## Parte 3 — Pontos Críticos para Discutir e Decidir Antes de Desenvolver

Abaixo estão **todas as definições em aberto** (inclusive confrontando seus requisitos propostos com as regras do PDF) para fecharmos 100% do escopo sem ambiguidade:

### Decisão 1 (CRÍTICA): Login (Agendador vs. ADM) x Regra do PDF ("não faz login" e "começa com escolha da empresa")
- **Conflito detectado:**
  - Você propôs: *"Primeira tela: Login (Login de agendador e login de ADM) do agendador e em seguida tela de agenda com os horários"* e deixar cadastro de barbearia e barbeiro apenas para ADM.
  - O PDF diz literalmente: *"Ele pode atender mais de uma barbearia **e não faz login**"*, e Ponto Fixo 1: *"O sistema **começa com a escolha de qual empresa será operada**."*
- **Possibilidades para decidirmos:**
  - **Caminho A (Recomendado — 100% aderente ao PDF + separação Agendador/ADM):**
    - A tela inicial é a **Seleção de Empresa (Matriz / Filiais)** sem tela de login bloqueando o atendente.
    - Nessa tela (ou no menu), existe um botão/modo **"Área do Administrador"** (opcionalmente protegido por um PIN/chave simples ou acesso direto de perfil) onde o ADM cadastra **Barbearias (Matriz/Filiais)**, **Barbeiros** e **Serviços**.
    - O atendente entra direto em 1 clique na empresa e cai no Dashboard/Agenda.
  - **Caminho B (Seleção de Perfil sem senha vs. Login completo):**
    - Se a turma/professor concordou em flexibilizar o *"não faz login"*, fazemos tela de Login com JWT (`ATENDENTE` e `ADMIN`), seed com usuário/senha prontos na tela de login para teste rápido e seleção de empresa logo após o login do atendente.
    - *Risco do Caminho B:* Se o avaliador seguir o PDF à risca, pode descontar ponto por contrariar o enunciado *"não faz login"* e o Ponto Fixo 1.

### Decisão 2 (CRÍTICA): "Excluir tela de agendamento" x Ponto Fixo 3 ("submenu Agendamento")
- **Conflito detectado:**
  - Você propôs excluir a tela separada de agendamento (já que o próprio dashboard estilo Outlook resolveria os agendamentos).
  - O PDF Ponto Fixo 3 exige: *"Um menu lateral dá acesso aos cenários do sistema, com submenus: Cliente, Profissional, Serviço e **Agendamento**."*
- **Possibilidades para decidirmos:**
  - **Caminho A (Recomendado):** Manter o item **`Agendamento`** no menu lateral, mas dar a ele um papel que **não duplica** o dashboard:
    - **Dashboard (tela inicial):** Visão operacional tipo **Agenda do Outlook** + **Pendências (`AGENDADO`, com destaque nos atrasados)** + clique no horário vazio para agendar na hora.
    - **Submenu `Agendamento`:** **Histórico e Gestão Completa de Agendamentos** (tabela/lista pesquisável de todos os agendamentos — `Agendado`, `Concluído`, `Cancelado`, `Faltou` — com filtro por data, barbeiro, cliente e botão `+ Novo Agendamento`). Assim não existe uma "tela boba só de formulário", mantém o Ponto Fixo 3 intacto e resolve consulta histórica para o atendente!
  - **Caminho B:** O item `Agendamento` no menu lateral abre direto a tela/modal de novo agendamento sobre a agenda, mas sem uma página separada de formulário isolado.

### Decisão 3: Estrutura de Matriz e Filiais na Seleção de Barbearias
- **Como funciona hoje:** `Empresa` é uma tabela plana (`id`, `nome`, `cnpj`, `telefone`, `ativa`).
- **Possibilidades para decidirmos:**
  - **Caminho A (Recomendado — Agrupamento Matriz -> Filiais preservando isolamento):**
    - Adicionamos `matrizId` (nullable, auto-relação em `Empresa`) e opcionalmente `apelidoUnidade`/`endereco`.
    - Se `matrizId === null`, ela é uma barbearia independente ou uma **Matriz** (podendo ou não operar atendimentos nela mesma). As **Filiais** apontam para a Matriz (`matrizId = idDaMatriz`).
    - Na tela inicial de escolha, o atendente vê os cards agrupados por Matriz (expandindo ou listando as filiais disponíveis para operar, ex: `Matriz Centro`, `Filial Shopping`, `Filial Zona Sul`).
    - **Cada filial continua tendo seu próprio `empresaId`**, garantindo a regra do PDF de que **uma unidade nunca enxerga dados de outra**!
  - **Caminho B (Clientes compartilhados entre filiais da mesma matriz):**
    - *Cuidado!* Isso muda o schema (`Cliente` hoje tem `@@unique([empresaId, telefone])`) e pode confundir a regra de revisão *"Uma empresa consegue, de algum jeito, enxergar dados de outra?"*. Só adotar se definirmos explicitamente que compartilhamento ocorre apenas se o grupo quiser assumir essa exceção.

### Decisão 4: Visibilidade de Profissionais e Serviços entre ADM e Atendente
- Se cadastrar Barbeiro e Barbearia (e Serviço) for responsabilidade de **ADM**, o que o **Atendente** vê nos submenus `Profissional` e `Serviço` do menu lateral?
  - **Proposta:** O atendente consegue **visualizar** os profissionais ativos e a tabela de serviços (preços e durações para informar ao cliente na ligação!), mas os botões de **Cadastrar / Editar / Inativar** só ficam habilitados para o perfil/modo **ADM**.

### Decisão 5: Regras Finas da Agenda Estilo Outlook
Para não haver dúvidas durante a implementação nem na apresentação:
1. **Horário de funcionamento:** Definimos horário padrão global (ex: 08:00–20:00) ou configurável por empresa (abertura, fechamento, dias de funcionamento, intervalo da grade de 15 ou 30 min)? *(Recomendado: configurável por empresa com padrão 09:00–20:00 e grade de 30 min — ou 15 min — para suportar serviços de 15/20/30/45 min).*
2. **Duração de serviço e encaixe:** Se um serviço dura 20 min e a grade visual mostra linhas de 30 min (ou 15 min), como exibir? *(Grade de 15 ou 30 min com blocos proporcionais à duração real, e API validando sobreposição ao minuto exato!).*
3. **Agendamento no passado:** Bloqueamos totalmente datas/horários anteriores a `agora`, ou permitimos uma pequena tolerância (ex: até 15 min atrás) para registrar um cliente que acabou de entrar no balcão (walk-in)?
4. **Múltiplos serviços por agendamento:** Permitido? *(O schema já tem tabela `AgendamentoServico` N:N, então sim! A duração total = soma das durações; valor total = soma dos `precoCobrado`).*
5. **Reagendamento / Troca de barbeiro ou serviço:** Se o cliente ligar pedindo para trocar das 14h para as 16h, ou adicionar barba ao corte já marcado, podemos editar um agendamento `AGENDADO`? *(Sim, recalculando `fim`, revalidando conflito e atualizando `AgendamentoServico`).*
6. **Correção de erro na finalização:** Se o atendente clicar em `FALTOU` ou `CONCLUIDO` por acidente mesmo após a confirmação, pode reabrir ou é definitivo? *(Recomendado: definitivo na interface do atendente após modal de confirmação, ou reabertura apenas pelo ADM com justificativa).*
7. **Fuso horário:** Padronizar tudo no back-end em UTC com conversão explícita no front-end para o fuso local da barbearia (`America/Sao_Paulo`), garantindo que consultas de "hoje" na API considerem início/fim do dia no fuso do Brasil (`-03:00`), não `00:00 UTC`!

### Decisão 6: Escopo da Aba "Clientes" (para validar depois, já prevendo os casos)
Mesmo deixando o polimento da aba Clientes para validar depois, a API já precisará resolver:
- Busca parcial (`?busca=`) por nome ou telefone.
- Normalização automática de telefone ao cadastrar/editar/buscar (aceitar `(11) 99999-8888` ou `11999998888`).
- Se no cadastro rápido durante o agendamento o telefone já pertencer a outro cliente na mesma barbearia (`409`), oferecer **selecionar o cliente já cadastrado** com aquele telefone (evita travar a ligação!).
- Bloqueio de exclusão física quando houver agendamentos vinculados (preserva histórico).
- Exibição do histórico de atendimentos e faltas (`FALTOU`) do cliente (ajuda o atendente a identificar clientes recorrentes ou faltosos).

### Decisão 7: Stack do Front-end e Entregáveis
- Qual stack o grupo prefere para o front-end (ex: **React + Vite + TypeScript + Tailwind/shadcn** ou **Next.js**)?
- O repositório único terá pastas `backend/` (ou manter `sistema-barbearia/`) e `frontend/` com um `README.md` raiz ensinando a rodar banco + seed + API + front em minutos?

---

## Parte 4 — Próximo Passo Sugerido (Fluxo de Trabalho)

Assim que validarmos juntos as **Decisões 1 a 7** acima:
1. Fechamos as regras definitivas (e atualizamos este documento / `README.md` com as decisões finais e o que foi descartado e por quê, conforme exige o PDF).
2. Corrigimos e concluímos o **schema Prisma + migrations + seed** (com Matriz/Filiais, preço/duração em `Servico`, campos obrigatórios, dados realistas de exemplo).
3. Finalizamos **100% da API NestJS** (CORS, tratamento global de erros, todos os módulos completos, cálculo de disponibilidade, prevenção de conflitos e testes automatizados).
4. Construímos o **Front-end completo** integrado ponta a ponta com a API.
