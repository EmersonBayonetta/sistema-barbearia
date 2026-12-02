import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StatusAgendamento, TurnoProfissional } from '../generated/prisma/client.js';
import {
  construirDataBrasil,
  formatarMinutosParaHorario,
  obterDataAtualBrasilStr,
  obterIntervaloDiaBrasil,
  obterJanelaTurnoMinutos,
  obterPartesBrasil,
  obterRotuloTurno,
  somarMinutos,
} from '../common/timezone.js';
import { EmpresasService } from '../empresas/empresas.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AtualizarStatusAgendamentoDto } from './dto/atualizar-status-agendamento.dto.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { UpdateAgendamentoDto } from './dto/update-agendamento.dto.js';

const ROTULOS_STATUS: Record<StatusAgendamento, string> = {
  [StatusAgendamento.AGENDADO]: 'Agendado',
  [StatusAgendamento.CONCLUIDO]: 'Concluído',
  [StatusAgendamento.CANCELADO]: 'Cancelado',
  [StatusAgendamento.FALTOU]: 'Faltou',
};

const TOLERANCIA_PASSADO_MINUTOS = 15;
const STATUS_QUE_BLOQUEIAM_AGENDA: StatusAgendamento[] = [
  StatusAgendamento.AGENDADO,
  StatusAgendamento.CONCLUIDO,
];

const INCLUDE_AGENDAMENTO_COMPLETO = {
  cliente: {
    select: { id: true, nome: true, sobrenome: true, telefone: true, observacoes: true },
  },
  profissional: {
    select: { id: true, nome: true, especialidade: true, turno: true, ativo: true },
  },
  servicos: {
    include: {
      servico: {
        select: { id: true, nome: true, duracaoMinutos: true, preco: true, ativo: true },
      },
    },
  },
} satisfies Prisma.AgendamentoInclude;

type AgendamentoComRelacoes = Prisma.AgendamentoGetPayload<{
  include: typeof INCLUDE_AGENDAMENTO_COMPLETO;
}>;

@Injectable()
export class AgendamentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  private formatarAgendamento(agendamento: AgendamentoComRelacoes, agora = new Date()) {
    const servicosFormatados = agendamento.servicos.map((item) => ({
      servicoId: item.servicoId,
      precoCobrado: Number(item.precoCobrado),
      servico: {
        ...item.servico,
        preco: Number(item.servico.preco),
      },
    }));

    const valorTotal = servicosFormatados.reduce((acc, s) => acc + s.precoCobrado, 0);
    const duracaoTotalMinutos = Math.max(
      1,
      Math.round((agendamento.fim.getTime() - agendamento.inicio.getTime()) / 60_000),
    );

