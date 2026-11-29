import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateAgendamentoDto {
  @Type(() => Number)
  @IsInt({ message: 'Selecione um cliente válido.' })
  @Min(1, { message: 'Selecione um cliente válido.' })
  clienteId: number;

  @Type(() => Number)
  @IsInt({ message: 'Selecione um profissional válido.' })
  @Min(1, { message: 'Selecione um profissional válido.' })
  profissionalId: number;

  @IsArray({ message: 'Selecione ao menos um serviço para o agendamento.' })
  @ArrayMinSize(1, { message: 'Selecione pelo menos um serviço para o agendamento.' })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Selecione serviços válidos.' })
  @Min(1, { each: true, message: 'Selecione serviços válidos.' })
  servicoIds: number[];

  @IsDateString({}, { message: 'Informe uma data e horário válidos para o agendamento.' })
  inicio: string;

  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto válido.' })
  observacoes?: string;
}
