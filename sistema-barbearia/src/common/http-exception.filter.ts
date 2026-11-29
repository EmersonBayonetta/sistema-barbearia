import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ErroPrismaConhecido {
  code?: string;
  meta?: { target?: string | string[] };
  message?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Ocorreu uma instabilidade inesperada. Tente novamente em instantes.';
    let error = 'Erro Interno';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const resObj = body as { message?: string | string[]; error?: string };
        message = resObj.message ?? exception.message;
        error = resObj.error ?? exception.name;
      }
    } else if (this.ehErroPrisma(exception)) {
      const traduzido = this.traduzirErroPrisma(exception);
      status = traduzido.status;
      message = traduzido.message;
      error = traduzido.error;
    } else if (exception instanceof Error) {
      this.logger.error(`Erro não tratado em ${request.method} ${request.url}: ${exception.message}`, exception.stack);
      if (
        exception.message.includes('ECONNREFUSED') ||
        exception.message.includes('connect') ||
        exception.message.includes('pool timeout')
      ) {
        status = HttpStatus.SERVICE_UNAVAILABLE;
        message = 'O sistema está temporariamente fora do ar. Tente novamente em instantes.';
        error = 'Serviço Indisponível';
      }
    }

    const mensagemUnificada = Array.isArray(message) ? message.join('; ') : message;

    response.status(status).json({
      statusCode: status,
      message: mensagemUnificada,
      details: Array.isArray(message) ? message : undefined,
      error,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }

  private ehErroPrisma(err: unknown): err is ErroPrismaConhecido {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      typeof (err as ErroPrismaConhecido).code === 'string' &&
      (err as ErroPrismaConhecido).code!.startsWith('P')
    );
  }

  private traduzirErroPrisma(err: ErroPrismaConhecido): {
    status: number;
    message: string;
    error: string;
  } {
    switch (err.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          message: 'Já existe um cadastro com os mesmos dados informados.',
          error: 'Conflito de Dados',
        };
      case 'P2003':
        return {
          status: HttpStatus.BAD_REQUEST,
          message: 'Não é possível concluir esta ação porque existem registros ligados a este cadastro.',
          error: 'Referência Inválida',
        };
      case 'P2025':
        return {
          status: HttpStatus.NOT_FOUND,
          message: 'O registro solicitado não foi encontrado.',
          error: 'Não Encontrado',
        };
      case 'P1001':
      case 'P1002':
        return {
          status: HttpStatus.SERVICE_UNAVAILABLE,
          message: 'O sistema está temporariamente fora do ar. Tente novamente em instantes.',
          error: 'Serviço Indisponível',
        };
      default:
        this.logger.error(`Erro Prisma ${err.code}: ${err.message}`);
        return {
          status: HttpStatus.BAD_REQUEST,
          message: 'Não foi possível salvar os dados informados. Confira os campos e tente novamente.',
          error: 'Dados Inválidos',
        };
    }
  }
}
