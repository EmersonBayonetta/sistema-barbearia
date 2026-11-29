import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { TurnoProfissional } from '../../generated/prisma/client.js';
import { normalizarDigitos, trimTexto } from '../../common/normalizadores.js';

export class CreateProfissionalDto {
  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Nome do profissional deve ser um texto' })
  @IsNotEmpty({ message: 'Nome do profissional é obrigatório' })
  nome: string;

  @IsOptional()
  @Transform(({ value }) => {
    const t = trimTexto(value);
    return t === '' ? undefined : t;
  })
  @IsString({ message: 'Especialidade deve ser um texto' })
  especialidade?: string;

  @IsOptional()
  @Transform(({ value }) => normalizarDigitos(value))
  @Matches(/^\d{10,11}$/, {
    message: 'Informe o telefone com DDD e 10 ou 11 dígitos (ex: 31 99999-8888).',
  })
  telefone?: string;

  @IsOptional()
  @IsEnum(TurnoProfissional, {
    message: 'Selecione um turno válido (1º Turno 08h–14h, 2º Turno 14h–20h ou Integral).',
  })
  turno?: TurnoProfissional;
}
