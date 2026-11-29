import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Clock,
  Edit3,
  Loader2,
  Phone,
  Plus,
  Power,
  Sun,
  Sunset,
  UserCheck,
  X,
} from 'lucide-react';
import { ImprevistoModal } from '../components/agenda/ImprevistoModal';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { useToast } from '../context/ToastContext';
import { ApiError, profissionaisApi } from '../lib/api';
import {
  formatarDataCurta,
  formatarDataHoraCurta,
  formatarMoeda,
  formatarNomeCliente,
  formatarRotuloTurno,
  formatarTelefone,
  obterPartesBrasil,
} from '../lib/formatters';
import type {
  PreInativacaoProfissionalResponse,
  Profissional,
  TurnoProfissional,
} from '../types/api';

export function ProfissionaisPage() {
  const { empresa } = useEmpresaAtiva();
  const { notify } = useToast();

  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [mostrarInativos, setMostrarInativos] = useState(true);
  const [filtroTurno, setFiltroTurno] = useState<'TODOS' | TurnoProfissional>('TODOS');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [edicao, setEdicao] = useState<Profissional | null>(null);
  const [nome, setNome] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [telefone, setTelefone] = useState('');
  const [turno, setTurno] = useState<TurnoProfissional>('PRIMEIRO_TURNO');
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Fluxo de inativação simples (0 agendamentos futuros) ou com realocação
  const [profToggle, setProfToggle] = useState<Profissional | null>(null);
  const [verificandoPreInativacaoId, setVerificandoPreInativacaoId] = useState<number | null>(
    null,
  );
  const [alterandoStatus, setAlterandoStatus] = useState(false);

  const [preInativacao, setPreInativacao] =
    useState<PreInativacaoProfissionalResponse | null>(null);
  const [substitutos, setSubstitutos] = useState<Record<number, number | ''>>({});
  const [erroRealocacao, setErroRealocacao] = useState<string | null>(null);
  const [realocando, setRealocando] = useState(false);

  const [imprevistoAberto, setImprevistoAberto] = useState(false);
  const [profImprevistoId, setProfImprevistoId] = useState<number | undefined>(undefined);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await profissionaisApi.listar(empresa.id, !mostrarInativos);
      setProfissionais(lista);
    } catch (err) {
      setErro(
        err instanceof ApiError ? err.message : 'Erro ao carregar profissionais da unidade.',
      );
    } finally {
      setCarregando(false);
    }
  }, [empresa.id, mostrarInativos]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const profissionaisFiltrados = useMemo(
    () =>
      profissionais.filter((p) => (filtroTurno === 'TODOS' ? true : p.turno === filtroTurno)),
    [profissionais, filtroTurno],
  );

  const abrirModal = (prof: Profissional | null = null) => {
    setEdicao(prof);
    setNome(prof?.nome ?? '');
    setEspecialidade(prof?.especialidade ?? '');
    setTelefone(prof?.telefone ?? '');
    setTurno(prof?.turno ?? 'PRIMEIRO_TURNO');
    setErroForm(null);
    setModalAberto(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErroForm(null);
    try {
      if (edicao) {
        await profissionaisApi.atualizar(empresa.id, edicao.id, {
          nome: nome.trim(),
          especialidade: especialidade.trim() || undefined,
          telefone: telefone.trim() || undefined,
          turno,
        });
        notify({ variant: 'success', title: 'Profissional atualizado' });
      } else {
        await profissionaisApi.criar(empresa.id, {
          nome: nome.trim(),
          especialidade: especialidade.trim() || undefined,
          telefone: telefone.trim() || undefined,
          turno,
        });
        notify({ variant: 'success', title: 'Barbeiro cadastrado na equipe' });
      }
      setModalAberto(false);
      await carregar();
    } catch (err) {
      setErroForm(err instanceof ApiError ? err.message : 'Erro ao salvar profissional.');
    } finally {
      setSalvando(false);
    }
  };

  const iniciarAlternanciaStatus = async (prof: Profissional) => {
    if (!prof.ativo) {
      setProfToggle(prof);
      return;
    }

    setVerificandoPreInativacaoId(prof.id);
    try {
      const pre = await profissionaisApi.obterPreInativacao(empresa.id, prof.id);
      if (pre.agendamentosFuturos.length === 0) {
        setProfToggle(prof);
      } else {
        const iniciais: Record<number, number | ''> = {};
        for (const ag of pre.agendamentosFuturos) {
          const primeiraOpcaoLivre = ag.opcoesProfissionais.find((op) => op.disponivel);
          iniciais[ag.id] = primeiraOpcaoLivre ? primeiraOpcaoLivre.profissionalId : '';
        }
        setSubstitutos(iniciais);
        setErroRealocacao(null);
        setPreInativacao(pre);
      }
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível verificar agendamentos futuros',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    } finally {
      setVerificandoPreInativacaoId(null);
    }
  };

  const confirmarToggleSimples = async () => {
    if (!profToggle) return;
    setAlterandoStatus(true);
    try {
      if (profToggle.ativo) {
        await profissionaisApi.inativar(empresa.id, profToggle.id);
        notify({
          variant: 'info',
          title: 'Profissional inativado',
          description: `${profToggle.nome} saiu da escala futura, mantendo o histórico de atendimentos.`,
        });
      } else {
        await profissionaisApi.atualizar(empresa.id, profToggle.id, { ativo: true });
        notify({
          variant: 'success',
          title: 'Profissional reativado',
          description: `${profToggle.nome} voltou a aceitar agendamentos.`,
        });
      }
      setProfToggle(null);
      await carregar();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível alterar o status',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
      setProfToggle(null);
    } finally {
      setAlterandoStatus(false);
    }
  };

  // Profissionais elegíveis para todos os agendamentos futuros do barbeiro sendo inativado
  const substitutosGlobaisCompativeis = useMemo(() => {
    if (!preInativacao || preInativacao.agendamentosFuturos.length <= 1) return [];
    const primeiro = preInativacao.agendamentosFuturos[0];
    return primeiro.opcoesProfissionais.filter((op) =>
      preInativacao.agendamentosFuturos.every((ag) =>
        ag.opcoesProfissionais.some(
          (cand) => cand.profissionalId === op.profissionalId && cand.disponivel,
        ),
      ),
    );
  }, [preInativacao]);

  const todosAgendamentosTemSubstituto = useMemo(() => {
    if (!preInativacao) return false;
    return preInativacao.agendamentosFuturos.every(
      (ag) => typeof substitutos[ag.id] === 'number',
    );
  }, [preInativacao, substitutos]);

  const confirmarInativacaoComRealocacao = async (e: FormEvent) => {
    e.preventDefault();
    if (!preInativacao || !todosAgendamentosTemSubstituto) return;

    setRealocando(true);
    setErroRealocacao(null);
    try {
      const payload = preInativacao.agendamentosFuturos.map((ag) => ({
        agendamentoId: ag.id,
        novoProfissionalId: Number(substitutos[ag.id]),
      }));

      const res = await profissionaisApi.inativarComRealocacao(
        empresa.id,
        preInativacao.profissionalId,
        payload,
      );

      notify({
        variant: 'success',
        title: 'Profissional inativado com realocação',
        description: `${preInativacao.nome} foi inativado e ${res.totalRealocados} agendamento(s) foram transferidos com sucesso.`,
      });
      setPreInativacao(null);
      await carregar();
    } catch (err) {
      setErroRealocacao(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível realocar os agendamentos e inativar o profissional.',
      );
    } finally {
      setRealocando(false);
    }
  };

  const totalT1 = profissionais.filter((p) => p.ativo && p.turno === 'PRIMEIRO_TURNO').length;
  const totalT2 = profissionais.filter((p) => p.ativo && p.turno === 'SEGUNDO_TURNO').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-4xl uppercase text-[#211C0D] leading-none">
            Profissionais &amp; Turnos
          </h1>
          <p className="mt-1.5 text-sm text-[#605C4E]">
            Gerencie os barbeiros da unidade, divisão entre 1º e 2º turnos e bloqueios por
            imprevisto. Ao inativar, atendimentos futuros podem ser realocados para outros barbeiros.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!empresa.ativa}
            onClick={() => {
              setProfImprevistoId(undefined);
              setImprevistoAberto(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#C8C0A2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#211C0D] hover:border-[#F1B014] hover:bg-[#FEF6DC] disabled:opacity-50"
          >
            <AlertTriangle className="h-4 w-4 text-[#B47D00]" />
            Registrar Imprevisto
          </button>

          <button
            type="button"
            disabled={!empresa.ativa}
            onClick={() => abrirModal(null)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#211C0D] px-4 py-2.5 text-sm font-semibold text-[#F8F5E3] hover:bg-[#332C15] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-[#F1B014]" />
            Cadastrar Barbeiro
          </button>
        </div>
      </div>

      {erro ? <ApiErrorBanner message={erro} onRetry={carregar} retrying={carregando} /> : null}

      <div className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6BC] bg-[#FAF8EC] px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] p-0.5">
            {[
              { id: 'TODOS' as const, label: `Todos (${profissionais.filter((p) => p.ativo).length})` },
              { id: 'PRIMEIRO_TURNO' as const, label: `1º Turno 08h–14h (${totalT1})` },
              { id: 'SEGUNDO_TURNO' as const, label: `2º Turno 14h–20h (${totalT2})` },
            ].map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => setFiltroTurno(op.id)}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  filtroTurno === op.id
                    ? 'bg-[#211C0D] text-[#F1B014]'
                    : 'text-[#605C4E] hover:text-[#211C0D]'
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#211C0D]">
          <input
            type="checkbox"
            checked={mostrarInativos}
            onChange={(e) => setMostrarInativos(e.target.checked)}
            className="h-4 w-4 rounded accent-[#211C0D]"
          />
          Exibir profissionais inativos
        </label>
      </div>

      {carregando ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl border border-[#DDD6BC] bg-white" />
          ))}
        </div>
      ) : profissionaisFiltrados.length === 0 ? (
        <div className="atelier-card rounded-xl border border-dashed border-[#C8C0A2] bg-white p-12 text-center">
          <UserCheck className="mx-auto h-9 w-9 text-[#605C4E]" />
          <p className="mt-2 text-sm font-medium text-[#211C0D]">
            Nenhum profissional encontrado neste filtro.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {profissionaisFiltrados.map((prof) => {
            const proximoBloqueio = prof.bloqueios?.[0];
            const checandoEste = verificandoPreInativacaoId === prof.id;
            return (
              <div
                key={prof.id}
                className={`atelier-card flex flex-col justify-between rounded-2xl border p-5 transition ${
                  prof.ativo
                    ? 'border-[#D4CCB0] border-t-[3px] border-t-[#F1B014] bg-white'
                    : 'border-[#DDD6BC] bg-[#F8F5E3] opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] text-sm font-bold ${
                          prof.ativo
                            ? 'border-[#F1B014] bg-[#211C0D] text-[#F8F5E3]'
                            : 'border-[#C8C0A2] bg-[#DFD7BF] text-[#605C4E]'
                        }`}
                      >
                        {prof.nome
                          .split(' ')
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()}
                      </div>
                      <div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8A5E00]">
                          {prof.turno === 'PRIMEIRO_TURNO' ? (
                            <Sun className="h-3 w-3" />
                          ) : (
                            <Sunset className="h-3 w-3" />
                          )}
                          {formatarRotuloTurno(prof.turno)}
                        </span>
                        <h2 className="text-base font-bold text-[#211C0D]">{prof.nome}</h2>
                        <p className="text-xs text-[#605C4E]">
                          {prof.especialidade || 'Barbeiro geral'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        prof.ativo
                          ? 'border-[#B6DAC6] bg-[#ECF5F0] text-[#16462B]'
                          : 'border-[#DDD6CC] bg-[#ECE6CE] text-[#605C4E]'
                      }`}
                    >
                      {prof.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1 text-xs text-[#605C4E]">
                    <p className="tabular-nums-mono flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[#B47D00]" />
                      {formatarTelefone(prof.telefone)}
                    </p>
                    <p className="tabular-nums-mono text-[#605C4E]">
                      {prof._count?.agendamentos ?? 0} atendimento(s) no histórico
                    </p>
                  </div>

                  {proximoBloqueio ? (
                    <div className="mt-3 rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1.5 text-[11px] text-[#7F2222]">
                      <p className="flex items-center gap-1 font-semibold">
                        <Clock className="h-3 w-3 shrink-0" />
                        Imprevisto futuro: {formatarDataHoraCurta(proximoBloqueio.inicio)}
                      </p>
                      <p className="truncate">{proximoBloqueio.motivo}</p>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-1.5 border-t border-[#ECE6CE] pt-3">
                  {prof.ativo ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProfImprevistoId(prof.id);
                        setImprevistoAberto(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1.5 text-xs font-semibold text-[#9B2C2C] hover:bg-[#FADFD9]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Imprevisto
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => abrirModal(prof)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#C8C0A2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3E3929] hover:bg-[#F4F0DC]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={checandoEste}
                    onClick={() => void iniciarAlternanciaStatus(prof)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#C8C0A2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3E3929] hover:bg-[#F4F0DC] disabled:opacity-60"
                  >
                    {checandoEste ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Power className="h-3.5 w-3.5" />
                    )}
                    {prof.ativo ? 'Inativar' : 'Reativar'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Criar / Editar Profissional */}
      {modalAberto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-[#C8C0A2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE3D8] px-5 py-4">
              <h2 className="text-base font-semibold text-[#211C0D]">
                {edicao ? 'Editar Barbeiro' : 'Cadastrar Novo Barbeiro'}
              </h2>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="rounded p-1 text-[#605C4E] hover:bg-[#F4F0DC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {erroForm ? (
                <div className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#7F2222]">
                  {erroForm}
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Nome do barbeiro *
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Marcos Vinícius"
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Turno de atendimento *
                </label>
                <select
                  value={turno}
                  onChange={(e) => setTurno(e.target.value as TurnoProfissional)}
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                >
                  <option value="PRIMEIRO_TURNO">1º Turno (08:00 às 14:00)</option>
                  <option value="SEGUNDO_TURNO">2º Turno (14:00 às 20:00)</option>
                  <option value="INTEGRAL">Integral (08:00 às 20:00)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Especialidade (opcional)
                </label>
                <input
                  type="text"
                  value={especialidade}
                  onChange={(e) => setEspecialidade(e.target.value)}
                  placeholder="Ex: Tesoura, Degradê & Barba"
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Telefone (opcional)
                </label>
                <input
                  type="tel"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(31) 99999-8888"
                  className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-lg border border-[#C8C0A2] bg-white px-4 py-2 text-sm font-medium text-[#3E3929]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-lg bg-[#211C0D] px-4 py-2 text-sm font-semibold text-[#F8F5E3] hover:bg-[#332C15] disabled:opacity-60"
                >
                  {salvando ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal de Inativação com Realocação de Agendamentos Futuros */}
      {preInativacao ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/65 p-4 backdrop-blur-[2px]"
          onClick={() => !realocando && setPreInativacao(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#C8C0A2] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#383018] bg-[#211C0D] px-5 py-4 text-[#F8F5E3]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F1B014]/50 bg-[#2C240E] text-[#F1B014]">
                  <ArrowRightLeft className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#F8F5E3]">
                    Realocar Agendamentos ao Inativar · {preInativacao.nome}
                  </h2>
                  <p className="text-xs text-[#C5BEA6]">
                    {preInativacao.agendamentosFuturos.length} atendimento(s) futuro(s) em aberto
                    precisam de outro barbeiro
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={realocando}
                onClick={() => setPreInativacao(null)}
                className="rounded-md p-1.5 text-[#C5BEA6] hover:bg-[#322B14] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={confirmarInativacaoComRealocacao}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {erroRealocacao ? (
                  <div className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3.5 py-2.5 text-xs font-medium text-[#7F2222]">
                    {erroRealocacao}
                  </div>
                ) : null}

                {substitutosGlobaisCompativeis.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6C775] bg-[#FEF6DC] px-4 py-3 text-xs">
                    <span className="font-semibold text-[#6E4A00]">
                      Atalho: transferir todos para o mesmo barbeiro disponível
                    </span>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const chosen = Number(e.target.value);
                        if (!chosen) return;
                        const novoMapa: Record<number, number> = {};
                        for (const ag of preInativacao.agendamentosFuturos) {
                          novoMapa[ag.id] = chosen;
                        }
                        setSubstitutos(novoMapa);
                      }}
                      className="rounded-lg border border-[#D4CCB0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#211C0D] outline-none"
                    >
                      <option value="">Escolher barbeiro único...</option>
                      {substitutosGlobaisCompativeis.map((op) => (
                        <option key={op.profissionalId} value={op.profissionalId}>
                          {op.nome} ({formatarRotuloTurno(op.turno)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="space-y-3">
                  {preInativacao.agendamentosFuturos.map((ag) => {
                    const pIni = obterPartesBrasil(ag.inicio);
                    const pFim = obterPartesBrasil(ag.fim);
                    const disponiveis = ag.opcoesProfissionais.filter((op) => op.disponivel);
                    const semSubstitutoLivre = disponiveis.length === 0;

                    return (
                      <div
                        key={ag.id}
                        className={`rounded-xl border p-4 ${
                          semSubstitutoLivre
                            ? 'border-[#EAB8B0] bg-[#FFF9F8]'
                            : 'border-[#DDD6BC] bg-[#FAF8EC]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="tabular-nums-mono text-xs font-bold text-[#8A5E00]">
                              {formatarDataCurta(ag.inicio)} · {pIni.horaStr}–{pFim.horaStr}
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-[#211C0D]">
                              {formatarNomeCliente(ag.cliente)}{' '}
                              <span className="tabular-nums-mono text-xs font-normal text-[#605C4E]">
                                ({formatarTelefone(ag.cliente.telefone)})
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-[#605C4E]">
                              {ag.servicos.map((s) => s.servico.nome).join(' + ')} ·{' '}
                              <span className="tabular-nums-mono font-semibold text-[#211C0D]">
                                {formatarMoeda(ag.valorTotal)}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="mt-3">
                          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#605C4E]">
                            Novo barbeiro para este atendimento *
                          </label>
                          {semSubstitutoLivre ? (
                            <p className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#9B2C2C]">
                              Nenhum outro barbeiro ativo está disponível neste horário e turno.
                              Reagende ou cancele este atendimento na recepção antes de inativar.
                            </p>
                          ) : (
                            <select
                              required
                              value={substitutos[ag.id] ?? ''}
                              onChange={(e) =>
                                setSubstitutos((prev) => ({
                                  ...prev,
                                  [ag.id]: e.target.value ? Number(e.target.value) : '',
                                }))
                              }
                              className="w-full rounded-lg border border-[#C8C0A2] bg-white px-3 py-2 text-xs font-semibold text-[#211C0D] outline-none focus:border-[#B47D00]"
                            >
                              <option value="">Selecione o barbeiro substituto...</option>
                              {ag.opcoesProfissionais.map((op) => (
                                <option
                                  key={op.profissionalId}
                                  value={op.profissionalId}
                                  disabled={!op.disponivel}
                                >
                                  {op.nome} · {formatarRotuloTurno(op.turno)}
                                  {op.disponivel
                                    ? ' — Disponível'
                                    : ` — Indisponível (${op.motivoIndisponivel})`}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE3D8] bg-[#FAF8EC] px-5 py-3.5">
                <p className="text-xs text-[#605C4E]">
                  O histórico passado permanece vinculado a <strong>{preInativacao.nome}</strong>.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={realocando}
                    onClick={() => setPreInativacao(null)}
                    className="rounded-lg border border-[#C8C0A2] bg-white px-4 py-2 text-xs font-semibold text-[#3E3929]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={realocando || !todosAgendamentosTemSubstituto}
                    className="rounded-lg bg-[#211C0D] px-4 py-2 text-xs font-bold text-[#F1B014] hover:bg-[#332C15] disabled:opacity-50"
                  >
                    {realocando
                      ? 'Realocando e inativando...'
                      : 'Realocar agendamentos e inativar'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ImprevistoModal
        open={imprevistoAberto}
        onClose={() => setImprevistoAberto(false)}
        empresa={empresa}
        profissionais={profissionais}
        profissionalInicialId={profImprevistoId}
        onUpdated={() => {
          void carregar();
        }}
      />

      <ConfirmModal
        open={Boolean(profToggle)}
        title={profToggle?.ativo ? 'Inativar profissional' : 'Reativar profissional'}
        tone={profToggle?.ativo ? 'warning' : 'primary'}
        confirmLabel={profToggle?.ativo ? 'Inativar' : 'Reativar'}
        loading={alterandoStatus}
        description={
          profToggle?.ativo ? (
            <>
              Deseja inativar <strong>{profToggle.nome}</strong>? Não há agendamentos futuros em
              aberto e todo o histórico passado será mantido.
            </>
          ) : (
            <>
              Reativar <strong>{profToggle?.nome}</strong> na escala desta barbearia?
            </>
          )
        }
        onConfirm={confirmarToggleSimples}
        onCancel={() => setProfToggle(null)}
      />
    </div>
  );
}
