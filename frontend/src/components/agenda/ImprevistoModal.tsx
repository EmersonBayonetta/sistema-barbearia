import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { ApiError, profissionaisApi } from '../../lib/api';
import {
  construirIsoBrasil,
  formatarDataCurta,
  formatarRotuloTurno,
  obterHojeBrasilStr,
  obterPartesBrasil,
} from '../../lib/formatters';
import type { BloqueioProfissional, Empresa, Profissional } from '../../types/api';

interface ImprevistoModalProps {
  open: boolean;
  onClose: () => void;
  empresa: Empresa;
  profissionais: Profissional[];
  profissionalInicialId?: number;
  dataPadrao?: string;
  onUpdated: () => void;
}

const MOTIVOS_SUGERIDOS = [
  'Saída médica / odontológica',
  'Imprevisto pessoal / familiar',
  'Folga / compensação de turno',
  'Compromisso externo',
];

export function ImprevistoModal({
  open,
  onClose,
  empresa,
  profissionais,
  profissionalInicialId,
  dataPadrao,
  onUpdated,
}: ImprevistoModalProps) {
  const { notify } = useToast();
  const [profissionalId, setProfissionalId] = useState<number | ''>('');
  const [dataStr, setDataStr] = useState(dataPadrao || obterHojeBrasilStr());
  const [modoPeriodo, setModoPeriodo] = useState<'turno_todo' | 'restante_hoje' | 'personalizado'>(
    'turno_todo',
  );
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaFim, setHoraFim] = useState('14:00');
  const [motivo, setMotivo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [bloqueiosAtivos, setBloqueiosAtivos] = useState<BloqueioProfissional[]>([]);
  const [carregandoBloqueios, setCarregandoBloqueios] = useState(false);

  const profissionalSelecionado = useMemo(
    () => profissionais.find((p) => p.id === profissionalId) ?? null,
    [profissionais, profissionalId],
  );

  const carregarBloqueios = async (empId: number, data: string, profId?: number) => {
    setCarregandoBloqueios(true);
    try {
      const lista = await profissionaisApi.listarImprevistos(empId, {
        data,
        profissionalId: profId,
      });
      setBloqueiosAtivos(lista);
    } catch {
      setBloqueiosAtivos([]);
    } finally {
      setCarregandoBloqueios(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setErro(null);
    setMotivo('');
    setModoPeriodo('turno_todo');
    const dataAlvo = dataPadrao || obterHojeBrasilStr();
    setDataStr(dataAlvo);
    const profAlvo =
      profissionalInicialId ?? profissionais.find((p) => p.ativo)?.id ?? '';
    setProfissionalId(profAlvo);
  }, [open, profissionalInicialId, dataPadrao, profissionais]);

  useEffect(() => {
    if (!open || !profissionalSelecionado) return;
    const turno = profissionalSelecionado.turno;
    const iniTurno = turno === 'SEGUNDO_TURNO' ? '14:00' : empresa.horarioAbertura || '08:00';
    const fimTurno = turno === 'PRIMEIRO_TURNO' ? '14:00' : empresa.horarioFechamento || '20:00';

    if (modoPeriodo === 'turno_todo') {
      setHoraInicio(iniTurno);
      setHoraFim(fimTurno);
    } else if (modoPeriodo === 'restante_hoje') {
      const agora = obterPartesBrasil(new Date());
      const horaAtualCheia = `${String(Math.min(23, Math.max(0, Math.floor(agora.minutosDoDia / 60)))).padStart(2, '0')}:00`;
      setHoraInicio(horaAtualCheia < iniTurno ? iniTurno : horaAtualCheia);
      setHoraFim(fimTurno);
    }
  }, [open, modoPeriodo, profissionalSelecionado, empresa]);

  useEffect(() => {
    if (!open || !dataStr) return;
    void carregarBloqueios(
      empresa.id,
      dataStr,
      typeof profissionalId === 'number' ? profissionalId : undefined,
    );
  }, [open, empresa.id, dataStr, profissionalId]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (typeof profissionalId !== 'number') {
      setErro('Selecione o profissional.');
      return;
    }
    if (!motivo.trim()) {
      setErro('Informe o motivo da saída ou imprevisto.');
      return;
    }

    const inicioIso = construirIsoBrasil(dataStr, horaInicio);
    const fimIso = construirIsoBrasil(dataStr, horaFim);

    if (new Date(fimIso).getTime() <= new Date(inicioIso).getTime()) {
      setErro('O horário final deve ser maior que o horário inicial.');
      return;
    }

    setSalvando(true);
    try {
      const resp = await profissionaisApi.registrarImprevisto(empresa.id, profissionalId, {
        inicio: inicioIso,
        fim: fimIso,
        motivo: motivo.trim(),
      });

      if (resp.agendamentosEmConflito.length > 0) {
        notify({
          variant: 'info',
          title: `Imprevisto registrado (${resp.agendamentosEmConflito.length} conflito(s))`,
          description: `Novos agendamentos foram bloqueados, mas há ${resp.agendamentosEmConflito.length} cliente(s) já marcado(s) nesse horário para reagendar.`,
        });
      } else {
        notify({
          variant: 'success',
          title: 'Indisponibilidade registrada',
          description: `${profissionalSelecionado?.nome ?? 'Profissional'} ficou indisponível de ${horaInicio} às ${horaFim}.`,
        });
      }

      setMotivo('');
      await carregarBloqueios(empresa.id, dataStr, profissionalId);
      onUpdated();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível registrar o imprevisto.');
    } finally {
      setSalvando(false);
    }
  };

  const handleRemoverBloqueio = async (bloqueioId: number) => {
    try {
      await profissionaisApi.removerImprevisto(empresa.id, bloqueioId);
      notify({
        variant: 'info',
        title: 'Bloqueio removido',
        description: 'Os horários do profissional voltaram a ficar disponíveis.',
      });
      await carregarBloqueios(
        empresa.id,
        dataStr,
        typeof profissionalId === 'number' ? profissionalId : undefined,
      );
      onUpdated();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Não foi possível liberar o horário',
        description: err instanceof ApiError ? err.message : 'Tente novamente.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#C8C0A2] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#383018] bg-[#211C0D] px-5 py-4 text-[#F8F5E3]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F1B014]/50 bg-[#2C240E] text-[#F1B014]">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#F8F5E3]">
                Registrar Imprevisto / Saída
              </h2>
              <p className="text-xs text-[#C5BEA6]">
                Bloqueia horários livres quando um barbeiro precisar se ausentar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#C5BEA6] hover:bg-[#322B14] hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {erro ? (
            <div className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3 py-2 text-xs font-medium text-[#7F2222]">
              {erro}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Profissional *
              </label>
              <select
                required
                value={profissionalId}
                onChange={(e) =>
                  setProfissionalId(e.target.value ? Number(e.target.value) : '')
                }
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              >
                <option value="">Selecione...</option>
                {profissionais
                  .filter((p) => p.ativo)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} · {formatarRotuloTurno(p.turno)}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Data *
              </label>
              <input
                type="date"
                required
                value={dataStr}
                onChange={(e) => setDataStr(e.target.value)}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3E3929]">
              Duração da ausência *
            </label>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {[
                { id: 'turno_todo' as const, label: 'Todo o turno' },
                { id: 'restante_hoje' as const, label: 'Restante do turno (a partir de agora)' },
                { id: 'personalizado' as const, label: 'Horário específico' },
              ].map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setModoPeriodo(op.id)}
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                    modoPeriodo === op.id
                      ? 'border-[#211C0D] bg-[#211C0D] text-[#F1B014]'
                      : 'border-[#C8C0A2] bg-[#F8F5E3] text-[#605C4E] hover:text-[#211C0D]'
                  }`}
                >
                  {op.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Início *
              </label>
              <input
                type="time"
                required
                value={horaInicio}
                onChange={(e) => {
                  setModoPeriodo('personalizado');
                  setHoraInicio(e.target.value);
                }}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Término *
              </label>
              <input
                type="time"
                required
                value={horaFim}
                onChange={(e) => {
                  setModoPeriodo('personalizado');
                  setHoraFim(e.target.value);
                }}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
              Motivo *
            </label>
            <input
              type="text"
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Precisou sair por imprevisto pessoal"
              className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {MOTIVOS_SUGERIDOS.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setMotivo(sug)}
                  className="rounded-md border border-[#DDD6BC] bg-[#FAF8EC] px-2 py-0.5 text-[11px] text-[#605C4E] hover:border-[#F1B014] hover:text-[#211C0D]"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#C8C0A2] bg-white px-4 py-2 text-xs font-semibold text-[#3E3929]"
            >
              Fechar
            </button>
            <button
              type="submit"
              disabled={salvando || !empresa.ativa}
              className="rounded-lg bg-[#9B2C2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#7F2222] disabled:opacity-60"
            >
              {salvando ? 'Registrando...' : 'Bloquear horários'}
            </button>
          </div>
        </form>

        {/* Bloqueios existentes na data */}
        <div className="border-t border-[#ECE6CE] bg-[#FAF8EC] px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#605C4E]">
            Ausências registradas em {formatarDataCurta(`${dataStr}T12:00:00`)}
          </p>
          {carregandoBloqueios ? (
            <p className="mt-2 text-xs text-[#605C4E]">Carregando registros...</p>
          ) : bloqueiosAtivos.length === 0 ? (
            <p className="mt-2 text-xs text-[#605C4E]">
              Nenhum imprevisto registrado para este filtro.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {bloqueiosAtivos.map((bl) => (
                <div
                  key={bl.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#EAB8B0] bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#211C0D]">
                      {bl.profissional?.nome ?? profissionalSelecionado?.nome} ·{' '}
                      <span className="tabular-nums-mono text-[#9B2C2C]">
                        {obterPartesBrasil(bl.inicio).horaStr}–{obterPartesBrasil(bl.fim).horaStr}
                      </span>
                    </p>
                    <p className="truncate text-[#605C4E]">{bl.motivo}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoverBloqueio(bl.id)}
                    className="inline-flex items-center gap-1 rounded border border-[#C8C0A2] bg-[#F8F5E3] px-2 py-1 text-[11px] font-semibold text-[#211C0D] hover:bg-[#ECE6CE]"
                    title="Cancelar bloqueio e liberar horários"
                  >
                    <Trash2 className="h-3 w-3" />
                    Liberar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
