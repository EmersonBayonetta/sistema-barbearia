import { Global, Logger, Module } from '@nestjs/common';
import { InMemoryPrismaService } from './in-memory-prisma.service.js';
import { PrismaService } from './prisma.service.js';
import { popularDadosEmMemoria } from './seed-memory.js';

@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useFactory: async () => {
        const logger = new Logger('PrismaModule');
        const usarMemoria =
          process.env.USE_MEMORY_DB === 'true' || !process.env.DATABASE_URL;

        if (usarMemoria) {
          logger.log(
            'Executando em modo em memória (USE_MEMORY_DB=true) com dados fictícios pré-carregados.',
          );
          const memory = new InMemoryPrismaService();
          await popularDadosEmMemoria(memory);
          return memory as unknown as PrismaService;
        }

        return new PrismaService();
      },
    },
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