    return {
      ...agendamento,
      servicos: servicosFormatados,
      valorTotal: Number(valorTotal.toFixed(2)),
      duracaoTotalMinutos,
      atrasado:
        agendamento.status === StatusAgendamento.AGENDADO &&
        agendamento.fim.getTime() < agora.getTime(),
      emAndamento:
        agendamento.status === StatusAgendamento.AGENDADO &&
        agendamento.inicio.getTime() <= agora.getTime() &&
        agendamento.fim.getTime() >= agora.getTime(),
    };
  }

  async create(empresaId: number, dto: CreateAgendamentoDto) {
    const empresa = await this.empresas.validarEmpresaAtiva(empresaId);
    const inicio = this.validarDataInicio(dto.inicio, true);

    return this.prisma.$transaction(async (tx) => {
      await this.validarClienteNaEmpresa(tx, empresaId, dto.clienteId);
      const profissional = await this.validarProfissionalAtivoNaEmpresa(
        tx,
        empresaId,
        dto.profissionalId,
      );
      const servicos = await this.validarServicosAtivos(tx, empresaId, dto.servicoIds);

      const duracaoTotal = servicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);
      const fim = somarMinutos(inicio, duracaoTotal);

      this.validarDentroDoExpediente(empresa, profissional, inicio, fim);
      await this.validarSemConflitos(tx, empresaId, dto.profissionalId, dto.clienteId, inicio, fim);

      const criado = await tx.agendamento.create({
        data: {
          empresaId,
          clienteId: dto.clienteId,
          profissionalId: dto.profissionalId,
          inicio,
          fim,
          status: StatusAgendamento.AGENDADO,
          observacoes: dto.observacoes?.trim() || null,
          servicos: {
            create: servicos.map((servico) => ({
              servicoId: servico.id,
              precoCobrado: Number(servico.preco),
            })),
          },
        },
        include: INCLUDE_AGENDAMENTO_COMPLETO,
      });

      return this.formatarAgendamento(criado);
    });
  }

  async findAll(
    empresaId: number,
    filtros: {
      data?: string;
      dataInicio?: string;
      dataFim?: string;
      status?: StatusAgendamento;
      apenasPendentes?: boolean;
      profissionalId?: number;
      clienteId?: number;
      busca?: string;
    },
  ) {
    await this.empresas.findOne(empresaId);

    const inicioFilter: Prisma.DateTimeFilter = {};
    if (filtros.data) {
      this.validarFormatoData(filtros.data);
      const intervalo = obterIntervaloDiaBrasil(filtros.data);
      inicioFilter.gte = intervalo.inicioUtc;
      inicioFilter.lte = intervalo.fimUtc;
    } else {
      if (filtros.dataInicio) {
        this.validarFormatoData(filtros.dataInicio);
        inicioFilter.gte = obterIntervaloDiaBrasil(filtros.dataInicio).inicioUtc;
      }
      if (filtros.dataFim) {
        this.validarFormatoData(filtros.dataFim);
        inicioFilter.lte = obterIntervaloDiaBrasil(filtros.dataFim).fimUtc;
      }
    }

    const buscaLimpa = filtros.busca?.trim();
    const buscaDigitos = buscaLimpa ? buscaLimpa.replace(/\D/g, '') : '';

    const lista = await this.prisma.agendamento.findMany({
      where: {
        empresaId,
        ...(Object.keys(inicioFilter).length > 0 ? { inicio: inicioFilter } : {}),
        ...(filtros.apenasPendentes
          ? { status: StatusAgendamento.AGENDADO }
          : filtros.status
            ? { status: filtros.status }
            : {}),
        ...(filtros.profissionalId ? { profissionalId: filtros.profissionalId } : {}),
        ...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
        ...(buscaLimpa
          ? {
              OR: [
                { cliente: { nome: { contains: buscaLimpa } } },
                { cliente: { sobrenome: { contains: buscaLimpa } } },
                ...(buscaDigitos ? [{ cliente: { telefone: { contains: buscaDigitos } } }] : []),
                { profissional: { nome: { contains: buscaLimpa } } },
              ],
            }
          : {}),
      },
      orderBy: { inicio: 'asc' },
      include: INCLUDE_AGENDAMENTO_COMPLETO,
    });

    const agora = new Date();
    return lista.map((item) => this.formatarAgendamento(item, agora));
  }

  async obterDashboard(empresaId: number, data?: string) {
    const empresa = await this.empresas.findOne(empresaId);
    const dataAlvo = data ?? obterDataAtualBrasilStr();
    this.validarFormatoData(dataAlvo);

    const { inicioUtc, fimUtc } = obterIntervaloDiaBrasil(dataAlvo);
    const agora = new Date();

    const [atrasadosRaw, naoFinalizadosRaw, agendamentosDiaRaw, profissionaisAtivos, bloqueiosDia] =
      await Promise.all([
        this.prisma.agendamento.findMany({
          where: {
            empresaId,
            status: StatusAgendamento.AGENDADO,
            fim: { lt: agora },
          },
          orderBy: { inicio: 'asc' },
          include: INCLUDE_AGENDAMENTO_COMPLETO,
        }),
        this.prisma.agendamento.findMany({
          where: {
            empresaId,
            status: StatusAgendamento.AGENDADO,
          },
          orderBy: { inicio: 'asc' },
          include: INCLUDE_AGENDAMENTO_COMPLETO,
        }),
        this.prisma.agendamento.findMany({
          where: {
            empresaId,
            inicio: { gte: inicioUtc, lte: fimUtc },
          },
          orderBy: { inicio: 'asc' },
          include: INCLUDE_AGENDAMENTO_COMPLETO,
        }),
        this.prisma.profissional.findMany({
          where: { empresaId, ativo: true },
          orderBy: [{ turno: 'asc' }, { nome: 'asc' }],
        }),
        this.prisma.bloqueioProfissional.findMany({
          where: {
            empresaId,
            inicio: { lt: fimUtc },
            fim: { gt: inicioUtc },
          },
          orderBy: { inicio: 'asc' },
        }),
      ]);

    const atrasados = atrasadosRaw.map((a) => this.formatarAgendamento(a, agora));
    const naoFinalizados = naoFinalizadosRaw.map((a) => this.formatarAgendamento(a, agora));
    const agendamentosDia = agendamentosDiaRaw.map((a) => this.formatarAgendamento(a, agora));

    const pendentesDia = agendamentosDia.filter((a) => a.status === StatusAgendamento.AGENDADO);
    const concluidosDia = agendamentosDia.filter((a) => a.status === StatusAgendamento.CONCLUIDO);
    const faltasDia = agendamentosDia.filter((a) => a.status === StatusAgendamento.FALTOU);
    const canceladosDia = agendamentosDia.filter((a) => a.status === StatusAgendamento.CANCELADO);

    return {
      dataReferencia: dataAlvo,
      empresa,
      profissionaisAtivos,
      bloqueiosDia,
      atrasados,
      naoFinalizados,
      agendamentosDia,
      resumo: {
        atrasadosTotal: atrasados.length,
        naoFinalizadosTotal: naoFinalizados.length,
        pendentesDia: pendentesDia.length,
        concluidosDia: concluidosDia.length,
        faltasDia: faltasDia.length,
        canceladosDia: canceladosDia.length,
        faturamentoPrevistoDia: Number(
          pendentesDia.reduce((acc, a) => acc + a.valorTotal, 0).toFixed(2),
        ),
        faturamentoConcluidoDia: Number(
          concluidosDia.reduce((acc, a) => acc + a.valorTotal, 0).toFixed(2),
        ),
      },
    };
  }

  async consultarDisponibilidade(
    empresaId: number,
    params: {
      data?: string;
      servicoIds?: number[];
      duracaoMinutos?: number;
      profissionalId?: number;
      ignorarAgendamentoId?: number;
    },
  ) {
    const empresa = await this.empresas.findOne(empresaId);
    const dataAlvo = params.data ?? obterDataAtualBrasilStr();
    this.validarFormatoData(dataAlvo);

    let duracaoTotal = params.duracaoMinutos ?? empresa.intervaloMinutos;
    if (params.servicoIds && params.servicoIds.length > 0) {
      const servicos = await this.validarServicosAtivos(this.prisma, empresaId, params.servicoIds);
      duracaoTotal = servicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);
    }

    if (duracaoTotal <= 0) {
      throw new BadRequestException('Duração total deve ser maior que zero.');
    }

    const { inicioUtc, fimUtc } = obterIntervaloDiaBrasil(dataAlvo);
    const diaSemana = obterPartesBrasil(inicioUtc).diaSemana;
    const diasAbertos = empresa.diasFuncionamento.split(',').map(Number);

    if (!diasAbertos.includes(diaSemana)) {
      return {
        data: dataAlvo,
        fechado: true,
        mensagem: 'A barbearia não funciona neste dia da semana.',
        duracaoTotalMinutos: duracaoTotal,
        profissionais: [],
      };
    }

    const profissionais = await this.prisma.profissional.findMany({
      where: {
        empresaId,
        ativo: true,
        ...(params.profissionalId ? { id: params.profissionalId } : {}),
      },
      orderBy: [{ turno: 'asc' }, { nome: 'asc' }],
    });

    if (params.profissionalId && profissionais.length === 0) {
      throw new NotFoundException('Profissional ativo não encontrado nesta empresa.');
    }

    const [agendamentosOcupados, bloqueiosDia] = await Promise.all([
      this.prisma.agendamento.findMany({
        where: {
          empresaId,
          status: { in: STATUS_QUE_BLOQUEIAM_AGENDA },
          inicio: { gte: inicioUtc, lte: fimUtc },
          ...(params.ignorarAgendamentoId ? { id: { not: params.ignorarAgendamentoId } } : {}),
          ...(params.profissionalId ? { profissionalId: params.profissionalId } : {}),
        },
        select: {
          id: true,
          profissionalId: true,
          inicio: true,
          fim: true,
        },
      }),
      this.prisma.bloqueioProfissional.findMany({
        where: {
          empresaId,
          inicio: { lt: fimUtc },
          fim: { gt: inicioUtc },
          ...(params.profissionalId ? { profissionalId: params.profissionalId } : {}),
        },
        orderBy: { inicio: 'asc' },
      }),
    ]);

    const passo = empresa.intervaloMinutos || 60;
    const limitePassadoMs = Date.now() - TOLERANCIA_PASSADO_MINUTOS * 60_000;

    const disponibilidadePorProfissional = profissionais.map((prof) => {
      const { turnoInicioMin, turnoFimMin } = obterJanelaTurnoMinutos(empresa, prof.turno);
      const ocupados = agendamentosOcupados.filter((a) => a.profissionalId === prof.id);
      const bloqueiosProf = bloqueiosDia.filter((b) => b.profissionalId === prof.id);
      const horariosLivres: Array<{ horario: string; inicioIso: string; fimIso: string }> = [];

      for (let min = turnoInicioMin; min + duracaoTotal <= turnoFimMin; min += passo) {
        const slotInicio = construirDataBrasil(dataAlvo, min);
        if (slotInicio.getTime() < limitePassadoMs) {
          continue;
        }
        const slotFim = somarMinutos(slotInicio, duracaoTotal);

        const temConflito = ocupados.some(
          (ag) => ag.inicio.getTime() < slotFim.getTime() && ag.fim.getTime() > slotInicio.getTime(),
        );
        const temBloqueio = bloqueiosProf.some(
          (bl) => bl.inicio.getTime() < slotFim.getTime() && bl.fim.getTime() > slotInicio.getTime(),
        );

        if (!temConflito && !temBloqueio) {
          horariosLivres.push({
            horario: formatarMinutosParaHorario(min),
            inicioIso: slotInicio.toISOString(),
            fimIso: slotFim.toISOString(),
          });
        }
      }

      return {
        profissionalId: prof.id,
        nome: prof.nome,
        especialidade: prof.especialidade,
        turno: prof.turno,
        turnoInicio: formatarMinutosParaHorario(turnoInicioMin),
        turnoFim: formatarMinutosParaHorario(turnoFimMin),
        bloqueios: bloqueiosProf.map((b) => ({
          id: b.id,
          inicio: b.inicio,
          fim: b.fim,
          motivo: b.motivo,
        })),
        horariosLivres,
      };
    });

    return {
      data: dataAlvo,
      fechado: false,
      horarioAbertura: empresa.horarioAbertura,
      horarioFechamento: empresa.horarioFechamento,
      intervaloMinutos: passo,
      duracaoTotalMinutos: duracaoTotal,
      profissionais: disponibilidadePorProfissional,
    };
  }

  async findOne(empresaId: number, id: number) {
    await this.empresas.findOne(empresaId);

    const agendamento = await this.prisma.agendamento.findFirst({
      where: { id, empresaId },
      include: INCLUDE_AGENDAMENTO_COMPLETO,
    });

    if (!agendamento) {
      throw new NotFoundException('Agendamento não encontrado nesta empresa.');
    }

    return this.formatarAgendamento(agendamento);
  }

  async update(empresaId: number, id: number, dto: UpdateAgendamentoDto) {
    const empresa = await this.empresas.validarEmpresaAtiva(empresaId);

    return this.prisma.$transaction(async (tx) => {
      const atual = await tx.agendamento.findFirst({
        where: { id, empresaId },
        include: INCLUDE_AGENDAMENTO_COMPLETO,
      });

      if (!atual) {
        throw new NotFoundException('Agendamento não encontrado nesta empresa.');
      }

      if (atual.status !== StatusAgendamento.AGENDADO) {
        throw new BadRequestException(
          `Apenas agendamentos em aberto podem ser editados. Este atendimento já foi marcado como ${ROTULOS_STATUS[atual.status]}.`,
        );
      }

      const clienteId = dto.clienteId ?? atual.clienteId;
      const profissionalId = dto.profissionalId ?? atual.profissionalId;

      if (dto.clienteId !== undefined) {
        await this.validarClienteNaEmpresa(tx, empresaId, clienteId);
      }
      const profissional = await this.validarProfissionalAtivoNaEmpresa(tx, empresaId, profissionalId);

      const inicio = dto.inicio
        ? this.validarDataInicio(dto.inicio, true)
        : atual.inicio;

      let duracaoTotal = Math.round((atual.fim.getTime() - atual.inicio.getTime()) / 60_000);
      let novosServicos:
        | Array<{ id: number; preco: Prisma.Decimal | number; duracaoMinutos: number }>
        | undefined;

      if (dto.servicoIds !== undefined) {
        novosServicos = await this.validarServicosAtivos(tx, empresaId, dto.servicoIds);
        duracaoTotal = novosServicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);
      }

      const fim = somarMinutos(inicio, duracaoTotal);

      if (
        dto.inicio !== undefined ||
        dto.servicoIds !== undefined ||
        dto.profissionalId !== undefined
      ) {
        this.validarDentroDoExpediente(empresa, profissional, inicio, fim);
      }

      if (
        dto.inicio !== undefined ||
        dto.servicoIds !== undefined ||
        dto.profissionalId !== undefined ||
        dto.clienteId !== undefined
      ) {
        await this.validarSemConflitos(tx, empresaId, profissionalId, clienteId, inicio, fim, id);
      }

      if (novosServicos) {
        await tx.agendamentoServico.deleteMany({ where: { agendamentoId: id } });
      }

      const atualizado = await tx.agendamento.update({
        where: { id },
        data: {
          clienteId,
          profissionalId,
          inicio,
          fim,
          ...(dto.observacoes !== undefined
            ? { observacoes: dto.observacoes.trim() || null }
            : {}),
          ...(novosServicos
            ? {
                servicos: {
                  create: novosServicos.map((s) => ({
                    servicoId: s.id,
                    precoCobrado: Number(s.preco),
                  })),
                },
              }
            : {}),
        },
        include: INCLUDE_AGENDAMENTO_COMPLETO,
      });

      return this.formatarAgendamento(atualizado);
    });
  }

  async atualizarStatus(
    empresaId: number,
    id: number,
    dto: AtualizarStatusAgendamentoDto,
  ) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    if (dto.status === StatusAgendamento.AGENDADO) {
      throw new BadRequestException(
        'Para reabrir um atendimento finalizado, utilize a opção Reabrir no modo Administrador.',
      );
    }

    const atual = await this.prisma.agendamento.findFirst({
      where: { id, empresaId },
    });

    if (!atual) {
      throw new NotFoundException('Agendamento não encontrado nesta unidade.');
    }

    if (atual.status !== StatusAgendamento.AGENDADO) {
      throw new ConflictException(
        `Este atendimento já foi finalizado anteriormente como ${ROTULOS_STATUS[atual.status]}.`,
      );
    }

    const atualizado = await this.prisma.agendamento.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.observacoes !== undefined
          ? { observacoes: dto.observacoes.trim() || null }
          : {}),
      },
      include: INCLUDE_AGENDAMENTO_COMPLETO,
    });

    return this.formatarAgendamento(atualizado);
  }

  async reabrir(empresaId: number, id: number, observacoes?: string) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    return this.prisma.$transaction(async (tx) => {
      const atual = await tx.agendamento.findFirst({
        where: { id, empresaId },
      });

      if (!atual) {
        throw new NotFoundException('Agendamento não encontrado nesta empresa.');
      }

      if (atual.status === StatusAgendamento.AGENDADO) {
        throw new BadRequestException('Este agendamento já está em aberto.');
      }

      await this.validarSemConflitos(
        tx,
        empresaId,
        atual.profissionalId,
        atual.clienteId,
        atual.inicio,
        atual.fim,
        id,
      );

      const reaberto = await tx.agendamento.update({
        where: { id },
        data: {
          status: StatusAgendamento.AGENDADO,
          ...(observacoes !== undefined ? { observacoes: observacoes.trim() || null } : {}),
        },
        include: INCLUDE_AGENDAMENTO_COMPLETO,
      });

      return this.formatarAgendamento(reaberto);
    });
  }

  remove() {
    throw new BadRequestException(
      'Agendamentos não podem ser excluídos fisicamente para preservar o histórico. Utilize o cancelamento.',
    );
  }

  private validarFormatoData(data: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      throw new BadRequestException('Informe uma data válida.');
    }
  }

  private validarDataInicio(inicioStr: string, validarPassado: boolean): Date {
    const inicio = new Date(inicioStr);
    if (Number.isNaN(inicio.getTime())) {
      throw new BadRequestException('Data/hora de início inválida.');
    }

    if (validarPassado) {
      const limiteMinimo = Date.now() - TOLERANCIA_PASSADO_MINUTOS * 60_000;
      if (inicio.getTime() < limiteMinimo) {
        throw new BadRequestException(
          'Não é possível agendar em um horário passado (tolerância máxima de 15 minutos para encaixes imediatos).',
        );
      }
    }

    return inicio;
  }

  private validarDentroDoExpediente(
    empresa: {
      horarioAbertura: string;
      horarioFechamento: string;
      diasFuncionamento: string;
    },
    profissional: { nome: string; turno: TurnoProfissional },
    inicio: Date,
    fim: Date,
  ) {
    const partesInicio = obterPartesBrasil(inicio);
    const partesFim = obterPartesBrasil(fim);
    const diasAbertos = empresa.diasFuncionamento.split(',').map(Number);

    if (!diasAbertos.includes(partesInicio.diaSemana)) {
      throw new BadRequestException('A barbearia não funciona neste dia da semana.');
    }

    const { turnoInicioMin: aberturaMin, turnoFimMin: fechamentoMin } = obterJanelaTurnoMinutos(
      empresa,
      TurnoProfissional.INTEGRAL,
    );

    if (
      partesInicio.dataStr !== partesFim.dataStr ||
      partesInicio.minutosDoDia < aberturaMin ||
      partesFim.minutosDoDia > fechamentoMin
    ) {
      throw new BadRequestException(
        `O atendimento (${partesInicio.horaStr} às ${partesFim.horaStr}) ultrapassa o horário de funcionamento (${empresa.horarioAbertura} às ${empresa.horarioFechamento}).`,
      );
    }

    const { turnoInicioMin, turnoFimMin } = obterJanelaTurnoMinutos(
      empresa,
      profissional.turno,
    );

    if (partesInicio.minutosDoDia < turnoInicioMin || partesFim.minutosDoDia > turnoFimMin) {
      throw new BadRequestException(
        `${profissional.nome} atende no ${obterRotuloTurno(profissional.turno)} (${formatarMinutosParaHorario(turnoInicioMin)} às ${formatarMinutosParaHorario(turnoFimMin)}). Escolha um horário dentro do turno.`,
      );
    }
  }

  private async validarClienteNaEmpresa(
    tx: Prisma.TransactionClient,
    empresaId: number,
    clienteId: number,
  ) {
    const cliente = await tx.cliente.findFirst({
      where: { id: clienteId, empresaId },
    });

    if (!cliente) {
      throw new NotFoundException('Cliente não encontrado nesta empresa.');
    }
    return cliente;
  }

  private async validarProfissionalAtivoNaEmpresa(
    tx: Prisma.TransactionClient,
    empresaId: number,
    profissionalId: number,
  ) {
    const profissional = await tx.profissional.findFirst({
      where: { id: profissionalId, empresaId },
    });

    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado nesta empresa.');
    }

    if (!profissional.ativo) {
      throw new BadRequestException(
        `O profissional ${profissional.nome} está inativo e não pode receber novos agendamentos.`,
      );
    }

    return profissional;
  }

  private async validarServicosAtivos(
    tx: Prisma.TransactionClient,
    empresaId: number,
    servicoIds: number[],
  ) {
    const idsUnicos = Array.from(new Set(servicoIds));
    if (idsUnicos.length === 0) {
      throw new BadRequestException('Selecione pelo menos um serviço.');
    }

    const servicos = await tx.servico.findMany({
      where: {
        id: { in: idsUnicos },
        empresaId,
      },
    });

    if (servicos.length !== idsUnicos.length) {
      throw new NotFoundException('Um ou mais serviços informados não pertencem a esta empresa.');
    }

    const inativo = servicos.find((s) => !s.ativo);
    if (inativo) {
      throw new BadRequestException(
        `O serviço "${inativo.nome}" está inativo e não pode ser utilizado em novos agendamentos.`,
      );
    }

    return servicos;
  }

  private async validarSemConflitos(
    tx: Prisma.TransactionClient,
    empresaId: number,
    profissionalId: number,
    clienteId: number,
    inicio: Date,
    fim: Date,
    ignorarId?: number,
  ) {
    const bloqueio = await tx.bloqueioProfissional.findFirst({
      where: {
        empresaId,
        profissionalId,
        inicio: { lt: fim },
        fim: { gt: inicio },
      },
    });

    if (bloqueio) {
      const horaIni = obterPartesBrasil(bloqueio.inicio).horaStr;
      const horaFim = obterPartesBrasil(bloqueio.fim).horaStr;
      throw new ConflictException(
        `Profissional indisponível das ${horaIni} às ${horaFim} por imprevisto (${bloqueio.motivo}).`,
      );
    }

    const conflitoProfissional = await tx.agendamento.findFirst({
      where: {
        empresaId,
        profissionalId,
        status: { in: STATUS_QUE_BLOQUEIAM_AGENDA },
        ...(ignorarId ? { id: { not: ignorarId } } : {}),
        inicio: { lt: fim },
        fim: { gt: inicio },
      },
      include: {
        cliente: { select: { nome: true } },
      },
    });

    if (conflitoProfissional) {
      const horaIni = obterPartesBrasil(conflitoProfissional.inicio).horaStr;
      const horaFim = obterPartesBrasil(conflitoProfissional.fim).horaStr;
      throw new ConflictException(
        `Conflito de horário: este profissional já possui agendamento das ${horaIni} às ${horaFim} (${conflitoProfissional.cliente.nome}).`,
      );
    }

    const conflitoCliente = await tx.agendamento.findFirst({
      where: {
        empresaId,
        clienteId,
        status: StatusAgendamento.AGENDADO,
        ...(ignorarId ? { id: { not: ignorarId } } : {}),
        inicio: { lt: fim },
        fim: { gt: inicio },
      },
    });

    if (conflitoCliente) {
      const horaIni = obterPartesBrasil(conflitoCliente.inicio).horaStr;
      const horaFim = obterPartesBrasil(conflitoCliente.fim).horaStr;
      throw new ConflictException(
        `Conflito de horário: o cliente já possui outro agendamento das ${horaIni} às ${horaFim} nesta barbearia.`,
      );
    }
  }
}
