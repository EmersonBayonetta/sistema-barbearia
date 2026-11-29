import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module.js';
import { ServicosController } from './servicos.controller.js';
import { ServicosService } from './servicos.service.js';

@Module({
  imports: [EmpresasModule],
  controllers: [ServicosController],
  providers: [ServicosService],
  exports: [ServicosService],
})
export class ServicosModule {}
