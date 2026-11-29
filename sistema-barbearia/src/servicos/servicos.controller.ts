import {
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
import { AdminGuard } from '../common/admin.guard.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';
import { CreateServicoDto } from './dto/create-servico.dto.js';
import { UpdateServicoDto } from './dto/update-servico.dto.js';
import { ServicosService } from './servicos.service.js';

@Controller('servicos')
export class ServicosController {
  constructor(private readonly servicosService: ServicosService) {}

  @Post()
  @UseGuards(AdminGuard)
  create(@EmpresaId() empresaId: number, @Body() dto: CreateServicoDto) {
    return this.servicosService.create(empresaId, dto);
  }

  @Get()
  findAll(@EmpresaId() empresaId: number, @Query('apenasAtivos') apenasAtivos?: string) {
    return this.servicosService.findAll(empresaId, apenasAtivos === 'true');
  }

  @Get(':id/historico-precos')
  listarHistoricoPrecos(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.servicosService.listarHistoricoPrecos(empresaId, id);
  }

  @Get(':id')
  findOne(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.servicosService.findOne(empresaId, id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServicoDto,
  ) {
    return this.servicosService.update(empresaId, id, dto);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@EmpresaId() empresaId: number, @Param('id', ParseIntPipe) id: number) {
    return this.servicosService.remove(empresaId, id);
  }
}
