import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StatusAgendamento, TurnoProfissional } from '../generated/prisma/client.js';
import {
  formatarMinutosParaHorario,
  obterIntervaloDiaBrasil,
  obterJanelaTurnoMinutos,
  obterPartesBrasil,
  obterRotuloTurno,
} from '../common/timezone.js';
import { EmpresasService } from '../empresas/empresas.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBloqueioProfissionalDto } from './dto/create-bloqueio-profissional.dto.js';
import { CreateProfissionalDto } from './dto/create-profissional.dto.js';
import { InativarProfissionalDto } from './dto/inativar-profissional.dto.js';
import { UpdateProfissionalDto } from './dto/update-profissional.dto.js';

const STATUS_QUE_BLOQUEIAM_AGENDA: StatusAgendamento[] = [
  StatusAgendamento.AGENDADO,
  StatusAgendamento.CONCLUIDO,
];

@Injectable()
export class ProfissionaisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async create(empresaId: number, dto: CreateProfissionalDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    return this.prisma.profissional.create({
      data: {
        ...dto,
        turno: dto.turno ?? TurnoProfissional.PRIMEIRO_TURNO,
        empresaId,
      },
      include: {
        _count: { select: { agendamentos: true } },
        bloqueios: {
          where: { fim: { gt: new Date() } },
          orderBy: { inicio: 'asc' },
        },
      },
    });
  }

  async findAll(empresaId: number, apenasAtivos = false) {
    await this.empresas.findOne(empresaId);

    return this.prisma.profissional.findMany({
      where: {
        empresaId,
        ...(apenasAtivos ? { ativo: true } : {}),
      },
      orderBy: [{ ativo: 'desc' }, { turno: 'asc' }, { nome: 'asc' }],
      include: {
        _count: { select: { agendamentos: true } },
        bloqueios: {
          where: { fim: { gt: new Date() } },
          orderBy: { inicio: 'asc' },
        },
      },
    });
  }

  async findOne(empresaId: number, id: number) {
    await this.empresas.findOne(empresaId);

    const profissional = await this.prisma.profissional.findFirst({
      where: { id, empresaId },
      include: {
        _count: { select: { agendamentos: true } },
        bloqueios: {
          orderBy: { inicio: 'desc' },
        },
      },
    });

    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado nesta empresa.');
    }

    return profissional;
  }

  async update(empresaId: number, id: number, dto: UpdateProfissionalDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const atual = await this.findOne(empresaId, id);

    if (dto.ativo === false && atual.ativo) {
      await this.validarSemAgendamentosFuturos(empresaId, id);
    }

    return this.prisma.profissional.update({
      where: { id },
      data: dto,
      include: {
        _count: { select: { agendamentos: true } },
        bloqueios: {
          where: { fim: { gt: new Date() } },
          orderBy: { inicio: 'asc' },
        },
      },
    });
  }

  async obterPreInativacao(empresaId: number, id: number) {
    const empresa = await this.empresas.findOne(empresaId);
    const profissional = await this.findOne(empresaId, id);
    const agora = new Date();

    const agendamentosFuturos = await this.prisma.agendamento.findMany({
      where: {
        empresaId,
        profissionalId: id,
        status: StatusAgendamento.AGENDADO,
        fim: { gt: agora },
      },
      orderBy: { inicio: 'asc' },
      include: {
        cliente: {
          select: { id: true, nome: true, sobrenome: true, telefone: true },
        },
        servicos: {
          include: {
            servico: { select: { id: true, nome: true, duracaoMinutos: true } },
          },
        },
      },
    });

    if (agendamentosFuturos.length === 0) {
      return {
        profissionalId: profissional.id,
        nome: profissional.nome,
        turno: profissional.turno,
        agendamentosFuturos: [],
      };
    }

    const candidatos = await this.prisma.profissional.findMany({
      where: {
        empresaId,
        ativo: true,
        id: { not: id },
      },
      orderBy: [{ turno: 'asc' }, { nome: 'asc' }],
    });

    const minInicio = new Date(
      Math.min(...agendamentosFuturos.map((a) => a.inicio.getTime())),
    );
    const maxFim = new Date(
      Math.max(...agendamentosFuturos.map((a) => a.fim.getTime())),
    );

    const [agendamentosConcorrentes, bloqueiosConcorrentes] = await Promise.all([
      this.prisma.agendamento.findMany({
        where: {
          empresaId,
          profissionalId: { not: id },
          status: { in: STATUS_QUE_BLOQUEIAM_AGENDA },
          inicio: { lt: maxFim },
          fim: { gt: minInicio },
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
          profissionalId: { not: id },
          inicio: { lt: maxFim },
          fim: { gt: minInicio },
        },
      }),
    ]);

    const itens = agendamentosFuturos.map((ag) => {
      const pIni = obterPartesBrasil(ag.inicio);
      const pFim = obterPartesBrasil(ag.fim);
      const valorTotal = ag.servicos.reduce((acc, s) => acc + Number(s.precoCobrado), 0);

      const opcoesProfissionais = candidatos.map((cand) => {
        const { turnoInicioMin, turnoFimMin } = obterJanelaTurnoMinutos(empresa, cand.turno);
        const cabeNoTurno =
          pIni.dataStr === pFim.dataStr &&
          pIni.minutosDoDia >= turnoInicioMin &&
          pFim.minutosDoDia <= turnoFimMin;

        if (!cabeNoTurno) {
          return {
            profissionalId: cand.id,
            nome: cand.nome,
            especialidade: cand.especialidade,
            turno: cand.turno,
            disponivel: false,
            motivoIndisponivel: `Fora do ${obterRotuloTurno(cand.turno)} (${formatarMinutosParaHorario(turnoInicioMin)}–${formatarMinutosParaHorario(turnoFimMin)})`,
          };
        }

        const conflitoBloqueio = bloqueiosConcorrentes.find(
          (b) =>
            b.profissionalId === cand.id &&
            b.inicio.getTime() < ag.fim.getTime() &&
            b.fim.getTime() > ag.inicio.getTime(),
        );
        if (conflitoBloqueio) {
          return {
            profissionalId: cand.id,
            nome: cand.nome,
            especialidade: cand.especialidade,
            turno: cand.turno,
            disponivel: false,
            motivoIndisponivel: `Imprevisto: ${conflitoBloqueio.motivo}`,
          };
        }

        const conflitoAgenda = agendamentosConcorrentes.find(
          (outro) =>
            outro.profissionalId === cand.id &&
            outro.inicio.getTime() < ag.fim.getTime() &&
            outro.fim.getTime() > ag.inicio.getTime(),
        );
        if (conflitoAgenda) {
          return {
            profissionalId: cand.id,
            nome: cand.nome,
            especialidade: cand.especialidade,
            turno: cand.turno,
            disponivel: false,
            motivoIndisponivel: 'Já possui agendamento neste horário',
          };
        }

        return {
          profissionalId: cand.id,
          nome: cand.nome,
          especialidade: cand.especialidade,
          turno: cand.turno,
          disponivel: true,
        };
      });

      return {
        id: ag.id,
        inicio: ag.inicio,
        fim: ag.fim,
        valorTotal: Number(valorTotal.toFixed(2)),
        cliente: ag.cliente,
        servicos: ag.servicos.map((s) => ({
          servicoId: s.servicoId,
          precoCobrado: Number(s.precoCobrado),
          servico: s.servico,
        })),
        opcoesProfissionais,
      };
    });

    return {
      profissionalId: profissional.id,
      nome: profissional.nome,
      turno: profissional.turno,
      agendamentosFuturos: itens,
    };
  }

  async inativarComRealocacao(
    empresaId: number,
    id: number,
    dto: InativarProfissionalDto = {},
  ) {
    const empresa = await this.empresas.validarEmpresaAtiva(empresaId);

    return this.prisma.$transaction(async (tx) => {
      const atual = await tx.profissional.findFirst({
        where: { id, empresaId },
        include: {
          _count: { select: { agendamentos: true } },
          bloqueios: {
            where: { fim: { gt: new Date() } },
            orderBy: { inicio: 'asc' },
          },
        },
      });

      if (!atual) {
        throw new NotFoundException('Profissional não encontrado nesta empresa.');
      }

      if (!atual.ativo) {
        return { profissional: atual, totalRealocados: 0 };
      }

      const agendamentosFuturos = await tx.agendamento.findMany({
        where: {
          empresaId,
          profissionalId: id,
          status: StatusAgendamento.AGENDADO,
          fim: { gt: new Date() },
        },
        orderBy: { inicio: 'asc' },
      });

      if (agendamentosFuturos.length > 0) {
        const mapaRealocacoes = new Map<number, number>();
        for (const item of dto.realocacoes ?? []) {
          mapaRealocacoes.set(item.agendamentoId, item.novoProfissionalId);
        }

        for (const ag of agendamentosFuturos) {
          const novoProfId = mapaRealocacoes.get(ag.id);
          if (!novoProfId) {
            throw new ConflictException(
              `Este profissional possui ${agendamentosFuturos.length} agendamento(s) futuro(s) em aberto. Selecione um barbeiro substituto para todos os atendimentos antes de inativar.`,
            );
          }

          if (novoProfId === id) {
            throw new BadRequestException(
              'O barbeiro substituto deve ser diferente do profissional que está sendo inativado.',
            );
          }

          const substituto = await tx.profissional.findFirst({
            where: { id: novoProfId, empresaId },
          });
          if (!substituto || !substituto.ativo) {
            throw new BadRequestException(
              'O barbeiro substituto selecionado não está ativo nesta unidade.',
            );
          }

          const pIni = obterPartesBrasil(ag.inicio);
          const pFim = obterPartesBrasil(ag.fim);
          const { turnoInicioMin, turnoFimMin } = obterJanelaTurnoMinutos(
            empresa,
            substituto.turno,
          );
          if (
            pIni.dataStr !== pFim.dataStr ||
            pIni.minutosDoDia < turnoInicioMin ||
            pFim.minutosDoDia <= turnoInicioMin ||
            pFim.minutosDoDia > turnoFimMin
          ) {
            throw new BadRequestException(
              `O horário das ${pIni.horaStr} às ${pFim.horaStr} não cabe no ${obterRotuloTurno(substituto.turno)} de ${substituto.nome} (${formatarMinutosParaHorario(turnoInicioMin)}–${formatarMinutosParaHorario(turnoFimMin)}).`,
            );
          }

          const conflitoBloqueio = await tx.bloqueioProfissional.findFirst({
            where: {
              empresaId,
              profissionalId: novoProfId,
              inicio: { lt: ag.fim },
              fim: { gt: ag.inicio },
            },
          });
          if (conflitoBloqueio) {
            throw new ConflictException(
              `${substituto.nome} possui imprevisto registrado (${conflitoBloqueio.motivo}) no horário das ${pIni.horaStr} às ${pFim.horaStr}.`,
            );
          }

          const conflitoAgenda = await tx.agendamento.findFirst({
            where: {
              empresaId,
              profissionalId: novoProfId,
              id: { not: ag.id },
              status: { in: STATUS_QUE_BLOQUEIAM_AGENDA },
              inicio: { lt: ag.fim },
              fim: { gt: ag.inicio },
            },
          });
          if (conflitoAgenda) {
            throw new ConflictException(
              `${substituto.nome} já possui atendimento conflitante das ${pIni.horaStr} às ${pFim.horaStr}. Escolha outro profissional.`,
            );
          }

          await tx.agendamento.update({
            where: { id: ag.id },
            data: { profissionalId: novoProfId },
          });
        }
      }

      const inativado = await tx.profissional.update({
        where: { id },
        data: { ativo: false },
        include: {
          _count: { select: { agendamentos: true } },
          bloqueios: {
            where: { fim: { gt: new Date() } },
            orderBy: { inicio: 'asc' },
          },
        },
      });

      return {
        profissional: inativado,
        totalRealocados: agendamentosFuturos.length,
      };
    });
  }

  async remove(empresaId: number, id: number) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const atual = await this.findOne(empresaId, id);

    if (!atual.ativo) {
      return atual;
    }

    await this.validarSemAgendamentosFuturos(empresaId, id);

    // Soft delete preserva todo o histórico de atendimentos já realizados.
    return this.prisma.profissional.update({
      where: { id },
      data: { ativo: false },
      include: {
        _count: { select: { agendamentos: true } },
        bloqueios: {
          where: { fim: { gt: new Date() } },
          orderBy: { inicio: 'asc' },
        },
      },
    });
  }

  async listarBloqueios(
    empresaId: number,
    filtros: { data?: string; profissionalId?: number } = {},
  ) {
    await this.empresas.findOne(empresaId);

    let intervaloFiltro: { inicio?: { lt: Date }; fim?: { gt: Date } } = {};
    if (filtros.data) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(filtros.data)) {
        throw new BadRequestException('Informe uma data válida.');
      }
      const { inicioUtc, fimUtc } = obterIntervaloDiaBrasil(filtros.data);
      intervaloFiltro = {
        inicio: { lt: fimUtc },
        fim: { gt: inicioUtc },
      };
    }

    return this.prisma.bloqueioProfissional.findMany({
      where: {
        empresaId,
        ...(filtros.profissionalId ? { profissionalId: filtros.profissionalId } : {}),
        ...intervaloFiltro,
      },
      orderBy: { inicio: 'asc' },
      include: {
        profissional: { select: { id: true, nome: true, turno: true, ativo: true } },
      },
    });
  }

  async registrarImprevisto(
    empresaId: number,
    profissionalId: number,
    dto: CreateBloqueioProfissionalDto,
  ) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const profissional = await this.findOne(empresaId, profissionalId);

    if (!profissional.ativo) {
      throw new BadRequestException(
        `O profissional ${profissional.nome} já está inativo na unidade.`,
      );
    }

    const inicio = new Date(dto.inicio);
    const fim = new Date(dto.fim);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) {
      throw new BadRequestException('Informe datas e horários válidos para o imprevisto.');
    }
    if (fim.getTime() <= inicio.getTime()) {
      throw new BadRequestException('O horário final do imprevisto deve ser maior que o inicial.');
    }

    const bloqueio = await this.prisma.bloqueioProfissional.create({
      data: {
        empresaId,
        profissionalId,
        inicio,
        fim,
        motivo: dto.motivo.trim(),
      },
      include: {
        profissional: { select: { id: true, nome: true, turno: true, ativo: true } },
      },
    });

    const agendamentosEmConflito = await this.prisma.agendamento.findMany({
      where: {
        empresaId,
        profissionalId,
        status: StatusAgendamento.AGENDADO,
        inicio: { lt: fim },
        fim: { gt: inicio },
      },
      orderBy: { inicio: 'asc' },
      include: {
        cliente: { select: { id: true, nome: true, sobrenome: true, telefone: true } },
      },
    });

    return {
      bloqueio,
      agendamentosEmConflito,
    };
  }

  async removerImprevisto(empresaId: number, bloqueioId: number) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const existente = await this.prisma.bloqueioProfissional.findFirst({
      where: { id: bloqueioId, empresaId },
    });

    if (!existente) {
      throw new NotFoundException('Registro de imprevisto não encontrado nesta unidade.');
    }

    await this.prisma.bloqueioProfissional.delete({ where: { id: bloqueioId } });
    return { removido: true, id: bloqueioId };
  }

  private async validarSemAgendamentosFuturos(empresaId: number, profissionalId: number) {
    const pendentesFuturos = await this.prisma.agendamento.count({
      where: {
        empresaId,
        profissionalId,
        status: StatusAgendamento.AGENDADO,
        fim: { gt: new Date() },
      },
    });

    if (pendentesFuturos > 0) {
      throw new ConflictException(
        `Este profissional possui ${pendentesFuturos} agendamento(s) futuro(s) em aberto. Realoque ou cancele antes de inativá-lo.`,
      );
    }
  }
}
