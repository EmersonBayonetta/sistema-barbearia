import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Clock,
  Edit3,
  History,
  Info,
  Plus,
  Power,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { useToast } from '../context/ToastContext';
import { ApiError, servicosApi } from '../lib/api';
import { formatarDataHoraCurta, formatarMoeda } from '../lib/formatters';
import type { Servico } from '../types/api';

export function ServicosPage() {
  const { empresa } = useEmpresaAtiva();
  const { notify } = useToast();

  const [servicos, setServicos] = useState<Servico[]>([]);
  const [mostrarInativos, setMostrarInativos] = useState(true);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [edicao, setEdicao] = useState<Servico | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');
  const [duracaoMinutos, setDuracaoMinutos] = useState('60');
  const [motivoAlteracaoPreco, setMotivoAlteracaoPreco] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const [servicoHistorico, setServicoHistorico] = useState<Servico | null>(null);

  const [srvToggle, setSrvToggle] = useState<Servico | null>(null);
  const [alterando, setAlterando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await servicosApi.listar(empresa.id, !mostrarInativos);
      setServicos(lista);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Erro ao carregar serviços.');
    } finally {
      setCarregando(false);
    }
  }, [empresa.id, mostrarInativos]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const abrirModal = (srv: Servico | null = null) => {
    setEdicao(srv);
    setNome(srv?.nome ?? '');
    setDescricao(srv?.descricao ?? '');
    setPreco(srv ? String(srv.preco) : '');
    setDuracaoMinutos(srv ? String(srv.duracaoMinutos) : '60');
    setMotivoAlteracaoPreco('');
    setErroForm(null);
    setModalAberto(true);
  };

  const precoNumDigitado = Number(preco.replace(',', '.'));
  const precoFoiAlterado =
    Boolean(edicao) &&
    Number.isFinite(precoNumDigitado) &&
    precoNumDigitado > 0 &&
    precoNumDigitado !== edicao!.preco;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErroForm(null);
    try {
      const payloadBase = {
        nome: nome.trim(),
        descricao: descricao.trim() || undefined,
        preco: Number(preco.replace(',', '.')),
        duracaoMinutos: Number(duracaoMinutos),
      };

      if (edicao) {
        await servicosApi.atualizar(empresa.id, edicao.id, {
          ...payloadBase,
          ...(precoFoiAlterado && motivoAlteracaoPreco.trim()
            ? { motivoAlteracaoPreco: motivoAlteracaoPreco.trim() }
            : {}),
        });
        notify({
          variant: 'success',
          title: precoFoiAlterado ? 'Serviço e histórico de preços atualizados' : 'Serviço atualizado',
          description: 'Agendamentos anteriores mantêm o valor originalmente cobrado.',
        });
      } else {
        await servicosApi.criar(empresa.id, payloadBase);
        notify({ variant: 'success', title: 'Serviço adicionado ao catálogo' });
      }
      setModalAberto(false);
      await carregar();
    } catch (err) {
      setErroForm(err instanceof ApiError ? err.message : 'Erro ao salvar serviço.');
    } finally {
      setSalvando(false);
    }
  };

  const confirmarToggle = async () => {
    if (!srvToggle) return;
    setAlterando(true);
    try {
      if (srvToggle.ativo) {
        await servicosApi.inativar(empresa.id, srvToggle.id);
        notify({ variant: 'info', title: 'Serviço inativado' });
      } else {
        await servicosApi.atualizar(empresa.id, srvToggle.id, { ativo: true });
        notify({ variant: 'success', title: 'Serviço reativado' });
      }
      setSrvToggle(null);
      await carregar();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Erro ao atualizar serviço',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
      setSrvToggle(null);
    } finally {
      setAlterando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-4xl uppercase text-[#211C0D] leading-none">
            Serviços &amp; Tabela de Preços
          </h1>
          <p className="mt-1.5 text-sm text-[#605C4E]">
            Defina valores únicos, duração e acompanhe o histórico completo de alterações de
            preço.
          </p>
        </div>

        <button
          type="button"
          disabled={!empresa.ativa}
          onClick={() => abrirModal(null)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#211C0D] px-4 py-2.5 text-sm font-semibold text-[#F8F5E3] hover:bg-[#332C15] disabled:opacity-50"
        >
          <Plus className="h-4 w-4 text-[#F1B014]" />
          Novo Serviço
        </button>
      </div>

      {erro ? <ApiErrorBanner message={erro} onRetry={carregar} retrying={carregando} /> : null}

      <div className="atelier-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6BC] bg-[#FAF8EC] px-4 py-3 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#211C0D]">
          <input
            type="checkbox"
            checked={mostrarInativos}
            onChange={(e) => setMostrarInativos(e.target.checked)}
            className="h-4 w-4 rounded accent-[#211C0D]"
          />
          Mostrar serviços inativos
        </label>
        <span className="inline-flex items-center gap-1.5 text-[#605C4E]">
          <Info className="h-3.5 w-3.5 text-[#B47D00]" />
          Cada reajuste fica registrado automaticamente no histórico de preços.
        </span>
      </div>

      <div className="atelier-card overflow-hidden rounded-2xl border border-[#D4CCB0] bg-[#FFFDF7]">
        <div className="flex items-center justify-between border-b border-[#383018] bg-[#211C0D] px-6 py-4 text-[#F8F5E3]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F1B014]" />
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#F1B014]">
              Catálogo Oficial · {empresa.apelidoUnidade || empresa.nome}
            </span>
          </div>
          <span className="tabular-nums-mono text-xs text-[#D6D0BA]">
            {servicos.filter((s) => s.ativo).length} serviço(s) ativo(s)
          </span>
        </div>

        {carregando ? (
          <div className="p-8 text-center text-sm text-[#605C4E]">
            Carregando catálogo de serviços...
          </div>
        ) : servicos.length === 0 ? (
          <div className="p-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-[#605C4E]" />
            <p className="mt-2 text-sm font-medium text-[#211C0D]">
              Nenhum serviço cadastrado nesta unidade.
            </p>
          </div>
        ) : (
          <div className="grid gap-px bg-[#E7E1C9] md:grid-cols-2">
            {servicos.map((srv) => {
              const qtdHist = srv.historicoPrecos?.length ?? 0;
              return (
                <div
                  key={srv.id}
                  className={`flex flex-col justify-between gap-3 bg-[#FFFDF7] p-5 transition ${
                    !srv.ativo ? 'bg-[#F8F5E3]/80 opacity-70' : 'hover:bg-[#FEFBF0]'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline">
                      <div className="flex min-w-0 items-center gap-2">
                        <h2 className="text-base font-bold text-[#211C0D]">{srv.nome}</h2>
                        {!srv.ativo ? (
                          <span className="rounded border border-[#D4CCB0] bg-[#F4F0DC] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#605C4E]">
                            Inativo
                          </span>
                        ) : null}
                      </div>
                      <span className="menu-leader" />
                      <span className="tabular-nums-mono shrink-0 text-base font-bold text-[#8A5E00]">
                        {formatarMoeda(srv.preco)}
                      </span>
                    </div>

                    {srv.descricao ? (
                      <p className="mt-1 text-xs leading-relaxed text-[#605C4E]">{srv.descricao}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="tabular-nums-mono inline-flex items-center gap-1 rounded-full border border-[#DDD6BC] bg-[#F8F5E3] px-2.5 py-0.5 text-[11px] font-medium text-[#211C0D]">
                      <Clock className="h-3 w-3 text-[#B47D00]" />
                      {srv.duracaoMinutos} min
                    </span>

                    <div className="inline-flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setServicoHistorico(srv)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E6C775] bg-[#FEF6DC] px-2.5 py-1 text-xs font-semibold text-[#6E4A00] hover:bg-[#FCEBB5]"
                      >
                        <History className="h-3.5 w-3.5" />
                        Histórico ({qtdHist})
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirModal(srv)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#C8C0A2] bg-white px-2.5 py-1 text-xs font-medium text-[#211C0D] hover:bg-[#F8F5E3]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setSrvToggle(srv)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#C8C0A2] bg-white px-2.5 py-1 text-xs font-medium text-[#211C0D] hover:bg-[#F8F5E3]"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {srv.ativo ? 'Inativar' : 'Reativar'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Criar / Editar Serviço */}
      {modalAberto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-[#C8C0A2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE3D8] px-5 py-4">
              <h2 className="text-base font-semibold text-[#211C0D]">
                {edicao ? 'Editar Serviço' : 'Novo Serviço'}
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
                  Nome do serviço *
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Combo Corte + Barba"
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Descrição curta (opcional)
                </label>
                <input
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex: Corte e barba completa em 1 hora"
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                    Preço único (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={preco}
                    onChange={(e) => setPreco(e.target.value)}
                    placeholder="40.00"
                    className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                    Duração (min) *
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="480"
                    required
                    value={duracaoMinutos}
                    onChange={(e) => setDuracaoMinutos(e.target.value)}
                    className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
                  />
                </div>
              </div>

              {precoFoiAlterado ? (
                <div className="space-y-2 rounded-lg border border-[#E6C775] bg-[#FEF6DC] p-3">
                  <p className="text-xs font-semibold text-[#6E4A00]">
                    Alteração detectada: {formatarMoeda(edicao!.preco)} →{' '}
                    {formatarMoeda(precoNumDigitado)}
                  </p>
                  <input
                    type="text"
                    value={motivoAlteracaoPreco}
                    onChange={(e) => setMotivoAlteracaoPreco(e.target.value)}
                    placeholder="Motivo do reajuste (opcional, ex: Reajuste anual)"
                    className="w-full rounded-md border border-[#D4CCB0] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#B47D00]"
                  />
                </div>
              ) : edicao ? (
                <p className="rounded-lg border border-[#E6C775] bg-[#FEF6DC] px-3 py-2 text-xs text-[#7C4C13]">
                  Alterar o preço registra uma entrada no histórico sem modificar atendimentos
                  anteriores.
                </p>
              ) : null}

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

      {/* Modal Histórico de Alteração de Preços */}
      {servicoHistorico ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/60 p-4 backdrop-blur-[2px]"
          onClick={() => setServicoHistorico(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-lg overflow-hidden rounded-2xl border border-[#C8C0A2] bg-white shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#383018] bg-[#211C0D] px-5 py-4 text-[#F8F5E3]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F1B014]/50 bg-[#2C240E] text-[#F1B014]">
                  <History className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#F8F5E3]">
                    Histórico de Preços · {servicoHistorico.nome}
                  </h2>
                  <p className="tabular-nums-mono text-xs text-[#C5BEA6]">
                    Valor vigente: {formatarMoeda(servicoHistorico.preco)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServicoHistorico(null)}
                className="rounded-md p-1.5 text-[#C5BEA6] hover:bg-[#322B14] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {(servicoHistorico.historicoPrecos?.length ?? 0) === 0 ? (
                <p className="py-8 text-center text-sm text-[#605C4E]">
                  Nenhuma movimentação de preço registrada ainda para este serviço.
                </p>
              ) : (
                <div className="space-y-3">
                  {servicoHistorico.historicoPrecos!.map((item) => {
                    const diff =
                      item.precoAnterior !== null ? item.precoNovo - item.precoAnterior : null;
                    const pct =
                      item.precoAnterior !== null && item.precoAnterior > 0
                        ? ((item.precoNovo - item.precoAnterior) / item.precoAnterior) * 100
                        : null;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#DDD6BC] bg-[#FAF8EC] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="tabular-nums-mono font-semibold text-[#605C4E]">
                            {formatarDataHoraCurta(item.alteradoEm)}
                          </span>

                          {diff !== null ? (
                            <span
                              className={`tabular-nums-mono inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                diff >= 0
                                  ? 'bg-[#EFF7F1] text-[#1E5B3A]'
                                  : 'bg-[#FDF0EE] text-[#9B2C2C]'
                              }`}
                            >
                              {diff >= 0 ? (
                                <TrendingUp className="h-3 w-3" />
                              ) : (
                                <TrendingDown className="h-3 w-3" />
                              )}
                              {diff >= 0 ? '+' : ''}
                              {formatarMoeda(diff)}
                              {pct !== null ? ` (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#211C0D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F1B014]">
                              Cadastro inicial
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex items-center gap-2 text-sm font-bold text-[#211C0D]">
                          {item.precoAnterior !== null ? (
                            <>
                              <span className="tabular-nums-mono text-[#605C4E] line-through">
                                {formatarMoeda(item.precoAnterior)}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 text-[#B47D00]" />
                            </>
                          ) : null}
                          <span className="tabular-nums-mono text-[#8A5E00]">
                            {formatarMoeda(item.precoNovo)}
                          </span>
                        </div>

                        {item.motivo ? (
                          <p className="mt-1 text-xs text-[#605C4E]">Motivo: {item.motivo}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(srvToggle)}
        title={srvToggle?.ativo ? 'Inativar serviço' : 'Reativar serviço'}
        tone={srvToggle?.ativo ? 'warning' : 'primary'}
        confirmLabel={srvToggle?.ativo ? 'Inativar' : 'Reativar'}
        loading={alterando}
        description={
          srvToggle?.ativo ? (
            <>
              Deseja inativar <strong>{srvToggle.nome}</strong>? Agendamentos antigos preservam este
              serviço e o preço cobrado, mas ele não aparecerá para novos horários.
            </>
          ) : (
            <>
              Reativar o serviço <strong>{srvToggle?.nome}</strong> no catálogo da unidade?
            </>
          )
        }
        onConfirm={confirmarToggle}
        onCancel={() => setSrvToggle(null)}
      />
    </div>
  );
}
