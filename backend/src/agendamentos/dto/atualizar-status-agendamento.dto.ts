import { IsEnum, IsOptional, IsString } from 'class-validator';
import { StatusAgendamento } from '../../generated/prisma/client.js';

export class AtualizarStatusAgendamentoDto {
  @IsEnum(StatusAgendamento, {
    message: 'Situação inválida. Escolha entre Agendado, Concluído, Cancelado ou Faltou.',
  })
  status: StatusAgendamento;

  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto válido.' })
  observacoes?: string;
}

export class ReabrirAgendamentoDto {
  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto válido.' })
  observacoes?: string;
}
