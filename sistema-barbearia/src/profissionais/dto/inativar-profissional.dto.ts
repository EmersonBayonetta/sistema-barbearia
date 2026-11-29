import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, Min, ValidateNested } from 'class-validator';

export class RealocacaoAgendamentoDto {
  @Type(() => Number)
  @IsInt({ message: 'Agendamento inválido para realocação.' })
  @Min(1, { message: 'Agendamento inválido para realocação.' })
  agendamentoId: number;

  @Type(() => Number)
  @IsInt({ message: 'Selecione um profissional substituto válido.' })
  @Min(1, { message: 'Selecione um profissional substituto válido.' })
  novoProfissionalId: number;
}

export class InativarProfissionalDto {
  @IsOptional()
  @IsArray({ message: 'Formato inválido para a lista de realocações.' })
  @ValidateNested({ each: true })
  @Type(() => RealocacaoAgendamentoDto)
  realocacoes?: RealocacaoAgendamentoDto[];
}
