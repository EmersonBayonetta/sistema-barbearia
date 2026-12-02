import { StatusAgendamento, TurnoProfissional } from '../generated/prisma/client.js';

type AnyRecord = Record<string, any>;

function limparUndefined(obj: AnyRecord): AnyRecord {
  const limpo: AnyRecord = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) limpo[k] = v;
  }
  return limpo;
}

function compararValores(a: any, b: any, dir: 'asc' | 'desc'): number {
  const mult = dir === 'asc' ? 1 : -1;
  if (a instanceof Date && b instanceof Date) {
    return (a.getTime() - b.getTime()) * mult;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return (Number(a) - Number(b)) * mult;
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return (a - b) * mult;
  }
  return String(a ?? '').localeCompare(String(b ?? '')) * mult;
}

function ordenarLista<T extends AnyRecord>(lista: T[], orderBy?: any): T[] {
  if (!orderBy) return [...lista];
  const criterios = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...lista].sort((a, b) => {
    for (const criterio of criterios) {
      const [campo, dir] = Object.entries(criterio)[0] as [string, 'asc' | 'desc'];
      const cmp = compararValores(a[campo], b[campo], dir);
      if (cmp !== 0) return cmp;
    }
    return 0;
  });
}

function casarFiltroCampo(valor: any, condicao: any): boolean {
  if (condicao === undefined) return true;
  if (condicao === null) return valor === null || valor === undefined;
  if (typeof condicao !== 'object' || condicao instanceof Date) {
    if (valor instanceof Date && condicao instanceof Date) {
      return valor.getTime() === condicao.getTime();
    }
    return valor === condicao;
  }

  if ('in' in condicao) {
    return (condicao.in as any[]).includes(valor);
  }
  if ('not' in condicao) {
    return valor !== condicao.not;
  }
  if ('contains' in condicao) {
    return String(valor ?? '')
      .toLowerCase()
      .includes(String(condicao.contains).toLowerCase());
  }

  const timeVal = valor instanceof Date ? valor.getTime() : valor;
  if ('lt' in condicao) {
    const cmp = condicao.lt instanceof Date ? condicao.lt.getTime() : condicao.lt;
    if (!(timeVal < cmp)) return false;
  }
  if ('lte' in condicao) {
    const cmp = condicao.lte instanceof Date ? condicao.lte.getTime() : condicao.lte;
    if (!(timeVal <= cmp)) return false;
  }
  if ('gt' in condicao) {
    const cmp = condicao.gt instanceof Date ? condicao.gt.getTime() : condicao.gt;
    if (!(timeVal > cmp)) return false;
  }
  if ('gte' in condicao) {
    const cmp = condicao.gte instanceof Date ? condicao.gte.getTime() : condicao.gte;
    if (!(timeVal >= cmp)) return false;
  }

  return true;
}

export class InMemoryPrismaService {
  private seq = {
    empresa: 1,
    cliente: 1,
    profissional: 1,
    bloqueio: 1,
    servico: 1,
    historicoPreco: 1,
    agendamento: 1,
  };

  empresas: AnyRecord[] = [];
  clientes: AnyRecord[] = [];
  profissionais: AnyRecord[] = [];
  bloqueiosProfissionais: AnyRecord[] = [];
  servicos: AnyRecord[] = [];
  historicoPrecosServicos: AnyRecord[] = [];
  agendamentos: AnyRecord[] = [];
  agendamentoServicos: AnyRecord[] = [];

  async onModuleInit() {}
  async onModuleDestroy() {}
  async $connect() {}
  async $disconnect() {}
  async $transaction<T>(fn: (tx: this) => Promise<T>): Promise<T> {
    return fn(this);
  }

  private filtrar(tabela: AnyRecord[], where: AnyRecord | undefined, tipo: string): AnyRecord[] {
    if (!where) return [...tabela];
    return tabela.filter((row) => this.casarWhere(row, where, tipo));
  }

  private casarWhere(row: AnyRecord, where: AnyRecord, tipo: string): boolean {
    for (const [key, val] of Object.entries(where)) {
      if (val === undefined) continue;
      if (key === 'OR' && Array.isArray(val)) {
        if (!val.some((sub) => this.casarWhere(row, sub, tipo))) return false;
        continue;
      }
      if (key === 'AND' && Array.isArray(val)) {
        if (!val.every((sub) => this.casarWhere(row, sub, tipo))) return false;
        continue;
      }
      if (key === 'empresaId_telefone' && typeof val === 'object') {
        if (row.empresaId !== val.empresaId || row.telefone !== val.telefone) return false;
        continue;
      }
      if (tipo === 'agendamento' && key === 'cliente' && typeof val === 'object') {
        const cli = this.clientes.find((c) => c.id === row.clienteId);
        if (!cli || !this.casarWhere(cli, val, 'cliente')) return false;
        continue;
      }
      if (tipo === 'agendamento' && key === 'profissional' && typeof val === 'object') {
        const prof = this.profissionais.find((p) => p.id === row.profissionalId);
        if (!prof || !this.casarWhere(prof, val, 'profissional')) return false;
        continue;
      }
      if (!casarFiltroCampo(row[key], val)) return false;
    }
    return true;
  }

