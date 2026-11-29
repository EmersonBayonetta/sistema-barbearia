import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  Phone,
  Scissors,
  UserX,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { agendamentosApi, ApiError } from '../../lib/api';
import {
  formatarDataCurta,
  formatarMoeda,
  formatarNomeCliente,
  formatarTelefone,
  obterPartesBrasil,
} from '../../lib/formatters';
import type { Agendamento, StatusAgendamento } from '../../types/api';
import { ConfirmModal } from '../ui/ConfirmModal';
import { Drawer } from '../ui/Drawer';
import { StatusBadge } from '../ui/StatusBadge';

interface AgendamentoDetalhesDrawerProps {
  agendamento: Agendamento | null;
  empresaId: number;
  onClose: () => void;
  onReagendar: (agendamento: Agendamento) => void;
  onUpdated: () => void;
}

export function AgendamentoDetalhesDrawer({
  agendamento,
  empresaId,
  onClose,
  onReagendar,
  onUpdated,
}: AgendamentoDetalhesDrawerProps) {
  const { notify } = useToast();
  const [acaoConfirmacao, setAcaoConfirmacao] = useState<
    'CONCLUIDO' | 'FALTOU' | 'CANCELADO' | null
  >(null);
  const [processando, setProcessando] = useState(false);

  if (!agendamento) return null;

  const pIni = obterPartesBrasil(agendamento.inicio);
  const pFim = obterPartesBrasil(agendamento.fim);
  const nomeCompletoCliente = formatarNomeCliente(agendamento.cliente);

  const executarMudancaStatus = async () => {
    if (!acaoConfirmacao) return;
    setProcessando(true);
    try {
      await agendamentosApi.atualizarStatus(empresaId, agendamento.id, {
        status: acaoConfirmacao as StatusAgendamento,
      });
      const rotulos = {
        CONCLUIDO: 'Atendimento concluído',
        FALTOU: 'Falta registrada',
        CANCELADO: 'Agendamento cancelado',
      };
      notify({
        variant: 'success',
        title: rotulos[acaoConfirmacao],
        description: `${nomeCompletoCliente} (${pIni.horaStr}) atualizado.`,
      });
      setAcaoConfirmacao(null);
      onUpdated();
      onClose();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível atualizar',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    } finally {
      setProcessando(false);
    }
  };

  const configModal =
    acaoConfirmacao === 'CONCLUIDO'
      ? {
          title: 'Confirmar conclusão do atendimento',
          tone: 'primary' as const,
          confirmLabel: 'Confirmar Conclusão',
          description: (
            <>
              Confirmar que <strong>{nomeCompletoCliente}</strong> foi atendido por{' '}
              <strong>{agendamento.profissional.nome}</strong> no valor total de{' '}
              <strong className="tabular-nums-mono">{formatarMoeda(agendamento.valorTotal)}</strong>?
            </>
          ),
        }
      : acaoConfirmacao === 'FALTOU'
        ? {
            title: 'Registrar ausência (Faltou)',
            tone: 'danger' as const,
            confirmLabel: 'Marcar como Faltou',
            description: (
              <>
                Esta ação encerra o atendimento de <strong>{nomeCompletoCliente}</strong> como{' '}
                <strong>Faltou</strong>, libera a agenda e registra a ausência no histórico do
                cliente.
              </>
            ),
          }
        : {
            title: 'Cancelar agendamento',
            tone: 'danger' as const,
            confirmLabel: 'Confirmar Cancelamento',
            description: (
              <>
                Deseja cancelar o horário de <strong>{nomeCompletoCliente}</strong> às{' '}
                <strong className="tabular-nums-mono">{pIni.horaStr}</strong>? O horário ficará
                imediatamente livre para outro cliente.
              </>
            ),
          };

  return (
    <>
      <Drawer
        open={Boolean(agendamento)}
        onClose={onClose}
        title={nomeCompletoCliente}
        subtitle={`Agendamento #${agendamento.id} · ${formatarDataCurta(agendamento.inicio)} das ${pIni.horaStr} às ${pFim.horaStr}`}
        widthClass="max-w-lg"
        footer={
          agendamento.status === 'AGENDADO' ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setAcaoConfirmacao('CONCLUIDO')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E5B3A] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#16462B]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Concluir
                </button>
                <button
                  type="button"
                  onClick={() => setAcaoConfirmacao('FALTOU')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3 py-2 text-xs font-semibold text-[#9B2C2C] transition hover:bg-[#FAE2E2]"
                >
                  <UserX className="h-4 w-4" />
                  Faltou
                </button>
                <button
                  type="button"
                  onClick={() => setAcaoConfirmacao('CANCELADO')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C8C0A2] bg-white px-3 py-2 text-xs font-semibold text-[#3E3929] transition hover:bg-[#F4F0DC]"
                >
                  <XCircle className="h-4 w-4" />
                  Cancelar
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReagendar(agendamento);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-4 py-2 text-xs font-semibold text-[#211C0D] hover:bg-[#ECE6CE]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Reagendar horário / editar serviço
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#605C4E]">
              Atendimento finalizado — histórico preservado contra alterações acidentais.
            </p>
          )
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[#DDD6BC] bg-white px-4 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#605C4E]">
              Situação atual
            </span>
            <StatusBadge status={agendamento.status} atrasado={agendamento.atrasado} />
          </div>

          <div className="space-y-3 rounded-xl border border-[#DDD6BC] bg-white p-4">
            <div className="flex items-center gap-2.5 text-sm">
              <Phone className="h-4 w-4 text-[#B47D00]" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#605C4E]">
                  Telefone do cliente
                </p>
                <p className="tabular-nums-mono font-medium text-[#211C0D]">
                  {formatarTelefone(agendamento.cliente.telefone)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 border-t border-[#F1ECE3] pt-3 text-sm">
              <Scissors className="h-4 w-4 text-[#B47D00]" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#605C4E]">
                  Profissional
                </p>
                <p className="font-medium text-[#211C0D]">
                  {agendamento.profissional.nome}
                  {!agendamento.profissional.ativo ? ' (Inativo)' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 border-t border-[#F1ECE3] pt-3 text-sm">
              <CalendarClock className="h-4 w-4 text-[#B47D00]" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#605C4E]">
                  Data e Horário
                </p>
                <p className="tabular-nums-mono font-medium text-[#211C0D]">
                  {formatarDataCurta(agendamento.inicio)} · {pIni.horaStr} às {pFim.horaStr} (
                  {agendamento.duracaoTotalMinutos} min)
                </p>
              </div>
            </div>
          </div>

          {/* Serviços e Preços Congelados */}
          <div className="rounded-xl border border-[#DDD6BC] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#605C4E]">
                Serviço contratado
              </h4>
              <span className="text-[11px] text-[#605C4E]">Valor registrado no ato</span>
            </div>

            <div className="divide-y divide-[#F1ECE3]">
              {agendamento.servicos.map((item) => (
                <div
                  key={item.servicoId}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#211C0D]">{item.servico.nome}</p>
                    <p className="tabular-nums-mono text-xs text-[#605C4E]">
                      {item.servico.duracaoMinutos} min
                    </p>
                  </div>
                  <span className="tabular-nums-mono font-semibold text-[#211C0D]">
                    {formatarMoeda(item.precoCobrado)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#DDD6BC] pt-3">
              <span className="text-sm font-semibold text-[#3E3929]">Total</span>
              <span className="tabular-nums-mono text-base font-bold text-[#1E5B3A]">
                {formatarMoeda(agendamento.valorTotal)}
              </span>
            </div>
          </div>

          {agendamento.observacoes ? (
            <div className="rounded-xl border border-[#DDD6BC] bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#605C4E]">
                Observações
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#3E3929]">
                {agendamento.observacoes}
              </p>
            </div>
          ) : null}
        </div>
      </Drawer>

      <ConfirmModal
        open={Boolean(acaoConfirmacao)}
        title={configModal.title}
        description={configModal.description}
        confirmLabel={configModal.confirmLabel}
        tone={configModal.tone}
        loading={processando}
        onConfirm={executarMudancaStatus}
        onCancel={() => setAcaoConfirmacao(null)}
      />
    </>
  );
}
