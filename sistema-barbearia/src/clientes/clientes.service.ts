import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmpresasService } from '../empresas/empresas.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';

@Injectable()
export class ClientesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async create(empresaId: number, dto: CreateClienteDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.validaTelefoneDisponivel(empresaId, dto.telefone);

    return this.prisma.cliente.create({
      data: {
        ...dto,
        empresaId,
      },
      include: {
        _count: { select: { agendamentos: true } },
      },
    });
  }

  async findAll(empresaId: number, busca?: string) {
    await this.empresas.findOne(empresaId);

    const termo = busca?.trim();
    const palavras = termo ? termo.split(/\s+/).filter(Boolean) : [];

    return this.prisma.cliente.findMany({
      where: {
        empresaId,
        ...(palavras.length > 0
          ? {
              AND: palavras.map((palavra) => {
                const digitosPalavra = palavra.replace(/\D/g, '');
                return {
                  OR: [
                    { nome: { contains: palavra } },
                    { sobrenome: { contains: palavra } },
                    ...(digitosPalavra.length > 0
                      ? [{ telefone: { contains: digitosPalavra } }]
                      : []),
                  ],
                };
              }),
            }
          : {}),
      },
      orderBy: [{ nome: 'asc' }, { sobrenome: 'asc' }],
      include: {
        _count: { select: { agendamentos: true } },
        agendamentos: {
          take: 1,
          orderBy: { inicio: 'desc' },
          select: { id: true, inicio: true, status: true },
        },
      },
    });
  }

  async findOne(empresaId: number, id: number) {
    await this.empresas.findOne(empresaId);

    const cliente = await this.prisma.cliente.findFirst({
      where: { id, empresaId },
      include: {
        _count: { select: { agendamentos: true } },
        agendamentos: {
          orderBy: { inicio: 'desc' },
          include: {
            profissional: { select: { id: true, nome: true, ativo: true } },
            servicos: {
              include: {
                servico: { select: { id: true, nome: true, duracaoMinutos: true } },
              },
            },
          },
        },
      },
    });

    if (!cliente) {
      throw new NotFoundException('Cliente não encontrado nesta empresa.');
    }

    return {
      ...cliente,
      agendamentos: cliente.agendamentos.map((ag) => ({
        ...ag,
        servicos: ag.servicos.map((item) => ({
          ...item,
          precoCobrado: Number(item.precoCobrado),
        })),
        valorTotal: ag.servicos.reduce((acc, item) => acc + Number(item.precoCobrado), 0),
      })),
    };
  }

  async update(empresaId: number, id: number, dto: UpdateClienteDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.garantirClienteNaEmpresa(empresaId, id);

    if (dto.telefone) {
      await this.validaTelefoneDisponivel(empresaId, dto.telefone, id);
    }

    return this.prisma.cliente.update({
      where: { id },
      data: dto,
      include: {
        _count: { select: { agendamentos: true } },
      },
    });
  }

  async remove(empresaId: number, id: number) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.garantirClienteNaEmpresa(empresaId, id);

    const totalAgendamentos = await this.prisma.agendamento.count({
      where: { empresaId, clienteId: id },
    });

    if (totalAgendamentos > 0) {
      throw new ConflictException(
        'Não é possível excluir cliente com histórico de agendamentos nesta barbearia.',
      );
    }

    return this.prisma.cliente.delete({ where: { id } });
  }

  async garantirClienteNaEmpresa(empresaId: number, id: number) {
    const cliente = await this.prisma.cliente.findFirst({
      where: { id, empresaId },
    });

    if (!cliente) {
      throw new NotFoundException('Cliente não encontrado nesta empresa.');
    }

    return cliente;
  }

  private async validaTelefoneDisponivel(
    empresaId: number,
    telefone: string,
    ignorarId?: number,
  ) {
    const existe = await this.prisma.cliente.findUnique({
      where: { empresaId_telefone: { empresaId, telefone } },
    });

    if (existe && existe.id !== ignorarId) {
      throw new ConflictException('Telefone já cadastrado nesta empresa.');
    }
  }
}
