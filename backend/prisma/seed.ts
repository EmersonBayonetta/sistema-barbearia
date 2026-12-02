import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  Cliente,
  PrismaClient,
  Profissional,
  Servico,
  StatusAgendamento,
  TurnoProfissional,
} from '../src/generated/prisma/client.js';

function criarDataBrasilia(diasDeDeslocamento: number, hora: number, minuto: number): Date {
  const agora = new Date();
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);

  const ano = Number(partes.find((p) => p.type === 'year')?.value);
  const mes = Number(partes.find((p) => p.type === 'month')?.value);
  const dia = Number(partes.find((p) => p.type === 'day')?.value);

  return new Date(Date.UTC(ano, mes - 1, dia + diasDeDeslocamento, hora + 3, minuto, 0, 0));
}

function somarMinutos(data: Date, minutos: number): Date {
  return new Date(data.getTime() + minutos * 60_000);
}

interface ServicoSeedDef {
  nome: string;
  descricao: string;
  preco: number;
  duracaoMinutos: number;
  precoAnteriorExemplo?: number;
}

const CATALOGO_PADRAO: ServicoSeedDef[] = [
  {
    nome: 'Corte',
    descricao: 'Corte completo na tesoura e máquina com finalização',
    preco: 40,
    duracaoMinutos: 60,
    precoAnteriorExemplo: 35,
  },
  {
    nome: 'Barba',
    descricao: 'Modelagem de barba na navalha com toalha quente',
    preco: 25,
    duracaoMinutos: 60,
  },
  {
    nome: 'Sobrancelha',
    descricao: 'Alinhamento e limpeza na navalha ou pinça',
    preco: 15,
    duracaoMinutos: 60,
  },
  {
    nome: 'Combo Corte + Barba',
    descricao: 'Corte e barba alinhados em atendimento único',
    preco: 55,
    duracaoMinutos: 60,
  },
  {
    nome: 'Combo Corte + Sobrancelha',
    descricao: 'Corte e alinhamento de sobrancelha em 1 hora',
    preco: 45,
    duracaoMinutos: 60,
  },
  {
    nome: 'Combo Corte + Barba + Sobrancelha',
    descricao: 'Pacote completo dos 3 serviços em 1 hora',
    preco: 70,
    duracaoMinutos: 60,
  },
];

async function garantirCatalogoPadrao(prisma: PrismaClient, empresaId: number) {
  const mapa: Record<string, Servico> = {};

  for (const def of CATALOGO_PADRAO) {
    let srv = await prisma.servico.findFirst({
      where: { empresaId, nome: def.nome },
    });

    if (!srv) {
      const agora = Date.now();
      const historicoCreate = def.precoAnteriorExemplo
        ? [
            {
              precoAnterior: null,
              precoNovo: def.precoAnteriorExemplo,
              motivo: 'Preço inicial no catálogo',
              alteradoEm: new Date(agora - 45 * 86_400_000),
            },
            {
              precoAnterior: def.precoAnteriorExemplo,
              precoNovo: def.preco,
              motivo: 'Atualização anual de tabela',
              alteradoEm: new Date(agora - 10 * 86_400_000),
            },
          ]
        : [
            {
              precoAnterior: null,
              precoNovo: def.preco,
              motivo: 'Preço inicial no catálogo',
              alteradoEm: new Date(agora - 30 * 86_400_000),
            },
          ];

      srv = await prisma.servico.create({
        data: {
          empresaId,
          nome: def.nome,
          descricao: def.descricao,
          preco: def.preco,
          duracaoMinutos: def.duracaoMinutos,
          historicoPrecos: {
            create: historicoCreate,
          },
        },
      });
    }

    mapa[def.nome] = srv;
  }

  return {
    corte: mapa['Corte'],
    barba: mapa['Barba'],
    sobrancelha: mapa['Sobrancelha'],
    comboCorteBarba: mapa['Combo Corte + Barba'],
    comboCorteSobrancelha: mapa['Combo Corte + Sobrancelha'],
    comboCompleto: mapa['Combo Corte + Barba + Sobrancelha'],
  };
}

