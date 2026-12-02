import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { normalizarDigitos, trimTexto } from '../../common/normalizadores.js';

export class CreateClienteDto {
  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Nome do cliente deve ser um texto' })
  @IsNotEmpty({ message: 'Nome do cliente é obrigatório' })
  nome: string;

  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Sobrenome do cliente deve ser um texto' })
  @IsNotEmpty({ message: 'Sobrenome do cliente é obrigatório' })
  sobrenome: string;

  @Transform(({ value }) => normalizarDigitos(value))
  @Matches(/^\d{10,11}$/, {
    message: 'Informe o telefone com DDD e 10 ou 11 dígitos (ex: 31 99999-8888).',
  })
  telefone: string;

  @IsOptional()
  @Transform(({ value }) => {
    const t = trimTexto(value);
    return t === '' ? undefined : t;
  })
  @IsString({ message: 'Observações deve ser um texto' })
  observacoes?: string;
}
