import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Request } from 'express';

export function obterAdminPinEsperado(): string {
  return process.env.ADMIN_PIN?.trim() || '1234';
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const pinRecebido = String(request.headers['x-admin-pin'] ?? '').trim();

    if (!pinRecebido || pinRecebido !== obterAdminPinEsperado()) {
      throw new ForbiddenException(
        'Acesso restrito ao administrador. Desbloqueie o modo administrador antes de continuar.',
      );
    }

    return true;
  }
}
