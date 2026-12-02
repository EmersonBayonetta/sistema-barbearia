import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { trimTexto } from '../../common/normalizadores.js';

export class CreateServicoDto {
  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Nome do serviço deve ser um texto' })
  @IsNotEmpty({ message: 'Nome do serviço é obrigatório' })
  nome: string;

  @IsOptional()
  @Transform(({ value }) => {
    const t = trimTexto(value);
    return t === '' ? undefined : t;
  })
  @IsString({ message: 'Descrição do serviço deve ser um texto' })
  descricao?: string;

  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Informe um preço válido para o serviço (com até 2 centavos).' },
  )
  @Min(0.01, { message: 'O preço do serviço deve ser maior que zero.' })
  preco: number;

  @Type(() => Number)
  @IsInt({ message: 'Informe a duração do serviço em minutos.' })
  @Min(5, { message: 'A duração mínima de um serviço é de 5 minutos.' })
  @Max(480, { message: 'A duração máxima de um serviço é de 480 minutos (8 horas).' })
  duracaoMinutos: number;
}
