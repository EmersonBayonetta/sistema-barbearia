import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  Cliente,
  PrismaClient,
  Profissional,
  Servico,
  StatusAgendamento,
} from '../src/generated/prisma/client.js';

function criarDataBrasilia(diasDeDeslocamento: number, hora: number, minuto: number): Date {
  const agora = new Date();
  // Calcula a data civil atual em America/Sao_Paulo (-03:00)
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);

  const ano = Number(partes.find((p) => p.type === 'year')?.value);
  const mes = Number(partes.find((p) => p.type === 'month')?.value);
  const dia = Number(partes.find((p) => p.type === 'day')?.value);

  const baseUtc = new Date(Date.UTC(ano, mes - 1, dia + diasDeDeslocamento, hora + 3, minuto, 0, 0));
  return baseUtc;
}

function somarMinutos(data: Date, minutos: number): Date {
  return new Date(data.getTime() + minutos * 60_000);
}

async function seedUnidadeCompleta(
  prisma: PrismaClient,
  empresaId: number,
  config: {
    profissionais: Array<{ nome: string; especialidade: string; telefone: string; ativo?: boolean }>;
    servicos: Array<{ nome: string; descricao: string; preco: number; duracaoMinutos: number; ativo?: boolean }>;
    clientes: Array<{ nome: string; telefone: string; observacoes?: string }>;
    comAgendaRica?: boolean;
  },
) {
  const jaTemAgendamentos = await prisma.agendamento.count({ where: { empresaId } });
  if (jaTemAgendamentos > 0) {
    return;
  }

  const profissionaisCriados: Profissional[] = [];
  for (const prof of config.profissionais) {
    const existente = await prisma.profissional.findFirst({
      where: { empresaId, nome: prof.nome },
    });
    profissionaisCriados.push(
      existente ??
        (await prisma.profissional.create({
          data: {
            empresaId,
            nome: prof.nome,
            especialidade: prof.especialidade,
            telefone: prof.telefone,
            ativo: prof.ativo ?? true,
          },
        })),
    );
  }

  const servicosCriados: Servico[] = [];
  for (const srv of config.servicos) {
    const existente = await prisma.servico.findFirst({
      where: { empresaId, nome: srv.nome },
    });
    servicosCriados.push(
      existente ??
        (await prisma.servico.create({
          data: {
            empresaId,
            nome: srv.nome,
            descricao: srv.descricao,
            preco: srv.preco,
            duracaoMinutos: srv.duracaoMinutos,
            ativo: srv.ativo ?? true,
          },
        })),
    );
  }

  const clientesCriados: Cliente[] = [];
  for (const cli of config.clientes) {
    const existente = await prisma.cliente.findUnique({
      where: { empresaId_telefone: { empresaId, telefone: cli.telefone } },
    });
    clientesCriados.push(
      existente ??
        (await prisma.cliente.create({
          data: {
            empresaId,
            nome: cli.nome,
            telefone: cli.telefone,
            observacoes: cli.observacoes ?? null,
          },
        })),
    );
  }

  if (!config.comAgendaRica) {
    return;
  }

  const [p1, p2, p3, pInativo] = profissionaisCriados;
  const [corte, barba, combo, pezinho, hidratacao] = servicosCriados;

  const criarAgendamento = async (
    clienteIdx: number,
    profissional: (typeof profissionaisCriados)[number],
    diasOffset: number,
    hora: number,
    minuto: number,
    servicos: Array<{ servico: (typeof servicosCriados)[number]; precoOverride?: number }>,
    status: StatusAgendamento,
    observacoes?: string,
  ) => {
    const inicio = criarDataBrasilia(diasOffset, hora, minuto);
    const duracaoTotal = servicos.reduce((acc, item) => acc + item.servico.duracaoMinutos, 0);
    const fim = somarMinutos(inicio, duracaoTotal);

    await prisma.agendamento.create({
      data: {
        empresaId,
        clienteId: clientesCriados[clienteIdx].id,
        profissionalId: profissional.id,
        inicio,
        fim,
        status,
        observacoes: observacoes ?? null,
        servicos: {
          create: servicos.map((item) => ({
            servicoId: item.servico.id,
            precoCobrado: item.precoOverride ?? Number(item.servico.preco),
          })),
        },
      },
    });
  };

  // 1) Ontem: 2 pendentes atrasados (para aparecerem imediatamente em alerta no dashboard)
  await criarAgendamento(
    0,
    p1,
    -1,
    17,
    0,
    [{ servico: combo }],
    StatusAgendamento.AGENDADO,
    'Cliente ficou de confirmar pagamento no balcão',
  );
  await criarAgendamento(
    1,
    p2,
    -1,
    18,
    30,
    [{ servico: corte }],
    StatusAgendamento.AGENDADO,
    'Agendamento de ontem aguardando baixa',
  );

  // 2) Há 7 dias: histórico concluído com preço antigo (55.00 no corte que hoje custa 65.00) + barbeiro inativo
  await criarAgendamento(
    2,
    pInativo,
    -7,
    15,
    0,
    [{ servico: corte, precoOverride: 55.0 }],
    StatusAgendamento.CONCLUIDO,
    'Atendimento com tabela promocional anterior',
  );
  await criarAgendamento(
    3,
    p1,
    -3,
    11,
    0,
    [{ servico: barba }],
    StatusAgendamento.FALTOU,
    'Não compareceu após 15 min de tolerância',
  );

  // 3) Hoje: mistura realista ao longo do expediente
  await criarAgendamento(2, p1, 0, 9, 0, [{ servico: corte }], StatusAgendamento.CONCLUIDO);
  await criarAgendamento(3, p2, 0, 9, 30, [{ servico: combo }], StatusAgendamento.CONCLUIDO);
  await criarAgendamento(4, p3, 0, 10, 0, [{ servico: barba }, { servico: pezinho }], StatusAgendamento.CONCLUIDO);
  await criarAgendamento(5, p1, 0, 10, 30, [{ servico: corte }], StatusAgendamento.FALTOU);
  await criarAgendamento(6, p2, 0, 11, 0, [{ servico: hidratacao }], StatusAgendamento.CANCELADO, 'Cliente avisou pelo WhatsApp');

  await criarAgendamento(0, p1, 0, 14, 0, [{ servico: combo }], StatusAgendamento.AGENDADO, 'Corte social com máquina 2 nas laterais');
  await criarAgendamento(1, p2, 0, 14, 30, [{ servico: corte }], StatusAgendamento.AGENDADO);
  await criarAgendamento(4, p3, 0, 15, 0, [{ servico: barba }], StatusAgendamento.AGENDADO);
  await criarAgendamento(5, p1, 0, 16, 0, [{ servico: corte }, { servico: hidratacao }], StatusAgendamento.AGENDADO);
  await criarAgendamento(7, p3, 0, 17, 30, [{ servico: combo }], StatusAgendamento.AGENDADO);

  // 4) Amanhã: agenda futura
  await criarAgendamento(2, p1, 1, 10, 0, [{ servico: combo }], StatusAgendamento.AGENDADO);
  await criarAgendamento(6, p2, 1, 15, 30, [{ servico: corte }], StatusAgendamento.AGENDADO);
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida no ambiente.');
  }

  const adapter = new PrismaMariaDb(process.env.DATABASE_URL);
  const prisma = new PrismaClient({ adapter });

  try {
    const matrizDomBigode = await prisma.empresa.upsert({
      where: { cnpj: '12345678000101' },
      update: {},
      create: {
        nome: 'Barbearia Dom Bigode',
        apelidoUnidade: 'Matriz Savassi',
        cnpj: '12345678000101',
        telefone: '3132221100',
        endereco: 'Rua Pernambuco, 1040 — Savassi',
        horarioAbertura: '09:00',
        horarioFechamento: '20:00',
        intervaloMinutos: 30,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
      },
    });

    const filialCentro = await prisma.empresa.upsert({
      where: { cnpj: '12345678000284' },
      update: {},
      create: {
        nome: 'Barbearia Dom Bigode',
        apelidoUnidade: 'Filial Centro',
        cnpj: '12345678000284',
        telefone: '3132221102',
        endereco: 'Av. Afonso Pena, 720 — Centro',
        horarioAbertura: '08:30',
        horarioFechamento: '19:30',
        intervaloMinutos: 30,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
        matrizId: matrizDomBigode.id,
      },
    });

    const filialLourdes = await prisma.empresa.upsert({
      where: { cnpj: '12345678000365' },
      update: {},
      create: {
        nome: 'Barbearia Dom Bigode',
        apelidoUnidade: 'Filial Lourdes',
        cnpj: '12345678000365',
        telefone: '3132221103',
        endereco: 'Rua Bernardo Guimarães, 2100 — Lourdes',
        horarioAbertura: '10:00',
        horarioFechamento: '21:00',
        intervaloMinutos: 30,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
        matrizId: matrizDomBigode.id,
      },
    });

    const atelierIndependente = await prisma.empresa.upsert({
      where: { cnpj: '98765432000155' },
      update: {},
      create: {
        nome: 'Navalha & Brasa Atelier',
        apelidoUnidade: 'Unidade Única',
        cnpj: '98765432000155',
        telefone: '1138884400',
        endereco: 'Rua Oscar Freire, 512 — Jardins',
        horarioAbertura: '09:00',
        horarioFechamento: '19:00',
        intervaloMinutos: 30,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
      },
    });

    await seedUnidadeCompleta(prisma, matrizDomBigode.id, {
      comAgendaRica: true,
      profissionais: [
        { nome: 'Henrique Monteiro', especialidade: 'Tesoura & Visagismo', telefone: '31991011001' },
        { nome: 'Lucas Viana', especialidade: 'Degradê & Navalhado', telefone: '31991011002' },
        { nome: 'Rafael Andrade', especialidade: 'Barba Clássica & Toalha Quente', telefone: '31991011003' },
        { nome: 'Thiago Costa', especialidade: 'Cortes Clássicos', telefone: '31991011004', ativo: false },
      ],
      servicos: [
        { nome: 'Corte Clássico', descricao: 'Corte na tesoura e máquina com finalização', preco: 65, duracaoMinutos: 40 },
        { nome: 'Barba na Navalha', descricao: 'Barba completa com toalha quente e pós-barba', preco: 50, duracaoMinutos: 30 },
        { nome: 'Combo Corte + Barba', descricao: 'Pacote completo de cabelo e barba', preco: 105, duracaoMinutos: 60 },
        { nome: 'Acabamento / Pezinho', descricao: 'Contorno e limpeza rápida de pescoço', preco: 25, duracaoMinutos: 15 },
        { nome: 'Hidratação Capilar', descricao: 'Tratamento revitalizante com massagem', preco: 40, duracaoMinutos: 20 },
        { nome: 'Pigmentação Tradicional', descricao: 'Serviço descontinuado do catálogo', preco: 45, duracaoMinutos: 30, ativo: false },
      ],
      clientes: [
        { nome: 'Carlos Eduardo Lima', telefone: '31998421122', observacoes: 'Prefere navalha bem rente na nuca' },
        { nome: 'Carlos Henrique Souza', telefone: '31987654321' },
        { nome: 'Bruno Ferreira', telefone: '31992234455' },
        { nome: 'Gabriel Nogueira', telefone: '31995547788' },
        { nome: 'Matheus Oliveira', telefone: '31991119990' },
        { nome: 'Pedro Augusto Rocha', telefone: '31993328877' },
        { nome: 'Felipe Duarte', telefone: '31994456611' },
        { nome: 'André Luiz Martins', telefone: '31996672233' },
      ],
    });

    await seedUnidadeCompleta(prisma, filialCentro.id, {
      comAgendaRica: true,
      profissionais: [
        { nome: 'Diego Santana', especialidade: 'Fade & Freestyle', telefone: '31992022001' },
        { nome: 'Marcelo Borges', especialidade: 'Corte Executivo', telefone: '31992022002' },
        { nome: 'Vinícius Prado', especialidade: 'Barba & Bigode', telefone: '31992022003' },
        { nome: 'Caio Mendes', especialidade: 'Cortes Gerais', telefone: '31992022004', ativo: false },
      ],
      servicos: [
        { nome: 'Corte Executivo', descricao: 'Acabamento clássico com lavagem', preco: 60, duracaoMinutos: 35 },
        { nome: 'Barba Express', descricao: 'Alinhamento com espuma hidratante', preco: 45, duracaoMinutos: 25 },
        { nome: 'Combo Centro', descricao: 'Corte Executivo + Barba Express', preco: 95, duracaoMinutos: 60 },
        { nome: 'Acabamento / Pezinho', descricao: 'Acerto de contorno', preco: 20, duracaoMinutos: 15 },
        { nome: 'Sobrancelha na Navalha', descricao: 'Limpeza natural de sobrancelha', preco: 20, duracaoMinutos: 15 },
      ],
      clientes: [
        { nome: 'Rodrigo Peixoto', telefone: '31988112233' },
        { nome: 'Gustavo Ribeiro', telefone: '31988223344' },
        { nome: 'Fernando Alencar', telefone: '31988334455' },
        { nome: 'Leandro Teles', telefone: '31988445566' },
        { nome: 'Igor Vasconcelos', telefone: '31988556677' },
        { nome: 'Eduardo Nunes', telefone: '31988667788' },
        { nome: 'Daniel Moreira', telefone: '31988778899' },
        { nome: 'Renato Azevedo', telefone: '31988990011' },
      ],
    });

    await seedUnidadeCompleta(prisma, filialLourdes.id, {
      comAgendaRica: false,
      profissionais: [
        { nome: 'Arthur Guimarães', especialidade: 'Visagismo Premium', telefone: '31993033001' },
        { nome: 'Breno Carvalho', especialidade: 'Barboterapia', telefone: '31993033002' },
      ],
      servicos: [
        { nome: 'Corte Signature', descricao: 'Consultoria de visagismo + corte + lavagem', preco: 85, duracaoMinutos: 45 },
        { nome: 'Barboterapia Completa', descricao: 'Óleos essenciais e toalha quente', preco: 65, duracaoMinutos: 35 },
      ],
      clientes: [
        { nome: 'Alexandre Coutinho', telefone: '31997010101' },
        { nome: 'Marcelo Resende', telefone: '31997020202' },
      ],
    });

    await seedUnidadeCompleta(prisma, atelierIndependente.id, {
      comAgendaRica: true,
      profissionais: [
        { nome: 'Vitor Hugo Azevedo', especialidade: 'Corte Italiano', telefone: '11994044001' },
        { nome: 'Cauã Silveira', especialidade: 'Degradê Navalhado', telefone: '11994044002' },
        { nome: 'Otávio Ramos', especialidade: 'Barba & Bigode', telefone: '11994044003' },
        { nome: 'Sérgio Barreto', especialidade: 'Corte Tradicional', telefone: '11994044004', ativo: false },
      ],
      servicos: [
        { nome: 'Corte Atelier', descricao: 'Corte personalizado com lavagem e finalização', preco: 80, duracaoMinutos: 45 },
        { nome: 'Barba Tradicional', descricao: 'Toalha quente e navalha artesanal', preco: 60, duracaoMinutos: 30 },
        { nome: 'Combo Atelier', descricao: 'Corte Atelier + Barba Tradicional', preco: 130, duracaoMinutos: 75 },
        { nome: 'Pezinho', descricao: 'Finalização de contorno', preco: 30, duracaoMinutos: 15 },
        { nome: 'Tonalização de Barba', descricao: 'Cobertura discreta de fios brancos', preco: 55, duracaoMinutos: 30 },
      ],
      clientes: [
        { nome: 'Leonardo Amaral', telefone: '11991234567' },
        { nome: 'Ricardo Bastos', telefone: '11992345678' },
        { nome: 'Thiago Vasques', telefone: '11993456789' },
        { nome: 'Bruno Campos', telefone: '11994567890' },
        { nome: 'Paulo Henrique Dias', telefone: '11995678901' },
        { nome: 'Vinícius Rocha', telefone: '11996789012' },
        { nome: 'Fábio Teixeira', telefone: '11997890123' },
        { nome: 'Caio Guimarães', telefone: '11998901234' },
      ],
    });

    console.log('Seed executado com sucesso: matriz, filiais, barbeiros, serviços, clientes e agendamentos criados.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Erro ao executar seed:', err);
  process.exit(1);
});
