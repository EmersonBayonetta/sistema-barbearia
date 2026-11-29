import type {
  Agendamento,
  BloqueioProfissional,
  Cliente,
  ClienteDetalhado,
  DashboardResponse,
  DisponibilidadeResponse,
  Empresa,
  HistoricoPrecoServico,
  PreInativacaoProfissionalResponse,
  Profissional,
  Servico,
  StatusAgendamento,
  TurnoProfissional,
} from '../types/api';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:3000';
const REQUEST_TIMEOUT_MS = 12_000;
const ADMIN_PIN_STORAGE_KEY = 'corte_prumo_admin_pin';

type ApiHealthListener = (online: boolean) => void;
const healthListeners = new Set<ApiHealthListener>();

export function subscribeApiHealth(listener: ApiHealthListener) {
  healthListeners.add(listener);
  return () => {
    healthListeners.delete(listener);
  };
}

function notifyApiHealth(online: boolean) {
  healthListeners.forEach((listener) => listener(online));
}

export class ApiError extends Error {
  statusCode: number;
  isNetworkError: boolean;
  isTimeout: boolean;

  constructor(
    message: string,
    opts: { statusCode?: number; isNetworkError?: boolean; isTimeout?: boolean } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = opts.statusCode ?? 0;
    this.isNetworkError = opts.isNetworkError ?? false;
    this.isTimeout = opts.isTimeout ?? false;
  }
}