async function garantirProfissionais(
  prisma: PrismaClient,
  empresaId: number,
  lista: Array<{
    nome: string;
    especialidade: string;
    telefone: string;
    turno: TurnoProfissional;
  }>,
): Promise<Profissional[]> {
  const criados: Profissional[] = [];
  for (const prof of lista) {
    const existente = await prisma.profissional.findFirst({
      where: { empresaId, nome: prof.nome },
    });
    criados.push(
      existente ??
        (await prisma.profissional.create({
          data: {
            empresaId,
            nome: prof.nome,
            especialidade: prof.especialidade,
            telefone: prof.telefone,
            turno: prof.turno,
          },
        })),
    );
  }
  return criados;
}

async function garantirClientes(
  prisma: PrismaClient,
  empresaId: number,
  lista: Array<{
    nome: string;
    sobrenome: string;
    telefone: string;
    observacoes?: string;
  }>,
): Promise<Cliente[]> {
  const criados: Cliente[] = [];
  for (const cli of lista) {
    const existente = await prisma.cliente.findUnique({
      where: { empresaId_telefone: { empresaId, telefone: cli.telefone } },
    });
    criados.push(
      existente ??
        (await prisma.cliente.create({
          data: {
            empresaId,
            nome: cli.nome,
            sobrenome: cli.sobrenome,
            telefone: cli.telefone,
            observacoes: cli.observacoes ?? null,
          },
        })),
    );
  }
  return criados;
}

