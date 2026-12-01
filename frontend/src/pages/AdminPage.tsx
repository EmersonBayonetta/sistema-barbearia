import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Edit3,
  GitBranch,
  Plus,
  Power,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { EmpresaFormModal } from '../components/empresa/EmpresaFormModal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useEmpresaAtiva } from '../context/EmpresaContext';
import { useToast } from '../context/ToastContext';
import { ApiError, empresasApi } from '../lib/api';
import { formatarCnpj, formatarNomeUnidade } from '../lib/formatters';
import type { Empresa } from '../types/api';

export function AdminPage() {
  const { recarregarEmpresa } = useEmpresaAtiva();
  const { notify } = useToast();

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [modalAberto, setModalAberto] = useState(false);
  const [empresaEdicao, setEmpresaEdicao] = useState<Empresa | null>(null);
  const [empresaToggleStatus, setEmpresaToggleStatus] = useState<Empresa | null>(null);
  const [processandoStatus, setProcessandoStatus] = useState(false);

  const carregarEmpresas = useCallback(async () => {
    try {
      const lista = await empresasApi.listar(false);
      setEmpresas(lista);
    } catch {
      // falhas de rede aparecem via banner global
    }
  }, []);

  useEffect(() => {
    void carregarEmpresas();
  }, [carregarEmpresas]);

  const confirmarAlternarAtiva = async () => {
    if (!empresaToggleStatus) return;
    setProcessandoStatus(true);
    try {
      if (empresaToggleStatus.ativa) {
        await empresasApi.desativar(empresaToggleStatus.id);
        notify({
          variant: 'info',
          title: 'Unidade desativada',
          description: `${empresaToggleStatus.apelidoUnidade || empresaToggleStatus.nome} foi marcada como inativa.`,
        });
      } else {
        await empresasApi.atualizar(empresaToggleStatus.id, { ativa: true });
        notify({
          variant: 'success',
          title: 'Unidade reativada',
          description: `${empresaToggleStatus.apelidoUnidade || empresaToggleStatus.nome} voltou a operar.`,
        });
      }
      setEmpresaToggleStatus(null);
      await carregarEmpresas();
      await recarregarEmpresa();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Ação bloqueada',
        description: err instanceof ApiError ? err.message : 'Erro ao alterar status da unidade.',
      });
    } finally {
      setProcessandoStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold sm:text-3xl text-[#111827] leading-none">
            Unidades da Rede &amp; Filiais
          </h1>
          <p className="mt-1.5 text-sm text-[#6B7280]">
            Cadastre matrizes e filiais da RPV Barbearia Shop e acesse diretamente o cadastro de
            profissionais e serviços de cada unidade.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEmpresaEdicao(null);
            setModalAberto(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1F2937]"
        >
          <Plus className="h-4 w-4 text-[#F1B014]" />
          Nova Unidade / Filial
        </button>
      </div>

      {/* Lista de todas as Matrizes e Filiais */}
      <div className="atelier-card rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#6B7280]">
            <GitBranch className="h-4 w-4 text-[#6B7280]" />
            Estrutura de Unidades (Matriz e Filiais)
          </h2>
          <span className="tabular-nums-mono text-xs text-[#6B7280]">
            {empresas.length} unidade(s)
          </span>
        </div>

        <div className="divide-y divide-[#ECE6CE]">
          {empresas.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#6B7280]" />
                  <span className="font-bold text-[#111827]">{formatarNomeUnidade(item)}</span>
                  <span className="rounded border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#6B7280]">
                    {item.matriz ? `Filial de ${item.matriz.nome}` : 'Matriz / Principal'}
                  </span>
                  {!item.ativa ? (
                    <span className="rounded border border-[#FECDD3] bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-semibold text-[#BE123C]">
                      Inativa
                    </span>
                  ) : null}
                </div>
                <p className="tabular-nums-mono mt-1 text-xs text-[#6B7280]">
                  CNPJ {formatarCnpj(item.cnpj)} · Expediente {item.horarioAbertura}–
                  {item.horarioFechamento} · {item._count?.profissionais ?? 0} barbeiro(s) ·{' '}
                  {item._count?.servicos ?? 0} serviço(s)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/admin/empresa/${item.id}/profissionais`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#F1B014] hover:bg-[#F3F4F6]"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#6B7280]" />
                  Profissionais
                </Link>
                <Link
                  to={`/admin/empresa/${item.id}/servicos`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#F1B014] hover:bg-[#F3F4F6]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#6B7280]" />
                  Serviços
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setEmpresaEdicao(item);
                    setModalAberto(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#3E3929] hover:bg-[#F3F4F6]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => setEmpresaToggleStatus(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#3E3929] hover:bg-[#F3F4F6]"
                >
                  <Power className="h-3.5 w-3.5" />
                  {item.ativa ? 'Desativar' : 'Reativar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <EmpresaFormModal
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        empresaEdicao={empresaEdicao}
        matrizesDisponiveis={empresas}
        onSaved={async () => {
          await carregarEmpresas();
          await recarregarEmpresa();
        }}
      />

      <ConfirmModal
        open={Boolean(empresaToggleStatus)}
        title={
          empresaToggleStatus?.ativa
            ? 'Desativar unidade / barbearia'
            : 'Reativar unidade / barbearia'
        }
        tone={empresaToggleStatus?.ativa ? 'danger' : 'primary'}
        confirmLabel={empresaToggleStatus?.ativa ? 'Desativar' : 'Reativar'}
        loading={processandoStatus}
        description={
          empresaToggleStatus?.ativa ? (
            <>
              Deseja desativar{' '}
              <strong>
                {empresaToggleStatus.apelidoUnidade || empresaToggleStatus.nome}
              </strong>
              ? A unidade não aceitará novos agendamentos e não poderá ser desativada se houver
              horários futuros em aberto.
            </>
          ) : (
            <>
              Deseja reativar{' '}
              <strong>
                {empresaToggleStatus?.apelidoUnidade || empresaToggleStatus?.nome}
              </strong>{' '}
              para voltar a operar?
            </>
          )
        }
        onConfirm={confirmarAlternarAtiva}
        onCancel={() => setEmpresaToggleStatus(null)}
      />
    </div>
  );
}
