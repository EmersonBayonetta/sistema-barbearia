import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AdminModule } from './admin/admin.module.js';
import { AgendamentosModule } from './agendamentos/agendamentos.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ClientesModule } from './clientes/clientes.module.js';
import { EmpresasModule } from './empresas/empresas.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProfissionaisModule } from './profissionais/profissionais.module.js';
import { ServicosModule } from './servicos/servicos.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AdminModule,
    EmpresasModule,
    ClientesModule,
    ProfissionaisModule,
    ServicosModule,
    AgendamentosModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
