import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { StatusAgendamento } from '../generated/prisma/client.js';
import { AdminGuard } from '../common/admin.guard.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';
import { AgendamentosService } from './agendamentos.service.js';
import {
  AtualizarStatusAgendamentoDto,
  ReabrirAgendamentoDto,
} from './dto/atualizar-status-agendamento.dto.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { UpdateAgendamentoDto } from './dto/update-agendamento.dto.js';

@Controller('agendamentos')
export class AgendamentosController {
  constructor(private readonly agendamentosService: AgendamentosService) {}

  @Post()
  create(@EmpresaId() empresaId: number, @Body() dto: CreateAgendamentoDto) {
    return this.agendamentosService.create(empresaId, dto);
  }

  @Get('dashboard')
  obterDashboard(@EmpresaId() empresaId: number, @Query('data') data?: string) {
    return this.agendamentosService.obterDashboard(empresaId, data);
  }

  @Get('disponibilidade')
  consultarDisponibilidade(
    @EmpresaId() empresaId: number,
    @Query('data') data?: string,
    @Query('servicoIds') servicoIds?: string,
    @Query('duracaoMinutos') duracaoMinutos?: string,
    @Query('profissionalId') profissionalId?: string,
    @Query('ignorarAgendamentoId') ignorarAgendamentoId?: string,
  ) {
    const idsServicos = servicoIds
      ? servicoIds
          .split(',')
          .map((item) => Number(item.trim()))
          .filter((num) => Number.isInteger(num) && num > 0)
      : undefined;

    const duracaoNum = duracaoMinutos ? Number(duracaoMinutos) : undefined;
    if (duracaoMinutos !== undefined && (!Number.isInteger(duracaoNum) || (duracaoNum ?? 0) <= 0)) {
      throw new BadRequestException('A duração informada é inválida.');
    }

    const profNum = profissionalId ? Number(profissionalId) : undefined;
    if (profissionalId !== undefined && (!Number.isInteger(profNum) || (profNum ?? 0) <= 0)) {
      throw new BadRequestException('O profissional selecionado é inválido.');
    }

    const ignorarNum = ignorarAgendamentoId ? Number(ignorarAgendamentoId) : undefined;
    if (
      ignorarAgendamentoId !== undefined &&
      (!Number.isInteger(ignorarNum) || (ignorarNum ?? 0) <= 0)
    ) {
      throw new BadRequestException('Agendamento de referência inválido.');
    }

    return this.agendamentosService.consultarDisponibilidade(empresaId, {
      data,
      servicoIds: idsServicos,
      duracaoMinutos: duracaoNum,
      profissionalId: profNum,
      ignorarAgendamentoId: ignorarNum,
    });
  }

  @Get()
  findAll(
    @EmpresaId() empresaId: number,
    @Query('data') data?: string,
    @Query('dataInicio') dataInicio?: string,
    @Query('dataFim') dataFim?: string,
    @Query('status') status?: StatusAgendamento,
    @Query('apenasPendentes') apenasPendentes?: string,
    @Query('profissionalId') profissionalId?: string,
    @Query('clienteId') clienteId?: string,
    @Query('busca') busca?: string,
  ) {
    if (status && !Object.values(StatusAgendamento).includes(status)) {
      throw new BadRequestException('Situação escolhida para filtro é inválida.');
    }

    const profNum = profissionalId ? Number(profissionalId) : undefined;
    const cliNum = clienteId ? Number(clienteId) : undefined;

    return this.agendamentosService.findAll(empresaId, {
      data,
      dataInicio,
      dataFim,
      status,
      apenasPendentes: apenasPendentes === 'true',
      profissionalId: Number.isInteger(profNum) ? profNum : undefined,
      clienteId: Number.isInteger(cliNum) ? cliNum : undefined,
      busca,
    });
  }

  @Get(':id')
  findOne(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.agendamentosService.findOne(empresaId, id);
  }

  @Patch(':id')
  update(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAgendamentoDto,
  ) {
    return this.agendamentosService.update(empresaId, id, dto);
  }

  @Patch(':id/status')
  atualizarStatus(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarStatusAgendamentoDto,
  ) {
    return this.agendamentosService.atualizarStatus(empresaId, id, dto);
  }

  @Patch(':id/reabrir')
  @UseGuards(AdminGuard)
  reabrir(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReabrirAgendamentoDto,
  ) {
    return this.agendamentosService.reabrir(empresaId, id, dto.observacoes);
  }

  @Delete(':id')
  remove() {
    return this.agendamentosService.remove();
  }
}
