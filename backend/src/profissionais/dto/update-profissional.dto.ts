import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateProfissionalDto } from './create-profissional.dto.js';

export class UpdateProfissionalDto extends PartialType(CreateProfissionalDto) {
  @IsOptional()
  @IsBoolean({ message: 'Informe corretamente se o profissional está ativo ou inativo.' })
  ativo?: boolean;
}
