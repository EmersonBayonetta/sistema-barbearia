import { Injectable, NotFoundException } from '@nestjs/common';
import { EmpresasService } from '../empresas/empresas.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateServicoDto } from './dto/create-servico.dto.js';
import { UpdateServicoDto } from './dto/update-servico.dto.js';

@Injectable()
export class ServicosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  private formatarServico<
    T extends {
      preco: unknown;
      historicoPrecos?: Array<{
        id: number;
        precoAnterior: unknown;
        precoNovo: unknown;
        motivo: string | null;
        alteradoEm: Date;
      }>;
    },
  >(servico: T) {
    return {
      ...servico,
      preco: Number(servico.preco),
      ...(servico.historicoPrecos
        ? {
            historicoPrecos: servico.historicoPrecos.map((h) => ({
              id: h.id,
              precoAnterior: h.precoAnterior !== null && h.precoAnterior !== undefined
                ? Number(h.precoAnterior)
                : null,
              precoNovo: Number(h.precoNovo),
              motivo: h.motivo,
              alteradoEm: h.alteradoEm,
            })),
          }
        : {}),
    };
  }

  async create(empresaId: number, dto: CreateServicoDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const criado = await this.prisma.servico.create({
      data: {
        ...dto,
        empresaId,
        historicoPrecos: {
          create: {
            precoAnterior: null,
            precoNovo: Number(dto.preco),
            motivo: 'Preço inicial no cadastro',
          },
        },
      },
      include: {
        _count: { select: { agendamentos: true } },
        historicoPrecos: { orderBy: { alteradoEm: 'desc' } },
      },
    });

    return this.formatarServico(criado);
  }

  async findAll(empresaId: number, apenasAtivos = false) {
    await this.empresas.findOne(empresaId);

    const lista = await this.prisma.servico.findMany({
      where: {
        empresaId,
        ...(apenasAtivos ? { ativo: true } : {}),
      },
      orderBy: [{ ativo: 'desc' }, { nome: 'asc' }],
      include: {
        _count: { select: { agendamentos: true } },
        historicoPrecos: { orderBy: { alteradoEm: 'desc' } },
      },
    });

    return lista.map((servico) => this.formatarServico(servico));
  }

  async findOne(empresaId: number, id: number) {
    await this.empresas.findOne(empresaId);

    const servico = await this.prisma.servico.findFirst({
      where: { id, empresaId },
      include: {
        _count: { select: { agendamentos: true } },
        historicoPrecos: { orderBy: { alteradoEm: 'desc' } },
      },
    });

    if (!servico) {
      throw new NotFoundException('Serviço não encontrado nesta empresa.');
    }

    return this.formatarServico(servico);
  }

  async listarHistoricoPrecos(empresaId: number, id: number) {
    const servico = await this.findOne(empresaId, id);
    return servico.historicoPrecos ?? [];
  }

  async update(empresaId: number, id: number, dto: UpdateServicoDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const atual = await this.findOne(empresaId, id);

    const { motivoAlteracaoPreco, ...camposAtualizacao } = dto;

    const atualizado = await this.prisma.$transaction(async (tx) => {
      if (
        camposAtualizacao.preco !== undefined &&
        Number(camposAtualizacao.preco) !== Number(atual.preco)
      ) {
        await tx.historicoPrecoServico.create({
          data: {
            servicoId: id,
            precoAnterior: Number(atual.preco),
            precoNovo: Number(camposAtualizacao.preco),
            motivo: motivoAlteracaoPreco || 'Alteração na tabela de preços',
          },
        });
      }

      return tx.servico.update({
        where: { id },
        data: camposAtualizacao,
        include: {
          _count: { select: { agendamentos: true } },
          historicoPrecos: { orderBy: { alteradoEm: 'desc' } },
        },
      });
    });

    return this.formatarServico(atualizado);
  }

  async remove(empresaId: number, id: number) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const atual = await this.findOne(empresaId, id);

    if (!atual.ativo) {
      return atual;
    }

    // Soft delete mantém intacta a referência e o preço histórico em `agendamento_servicos`.
    const inativado = await this.prisma.servico.update({
      where: { id },
      data: { ativo: false },
      include: {
        _count: { select: { agendamentos: true } },
        historicoPrecos: { orderBy: { alteradoEm: 'desc' } },
      },
    });

    return this.formatarServico(inativado);
  }
}
