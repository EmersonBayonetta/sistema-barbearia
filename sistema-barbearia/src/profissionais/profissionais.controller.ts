import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../common/admin.guard.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';
import { CreateBloqueioProfissionalDto } from './dto/create-bloqueio-profissional.dto.js';
import { CreateProfissionalDto } from './dto/create-profissional.dto.js';
import { InativarProfissionalDto } from './dto/inativar-profissional.dto.js';
import { UpdateProfissionalDto } from './dto/update-profissional.dto.js';
import { ProfissionaisService } from './profissionais.service.js';

@Controller('profissionais')
export class ProfissionaisController {
  constructor(private readonly profissionaisService: ProfissionaisService) {}

  @Post()
  @UseGuards(AdminGuard)
  create(@EmpresaId() empresaId: number, @Body() dto: CreateProfissionalDto) {
    return this.profissionaisService.create(empresaId, dto);
  }

  @Get('imprevistos')
  listarImprevistos(
    @EmpresaId() empresaId: number,
    @Query('data') data?: string,
    @Query('profissionalId') profissionalId?: string,
  ) {
    const profNum = profissionalId ? Number(profissionalId) : undefined;
    if (profissionalId !== undefined && (!Number.isInteger(profNum) || (profNum ?? 0) <= 0)) {
      throw new BadRequestException('O profissional selecionado é inválido.');
    }

    return this.profissionaisService.listarBloqueios(empresaId, {
      data,
      profissionalId: profNum,
    });
  }

  @Post(':id/imprevistos')
  registrarImprevisto(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateBloqueioProfissionalDto,
  ) {
    return this.profissionaisService.registrarImprevisto(empresaId, id, dto);
  }

  @Delete('imprevistos/:bloqueioId')
  removerImprevisto(
    @EmpresaId() empresaId: number,
    @Param('bloqueioId', ParseIntPipe) bloqueioId: number,
  ) {
    return this.profissionaisService.removerImprevisto(empresaId, bloqueioId);
  }

  @Get()
  findAll(@EmpresaId() empresaId: number, @Query('apenasAtivos') apenasAtivos?: string) {
    return this.profissionaisService.findAll(empresaId, apenasAtivos === 'true');
  }

  @Get(':id/pre-inativacao')
  @UseGuards(AdminGuard)
  obterPreInativacao(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.profissionaisService.obterPreInativacao(empresaId, id);
  }

  @Post(':id/inativar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AdminGuard)
  inativarComRealocacao(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: InativarProfissionalDto,
  ) {
    return this.profissionaisService.inativarComRealocacao(empresaId, id, dto);
  }

  @Get(':id')
  findOne(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.profissionaisService.findOne(empresaId, id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProfissionalDto,
  ) {
    return this.profissionaisService.update(empresaId, id, dto);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.profissionaisService.remove(empresaId, id);
  }
}