async function criarAgendamento(
  prisma: PrismaClient,
  empresaId: number,
  clienteId: number,
  profissionalId: number,
  diasOffset: number,
  hora: number,
  minuto: number,
  servico: Servico,
  status: StatusAgendamento,
  observacoes?: string,
  precoCobradoOverride?: number,
) {
  const inicio = criarDataBrasilia(diasOffset, hora, minuto);
  const fim = somarMinutos(inicio, servico.duracaoMinutos);

  await prisma.agendamento.create({
    data: {
      empresaId,
      clienteId,
      profissionalId,
      inicio,
      fim,
      status,
      observacoes: observacoes ?? null,
      servicos: {
        create: [
          {
            servicoId: servico.id,
            precoCobrado: precoCobradoOverride ?? Number(servico.preco),
          },
        ],
      },
    },
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida no ambiente.');
  }

  const adapter = new PrismaMariaDb(process.env.DATABASE_URL);
  const prisma = new PrismaClient({ adapter });

  const NOME_MARCA = 'RPV Barbearia Shop';

  try {
    const matriz = await prisma.empresa.upsert({
      where: { cnpj: '12345678000101' },
      update: {},
      create: {
        nome: NOME_MARCA,
        apelidoUnidade: 'Matriz Savassi',
        cnpj: '12345678000101',
        telefone: '3132221100',
        endereco: 'Rua Pernambuco, 1040 — Savassi',
        horarioAbertura: '08:00',
        horarioFechamento: '20:00',
        intervaloMinutos: 60,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
      },
    });

    const filialCentro = await prisma.empresa.upsert({
      where: { cnpj: '12345678000284' },
      update: {},
      create: {
        nome: NOME_MARCA,
        apelidoUnidade: 'Filial Centro',
        cnpj: '12345678000284',
        telefone: '3132221102',
        endereco: 'Av. Afonso Pena, 720 — Centro',
        horarioAbertura: '08:00',
        horarioFechamento: '20:00',
        intervaloMinutos: 60,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
        matrizId: matriz.id,
      },
    });

    const filialLourdes = await prisma.empresa.upsert({
      where: { cnpj: '12345678000365' },
      update: {},
      create: {
        nome: NOME_MARCA,
        apelidoUnidade: 'Filial Lourdes',
        cnpj: '12345678000365',
        telefone: '3132221103',
        endereco: 'Rua Bernardo Guimarães, 2100 — Lourdes',
        horarioAbertura: '08:00',
        horarioFechamento: '20:00',
        intervaloMinutos: 60,
        diasFuncionamento: '0,1,2,3,4,5,6',
        ativa: true,
        matrizId: matriz.id,
      },
    });

    // ============================================================================
    // 1. MATRIZ SAVASSI — 8 profissionais divididos em 2 turnos (4 + 4)
    // ============================================================================
    const mT1 = await garantirProfissionais(prisma, matriz.id, [
      {
        nome: 'Henrique Monteiro',
        especialidade: 'Tesoura & Visagismo',
        telefone: '31991011001',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
      {
        nome: 'Lucas Viana',
        especialidade: 'Degradê & Navalhado',
        telefone: '31991011002',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
      {
        nome: 'Rafael Andrade',
        especialidade: 'Barba Clássica & Toalha Quente',
        telefone: '31991011003',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
      {
        nome: 'Bruno Rezende',
        especialidade: 'Cortes Sociais & Acabamento',
        telefone: '31991011004',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    ]);

    const mT2 = await garantirProfissionais(prisma, matriz.id, [
      {
        nome: 'Mateus Siqueira',
        especialidade: 'Navalhado & Freestyle',
        telefone: '31991011005',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
      {
        nome: 'Daniel Ferreira',
        especialidade: 'Barba & Sobrancelha',
        telefone: '31991011006',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
      {
        nome: 'Felipe Duarte',
        especialidade: 'Tesoura & Barboterapia',
        telefone: '31991011007',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
      {
        nome: 'Gustavo Alencar',
        especialidade: 'Degradê & Pigmentation',
        telefone: '31991011008',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    ]);

    const srvMatriz = await garantirCatalogoPadrao(prisma, matriz.id);
    const cliMatriz = await garantirClientes(prisma, matriz.id, [
      {
        nome: 'Carlos',
        sobrenome: 'Lima',
        telefone: '31998421122',
        observacoes: 'Prefere navalha bem rente na nuca',
      },
      { nome: 'Eduardo', sobrenome: 'Souza', telefone: '31987654321' },
      { nome: 'Bruno', sobrenome: 'Ferreira', telefone: '31992234455' },
      { nome: 'Gabriel', sobrenome: 'Nogueira', telefone: '31995547788' },
      { nome: 'Matheus', sobrenome: 'Oliveira', telefone: '31991119990' },
      { nome: 'Pedro', sobrenome: 'Rocha', telefone: '31993328877' },
    ]);

    if ((await prisma.agendamento.count({ where: { empresaId: matriz.id } })) === 0) {
      await criarAgendamento(
        prisma,
        matriz.id,
        cliMatriz[2].id,
        mT1[0].id,
        -5,
        10,
        0,
        srvMatriz.corte,
        StatusAgendamento.CONCLUIDO,
        'Atendido antes do reajuste anual',
        35,
      );
      await criarAgendamento(
        prisma,
        matriz.id,
        cliMatriz[0].id,
        mT2[0].id,
        -1,
        18,
        0,
        srvMatriz.comboCorteBarba,
        StatusAgendamento.AGENDADO,
        'Cliente ficou de confirmar pagamento no balcão',
      );
      await criarAgendamento(prisma, matriz.id, cliMatriz[1].id, mT1[0].id, 0, 9, 0, srvMatriz.corte, StatusAgendamento.CONCLUIDO);
      await criarAgendamento(prisma, matriz.id, cliMatriz[3].id, mT1[1].id, 0, 10, 0, srvMatriz.comboCompleto, StatusAgendamento.CONCLUIDO);
      await criarAgendamento(prisma, matriz.id, cliMatriz[4].id, mT1[2].id, 0, 11, 0, srvMatriz.barba, StatusAgendamento.FALTOU);
      await criarAgendamento(prisma, matriz.id, cliMatriz[5].id, mT2[0].id, 0, 15, 0, srvMatriz.comboCorteBarba, StatusAgendamento.AGENDADO);
      await criarAgendamento(prisma, matriz.id, cliMatriz[0].id, mT2[1].id, 0, 17, 0, srvMatriz.comboCorteSobrancelha, StatusAgendamento.AGENDADO);
      await criarAgendamento(prisma, matriz.id, cliMatriz[1].id, mT1[0].id, 1, 9, 0, srvMatriz.corte, StatusAgendamento.AGENDADO);
      await criarAgendamento(prisma, matriz.id, cliMatriz[2].id, mT2[2].id, 1, 16, 0, srvMatriz.comboCompleto, StatusAgendamento.AGENDADO);
      await criarAgendamento(prisma, matriz.id, cliMatriz[4].id, mT1[3].id, 2, 10, 0, srvMatriz.comboCorteBarba, StatusAgendamento.AGENDADO);

      if ((await prisma.bloqueioProfissional.count({ where: { empresaId: matriz.id } })) === 0) {
        await prisma.bloqueioProfissional.create({
          data: {
            empresaId: matriz.id,
            profissionalId: mT1[1].id,
            inicio: criarDataBrasilia(1, 10, 0),
            fim: criarDataBrasilia(1, 12, 0),
            motivo: 'Consulta odontológica',
          },
        });
      }
    }

    // ============================================================================
    // 2. FILIAL CENTRO — 4 profissionais divididos em 2 turnos (2 + 2)
    // ============================================================================
    const fcT1 = await garantirProfissionais(prisma, filialCentro.id, [
      {
        nome: 'Diego Santana',
        especialidade: 'Fade & Freestyle',
        telefone: '31992022001',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
      {
        nome: 'Marcelo Borges',
        especialidade: 'Corte Executivo',
        telefone: '31992022002',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    ]);
    const fcT2 = await garantirProfissionais(prisma, filialCentro.id, [
      {
        nome: 'Tiago Nogueira',
        especialidade: 'Barba & Sobrancelha',
        telefone: '31992022003',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
      {
        nome: 'Caio Martins',
        especialidade: 'Degradê Navalhado',
        telefone: '31992022004',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    ]);

    const srvCentro = await garantirCatalogoPadrao(prisma, filialCentro.id);
    const cliCentro = await garantirClientes(prisma, filialCentro.id, [
      { nome: 'Rodrigo', sobrenome: 'Peixoto', telefone: '31988112233' },
      { nome: 'Gustavo', sobrenome: 'Ribeiro', telefone: '31988223344' },
    ]);

    if ((await prisma.agendamento.count({ where: { empresaId: filialCentro.id } })) === 0) {
      await criarAgendamento(prisma, filialCentro.id, cliCentro[0].id, fcT1[0].id, 0, 10, 0, srvCentro.corte, StatusAgendamento.CONCLUIDO);
      await criarAgendamento(prisma, filialCentro.id, cliCentro[0].id, fcT2[0].id, 1, 15, 0, srvCentro.comboCorteBarba, StatusAgendamento.AGENDADO);
    }

    // ============================================================================
    // 3. FILIAL LOURDES — 4 profissionais divididos em 2 turnos (2 + 2)
    // ============================================================================
    const flT1 = await garantirProfissionais(prisma, filialLourdes.id, [
      {
        nome: 'Arthur Guimarães',
        especialidade: 'Visagismo Premium',
        telefone: '31993033001',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
      {
        nome: 'Breno Carvalho',
        especialidade: 'Barboterapia',
        telefone: '31993033002',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    ]);
    const flT2 = await garantirProfissionais(prisma, filialLourdes.id, [
      {
        nome: 'Igor Vasconcelos',
        especialidade: 'Corte & Barba',
        telefone: '31993033003',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
      {
        nome: 'Vitor Azevedo',
        especialidade: 'Degradê & Navalha',
        telefone: '31993033004',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    ]);

    const srvLourdes = await garantirCatalogoPadrao(prisma, filialLourdes.id);
    const cliLourdes = await garantirClientes(prisma, filialLourdes.id, [
      { nome: 'Alexandre', sobrenome: 'Coutinho', telefone: '31997010101' },
    ]);

    if ((await prisma.agendamento.count({ where: { empresaId: filialLourdes.id } })) === 0) {
      await criarAgendamento(prisma, filialLourdes.id, cliLourdes[0].id, flT1[0].id, 1, 11, 0, srvLourdes.comboCompleto, StatusAgendamento.AGENDADO);
      await criarAgendamento(prisma, filialLourdes.id, cliLourdes[0].id, flT2[0].id, 1, 18, 0, srvLourdes.corte, StatusAgendamento.AGENDADO);
    }

    console.log(
      'Seed RPV Barbearia Shop executado com sucesso: Matriz Savassi (8 profissionais), Filial Centro (4) e Filial Lourdes (4).',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Erro ao executar seed:', err);
  process.exit(1);
});
