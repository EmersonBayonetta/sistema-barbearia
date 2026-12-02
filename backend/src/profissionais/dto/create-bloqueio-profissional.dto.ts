import { Transform } from 'class-transformer';
import { IsISO8601, IsNotEmpty, IsString } from 'class-validator';
import { trimTexto } from '../../common/normalizadores.js';

export class CreateBloqueioProfissionalDto {
  @IsISO8601({}, { message: 'Informe a data/hora inicial válida do imprevisto.' })
  inicio: string;

  @IsISO8601({}, { message: 'Informe a data/hora final válida do imprevisto.' })
  fim: string;

  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Informe o motivo da saída ou imprevisto.' })
  @IsNotEmpty({ message: 'Descreva o motivo do imprevisto ou ausência.' })
  motivo: string;
}