  private selecionarCampos(row: AnyRecord, select?: AnyRecord): AnyRecord {
    if (!select) return { ...row };
    const out: AnyRecord = {};
    for (const [k, v] of Object.entries(select)) {
      if (v === true) out[k] = row[k];
    }
    return out;
  }

  private hidratarEmpresa(row: AnyRecord, include?: AnyRecord): AnyRecord {
    const base = { ...row };
    if (!include) return base;
    if (include.matriz) {
      const m = this.empresas.find((e) => e.id === row.matrizId) ?? null;
      base.matriz = m ? this.selecionarCampos(m, include.matriz.select) : null;
    }
    if (include.filiais) {
      const filiais = this.empresas.filter((e) => e.matrizId === row.id);
      base.filiais = ordenarLista(filiais, include.filiais.orderBy).map((f) =>
        this.selecionarCampos(f, include.filiais.select),
      );
    }
    if (include._count) {
      base._count = {
        profissionais: this.profissionais.filter((p) => p.empresaId === row.id).length,
        servicos: this.servicos.filter((s) => s.empresaId === row.id).length,
        clientes: this.clientes.filter((c) => c.empresaId === row.id).length,
        filiais: this.empresas.filter((e) => e.matrizId === row.id).length,
      };
    }
    return base;
  }

  private hidratarCliente(row: AnyRecord, include?: AnyRecord): AnyRecord {
    const base = { ...row };
    if (!include) return base;
    if (include._count) {
      base._count = {
        agendamentos: this.agendamentos.filter((a) => a.clienteId === row.id).length,
      };
    }
    if (include.agendamentos) {
      let lista = this.agendamentos.filter((a) => a.clienteId === row.id);
      lista = ordenarLista(lista, include.agendamentos.orderBy);
      if (include.agendamentos.take) lista = lista.slice(0, include.agendamentos.take);
      base.agendamentos = lista.map((ag) =>
        include.agendamentos.select
          ? this.selecionarCampos(ag, include.agendamentos.select)
          : this.hidratarAgendamento(ag, include.agendamentos.include),
      );
    }
    return base;
  }

  private hidratarProfissional(row: AnyRecord, include?: AnyRecord): AnyRecord {
    const base = { ...row };
    if (include?._count) {
      base._count = {
        agendamentos: this.agendamentos.filter((a) => a.profissionalId === row.id).length,
      };
    }
    if (include?.bloqueios) {
      let lista = this.bloqueiosProfissionais.filter((b) => b.profissionalId === row.id);
      if (include.bloqueios.where) {
        lista = this.filtrar(lista, include.bloqueios.where, 'bloqueio');
      }
      base.bloqueios = ordenarLista(lista, include.bloqueios.orderBy);
    }
    return base;
  }

  private hidratarBloqueio(row: AnyRecord, include?: AnyRecord): AnyRecord {
    const base = { ...row };
    if (include?.profissional) {
      const p = this.profissionais.find((item) => item.id === row.profissionalId);
      base.profissional = p ? this.selecionarCampos(p, include.profissional.select) : null;
    }
    return base;
  }

  private hidratarServico(row: AnyRecord, include?: AnyRecord): AnyRecord {
    const base = { ...row };
    if (include?._count) {
      base._count = {
        agendamentos: this.agendamentoServicos.filter((as) => as.servicoId === row.id).length,
      };
    }
    if (include?.historicoPrecos) {
      let lista = this.historicoPrecosServicos.filter((h) => h.servicoId === row.id);
      lista = ordenarLista(lista, include.historicoPrecos.orderBy);
      base.historicoPrecos = lista;
    }
    return base;
  }

  private hidratarAgendamento(row: AnyRecord, include?: AnyRecord): AnyRecord {
    const base = { ...row };
    if (!include) return base;
    if (include.cliente) {
      const c = this.clientes.find((item) => item.id === row.clienteId);
      base.cliente = c ? this.selecionarCampos(c, include.cliente.select) : null;
    }
    if (include.profissional) {
      const p = this.profissionais.find((item) => item.id === row.profissionalId);
      base.profissional = p ? this.selecionarCampos(p, include.profissional.select) : null;
    }
    if (include.servicos) {
      const itens = this.agendamentoServicos.filter((item) => item.agendamentoId === row.id);
      base.servicos = itens.map((item) => {
        const srv = this.servicos.find((s) => s.id === item.servicoId);
        return {
          ...item,
          servico: srv ? this.selecionarCampos(srv, include.servicos.include?.servico?.select) : null,
        };
      });
    }
    return base;
  }

