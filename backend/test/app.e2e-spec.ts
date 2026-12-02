import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/http-exception.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { InMemoryPrismaService } from './in-memory-prisma.js';

function criarDiaUtilFuturo(diasAFrente = 2): { dataStr: string; diaSemana: number } {
  const base = new Date(Date.now() + diasAFrente * 86_400_000);
  // Se cair no domingo (0), avança 1 dia para segunda-feira (1)
  if (base.getUTCDay() === 0) {
    base.setUTCDate(base.getUTCDate() + 1);
  }
  const yyyy = base.getUTCFullYear();
  const mm = String(base.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(base.getUTCDate()).padStart(2, '0');
  return { dataStr: `${yyyy}-${mm}-${dd}`, diaSemana: base.getUTCDay() };
}

function isoBrasilia(dataStr: string, hora: number, minuto: number): string {
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia, hora + 3, minuto, 0, 0)).toISOString();
}

type SupertestApp = Parameters<typeof request>[0];

describe('Sistema de Barbearia - Fluxo Completo e Regras de Negócio (e2e)', () => {
  let app: INestApplication<SupertestApp>;
  let prisma: InMemoryPrismaService;
  const ADMIN_PIN = '1234';

  beforeEach(async () => {
    prisma = new InMemoryPrismaService();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET / e GET /health respondem corretamente', async () => {
    await request(app.getHttpServer()).get('/').expect(200).expect('Hello World!');
    const health = await request(app.getHttpServer()).get('/health').expect(200);
    expect(health.body.status).toBe('ok');
  });

  it('protege ações de ADM com PIN e permite validar PIN no endpoint dedicado', async () => {
    await request(app.getHttpServer())
      .post('/admin/verificar-pin')
      .send({ pin: '9999' })
      .expect(403);

    const ok = await request(app.getHttpServer())
      .post('/admin/verificar-pin')
      .send({ pin: ADMIN_PIN })
      .expect(200);
    expect(ok.body.valido).toBe(true);

    await request(app.getHttpServer())
      .post('/empresas')
      .send({ nome: 'Barbearia Sem Pin', cnpj: '12345678000101' })
      .expect(403);
  });

  it('gerencia Matriz e Filiais impedindo filial de filial e auto-vínculo', async () => {
    const matriz = await request(app.getHttpServer())
      .post('/empresas')
      .set('x-admin-pin', ADMIN_PIN)
      .send({
        nome: 'Barbearia Dom Bigode',
        apelidoUnidade: 'Matriz Savassi',
        cnpj: '12.345.678/0001-01',
        telefone: '(31) 3222-1100',
      })
      .expect(201);

    const filial = await request(app.getHttpServer())
      .post('/empresas')
      .set('x-admin-pin', ADMIN_PIN)
      .send({
        nome: 'Barbearia Dom Bigode',
        apelidoUnidade: 'Filial Centro',
        cnpj: '12.345.678/0002-84',
        matrizId: matriz.body.id,
      })
      .expect(201);

    expect(filial.body.matrizId).toBe(matriz.body.id);

    // Impede criar filial dentro de outra filial
    await request(app.getHttpServer())
      .post('/empresas')
      .set('x-admin-pin', ADMIN_PIN)
      .send({
        nome: 'Barbearia Dom Bigode',
        apelidoUnidade: 'Subfilial Inválida',
        cnpj: '12.345.678/0003-65',
        matrizId: filial.body.id,
      })
      .expect(400);

    // Impede auto-referência na atualização
    await request(app.getHttpServer())
      .patch(`/empresas/${matriz.body.id}`)
      .set('x-admin-pin', ADMIN_PIN)
      .send({ matrizId: matriz.body.id })
      .expect(400);
  });

  it('garante isolamento estrito entre empresas, busca parcial de cliente, preço congelado, conflitos e disponibilidade', async () => {
    const emp1 = (
      await request(app.getHttpServer())
        .post('/empresas')
        .set('x-admin-pin', ADMIN_PIN)
        .send({ nome: 'Unidade A', cnpj: '11111111000111', intervaloMinutos: 30 })
        .expect(201)
    ).body;

    const emp2 = (
      await request(app.getHttpServer())
        .post('/empresas')
        .set('x-admin-pin', ADMIN_PIN)
        .send({ nome: 'Unidade B', cnpj: '22222222000122', intervaloMinutos: 30 })
        .expect(201)
    ).body;

    const prof1 = (
      await request(app.getHttpServer())
        .post('/profissionais')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp1.id))
        .send({ nome: 'Henrique Monteiro', especialidade: 'Tesoura', turno: 'INTEGRAL' })
        .expect(201)
    ).body;

    const prof2 = (
      await request(app.getHttpServer())
        .post('/profissionais')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp1.id))
        .send({ nome: 'Thiago Costa', turno: 'PRIMEIRO_TURNO' })
        .expect(201)
    ).body;

    const corte = (
      await request(app.getHttpServer())
        .post('/servicos')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp1.id))
        .send({ nome: 'Corte Clássico', preco: 65, duracaoMinutos: 40 })
        .expect(201)
    ).body;

    const barba = (
      await request(app.getHttpServer())
        .post('/servicos')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp1.id))
        .send({ nome: 'Barba Navalha', preco: 50, duracaoMinutos: 30 })
        .expect(201)
    ).body;

    // Cliente exige nome, sobrenome e telefone válidos
    await request(app.getHttpServer())
      .post('/clientes')
      .set('x-empresa-id', String(emp1.id))
      .send({ nome: 'Sem Sobrenome', telefone: '(31) 99842-9999' })
      .expect(400);

    // Cliente cadastrado com máscara no telefone é normalizado para dígitos
    const cli1 = (
      await request(app.getHttpServer())
        .post('/clientes')
        .set('x-empresa-id', String(emp1.id))
        .send({ nome: 'Carlos', sobrenome: 'Eduardo', telefone: '(31) 99842-1122' })
        .expect(201)
    ).body;
    expect(cli1.telefone).toBe('31998421122');

    const cli2 = (
      await request(app.getHttpServer())
        .post('/clientes')
        .set('x-empresa-id', String(emp1.id))
        .send({ nome: 'Bruno', sobrenome: 'Ferreira', telefone: '31992234455' })
        .expect(201)
    ).body;

    // Busca parcial por parte do nome, sobrenome e parte do telefone
    const buscaNome = await request(app.getHttpServer())
      .get('/clientes?busca=eduar')
      .set('x-empresa-id', String(emp1.id))
      .expect(200);
    expect(buscaNome.body).toHaveLength(1);

    const buscaTel = await request(app.getHttpServer())
      .get('/clientes?busca=9842')
      .set('x-empresa-id', String(emp1.id))
      .expect(200);
    expect(buscaTel.body[0].id).toBe(cli1.id);

    // Empresa 2 não enxerga cliente nem profissional da Empresa 1
    const cliEmp2 = await request(app.getHttpServer())
      .get('/clientes')
      .set('x-empresa-id', String(emp2.id))
      .expect(200);
    expect(cliEmp2.body).toHaveLength(0);

    await request(app.getHttpServer())
      .get(`/clientes/${cli1.id}`)
      .set('x-empresa-id', String(emp2.id))
      .expect(404);

    // Agendamento com múltiplos serviços (40 + 30 = 70 min -> 14:00 às 15:10)
    const { dataStr } = criarDiaUtilFuturo(2);
    const ag1 = (
      await request(app.getHttpServer())
        .post('/agendamentos')
        .set('x-empresa-id', String(emp1.id))
        .send({
          clienteId: cli1.id,
          profissionalId: prof1.id,
          servicoIds: [corte.id, barba.id],
          inicio: isoBrasilia(dataStr, 14, 0),
        })
        .expect(201)
    ).body;

    expect(ag1.duracaoTotalMinutos).toBe(70);
    expect(ag1.valorTotal).toBe(115);

    // Conflito de horário: tentar marcar às 14:40 com o mesmo barbeiro bloqueia com 409
    await request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(emp1.id))
      .send({
        clienteId: cli2.id,
        profissionalId: prof1.id,
        servicoIds: [barba.id],
        inicio: isoBrasilia(dataStr, 14, 40),
      })
      .expect(409);

    // Empresa 2 não consegue agendar usando recursos da Empresa 1
    await request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(emp2.id))
      .send({
        clienteId: cli1.id,
        profissionalId: prof1.id,
        servicoIds: [corte.id],
        inicio: isoBrasilia(dataStr, 16, 0),
      })
      .expect(404);

    // Horário adjacente exato (15:10) com prof1 é permitido!
    const ag2 = (
      await request(app.getHttpServer())
        .post('/agendamentos')
        .set('x-empresa-id', String(emp1.id))
        .send({
          clienteId: cli2.id,
          profissionalId: prof1.id,
          servicoIds: [corte.id],
          inicio: isoBrasilia(dataStr, 15, 10),
        })
        .expect(201)
    ).body;

    // Disponibilidade não inclui 14:00 nem 14:30 nem 15:00 para prof1 com serviço de 40 min
    const disp = await request(app.getHttpServer())
      .get(`/agendamentos/disponibilidade?data=${dataStr}&servicoIds=${corte.id}&profissionalId=${prof1.id}`)
      .set('x-empresa-id', String(emp1.id))
      .expect(200);
    const horariosProf1 = disp.body.profissionais[0].horariosLivres.map((h: any) => h.horario);
    expect(horariosProf1).not.toContain('14:00');
    expect(horariosProf1).not.toContain('14:30');
    expect(horariosProf1).not.toContain('15:00');
    expect(horariosProf1).toContain('16:00');

    // Mudança de preço do serviço NÃO altera agendamento antigo e registra histórico de preços
    await request(app.getHttpServer())
      .patch(`/servicos/${corte.id}`)
      .set('x-admin-pin', ADMIN_PIN)
      .set('x-empresa-id', String(emp1.id))
      .send({ preco: 90, motivoAlteracaoPreco: 'Ajuste sazonal' })
      .expect(200);

    const histPrecos = await request(app.getHttpServer())
      .get(`/servicos/${corte.id}/historico-precos`)
      .set('x-empresa-id', String(emp1.id))
      .expect(200);
    expect(histPrecos.body).toHaveLength(2);
    expect(histPrecos.body[0].precoAnterior).toBe(65);
    expect(histPrecos.body[0].precoNovo).toBe(90);

    // Imprevisto: bloqueia horário do profissional e impede agendamento naquele intervalo
    await request(app.getHttpServer())
      .post(`/profissionais/${prof1.id}/imprevistos`)
      .set('x-empresa-id', String(emp1.id))
      .send({
        inicio: isoBrasilia(dataStr, 17, 0),
        fim: isoBrasilia(dataStr, 18, 0),
        motivo: 'Saída médica',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(emp1.id))
      .send({
        clienteId: cli2.id,
        profissionalId: prof1.id,
        servicoIds: [corte.id],
        inicio: isoBrasilia(dataStr, 17, 0),
      })
      .expect(409);

    // Respeito ao turno: prof2 é PRIMEIRO_TURNO (08h–14h), então 15:00 deve bloquear
    await request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(emp1.id))
      .send({
        clienteId: cli2.id,
        profissionalId: prof2.id,
        servicoIds: [corte.id],
        inicio: isoBrasilia(dataStr, 15, 0),
      })
      .expect(400);

    const ag1Recarregado = await request(app.getHttpServer())
      .get(`/agendamentos/${ag1.id}`)
      .set('x-empresa-id', String(emp1.id))
      .expect(200);
    expect(ag1Recarregado.body.valorTotal).toBe(115);

    // Não permite inativar profissional com agendamento futuro em aberto
    await request(app.getHttpServer())
      .delete(`/profissionais/${prof1.id}`)
      .set('x-admin-pin', ADMIN_PIN)
      .set('x-empresa-id', String(emp1.id))
      .expect(409);

    // Profissional sem agendamento futuro pode ser inativado (soft delete)
    const prof2Inativado = await request(app.getHttpServer())
      .delete(`/profissionais/${prof2.id}`)
      .set('x-admin-pin', ADMIN_PIN)
      .set('x-empresa-id', String(emp1.id))
      .expect(200);
    expect(prof2Inativado.body.ativo).toBe(false);

    // Não permite agendar para profissional inativo
    await request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(emp1.id))
      .send({
        clienteId: cli2.id,
        profissionalId: prof2.id,
        servicoIds: [corte.id],
        inicio: isoBrasilia(dataStr, 10, 0),
      })
      .expect(400);

    // Não permite excluir fisicamente cliente com histórico nem agendamento
    await request(app.getHttpServer())
      .delete(`/clientes/${cli1.id}`)
      .set('x-empresa-id', String(emp1.id))
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/agendamentos/${ag1.id}`)
      .set('x-empresa-id', String(emp1.id))
      .expect(400);

    // Cancelar ag2 libera horário e impede alteração direta após finalizado
    await request(app.getHttpServer())
      .patch(`/agendamentos/${ag2.id}/status`)
      .set('x-empresa-id', String(emp1.id))
      .send({ status: 'CANCELADO' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/agendamentos/${ag2.id}/status`)
      .set('x-empresa-id', String(emp1.id))
      .send({ status: 'CONCLUIDO' })
      .expect(409);

    // Reabrir pelo ADM funciona e permite nova finalização
    await request(app.getHttpServer())
      .patch(`/agendamentos/${ag2.id}/reabrir`)
      .set('x-admin-pin', ADMIN_PIN)
      .set('x-empresa-id', String(emp1.id))
      .send({ observacoes: 'Reaberto por erro no clique' })
      .expect(200);

    // Dashboard sinaliza atrasados de ontem que ainda estão AGENDADO
    const ontem = new Date(Date.now() - 86_400_000);
    prisma.agendamentos.push({
      id: 999,
      empresaId: emp1.id,
      clienteId: cli1.id,
      profissionalId: prof1.id,
      inicio: new Date(ontem.getTime() - 3_600_000),
      fim: ontem,
      status: 'AGENDADO',
      observacoes: 'Esquecido ontem',
      criadoEm: ontem,
      atualizadoEm: ontem,
    });
    prisma.agendamentoServicos.push({
      agendamentoId: 999,
      servicoId: corte.id,
      precoCobrado: 65,
    });

    const dashboard = await request(app.getHttpServer())
      .get(`/agendamentos/dashboard?data=${dataStr}`)
      .set('x-empresa-id', String(emp1.id))
      .expect(200);

    expect(dashboard.body.resumo.atrasadosTotal).toBe(1);
    expect(dashboard.body.atrasados[0].id).toBe(999);
    expect(dashboard.body.atrasados[0].atrasado).toBe(true);
  });

  it('permite inativar barbeiro realocando seus agendamentos futuros para outro profissional elegível', async () => {
    const emp = (
      await request(app.getHttpServer())
        .post('/empresas')
        .set('x-admin-pin', ADMIN_PIN)
        .send({ nome: 'RPV Barbearia Shop', cnpj: '33333333000133', intervaloMinutos: 60 })
        .expect(201)
    ).body;

    const pSaindo = (
      await request(app.getHttpServer())
        .post('/profissionais')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp.id))
        .send({ nome: 'Barbeiro Saindo', turno: 'PRIMEIRO_TURNO' })
        .expect(201)
    ).body;

    const pSubstitutoMesmoTurno = (
      await request(app.getHttpServer())
        .post('/profissionais')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp.id))
        .send({ nome: 'Barbeiro Livre T1', turno: 'PRIMEIRO_TURNO' })
        .expect(201)
    ).body;

    const pOutroTurno = (
      await request(app.getHttpServer())
        .post('/profissionais')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp.id))
        .send({ nome: 'Barbeiro T2', turno: 'SEGUNDO_TURNO' })
        .expect(201)
    ).body;

    const srv = (
      await request(app.getHttpServer())
        .post('/servicos')
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp.id))
        .send({ nome: 'Corte', preco: 40, duracaoMinutos: 60 })
        .expect(201)
    ).body;

    const cli = (
      await request(app.getHttpServer())
        .post('/clientes')
        .set('x-empresa-id', String(emp.id))
        .send({ nome: 'Lucas', sobrenome: 'Mendes', telefone: '31999112233' })
        .expect(201)
    ).body;

    const { dataStr } = criarDiaUtilFuturo(2);
    const agFuturo = (
      await request(app.getHttpServer())
        .post('/agendamentos')
        .set('x-empresa-id', String(emp.id))
        .send({
          clienteId: cli.id,
          profissionalId: pSaindo.id,
          servicoIds: [srv.id],
          inicio: isoBrasilia(dataStr, 10, 0),
        })
        .expect(201)
    ).body;

    // Pré-checagem lista o agendamento e distingue o substituto elegível do de outro turno
    const pre = (
      await request(app.getHttpServer())
        .get(`/profissionais/${pSaindo.id}/pre-inativacao`)
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp.id))
        .expect(200)
    ).body;

    expect(pre.agendamentosFuturos).toHaveLength(1);
    const opLivre = pre.agendamentosFuturos[0].opcoesProfissionais.find(
      (o: any) => o.profissionalId === pSubstitutoMesmoTurno.id,
    );
    const opT2 = pre.agendamentosFuturos[0].opcoesProfissionais.find(
      (o: any) => o.profissionalId === pOutroTurno.id,
    );
    expect(opLivre.disponivel).toBe(true);
    expect(opT2.disponivel).toBe(false);

    // Tentar inativar sem informar realocação retorna 409
    await request(app.getHttpServer())
      .post(`/profissionais/${pSaindo.id}/inativar`)
      .set('x-admin-pin', ADMIN_PIN)
      .set('x-empresa-id', String(emp.id))
      .send({})
      .expect(409);

    // Tentar realocar para turno incompatível bloqueia com 400
    await request(app.getHttpServer())
      .post(`/profissionais/${pSaindo.id}/inativar`)
      .set('x-admin-pin', ADMIN_PIN)
      .set('x-empresa-id', String(emp.id))
      .send({
        realocacoes: [{ agendamentoId: agFuturo.id, novoProfissionalId: pOutroTurno.id }],
      })
      .expect(400);

    // Realocação válida transfere o agendamento e inativa o barbeiro
    const res = (
      await request(app.getHttpServer())
        .post(`/profissionais/${pSaindo.id}/inativar`)
        .set('x-admin-pin', ADMIN_PIN)
        .set('x-empresa-id', String(emp.id))
        .send({
          realocacoes: [
            { agendamentoId: agFuturo.id, novoProfissionalId: pSubstitutoMesmoTurno.id },
          ],
        })
        .expect(200)
    ).body;

    expect(res.totalRealocados).toBe(1);
    expect(res.profissional.ativo).toBe(false);

    const agAtualizado = (
      await request(app.getHttpServer())
        .get(`/agendamentos/${agFuturo.id}`)
        .set('x-empresa-id', String(emp.id))
        .expect(200)
    ).body;
    expect(agAtualizado.profissionalId).toBe(pSubstitutoMesmoTurno.id);
  });
});
