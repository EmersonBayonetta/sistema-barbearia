import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { ApiError, empresasApi } from '../../lib/api';
import { NOMES_DIAS_SEMANA } from '../../lib/formatters';
import type { Empresa } from '../../types/api';

interface EmpresaFormModalProps {
  open: boolean;
  onClose: () => void;
  empresaEdicao?: Empresa | null;
  matrizesDisponiveis: Empresa[];
  onSaved: (empresa: Empresa) => void;
}

export function EmpresaFormModal({
  open,
  onClose,
  empresaEdicao,
  matrizesDisponiveis,
  onSaved,
}: EmpresaFormModalProps) {
  const { notify } = useToast();
  const [nome, setNome] = useState('');
  const [apelidoUnidade, setApelidoUnidade] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [telefone, setTelefone] = useState('');
  const [endereco, setEndereco] = useState('');
  const [matrizId, setMatrizId] = useState<string>('');
  const [horarioAbertura, setHorarioAbertura] = useState('08:00');
  const [horarioFechamento, setHorarioFechamento] = useState('20:00');
  const [intervaloMinutos, setIntervaloMinutos] = useState(60);
  const [diasSelecionados, setDiasSelecionados] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErro(null);
    if (empresaEdicao) {
      setNome(empresaEdicao.nome);
      setApelidoUnidade(empresaEdicao.apelidoUnidade ?? '');
      setCnpj(empresaEdicao.cnpj);
      setTelefone(empresaEdicao.telefone ?? '');
      setEndereco(empresaEdicao.endereco ?? '');
      setMatrizId(empresaEdicao.matrizId ? String(empresaEdicao.matrizId) : '');
      setHorarioAbertura(empresaEdicao.horarioAbertura);
      setHorarioFechamento(empresaEdicao.horarioFechamento);
      setIntervaloMinutos(empresaEdicao.intervaloMinutos);
      setDiasSelecionados(empresaEdicao.diasFuncionamento.split(',').map(Number));
    } else {
      setNome('');
      setApelidoUnidade('');
      setCnpj('');
      setTelefone('');
      setEndereco('');
      setMatrizId('');
      setHorarioAbertura('08:00');
      setHorarioFechamento('20:00');
      setIntervaloMinutos(60);
      setDiasSelecionados([1, 2, 3, 4, 5, 6]);
    }
  }, [open, empresaEdicao]);

  if (!open) return null;

  const toggleDia = (dia: number) => {
    setDiasSelecionados((prev) =>
      prev.includes(dia)
        ? prev.filter((d) => d !== dia)
        : [...prev, dia].sort((a, b) => a - b),
    );
  };

  const matrizesElegiveis = matrizesDisponiveis.filter(
    (m) => m.matrizId === null && m.ativa && m.id !== empresaEdicao?.id,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (diasSelecionados.length === 0) {
      setErro('Selecione pelo menos um dia de funcionamento.');
      return;
    }

    setSalvando(true);
    try {
      const base = {
        nome: nome.trim(),
        apelidoUnidade: apelidoUnidade.trim() || undefined,
        cnpj: cnpj.trim(),
        telefone: telefone.trim() || undefined,
        endereco: endereco.trim() || undefined,
        horarioAbertura,
        horarioFechamento,
        intervaloMinutos,
        diasFuncionamento: diasSelecionados.join(','),
      };

      const salva = empresaEdicao
        ? await empresasApi.atualizar(empresaEdicao.id, {
            ...base,
            matrizId: matrizId ? Number(matrizId) : null,
          })
        : await empresasApi.criar({
            ...base,
            matrizId: matrizId ? Number(matrizId) : undefined,
          });

      notify({
        variant: 'success',
        title: empresaEdicao ? 'Barbearia atualizada' : 'Barbearia cadastrada',
        description: `${salva.nome}${salva.apelidoUnidade ? ` — ${salva.apelidoUnidade}` : ''} salva com sucesso.`,
      });
      onSaved(salva);
      onClose();
    } catch (err) {
      setErro(
        err instanceof ApiError ? err.message : 'Erro ao salvar dados da barbearia.',
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C0D]/60 p-4 backdrop-blur-[2px]">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#C8C0A2] bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EAE3D8] bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#211C0D]">
              {empresaEdicao ? 'Editar Unidade / Barbearia' : 'Cadastrar Barbearia ou Filial'}
            </h2>
            <p className="text-xs text-[#605C4E]">
              Operação exclusiva do Administrador · Isolamento de dados mantido por unidade
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#605C4E] hover:bg-[#F4F0DC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {erro ? (
            <div className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3.5 py-2.5 text-xs font-medium text-[#7F2222]">
              {erro}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Nome da Barbearia / Rede *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Barbearia Dom Bigode"
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Nome da Unidade (Matriz / Filial)
              </label>
              <input
                type="text"
                value={apelidoUnidade}
                onChange={(e) => setApelidoUnidade(e.target.value)}
                placeholder="Ex: Matriz Savassi ou Filial Centro"
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                CNPJ *
              </label>
              <input
                type="text"
                required
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="12.345.678/0001-01"
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Telefone da Recepção
              </label>
              <input
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(31) 3222-1100"
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Vinculada a qual Matriz?
              </label>
              <select
                value={matrizId}
                onChange={(e) => setMatrizId(e.target.value)}
                disabled={Boolean(empresaEdicao?.filiais && empresaEdicao.filiais.length > 0)}
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white disabled:opacity-60"
              >
                <option value="">Nenhuma (É Matriz ou Unidade Independente)</option>
                {matrizesElegiveis.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                    {m.apelidoUnidade ? ` (${m.apelidoUnidade})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Endereço
              </label>
              <input
                type="text"
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                placeholder="Rua, número e bairro"
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 border-t border-[#ECE6CE] pt-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Abertura
              </label>
              <input
                type="time"
                required
                value={horarioAbertura}
                onChange={(e) => setHorarioAbertura(e.target.value)}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Fechamento
              </label>
              <input
                type="time"
                required
                value={horarioFechamento}
                onChange={(e) => setHorarioFechamento(e.target.value)}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3E3929]">
                Passo da Grade
              </label>
              <select
                value={intervaloMinutos}
                onChange={(e) => setIntervaloMinutos(Number(e.target.value))}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
              >
                <option value={15}>15 minutos</option>
                <option value={20}>20 minutos</option>
                <option value={30}>30 minutos</option>
                <option value={60}>60 minutos</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3E3929]">
              Dias de Funcionamento
            </label>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 0].map((dia) => {
                const ativo = diasSelecionados.includes(dia);
                return (
                  <button
                    key={dia}
                    type="button"
                    onClick={() => toggleDia(dia)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      ativo
                        ? 'border-[#211C0D] bg-[#211C0D] text-[#F8F5E3]'
                        : 'border-[#C8C0A2] bg-[#F8F5E3] text-[#605C4E] hover:bg-[#ECE6CE]'
                    }`}
                  >
                    {NOMES_DIAS_SEMANA[dia]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#EAE3D8] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#C8C0A2] bg-white px-4 py-2 text-sm font-medium text-[#3E3929] hover:bg-[#F8F5E3]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="rounded-lg bg-[#211C0D] px-5 py-2 text-sm font-semibold text-[#F8F5E3] hover:bg-[#332C15] disabled:opacity-60"
            >
              {salvando ? 'Salvando...' : empresaEdicao ? 'Salvar alterações' : 'Cadastrar unidade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
