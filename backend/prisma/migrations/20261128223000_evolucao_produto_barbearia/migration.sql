-- DropForeignKey
ALTER TABLE `agendamento_servicos` DROP FOREIGN KEY `agendamento_servicos_agendamentoId_fkey`;

-- DropForeignKey
ALTER TABLE `agendamentos` DROP FOREIGN KEY `agendamentos_clienteId_fkey`;

-- DropForeignKey
ALTER TABLE `agendamentos` DROP FOREIGN KEY `agendamentos_empresaId_fkey`;

-- DropForeignKey
ALTER TABLE `agendamentos` DROP FOREIGN KEY `agendamentos_profissionalId_fkey`;

-- DropForeignKey
ALTER TABLE `clientes` DROP FOREIGN KEY `clientes_empresaId_fkey`;

-- DropForeignKey
ALTER TABLE `profissionais` DROP FOREIGN KEY `profissionais_empresaId_fkey`;

-- DropForeignKey
ALTER TABLE `servicos` DROP FOREIGN KEY `servicos_empresaId_fkey`;

-- AlterTable
ALTER TABLE `empresas`
    ADD COLUMN `apelidoUnidade` VARCHAR(191) NULL,
    ADD COLUMN `diasFuncionamento` VARCHAR(191) NOT NULL DEFAULT '1,2,3,4,5,6',
    ADD COLUMN `endereco` VARCHAR(191) NULL,
    ADD COLUMN `horarioAbertura` VARCHAR(191) NOT NULL DEFAULT '09:00',
    ADD COLUMN `horarioFechamento` VARCHAR(191) NOT NULL DEFAULT '20:00',
    ADD COLUMN `intervaloMinutos` INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN `matrizId` INTEGER NULL;

-- AlterTable
ALTER TABLE `clientes`
    ADD COLUMN `observacoes` VARCHAR(191) NULL,
    MODIFY `empresaId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `profissionais`
    ADD COLUMN `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `especialidade` VARCHAR(191) NULL,
    ADD COLUMN `telefone` VARCHAR(191) NULL,
    MODIFY `empresaId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `servicos`
    ADD COLUMN `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `descricao` VARCHAR(191) NULL,
    ADD COLUMN `duracaoMinutos` INTEGER NOT NULL,
    ADD COLUMN `preco` DECIMAL(10, 2) NOT NULL,
    MODIFY `empresaId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `agendamentos`
    ADD COLUMN `atualizadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `observacoes` VARCHAR(191) NULL,
    MODIFY `empresaId` INTEGER NOT NULL,
    MODIFY `clienteId` INTEGER NOT NULL,
    MODIFY `profissionalId` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `agendamento_servicos`
    MODIFY `precoCobrado` DECIMAL(10, 2) NOT NULL;

-- CreateIndex
CREATE INDEX `empresas_matrizId_idx` ON `empresas`(`matrizId`);

-- CreateIndex
CREATE INDEX `clientes_empresaId_nome_idx` ON `clientes`(`empresaId`, `nome`);

-- CreateIndex
CREATE INDEX `profissionais_empresaId_ativo_idx` ON `profissionais`(`empresaId`, `ativo`);

-- CreateIndex
CREATE INDEX `servicos_empresaId_ativo_idx` ON `servicos`(`empresaId`, `ativo`);

-- CreateIndex
CREATE INDEX `agendamentos_empresaId_inicio_idx` ON `agendamentos`(`empresaId`, `inicio`);

-- CreateIndex
CREATE INDEX `agendamentos_empresaId_status_inicio_idx` ON `agendamentos`(`empresaId`, `status`, `inicio`);

-- CreateIndex
CREATE INDEX `agendamentos_empresaId_profissionalId_inicio_idx` ON `agendamentos`(`empresaId`, `profissionalId`, `inicio`);

-- AddForeignKey
ALTER TABLE `empresas` ADD CONSTRAINT `empresas_matrizId_fkey` FOREIGN KEY (`matrizId`) REFERENCES `empresas`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clientes` ADD CONSTRAINT `clientes_empresaId_fkey` FOREIGN KEY (`empresaId`) REFERENCES `empresas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `profissionais` ADD CONSTRAINT `profissionais_empresaId_fkey` FOREIGN KEY (`empresaId`) REFERENCES `empresas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `servicos` ADD CONSTRAINT `servicos_empresaId_fkey` FOREIGN KEY (`empresaId`) REFERENCES `empresas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_empresaId_fkey` FOREIGN KEY (`empresaId`) REFERENCES `empresas`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `clientes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamentos` ADD CONSTRAINT `agendamentos_profissionalId_fkey` FOREIGN KEY (`profissionalId`) REFERENCES `profissionais`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agendamento_servicos` ADD CONSTRAINT `agendamento_servicos_agendamentoId_fkey` FOREIGN KEY (`agendamentoId`) REFERENCES `agendamentos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
