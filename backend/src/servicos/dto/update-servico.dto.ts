import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { trimTexto } from '../../common/normalizadores.js';
import { CreateServicoDto } from './create-servico.dto.js';

export class UpdateServicoDto extends PartialType(CreateServicoDto) {
  @IsOptional()
  @IsBoolean({ message: 'Informe corretamente se o serviço está ativo ou inativo.' })
  ativo?: boolean;

  @IsOptional()
  @Transform(({ value }) => {
    const t = trimTexto(value);
    return t === '' ? undefined : t;
  })
  @IsString({ message: 'O motivo da alteração de preço deve ser um texto.' })
  motivoAlteracaoPreco?: string;
}
