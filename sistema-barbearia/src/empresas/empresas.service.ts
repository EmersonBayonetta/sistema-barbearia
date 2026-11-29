import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StatusAgendamento } from '../generated/prisma/client.js';
import { parseHorarioParaMinutos } from '../common/timezone.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateEmpresaDto } from './dto/create-empresa.dto.js';
import { UpdateEmpresaDto } from './dto/update-empresa.dto.js';

@Injectable()
export class EmpresasService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEmpresaDto) {
    const empresaExistente = await this.prisma.empresa.findUnique({
      where: { cnpj: dto.cnpj },
    });

    if (empresaExistente) {
      throw new ConflictException('Já existe uma empresa cadastrada com este CNPJ.');
    }

    const horarioAbertura = dto.horarioAbertura ?? '08:00';
    const horarioFechamento = dto.horarioFechamento ?? '20:00';
    this.validarHorariosFuncionamento(horarioAbertura, horarioFechamento);

    if (dto.matrizId !== undefined) {
      await this.validarMatrizElegivel(dto.matrizId);
    }

    return this.prisma.empresa.create({
      data: {
        ...dto,
        horarioAbertura,
        horarioFechamento,
      },
      include: {
        matriz: {
          select: { id: true, nome: true, apelidoUnidade: true },
        },
        _count: {
          select: { profissionais: true, servicos: true, clientes: true, filiais: true },
        },
      },
    });
  }

  findAll(apenasAtivas = false) {
    return this.prisma.empresa.findMany({
      where: apenasAtivas ? { ativa: true } : undefined,
      orderBy: [{ nome: 'asc' }, { id: 'asc' }],
      include: {
        matriz: {
          select: { id: true, nome: true, apelidoUnidade: true },
        },
        filiais: {
          select: { id: true, nome: true, apelidoUnidade: true, ativa: true },
          orderBy: { id: 'asc' },
        },
        _count: {
          select: { profissionais: true, servicos: true, clientes: true, filiais: true },
        },
      },
    });
  }

  async findOne(id: number) {
    const empresa = await this.prisma.empresa.findUnique({
      where: { id },
      include: {
        matriz: {
          select: { id: true, nome: true, apelidoUnidade: true },
        },
        filiais: {
          select: { id: true, nome: true, apelidoUnidade: true, ativa: true },
          orderBy: { id: 'asc' },
        },
        _count: {
          select: { profissionais: true, servicos: true, clientes: true, filiais: true },
        },
      },
    });

    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada.');
    }

    return empresa;
  }

  async update(id: number, dto: UpdateEmpresaDto) {
    const atual = await this.findOne(id);

    if (dto.cnpj) {
      const empresaComCnpj = await this.prisma.empresa.findUnique({
        where: { cnpj: dto.cnpj },
      });

      if (empresaComCnpj && empresaComCnpj.id !== id) {
        throw new ConflictException('Já existe uma empresa cadastrada com este CNPJ.');
      }
    }

    const abertura = dto.horarioAbertura ?? atual.horarioAbertura;
    const fechamento = dto.horarioFechamento ?? atual.horarioFechamento;
    this.validarHorariosFuncionamento(abertura, fechamento);

    if (dto.matrizId !== undefined && dto.matrizId !== null) {
      if (dto.matrizId === id) {
        throw new BadRequestException('Uma empresa não pode ser matriz de si mesma.');
      }
      if (atual.filiais.length > 0) {
        throw new BadRequestException(
          'Esta empresa já possui filiais vinculadas e não pode se tornar filial de outra unidade.',
        );
      }
      await this.validarMatrizElegivel(dto.matrizId);
    }

    if (dto.ativa === false && atual.ativa) {
      await this.validarSemAgendamentosFuturos(id);
    }

    return this.prisma.empresa.update({
      where: { id },
      data: dto,
      include: {
        matriz: {
          select: { id: true, nome: true, apelidoUnidade: true },
        },
        filiais: {
          select: { id: true, nome: true, apelidoUnidade: true, ativa: true },
          orderBy: { id: 'asc' },
        },
        _count: {
          select: { profissionais: true, servicos: true, clientes: true, filiais: true },
        },
      },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.validarSemAgendamentosFuturos(id);

    return this.prisma.empresa.update({
      where: { id },
      data: { ativa: false },
    });
  }

  async validarEmpresaAtiva(id: number) {
    const empresa = await this.findOne(id);

    if (!empresa.ativa) {
      throw new BadRequestException('Esta barbearia está inativa e não aceita novos lançamentos.');
    }

    return empresa;
  }

  private validarHorariosFuncionamento(abertura: string, fechamento: string) {
    if (parseHorarioParaMinutos(abertura) >= parseHorarioParaMinutos(fechamento)) {
      throw new BadRequestException(
        'O horário de abertura deve ser anterior ao horário de fechamento.',
      );
    }
  }

  private async validarMatrizElegivel(matrizId: number) {
    const matriz = await this.prisma.empresa.findUnique({ where: { id: matrizId } });
    if (!matriz) {
      throw new NotFoundException('Empresa matriz informada não foi encontrada.');
    }
    if (!matriz.ativa) {
      throw new BadRequestException('A empresa matriz informada está inativa.');
    }
    if (matriz.matrizId !== null && matriz.matrizId !== undefined) {
      throw new BadRequestException(
        'Não é permitido vincular uma filial dentro de outra filial. Selecione uma unidade matriz.',
      );
    }
  }

  private async validarSemAgendamentosFuturos(empresaId: number) {
    const pendentes = await this.prisma.agendamento.count({
      where: {
        empresaId,
        status: StatusAgendamento.AGENDADO,
        fim: { gt: new Date() },
      },
    });

    if (pendentes > 0) {
      throw new ConflictException(
        `Esta unidade possui ${pendentes} agendamento(s) futuro(s) em aberto. Finalize ou cancele os horários antes de desativá-la.`,
      );
    }
  }
}
