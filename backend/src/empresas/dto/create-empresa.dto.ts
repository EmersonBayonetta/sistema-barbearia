import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { normalizarCnpj, normalizarDigitos, trimTexto } from '../../common/normalizadores.js';

export class CreateEmpresaDto {
  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Nome da barbearia deve ser um texto' })
  @IsNotEmpty({ message: 'Nome da barbearia é obrigatório' })
  nome: string;

  @IsOptional()
  @Transform(({ value }) => {
    const t = trimTexto(value);
    return t === '' ? undefined : t;
  })
  @IsString({ message: 'Apelido da unidade deve ser um texto' })
  apelidoUnidade?: string;

  @Transform(({ value }) => normalizarCnpj(value))
  @Matches(/^[A-Z0-9]{12}\d{2}$/, {
    message: 'CNPJ deve ter 12 letras ou números seguidos de 2 dígitos',
  })
  cnpj: string;

  @IsOptional()
  @Transform(({ value }) => normalizarDigitos(value))
  @Matches(/^\d{10,11}$/, {
    message: 'Informe o telefone com DDD e 10 ou 11 dígitos (ex: 31 3222-1100).',
  })
  telefone?: string;

  @IsOptional()
  @Transform(({ value }) => {
    const t = trimTexto(value);
    return t === '' ? undefined : t;
  })
  @IsString({ message: 'Endereço deve ser um texto' })
  endereco?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Informe o horário de abertura válido (ex: 09:00).',
  })
  horarioAbertura?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Informe o horário de fechamento válido (ex: 20:00).',
  })
  horarioFechamento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Escolha um intervalo válido para a grade da agenda.' })
  @IsIn([10, 15, 20, 30, 60], {
    message: 'O intervalo da agenda deve ser de 10, 15, 20, 30 ou 60 minutos.',
  })
  intervaloMinutos?: number;

  @IsOptional()
  @Matches(/^[0-6](,[0-6])*$/, {
    message: 'Selecione dias de funcionamento válidos (de Domingo a Sábado).',
  })
  diasFuncionamento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A matriz selecionada é inválida.' })
  @Min(1, { message: 'A matriz selecionada é inválida.' })
  matrizId?: number;
}
