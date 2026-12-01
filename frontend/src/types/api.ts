export type StatusAgendamento = 'AGENDADO' | 'CONCLUIDO' | 'CANCELADO' | 'FALTOU';
export type TurnoProfissional = 'PRIMEIRO_TURNO' | 'SEGUNDO_TURNO' | 'INTEGRAL';

export interface EmpresaResumo {
  id: number;
  nome: string;
  apelidoUnidade: string | null;
  ativa?: boolean;
}

export interface Empresa {
  id: number;
  nome: string;
  apelidoUnidade: string | null;
  cnpj: string;
  telefone: string | null;
  endereco: string | null;
  horarioAbertura: string;
  horarioFechamento: string;
  intervaloMinutos: number;
  diasFuncionamento: string;
  ativa: boolean;
  criadoEm: string;
  matrizId: number | null;
  matriz?: EmpresaResumo | null;
  filiais?: EmpresaResumo[];
  _count?: {
    profissionais: number;
    servicos: number;
    clientes: number;
    filiais: number;
  };
}

export interface Cliente {
  id: number;
  nome: string;
  sobrenome: string;
  telefone: string;
  observacoes: string | null;
  criadoEm: string;
  empresaId: number;
  _count?: { agendamentos: number };
  agendamentos?: Array<{
    id: number;
    inicio: string;
    status: StatusAgendamento;
  }>;
}

export interface ClienteDetalhado extends Omit<Cliente, 'agendamentos'> {
  agendamentos: Array<{
    id: number;
    inicio: string;
    fim: string;
    status: StatusAgendamento;
    observacoes: string | null;
    valorTotal: number;
    profissional: { id: number; nome: string; ativo: boolean };
    servicos: Array<{
      servicoId: number;
      precoCobrado: number;
      servico: { id: number; nome: string; duracaoMinutos: number };
    }>;
  }>;
}

export interface BloqueioProfissional {
  id: number;
  inicio: string;
  fim: string;
  motivo: string;
  criadoEm?: string;
  empresaId?: number;
  profissionalId: number;
  profissional?: {
    id: number;
    nome: string;
    turno: TurnoProfissional;
    ativo: boolean;
  };
}

export interface Profissional {
  id: number;
  nome: string;
  especialidade: string | null;
  telefone: string | null;
  turno: TurnoProfissional;
  ativo: boolean;
  criadoEm: string;
  empresaId: number;
  bloqueios?: BloqueioProfissional[];
  _count?: { agendamentos: number };
}

export interface HistoricoPrecoServico {
  id: number;
  precoAnterior: number | null;
  precoNovo: number;
  motivo: string | null;
  alteradoEm: string;
}

export interface Servico {
  id: number;
  nome: string;
  descricao: string | null;
  preco: number;
  duracaoMinutos: number;
  ativo: boolean;
  criadoEm: string;
  empresaId: number;
  historicoPrecos?: HistoricoPrecoServico[];
  _count?: { agendamentos: number };
}

export interface AgendamentoServicoItem {
  servicoId: number;
  precoCobrado: number;
  servico: {
    id: number;
    nome: string;
    duracaoMinutos: number;
    preco: number;
    ativo: boolean;
  };
}

export interface Agendamento {
  id: number;
  inicio: string;
  fim: string;
  status: StatusAgendamento;
  observacoes: string | null;
  criadoEm: string;
  atualizadoEm: string;
  empresaId: number;
  clienteId: number;
  profissionalId: number;
  cliente: {
    id: number;
    nome: string;
    sobrenome: string;
    telefone: string;
    observacoes: string | null;
  };
  profissional: {
    id: number;
    nome: string;
    especialidade: string | null;
    turno?: TurnoProfissional;
    ativo: boolean;
  };
  servicos: AgendamentoServicoItem[];
  valorTotal: number;
  duracaoTotalMinutos: number;
  atrasado: boolean;
  emAndamento: boolean;
}

export interface DashboardResponse {
  dataReferencia: string;
  empresa: Empresa;
  profissionaisAtivos: Profissional[];
  bloqueiosDia?: BloqueioProfissional[];
  atrasados: Agendamento[];
  naoFinalizados: Agendamento[];
  agendamentosDia: Agendamento[];
  resumo: {
    atrasadosTotal: number;
    naoFinalizadosTotal: number;
    pendentesDia: number;
    concluidosDia: number;
    faltasDia: number;
    canceladosDia: number;
    faturamentoPrevistoDia: number;
    faturamentoConcluidoDia: number;
  };
}

export interface DisponibilidadeResponse {
  data: string;
  fechado: boolean;
  mensagem?: string;
  horarioAbertura?: string;
  horarioFechamento?: string;
  intervaloMinutos?: number;
  duracaoTotalMinutos: number;
  profissionais: Array<{
    profissionalId: number;
    nome: string;
    especialidade: string | null;
    turno: TurnoProfissional;
    turnoInicio: string;
    turnoFim: string;
    bloqueios: Array<{
      id: number;
      inicio: string;
      fim: string;
      motivo: string;
    }>;
    horariosLivres: Array<{
      horario: string;
      inicioIso: string;
      fimIso: string;
    }>;
  }>;
}

export interface OpcaoSubstitutoProfissional {
  profissionalId: number;
  nome: string;
  especialidade: string | null;
  turno: TurnoProfissional;
  disponivel: boolean;
  motivoIndisponivel?: string;
}

export interface AgendamentoParaRealocacao {
  id: number;
  inicio: string;
  fim: string;
  valorTotal: number;
  cliente: {
    id: number;
    nome: string;
    sobrenome: string;
    telefone: string;
  };
  servicos: Array<{
    servicoId: number;
    precoCobrado: number;
    servico: { id: number; nome: string; duracaoMinutos: number };
  }>;
  opcoesProfissionais: OpcaoSubstitutoProfissional[];
}

export interface PreInativacaoProfissionalResponse {
  profissionalId: number;
  nome: string;
  turno: TurnoProfissional;
  agendamentosFuturos: AgendamentoParaRealocacao[];
}