  empresa = {
    findUnique: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.empresas, where, 'empresa')[0];
      return found ? this.hidratarEmpresa(found, include) : null;
    },
    findMany: async ({ where, orderBy, include }: AnyRecord = {}) => {
      const list = ordenarLista(this.filtrar(this.empresas, where, 'empresa'), orderBy);
      return list.map((e) => this.hidratarEmpresa(e, include));
    },
    create: async ({ data, include }: AnyRecord) => {
      const row = {
        id: this.seq.empresa++,
        apelidoUnidade: null,
        telefone: null,
        endereco: null,
        horarioAbertura: '08:00',
        horarioFechamento: '20:00',
        intervaloMinutos: 60,
        diasFuncionamento: '1,2,3,4,5,6',
        ativa: true,
        matrizId: null,
        criadoEm: new Date(),
        ...limparUndefined(data),
      };
      this.empresas.push(row);
      return this.hidratarEmpresa(row, include);
    },
    update: async ({ where, data, include }: AnyRecord) => {
      const idx = this.empresas.findIndex((e) => e.id === where.id);
      this.empresas[idx] = { ...this.empresas[idx], ...limparUndefined(data) };
      return this.hidratarEmpresa(this.empresas[idx], include);
    },
  };

  cliente = {
    findUnique: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.clientes, where, 'cliente')[0];
      return found ? this.hidratarCliente(found, include) : null;
    },
    findFirst: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.clientes, where, 'cliente')[0];
      return found ? this.hidratarCliente(found, include) : null;
    },
    findMany: async ({ where, orderBy, include }: AnyRecord = {}) => {
      const list = ordenarLista(this.filtrar(this.clientes, where, 'cliente'), orderBy);
      return list.map((c) => this.hidratarCliente(c, include));
    },
    create: async ({ data, include }: AnyRecord) => {
      const row = {
        id: this.seq.cliente++,
        sobrenome: '',
        observacoes: null,
        criadoEm: new Date(),
        ...limparUndefined(data),
      };
      this.clientes.push(row);
      return this.hidratarCliente(row, include);
    },
    update: async ({ where, data, include }: AnyRecord) => {
      const idx = this.clientes.findIndex((c) => c.id === where.id);
      this.clientes[idx] = { ...this.clientes[idx], ...limparUndefined(data) };
      return this.hidratarCliente(this.clientes[idx], include);
    },
    delete: async ({ where }: AnyRecord) => {
      const idx = this.clientes.findIndex((c) => c.id === where.id);
      const [removed] = this.clientes.splice(idx, 1);
      return removed;
    },
  };

  profissional = {
    findFirst: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.profissionais, where, 'profissional')[0];
      return found ? this.hidratarProfissional(found, include) : null;
    },
    findMany: async ({ where, orderBy, include }: AnyRecord = {}) => {
      const list = ordenarLista(this.filtrar(this.profissionais, where, 'profissional'), orderBy);
      return list.map((p) => this.hidratarProfissional(p, include));
    },
    create: async ({ data, include }: AnyRecord) => {
      const row = {
        id: this.seq.profissional++,
        especialidade: null,
        telefone: null,
        turno: TurnoProfissional.PRIMEIRO_TURNO,
        ativo: true,
        criadoEm: new Date(),
        ...limparUndefined(data),
      };
      this.profissionais.push(row);
      return this.hidratarProfissional(row, include);
    },
    update: async ({ where, data, include }: AnyRecord) => {
      const idx = this.profissionais.findIndex((p) => p.id === where.id);
      this.profissionais[idx] = { ...this.profissionais[idx], ...limparUndefined(data) };
      return this.hidratarProfissional(this.profissionais[idx], include);
    },
  };

  bloqueioProfissional = {
    findFirst: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.bloqueiosProfissionais, where, 'bloqueio')[0];
      return found ? this.hidratarBloqueio(found, include) : null;
    },
    findMany: async ({ where, orderBy, include }: AnyRecord = {}) => {
      const list = ordenarLista(
        this.filtrar(this.bloqueiosProfissionais, where, 'bloqueio'),
        orderBy,
      );
      return list.map((b) => this.hidratarBloqueio(b, include));
    },
    create: async ({ data, include }: AnyRecord) => {
      const row = {
        id: this.seq.bloqueio++,
        criadoEm: new Date(),
        ...limparUndefined(data),
      };
      this.bloqueiosProfissionais.push(row);
      return this.hidratarBloqueio(row, include);
    },
    delete: async ({ where }: AnyRecord) => {
      const idx = this.bloqueiosProfissionais.findIndex((b) => b.id === where.id);
      const [removed] = this.bloqueiosProfissionais.splice(idx, 1);
      return removed;
    },
  };

  servico = {
    findFirst: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.servicos, where, 'servico')[0];
      return found ? this.hidratarServico(found, include) : null;
    },
    findMany: async ({ where, orderBy, include }: AnyRecord = {}) => {
      const list = ordenarLista(this.filtrar(this.servicos, where, 'servico'), orderBy);
      return list.map((s) => this.hidratarServico(s, include));
    },
    create: async ({ data, include }: AnyRecord) => {
      const { historicoPrecos, ...resto } = data;
      const row = {
        id: this.seq.servico++,
        descricao: null,
        ativo: true,
        criadoEm: new Date(),
        ...limparUndefined(resto),
      };
      this.servicos.push(row);
      if (historicoPrecos?.create) {
        const items = Array.isArray(historicoPrecos.create)
          ? historicoPrecos.create
          : [historicoPrecos.create];
        for (const item of items) {
          this.historicoPrecosServicos.push({
            id: this.seq.historicoPreco++,
            servicoId: row.id,
            alteradoEm: new Date(),
            motivo: null,
            ...limparUndefined(item),
          });
        }
      }
      return this.hidratarServico(row, include);
    },
    update: async ({ where, data, include }: AnyRecord) => {
      const idx = this.servicos.findIndex((s) => s.id === where.id);
      this.servicos[idx] = { ...this.servicos[idx], ...limparUndefined(data) };
      return this.hidratarServico(this.servicos[idx], include);
    },
  };

  historicoPrecoServico = {
    findMany: async ({ where, orderBy }: AnyRecord = {}) => {
      return ordenarLista(
        this.filtrar(this.historicoPrecosServicos, where, 'historicoPreco'),
        orderBy,
      );
    },
    create: async ({ data }: AnyRecord) => {
      const row = {
        id: this.seq.historicoPreco++,
        motivo: null,
        alteradoEm: new Date(),
        ...limparUndefined(data),
      };
      this.historicoPrecosServicos.push(row);
      return row;
    },
  };

  agendamento = {
    count: async ({ where }: AnyRecord = {}) => {
      return this.filtrar(this.agendamentos, where, 'agendamento').length;
    },
    findFirst: async ({ where, include }: AnyRecord) => {
      const found = this.filtrar(this.agendamentos, where, 'agendamento')[0];
      return found ? this.hidratarAgendamento(found, include) : null;
    },
    findMany: async ({ where, orderBy, include, select }: AnyRecord = {}) => {
      const list = ordenarLista(this.filtrar(this.agendamentos, where, 'agendamento'), orderBy);
      return list.map((a) =>
        select ? this.selecionarCampos(a, select) : this.hidratarAgendamento(a, include),
      );
    },
    create: async ({ data, include }: AnyRecord) => {
      const { servicos, ...resto } = data;
      const row = {
        id: this.seq.agendamento++,
        status: StatusAgendamento.AGENDADO,
        observacoes: null,
        criadoEm: new Date(),
        atualizadoEm: new Date(),
        ...limparUndefined(resto),
      };
      this.agendamentos.push(row);
      if (servicos?.create) {
        for (const item of servicos.create) {
          this.agendamentoServicos.push({
            agendamentoId: row.id,
            servicoId: item.servicoId,
            precoCobrado: item.precoCobrado,
          });
        }
      }
      return this.hidratarAgendamento(row, include);
    },
    update: async ({ where, data, include }: AnyRecord) => {
      const idx = this.agendamentos.findIndex((a) => a.id === where.id);
      const { servicos, ...resto } = data;
      this.agendamentos[idx] = {
        ...this.agendamentos[idx],
        ...limparUndefined(resto),
        atualizadoEm: new Date(),
      };
      if (servicos?.create) {
        for (const item of servicos.create) {
          this.agendamentoServicos.push({
            agendamentoId: where.id,
            servicoId: item.servicoId,
            precoCobrado: item.precoCobrado,
          });
        }
      }
      return this.hidratarAgendamento(this.agendamentos[idx], include);
    },
  };

  agendamentoServico = {
    deleteMany: async ({ where }: AnyRecord) => {
      const antes = this.agendamentoServicos.length;
      this.agendamentoServicos = this.agendamentoServicos.filter(
        (item) => item.agendamentoId !== where.agendamentoId,
      );
      return { count: antes - this.agendamentoServicos.length };
    },
  };
}
