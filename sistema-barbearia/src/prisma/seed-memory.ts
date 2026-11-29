import { StatusAgendamento, TurnoProfissional } from '../generated/prisma/client.js';
import { construirDataBrasil, obterDataAtualBrasilStr, somarMinutos } from '../common/timezone.js';
import { InMemoryPrismaService } from './in-memory-prisma.service.js';

function somarDiasBrasil(dataStr: string, dias: number): string {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia + dias));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function horarioBrasil(diasOffset: number, hora: number, minuto: number): Date {
  const base = somarDiasBrasil(obterDataAtualBrasilStr(), diasOffset);
  return construirDataBrasil(base, hora * 60 + minuto);
}

async function criarCatalogoPadrao(prisma: InMemoryPrismaService, empresaId: number) {
  const definicoes = [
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

  const criados: Record<string, any> = {};
  for (const def of definicoes) {
    const srv = await prisma.servico.create({
      data: {
        empresaId,
        nome: def.nome,
        descricao: def.descricao,
        preco: def.preco,
        duracaoMinutos: def.duracaoMinutos,
      },
    });

    if (def.precoAnteriorExemplo) {
      await prisma.historicoPrecoServico.create({
        data: {
          servicoId: srv.id,
          precoAnterior: null,
          precoNovo: def.precoAnteriorExemplo,
          motivo: 'Preço inicial no catálogo',
          alteradoEm: new Date(Date.now() - 45 * 86_400_000),
        },
      });
      await prisma.historicoPrecoServico.create({
        data: {
          servicoId: srv.id,
          precoAnterior: def.precoAnteriorExemplo,
          precoNovo: def.preco,
          motivo: 'Atualização anual de tabela',
          alteradoEm: new Date(Date.now() - 10 * 86_400_000),
        },
      });
    } else {
      await prisma.historicoPrecoServico.create({
        data: {
          servicoId: srv.id,
          precoAnterior: null,
          precoNovo: def.preco,
          motivo: 'Preço inicial no catálogo',
          alteradoEm: new Date(Date.now() - 30 * 86_400_000),
        },
      });
    }

    criados[def.nome] = srv;
  }

  return {
    corte: criados['Corte'],
    barba: criados['Barba'],
    sobrancelha: criados['Sobrancelha'],
    comboCorteBarba: criados['Combo Corte + Barba'],
    comboCorteSobrancelha: criados['Combo Corte + Sobrancelha'],
    comboCompleto: criados['Combo Corte + Barba + Sobrancelha'],
  };
}

export async function popularDadosEmMemoria(prisma: InMemoryPrismaService) {
  const NOME_MARCA = 'RPV Barbearia Shop';

  const matriz = await prisma.empresa.create({
    data: {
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

  const filialCentro = await prisma.empresa.create({
    data: {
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

  const filialLourdes = await prisma.empresa.create({
    data: {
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

  const criarAg = async (
    empresaId: number,
    clienteId: number,
    profissionalId: number,
    diasOffset: number,
    hora: number,
    minuto: number,
    servico: { id: number; duracaoMinutos: number; preco: number },
    status: StatusAgendamento,
    observacoes?: string,
    precoCobradoOverride?: number,
  ) => {
    const inicio = horarioBrasil(diasOffset, hora, minuto);
    await prisma.agendamento.create({
      data: {
        empresaId,
        clienteId,
        profissionalId,
        inicio,
        fim: somarMinutos(inicio, servico.duracaoMinutos),
        status,
        observacoes: observacoes ?? null,
        servicos: {
          create: [
            {
              servicoId: servico.id,
              precoCobrado: precoCobradoOverride ?? servico.preco,
            },
          ],
        },
      },
    });
  };

  // ============================================================================
  // 1. MATRIZ SAVASSI — 8 funcionários divididos em 2 turnos (4 manhã + 4 tarde)
  // ============================================================================
  const mT1 = await Promise.all([
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Henrique Monteiro',
        especialidade: 'Tesoura & Visagismo',
        telefone: '31991011001',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Lucas Viana',
        especialidade: 'Degradê & Navalhado',
        telefone: '31991011002',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Rafael Andrade',
        especialidade: 'Barba Clássica & Toalha Quente',
        telefone: '31991011003',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Bruno Rezende',
        especialidade: 'Cortes Sociais & Acabamento',
        telefone: '31991011004',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
  ]);

  const mT2 = await Promise.all([
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Mateus Siqueira',
        especialidade: 'Navalhado & Freestyle',
        telefone: '31991011005',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Daniel Ferreira',
        especialidade: 'Barba & Sobrancelha',
        telefone: '31991011006',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Felipe Duarte',
        especialidade: 'Tesoura & Barboterapia',
        telefone: '31991011007',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: matriz.id,
        nome: 'Gustavo Alencar',
        especialidade: 'Degradê & Pigmentation',
        telefone: '31991011008',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
  ]);

  const srvMatriz = await criarCatalogoPadrao(prisma, matriz.id);

  const cliMatriz = await Promise.all([
    prisma.cliente.create({
      data: {
        empresaId: matriz.id,
        nome: 'Carlos',
        sobrenome: 'Lima',
        telefone: '31998421122',
        observacoes: 'Prefere navalha bem rente na nuca',
      },
    }),
    prisma.cliente.create({
      data: {
        empresaId: matriz.id,
        nome: 'Eduardo',
        sobrenome: 'Souza',
        telefone: '31987654321',
      },
    }),
    prisma.cliente.create({
      data: {
        empresaId: matriz.id,
        nome: 'Bruno',
        sobrenome: 'Ferreira',
        telefone: '31992234455',
      },
    }),
    prisma.cliente.create({
      data: {
        empresaId: matriz.id,
        nome: 'Gabriel',
        sobrenome: 'Nogueira',
        telefone: '31995547788',
      },
    }),
    prisma.cliente.create({
      data: {
        empresaId: matriz.id,
        nome: 'Matheus',
        sobrenome: 'Oliveira',
        telefone: '31991119990',
      },
    }),
    prisma.cliente.create({
      data: {
        empresaId: matriz.id,
        nome: 'Pedro',
        sobrenome: 'Rocha',
        telefone: '31993328877',
      },
    }),
  ]);

  // Histórico antigo preservando preço antigo (R$ 35 antes do reajuste para R$ 40)
  await criarAg(
    matriz.id,
    cliMatriz[2].id,
    mT1[0].id,
    -5,
    10,
    0,
    { id: srvMatriz.corte.id, duracaoMinutos: 60, preco: 40 },
    StatusAgendamento.CONCLUIDO,
    'Atendido antes do reajuste anual',
    35,
  );

  // Ontem: 1 pendente aguardando baixa
  await criarAg(
    matriz.id,
    cliMatriz[0].id,
    mT2[0].id,
    -1,
    18,
    0,
    { id: srvMatriz.comboCorteBarba.id, duracaoMinutos: 60, preco: 55 },
    StatusAgendamento.AGENDADO,
    'Cliente ficou de confirmar pagamento no balcão',
  );

  // Hoje na Matriz (1º turno 08h–14h e 2º turno 14h–20h)
  await criarAg(
    matriz.id,
    cliMatriz[1].id,
    mT1[0].id,
    0,
    9,
    0,
    { id: srvMatriz.corte.id, duracaoMinutos: 60, preco: 40 },
    StatusAgendamento.CONCLUIDO,
  );
  await criarAg(
    matriz.id,
    cliMatriz[3].id,
    mT1[1].id,
    0,
    10,
    0,
    { id: srvMatriz.comboCompleto.id, duracaoMinutos: 60, preco: 70 },
    StatusAgendamento.CONCLUIDO,
  );
  await criarAg(
    matriz.id,
    cliMatriz[4].id,
    mT1[2].id,
    0,
    11,
    0,
    { id: srvMatriz.barba.id, duracaoMinutos: 60, preco: 25 },
    StatusAgendamento.FALTOU,
  );
  await criarAg(
    matriz.id,
    cliMatriz[5].id,
    mT2[0].id,
    0,
    15,
    0,
    { id: srvMatriz.comboCorteBarba.id, duracaoMinutos: 60, preco: 55 },
    StatusAgendamento.AGENDADO,
  );
  await criarAg(
    matriz.id,
    cliMatriz[0].id,
    mT2[1].id,
    0,
    17,
    0,
    { id: srvMatriz.comboCorteSobrancelha.id, duracaoMinutos: 60, preco: 45 },
    StatusAgendamento.AGENDADO,
  );

  // Amanhã / próximos dias na Matriz
  await criarAg(
    matriz.id,
    cliMatriz[1].id,
    mT1[0].id,
    1,
    9,
    0,
    { id: srvMatriz.corte.id, duracaoMinutos: 60, preco: 40 },
    StatusAgendamento.AGENDADO,
  );
  await criarAg(
    matriz.id,
    cliMatriz[2].id,
    mT2[2].id,
    1,
    16,
    0,
    { id: srvMatriz.comboCompleto.id, duracaoMinutos: 60, preco: 70 },
    StatusAgendamento.AGENDADO,
  );
  await criarAg(
    matriz.id,
    cliMatriz[4].id,
    mT1[3].id,
    2,
    10,
    0,
    { id: srvMatriz.comboCorteBarba.id, duracaoMinutos: 60, preco: 55 },
    StatusAgendamento.AGENDADO,
  );

  // Exemplo de imprevisto registrado para amanhã (10:00 às 12:00)
  await prisma.bloqueioProfissional.create({
    data: {
      empresaId: matriz.id,
      profissionalId: mT1[1].id,
      inicio: horarioBrasil(1, 10, 0),
      fim: horarioBrasil(1, 12, 0),
      motivo: 'Consulta odontológica',
    },
  });

  // ============================================================================
  // 2. FILIAL CENTRO — 4 funcionários divididos em 2 turnos (2 manhã + 2 tarde)
  // ============================================================================
  const fcT1 = await Promise.all([
    prisma.profissional.create({
      data: {
        empresaId: filialCentro.id,
        nome: 'Diego Santana',
        especialidade: 'Fade & Freestyle',
        telefone: '31992022001',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: filialCentro.id,
        nome: 'Marcelo Borges',
        especialidade: 'Corte Executivo',
        telefone: '31992022002',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
  ]);
  const fcT2 = await Promise.all([
    prisma.profissional.create({
      data: {
        empresaId: filialCentro.id,
        nome: 'Tiago Nogueira',
        especialidade: 'Barba & Sobrancelha',
        telefone: '31992022003',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: filialCentro.id,
        nome: 'Caio Martins',
        especialidade: 'Degradê Navalhado',
        telefone: '31992022004',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
  ]);

  const srvCentro = await criarCatalogoPadrao(prisma, filialCentro.id);
  const fcCli1 = await prisma.cliente.create({
    data: {
      empresaId: filialCentro.id,
      nome: 'Rodrigo',
      sobrenome: 'Peixoto',
      telefone: '31988112233',
    },
  });
  await prisma.cliente.create({
    data: {
      empresaId: filialCentro.id,
      nome: 'Gustavo',
      sobrenome: 'Ribeiro',
      telefone: '31988223344',
    },
  });

  await criarAg(
    filialCentro.id,
    fcCli1.id,
    fcT1[0].id,
    0,
    10,
    0,
    { id: srvCentro.corte.id, duracaoMinutos: 60, preco: 40 },
    StatusAgendamento.CONCLUIDO,
  );
  await criarAg(
    filialCentro.id,
    fcCli1.id,
    fcT2[0].id,
    1,
    15,
    0,
    { id: srvCentro.comboCorteBarba.id, duracaoMinutos: 60, preco: 55 },
    StatusAgendamento.AGENDADO,
  );

  // ============================================================================
  // 3. FILIAL LOURDES — 4 funcionários divididos em 2 turnos (2 manhã + 2 tarde)
  // ============================================================================
  const flT1 = await Promise.all([
    prisma.profissional.create({
      data: {
        empresaId: filialLourdes.id,
        nome: 'Arthur Guimarães',
        especialidade: 'Visagismo Premium',
        telefone: '31993033001',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: filialLourdes.id,
        nome: 'Breno Carvalho',
        especialidade: 'Barboterapia',
        telefone: '31993033002',
        turno: TurnoProfissional.PRIMEIRO_TURNO,
      },
    }),
  ]);
  const flT2 = await Promise.all([
    prisma.profissional.create({
      data: {
        empresaId: filialLourdes.id,
        nome: 'Igor Vasconcelos',
        especialidade: 'Corte & Barba',
        telefone: '31993033003',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
    prisma.profissional.create({
      data: {
        empresaId: filialLourdes.id,
        nome: 'Vitor Azevedo',
        especialidade: 'Degradê & Navalha',
        telefone: '31993033004',
        turno: TurnoProfissional.SEGUNDO_TURNO,
      },
    }),
  ]);

  const srvLourdes = await criarCatalogoPadrao(prisma, filialLourdes.id);
  const flCli1 = await prisma.cliente.create({
    data: {
      empresaId: filialLourdes.id,
      nome: 'Alexandre',
      sobrenome: 'Coutinho',
      telefone: '31997010101',
    },
  });

  await criarAg(
    filialLourdes.id,
    flCli1.id,
    flT1[0].id,
    1,
    11,
    0,
    { id: srvLourdes.comboCompleto.id, duracaoMinutos: 60, preco: 70 },
    StatusAgendamento.AGENDADO,
  );
  await criarAg(
    filialLourdes.id,
    flCli1.id,
    flT2[0].id,
    1,
    18,
    0,
    { id: srvLourdes.corte.id, duracaoMinutos: 60, preco: 40 },
    StatusAgendamento.AGENDADO,
  );
}
