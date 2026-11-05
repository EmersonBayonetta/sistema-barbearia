// Exceções do NestJS usadas para responder com os status HTTP apropriados.
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
// DTOs definem e validam os dados recebidos nos endpoints de criação e atualização.
import { CreateEmpresaDto } from './dto/create-empresa.dto.js';
import { UpdateEmpresaDto } from './dto/update-empresa.dto.js';
// Serviço que disponibiliza o cliente Prisma para consultar e alterar o banco de dados.
import { PrismaService } from '../prisma/prisma.service.js';

// Permite que o NestJS crie e injete este serviço nos controllers e em outros serviços.
@Injectable()
export class EmpresasService {
  // O NestJS injeta PrismaService; `private readonly prisma` fica disponível nos métodos.
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cria uma empresa após verificar que o CNPJ ainda não está cadastrado.
   * `dto` vem do corpo da requisição e contém os campos definidos em CreateEmpresaDto.
   */
  async create(dto: CreateEmpresaDto) {
    // O CNPJ é único no banco; procura antes para responder com um conflito claro.
    const empresaExistente = await this.prisma.empresa.findUnique({
      where: { cnpj: dto.cnpj },
    });

    if (empresaExistente) {
      throw new ConflictException('Já existe uma empresa com este CNPJ');
    }

    // Cria o registro usando os campos validados do DTO e retorna a empresa criada.
    return this.prisma.empresa.create({ data: dto });
  }

  /**
   * Lista todas as empresas em ordem alfabética pelo nome.
   * `findMany` é um método do Prisma Client, gerado a partir do schema do banco.
   */
  findAll() {
    return this.prisma.empresa.findMany({ orderBy: { nome: 'asc' } });
  }

  /**
   * Busca uma empresa pelo identificador numérico `id`.
   * Se o ID não existir, lança NotFoundException, que o NestJS converte em HTTP 404.
   */
  async findOne(id: number) {
    const empresa = await this.prisma.empresa.findUnique({ where: { id } });

    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    return empresa;
  }

  /**
   * Atualiza os campos enviados para a empresa identificada por `id`.
   * `dto` é parcial (UpdateEmpresaDto deriva de CreateEmpresaDto com campos opcionais).
   */
  async update(id: number, dto: UpdateEmpresaDto) {
    // Garante que o ID existe antes de validar os dados e tentar a atualização.
    await this.findOne(id);

    // Só é necessário verificar conflito quando a requisição inclui um novo CNPJ.
    if (dto.cnpj) {
      const empresaComCnpj = await this.prisma.empresa.findUnique({
        where: { cnpj: dto.cnpj },
      });

      // O CNPJ pode pertencer à própria empresa; conflito ocorre se pertencer a outra.
      if (empresaComCnpj && empresaComCnpj.id !== id) {
        throw new ConflictException('Já existe uma empresa com este CNPJ');
      }
    }

    // O Prisma atualiza apenas os campos presentes em `dto` e retorna o registro atualizado.
    return this.prisma.empresa.update({ where: { id }, data: dto });
  }

  /**
   * Desativa uma empresa pelo ID em vez de excluí-la fisicamente.
   * Assim, o histórico e os registros relacionados permanecem no banco de dados.
   */
  async remove(id: number) {
    // Reutiliza a busca para retornar HTTP 404 caso não exista empresa com esse ID.
    await this.findOne(id);

    return this.prisma.empresa.update({
      where: { id },
      data: { ativa: false },
    });
  }

  /**
   * Confirma que a empresa existe e está ativa.
   * Usado, por exemplo, por ClientesService antes de cadastrar um cliente para a empresa.
   */
  async validarEmpresaAtiva(id: number) {
    const empresa = await this.findOne(id);

    if (!empresa.ativa) {
      // HTTP 400: a empresa existe, mas não pode ser usada enquanto estiver desativada.
      throw new BadRequestException('Empresa inativa');
    }

    return empresa;
  }
}
