import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Edit3,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ApiErrorBanner } from '../components/ui/ApiErrorBanner';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { useToast } from '../context/ToastContext';
import { ApiError, clientesApi } from '../lib/api';
import {
  formatarDataHoraCurta,
  formatarMoeda,
  formatarNomeCliente,
  formatarTelefone,
} from '../lib/formatters';
import type { Cliente, ClienteDetalhado } from '../types/api';

export function ClientesPage() {
  const { empresa } = useEmpresaAtiva();
  const { notify } = useToast();

  const [busca, setBusca] = useState('');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Pop-up de detalhes do cliente selecionado
  const [selecionado, setSelecionado] = useState<ClienteDetalhado | null>(null);
  const [popupDetalheAberto, setPopupDetalheAberto] = useState(false);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);

  // Modal Criar / Editar Cliente
  const [modalAberto, setModalAberto] = useState(false);
  const [clienteEdicao, setClienteEdicao] = useState<Cliente | null>(null);
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const [clienteExcluir, setClienteExcluir] = useState<Cliente | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const carregarClientes = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await clientesApi.listar(empresa.id, busca);
      setClientes(lista);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Erro ao carregar clientes.');
    } finally {
      setCarregando(false);
    }
  }, [empresa.id, busca]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void carregarClientes();
    }, 180);
    return () => window.clearTimeout(t);
  }, [carregarClientes]);

  const abrirDetalhe = async (id: number) => {
    setPopupDetalheAberto(true);
    setCarregandoDetalhe(true);
    setSelecionado(null);
    try {
      const det = await clientesApi.buscarPorId(empresa.id, id);
      setSelecionado(det);
    } catch (err) {
      setPopupDetalheAberto(false);
      notify({
        variant: 'error',
        title: 'Erro ao carregar dados do cliente',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    } finally {
      setCarregandoDetalhe(false);
    }
  };

  const abrirForm = (cli: Cliente | null = null) => {
    setClienteEdicao(cli);
    setNome(cli?.nome ?? '');
    setSobrenome(cli?.sobrenome ?? '');
    setTelefone(cli?.telefone ?? '');
    setObservacoes(cli?.observacoes ?? '');
    setErroForm(null);
    setModalAberto(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !sobrenome.trim() || !telefone.trim()) {
      setErroForm('Nome, sobrenome e telefone são obrigatórios.');
      return;
    }

    setSalvando(true);
    setErroForm(null);
    try {
      if (clienteEdicao) {
        await clientesApi.atualizar(empresa.id, clienteEdicao.id, {
          nome: nome.trim(),
          sobrenome: sobrenome.trim(),
          telefone: telefone.trim(),
          observacoes: observacoes.trim() || undefined,
        });
        notify({ variant: 'success', title: 'Cliente atualizado' });
        if (selecionado?.id === clienteEdicao.id) {
          void abrirDetalhe(clienteEdicao.id);
        }
      } else {
        const criado = await clientesApi.criar(empresa.id, {
          nome: nome.trim(),
          sobrenome: sobrenome.trim(),
          telefone: telefone.trim(),
          observacoes: observacoes.trim() || undefined,
        });
        notify({ variant: 'success', title: 'Cliente cadastrado' });
        void abrirDetalhe(criado.id);
      }
      setModalAberto(false);
      await carregarClientes();
    } catch (err) {
      setErroForm(err instanceof ApiError ? err.message : 'Erro ao salvar cliente.');
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusao = async () => {
    if (!clienteExcluir) return;
    setExcluindo(true);
    try {
      await clientesApi.excluir(empresa.id, clienteExcluir.id);
      notify({ variant: 'info', title: 'Cliente removido' });
      if (selecionado?.id === clienteExcluir.id) {
        setSelecionado(null);
        setPopupDetalheAberto(false);
      }
      setClienteExcluir(null);
      await carregarClientes();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Exclusão não permitida',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
      setClienteExcluir(null);
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold sm:text-3xl text-[#111827] leading-none">
            Clientes
          </h1>
          <p className="mt-1.5 text-sm text-[#6B7280]">
            Busque por nome, sobrenome ou telefone e clique em um cliente para abrir os detalhes.
          </p>
        </div>

        <button
          type="button"
          disabled={!empresa.ativa}
          onClick={() => abrirForm(null)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1F2937] disabled:opacity-50"
        >
          <Plus className="h-4 w-4 text-[#F1B014]" />
          Novo Cliente
        </button>
      </div>

      {erro ? (
        <ApiErrorBanner message={erro} onRetry={carregarClientes} retrying={carregando} />
      ) : null}

      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, sobrenome ou telefone..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#6B7280]"
          />
        </div>

        <div className="atelier-card overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
          {carregando ? (
            <div className="p-8 text-center text-sm text-[#6B7280]">Carregando clientes...</div>
          ) : clientes.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B7280]">
              Nenhum cliente encontrado nesta unidade.
            </div>
          ) : (
            <div className="divide-y divide-[#ECE6CE]">
              {clientes.map((cli) => {
                const ultimo = cli.agendamentos?.[0];
                return (
                  <div
                    key={cli.id}
                    onClick={() => void abrirDetalhe(cli.id)}
                    className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[#F3F4F6]/75"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#111827] text-xs font-bold text-[#F1B014]">
                        {cli.nome[0]?.toUpperCase()}
                        {cli.sobrenome?.[0]?.toUpperCase() ?? ''}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#111827]">
                          {formatarNomeCliente(cli)}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-[#6B7280]">
                          <span className="tabular-nums-mono inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-[#6B7280]" />
                            {formatarTelefone(cli.telefone)}
                          </span>
                          <span className="tabular-nums-mono">
                            {cli._count?.agendamentos ?? 0} atendimento(s)
                          </span>
                          {ultimo ? (
                            <span className="tabular-nums-mono text-[#374151]">
                              Último: {formatarDataHoraCurta(ultimo.inicio)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => abrirForm(cli)}
                        className="rounded-md p-2 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                        title="Editar cliente"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setClienteExcluir(cli)}
                        className="rounded-md p-2 text-[#6B7280] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                        title="Excluir cliente sem histórico"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pop-up de Detalhes e Histórico do Cliente */}
      {popupDetalheAberto ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-[2px]"
          onClick={() => setPopupDetalheAberto(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#383018] bg-[#111827] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F1B014]/50 bg-[#2C240E] text-[#F1B014]">
                  <User className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-white">
                    {selecionado ? formatarNomeCliente(selecionado) : 'Detalhes do cliente'}
                  </h2>
                  <p className="tabular-nums-mono text-xs text-[#C5BEA6]">
                    {selecionado ? formatarTelefone(selecionado.telefone) : 'Carregando...'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {selecionado ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPopupDetalheAberto(false);
                      abrirForm(selecionado);
                    }}
                    className="rounded-lg border border-[#F1B014]/50 bg-[#2C240E] px-3 py-1.5 text-xs font-semibold text-[#F1B014] hover:bg-[#3A3013]"
                  >
                    Editar
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPopupDetalheAberto(false)}
                  className="rounded-md p-1.5 text-[#C5BEA6] hover:bg-[#1F2937] hover:text-white"
                  aria-label="Fechar pop-up"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {carregandoDetalhe || !selecionado ? (
                <div className="py-12 text-center text-sm text-[#6B7280]">
                  Carregando informações do cliente...
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 text-xs sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                        Nome completo
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#111827]">
                        {formatarNomeCliente(selecionado)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                        Telefone / WhatsApp
                      </p>
                      <p className="tabular-nums-mono mt-0.5 text-sm font-semibold text-[#111827]">
                        {formatarTelefone(selecionado.telefone)}
                      </p>
                    </div>
                  </div>

                  {selecionado.observacoes ? (
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] px-3.5 py-2.5 text-xs text-[#7C4C13]">
                      <strong>Observação:</strong> {selecionado.observacoes}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-[#ECE6CE] bg-[#F8FAFC] p-2.5">
                      <p className="tabular-nums-mono text-lg font-bold text-[#111827]">
                        {selecionado.agendamentos.length}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">Total</p>
                    </div>
                    <div className="rounded-lg border border-[#ECE6CE] bg-[#F2FAF5] p-2.5">
                      <p className="tabular-nums-mono text-lg font-bold text-[#047857]">
                        {selecionado.agendamentos.filter((a) => a.status === 'CONCLUIDO').length}
                      </p>
                      <p className="text-[11px] text-[#047857]">Concluídos</p>
                    </div>
                    <div className="rounded-lg border border-[#ECE6CE] bg-[#FFF1F2] p-2.5">
                      <p className="tabular-nums-mono text-lg font-bold text-[#BE123C]">
                        {selecionado.agendamentos.filter((a) => a.status === 'FALTOU').length}
                      </p>
                      <p className="text-[11px] text-[#BE123C]">Faltas</p>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                      <Calendar className="h-3.5 w-3.5 text-[#6B7280]" />
                      Histórico de atendimentos
                    </h3>
                    {selecionado.agendamentos.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[#E5E7EB] bg-[#F8FAFC]/60 py-6 text-center text-xs text-[#6B7280]">
                        Nenhum agendamento registrado ainda para este cliente.
                      </p>
                    ) : (
                      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                        {selecionado.agendamentos.map((ag) => (
                          <div
                            key={ag.id}
                            className="rounded-lg border border-[#ECE6CE] bg-[#F8FAFC] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="tabular-nums-mono font-semibold text-[#111827]">
                                {formatarDataHoraCurta(ag.inicio)}
                              </span>
                              <StatusBadge status={ag.status} />
                            </div>
                            <p className="mt-1 text-[#3E3929]">
                              {ag.servicos.map((s) => s.servico.nome).join(' + ')}
                            </p>
                            <div className="mt-1 flex items-center justify-between text-[#6B7280]">
                              <span>Com {ag.profissional.nome}</span>
                              <span className="tabular-nums-mono font-semibold text-[#111827]">
                                {formatarMoeda(ag.valorTotal)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Criar / Editar Cliente */}
      {modalAberto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE3D8] px-5 py-4">
              <h2 className="text-base font-semibold text-[#111827]">
                {clienteEdicao ? 'Editar Cliente' : 'Cadastrar Cliente'}
              </h2>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {erroForm ? (
                <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#9F1239]">
                  {erroForm}
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                    Nome *
                  </label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: Carlos"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm outline-none focus:border-[#6B7280] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                    Sobrenome *
                  </label>
                  <input
                    type="text"
                    required
                    value={sobrenome}
                    onChange={(e) => setSobrenome(e.target.value)}
                    placeholder="Ex: Silva"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm outline-none focus:border-[#6B7280] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(31) 99999-8888"
                  className="tabular-nums-mono w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm outline-none focus:border-[#6B7280] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm outline-none focus:border-[#6B7280] focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#3E3929]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-lg bg-[#111827] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1F2937] disabled:opacity-60"
                >
                  {salvando ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(clienteExcluir)}
        title="Excluir cliente"
        tone="danger"
        confirmLabel="Excluir"
        loading={excluindo}
        description={
          <>
            Deseja excluir{' '}
            <strong>{clienteExcluir ? formatarNomeCliente(clienteExcluir) : ''}</strong>? Clientes
            que já possuem histórico de agendamentos são protegidos e não podem ser removidos.
          </>
        }
        onConfirm={confirmarExclusao}
        onCancel={() => setClienteExcluir(null)}
      />
    </div>
  );
}
