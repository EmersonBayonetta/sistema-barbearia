import { Body, Controller, ForbiddenException, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { IsNotEmpty, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { obterAdminPinEsperado } from '../common/admin.guard.js';
import { trimTexto } from '../common/normalizadores.js';

class VerificarPinDto {
  @Transform(({ value }) => trimTexto(value))
  @IsString({ message: 'Informe um código de acesso válido.' })
  @IsNotEmpty({ message: 'Informe a senha (PIN) de administrador.' })
  pin: string;
}

@Controller('admin')
export class AdminController {
  @Post('verificar-pin')
  @HttpCode(HttpStatus.OK)
  verificarPin(@Body() dto: VerificarPinDto) {
    if (dto.pin !== obterAdminPinEsperado()) {
      throw new ForbiddenException('Senha (PIN) de administrador incorreta.');
    }

    return {
      valido: true,
      mensagem: 'Modo administrador liberado com sucesso.',
    };
  }
}
