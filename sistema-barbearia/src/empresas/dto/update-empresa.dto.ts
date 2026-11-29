import { PartialType, OmitType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min, ValidateIf } from 'class-validator';
import { CreateEmpresaDto } from './create-empresa.dto.js';

export class UpdateEmpresaDto extends PartialType(OmitType(CreateEmpresaDto, ['matrizId'] as const)) {
  @IsOptional()
  @IsBoolean({ message: 'Informe corretamente se a unidade está ativa ou inativa.' })
  ativa?: boolean;

  @IsOptional()
  @ValidateIf((obj: UpdateEmpresaDto) => obj.matrizId !== null && obj.matrizId !== undefined)
  @Type(() => Number)
  @IsInt({ message: 'A matriz selecionada é inválida.' })
  @Min(1, { message: 'A matriz selecionada é inválida.' })
  matrizId?: number | null;
}