export function obterAdminPinArmazenado(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function salvarAdminPinArmazenado(pin: string | null) {
  try {
    if (pin) {
      sessionStorage.setItem(ADMIN_PIN_STORAGE_KEY, pin);
    } else {
      sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
    }
  } catch {
    // ignora erro de armazenamento em modo restrito
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    empresaId?: number;
    adminPin?: string | null;
    incluirAdminPinSessao?: boolean;
  } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.empresaId !== undefined) {
    headers['x-empresa-id'] = String(options.empresaId);
  }

  const pinParaEnviar =
    options.adminPin !== undefined
      ? options.adminPin
      : options.incluirAdminPinSessao
        ? obterAdminPinArmazenado()
        : null;

  if (pinParaEnviar) {
    headers['x-admin-pin'] = pinParaEnviar;
  }

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    notifyApiHealth(response.status !== 503);

    const texto = await response.text();
    let payload: any = null;
    try {
      payload = texto ? JSON.parse(texto) : null;
    } catch {
      payload = texto;
    }

    if (!response.ok) {
      const mensagem =
        typeof payload === 'object' && payload !== null && 'message' in payload
          ? Array.isArray(payload.message)
            ? payload.message.join('; ')
            : String(payload.message)
          : 'Não foi possível concluir esta operação no momento. Tente novamente em instantes.';

      throw new ApiError(mensagem, { statusCode: response.status });
    }

    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    notifyApiHealth(false);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'O sistema demorou mais que o esperado para responder. Tente novamente.',
        { isTimeout: true },
      );
    }
    throw new ApiError(
      'Sem conexão com o servidor no momento. Verifique sua internet ou tente novamente em instantes.',
      { isNetworkError: true },
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export const healthApi = {
  verificar: () => request<{ status: string; timestamp: string }>('/health'),
};

export const adminApi = {
  verificarPin: (pin: string) =>
    request<{ valido: boolean; mensagem: string }>('/admin/verificar-pin', {
      method: 'POST',
      body: { pin },
    }),
};

export interface CreateEmpresaPayload {
  nome: string;
  apelidoUnidade?: string;
  cnpj: string;
  telefone?: string;
  endereco?: string;
  horarioAbertura?: string;
  horarioFechamento?: string;
  intervaloMinutos?: number;
  diasFuncionamento?: string;
  matrizId?: number;
}

export interface UpdateEmpresaPayload extends Partial<Omit<CreateEmpresaPayload, 'matrizId'>> {
  ativa?: boolean;
  matrizId?: number | null;
}

export const empresasApi = {
  listar: (apenasAtivas = false) =>
    request<Empresa[]>(`/empresas${apenasAtivas ? '?apenasAtivas=true' : ''}`),
  buscarPorId: (id: number) => request<Empresa>(`/empresas/${id}`),
  criar: (body: CreateEmpresaPayload) =>
    request<Empresa>('/empresas', { method: 'POST', body, incluirAdminPinSessao: true }),
  atualizar: (id: number, body: UpdateEmpresaPayload) =>
    request<Empresa>(`/empresas/${id}`, { method: 'PATCH', body, incluirAdminPinSessao: true }),
  desativar: (id: number) =>
    request<Empresa>(`/empresas/${id}`, { method: 'DELETE', incluirAdminPinSessao: true }),
};

export const clientesApi = {
  listar: (empresaId: number, busca?: string) => {
    const query = busca?.trim() ? `?busca=${encodeURIComponent(busca.trim())}` : '';
    return request<Cliente[]>(`/clientes${query}`, { empresaId });
  },
  buscarPorId: (empresaId: number, id: number) =>
    request<ClienteDetalhado>(`/clientes/${id}`, { empresaId }),
  criar: (
    empresaId: number,
    body: { nome: string; sobrenome: string; telefone: string; observacoes?: string },
  ) => request<Cliente>('/clientes', { method: 'POST', empresaId, body }),
  atualizar: (
    empresaId: number,
    id: number,
    body: { nome?: string; sobrenome?: string; telefone?: string; observacoes?: string },
  ) => request<Cliente>(`/clientes/${id}`, { method: 'PATCH', empresaId, body }),
  excluir: (empresaId: number, id: number) =>
    request<void>(`/clientes/${id}`, { method: 'DELETE', empresaId }),
};

export const profissionaisApi = {
  listar: (empresaId: number, apenasAtivos = false) =>
    request<Profissional[]>(
      `/profissionais${apenasAtivos ? '?apenasAtivos=true' : ''}`,
      { empresaId },
    ),
  criar: (
    empresaId: number,
    body: {
      nome: string;
      especialidade?: string;
      telefone?: string;
      turno?: TurnoProfissional;
    },
  ) =>
    request<Profissional>('/profissionais', {
      method: 'POST',
      empresaId,
      body,
      incluirAdminPinSessao: true,
    }),
  atualizar: (
    empresaId: number,
    id: number,
    body: {
      nome?: string;
      especialidade?: string;
      telefone?: string;
      turno?: TurnoProfissional;
      ativo?: boolean;
    },
  ) =>
    request<Profissional>(`/profissionais/${id}`, {
      method: 'PATCH',
      empresaId,
      body,
      incluirAdminPinSessao: true,
    }),
  inativar: (empresaId: number, id: number) =>
    request<Profissional>(`/profissionais/${id}`, {
      method: 'DELETE',
      empresaId,
      incluirAdminPinSessao: true,
    }),
  obterPreInativacao: (empresaId: number, id: number) =>
    request<PreInativacaoProfissionalResponse>(`/profissionais/${id}/pre-inativacao`, {
      empresaId,
      incluirAdminPinSessao: true,
    }),
  inativarComRealocacao: (
    empresaId: number,
    id: number,
    realocacoes: Array<{ agendamentoId: number; novoProfissionalId: number }>,
  ) =>
    request<{ profissional: Profissional; totalRealocados: number }>(
      `/profissionais/${id}/inativar`,
      {
        method: 'POST',
        empresaId,
        body: { realocacoes },
        incluirAdminPinSessao: true,
      },
    ),
  listarImprevistos: (empresaId: number, params?: { data?: string; profissionalId?: number }) => {
    const qs = new URLSearchParams();
    if (params?.data) qs.set('data', params.data);
    if (params?.profissionalId) qs.set('profissionalId', String(params.profissionalId));
    const sufixo = qs.toString() ? `?${qs.toString()}` : '';
    return request<BloqueioProfissional[]>(`/profissionais/imprevistos${sufixo}`, { empresaId });
  },
  registrarImprevisto: (
    empresaId: number,
    profissionalId: number,
    body: { inicio: string; fim: string; motivo: string },
  ) =>
    request<{ bloqueio: BloqueioProfissional; agendamentosEmConflito: Agendamento[] }>(
      `/profissionais/${profissionalId}/imprevistos`,
      {
        method: 'POST',
        empresaId,
        body,
      },
    ),
  removerImprevisto: (empresaId: number, bloqueioId: number) =>
    request<{ removido: boolean; id: number }>(`/profissionais/imprevistos/${bloqueioId}`, {
      method: 'DELETE',
      empresaId,
    }),
};

export const servicosApi = {
  listar: (empresaId: number, apenasAtivos = false) =>
    request<Servico[]>(`/servicos${apenasAtivos ? '?apenasAtivos=true' : ''}`, { empresaId }),
  listarHistoricoPrecos: (empresaId: number, id: number) =>
    request<HistoricoPrecoServico[]>(`/servicos/${id}/historico-precos`, { empresaId }),
  criar: (
    empresaId: number,
    body: { nome: string; descricao?: string; preco: number; duracaoMinutos: number },
  ) =>
    request<Servico>('/servicos', {
      method: 'POST',
      empresaId,
      body,
      incluirAdminPinSessao: true,
    }),
  atualizar: (
    empresaId: number,
    id: number,
    body: {
      nome?: string;
      descricao?: string;
      preco?: number;
      duracaoMinutos?: number;
      ativo?: boolean;
      motivoAlteracaoPreco?: string;
    },
  ) =>
    request<Servico>(`/servicos/${id}`, {
      method: 'PATCH',
      empresaId,
      body,
      incluirAdminPinSessao: true,
    }),
  inativar: (empresaId: number, id: number) =>
    request<Servico>(`/servicos/${id}`, {
      method: 'DELETE',
      empresaId,
      incluirAdminPinSessao: true,
    }),
};

export const agendamentosApi = {
  dashboard: (empresaId: number, data?: string) =>
    request<DashboardResponse>(
      `/agendamentos/dashboard${data ? `?data=${encodeURIComponent(data)}` : ''}`,
      { empresaId },
    ),
  disponibilidade: (
    empresaId: number,
    params: {
      data: string;
      servicoIds?: number[];
      duracaoMinutos?: number;
      profissionalId?: number;
      ignorarAgendamentoId?: number;
    },
  ) => {
    const qs = new URLSearchParams({ data: params.data });
    if (params.servicoIds && params.servicoIds.length > 0) {
      qs.set('servicoIds', params.servicoIds.join(','));
    }
    if (params.duracaoMinutos) {
      qs.set('duracaoMinutos', String(params.duracaoMinutos));
    }
    if (params.profissionalId) {
      qs.set('profissionalId', String(params.profissionalId));
    }
    if (params.ignorarAgendamentoId) {
      qs.set('ignorarAgendamentoId', String(params.ignorarAgendamentoId));
    }
    return request<DisponibilidadeResponse>(`/agendamentos/disponibilidade?${qs.toString()}`, {
      empresaId,
    });
  },
  listar: (
    empresaId: number,
    filtros: {
      data?: string;
      dataInicio?: string;
      dataFim?: string;
      status?: StatusAgendamento;
      apenasPendentes?: boolean;
      profissionalId?: number;
      clienteId?: number;
      busca?: string;
    } = {},
  ) => {
    const qs = new URLSearchParams();
    if (filtros.data) qs.set('data', filtros.data);
    if (filtros.dataInicio) qs.set('dataInicio', filtros.dataInicio);
    if (filtros.dataFim) qs.set('dataFim', filtros.dataFim);
    if (filtros.status) qs.set('status', filtros.status);
    if (filtros.apenasPendentes) qs.set('apenasPendentes', 'true');
    if (filtros.profissionalId) qs.set('profissionalId', String(filtros.profissionalId));
    if (filtros.clienteId) qs.set('clienteId', String(filtros.clienteId));
    if (filtros.busca?.trim()) qs.set('busca', filtros.busca.trim());
    const sufixo = qs.toString() ? `?${qs.toString()}` : '';
    return request<Agendamento[]>(`/agendamentos${sufixo}`, { empresaId });
  },
  criar: (
    empresaId: number,
    body: {
      clienteId: number;
      profissionalId: number;
      servicoIds: number[];
      inicio: string;
      observacoes?: string;
    },
  ) => request<Agendamento>('/agendamentos', { method: 'POST', empresaId, body }),
  atualizar: (
    empresaId: number,
    id: number,
    body: {
      clienteId?: number;
      profissionalId?: number;
      servicoIds?: number[];
      inicio?: string;
      observacoes?: string;
    },
  ) => request<Agendamento>(`/agendamentos/${id}`, { method: 'PATCH', empresaId, body }),
  atualizarStatus: (
    empresaId: number,
    id: number,
    body: { status: StatusAgendamento; observacoes?: string },
  ) =>
    request<Agendamento>(`/agendamentos/${id}/status`, {
      method: 'PATCH',
      empresaId,
      body,
    }),
  reabrir: (empresaId: number, id: number, observacoes?: string) =>
    request<Agendamento>(`/agendamentos/${id}/reabrir`, {
      method: 'PATCH',
      empresaId,
      body: { observacoes },
      incluirAdminPinSessao: true,
    }),
};
