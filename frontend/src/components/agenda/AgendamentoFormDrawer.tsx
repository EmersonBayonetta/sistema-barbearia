import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Clock,
  Phone,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  agendamentosApi,
  ApiError,
  clientesApi,
  profissionaisApi,
  servicosApi,
} from '../../lib/api';
import {
  formatarDataHoraCurta,
  formatarMoeda,
  formatarNomeCliente,
  formatarNomeUnidade,
  formatarRotuloTurno,
  formatarTelefone,
  obterHojeBrasilStr,
  obterPartesBrasil,
} from '../../lib/formatters';
import type {
  Agendamento,
  Cliente,
  DisponibilidadeResponse,
  Empresa,
  Profissional,
  Servico,
} from '../../types/api';
import { Drawer } from '../ui/Drawer';

interface AgendamentoFormDrawerProps {
  open: boolean;
  onClose: () => void;
  empresa: Empresa;
  agendamentoEdicao?: Agendamento | null;
  slotInicial?: { profissionalId: number; inicioIso: string } | null;
  dataPadrao?: string;
  onSaved: (agendamento: Agendamento) => void;
}

export function AgendamentoFormDrawer({
  open,
  onClose,
  empresa,
  agendamentoEdicao,
  slotInicial,
  dataPadrao,
  onSaved,
}: AgendamentoFormDrawerProps) {
  const { notify } = useToast();
  const ehEdicao = Boolean(agendamentoEdicao);

  // Catálogos da unidade
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(false);

  // Busca estilo autocomplete & cadastro inline de cliente (Nome + Sobrenome + Telefone obrigatórios)
  const [buscaCliente, setBuscaCliente] = useState('');
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const [clientesEncontrados, setClientesEncontrados] = useState<Cliente[]>([]);
  const [buscandoClientes, setBuscandoClientes] = useState(false);
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [mostrarNovoCliente, setMostrarNovoCliente] = useState(false);
  const [novoClienteNome, setNovoClienteNome] = useState('');
  const [novoClienteSobrenome, setNovoClienteSobrenome] = useState('');
  const [novoClienteTelefone, setNovoClienteTelefone] = useState('');
  const [novoClienteObs, setNovoClienteObs] = useState('');
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  const [erroNovoCliente, setErroNovoCliente] = useState<string | null>(null);
  const [clienteConflitoTelefone, setClienteConflitoTelefone] = useState<Cliente | null>(null);

  // Campos do agendamento
  const [servicoIds, setServicoIds] = useState<number[]>([]);
  const [profissionalId, setProfissionalId] = useState<number | ''>('');
  const [dataStr, setDataStr] = useState(dataPadrao || obterHojeBrasilStr());
  const [inicioIso, setInicioIso] = useState<string>('');
  const [observacoes, setObservacoes] = useState('');

  // Disponibilidade em tempo real
  const [disponibilidade, setDisponibilidade] = useState<DisponibilidadeResponse | null>(null);
  const [carregandoDisp, setCarregandoDisp] = useState(false);
  const [avisoHorarioIndisponivel, setAvisoHorarioIndisponivel] = useState<string | null>(null);

  // Envio
  const [salvando, setSalvando] = useState(false);
  const [erroSubmit, setErroSubmit] = useState<string | null>(null);

  // Inicializa estado quando o drawer abre
  useEffect(() => {
    if (!open) return;

    setErroSubmit(null);
    setErroNovoCliente(null);
    setAvisoHorarioIndisponivel(null);
    setClienteConflitoTelefone(null);
    setMostrarNovoCliente(false);
    setSugestoesAbertas(false);
    setClientesEncontrados([]);

    if (agendamentoEdicao) {
      const cli: Cliente = {
        id: agendamentoEdicao.cliente.id,
        nome: agendamentoEdicao.cliente.nome,
        sobrenome: agendamentoEdicao.cliente.sobrenome,
        telefone: agendamentoEdicao.cliente.telefone,
        observacoes: agendamentoEdicao.cliente.observacoes,
        criadoEm: '',
        empresaId: agendamentoEdicao.empresaId,
      };
      setClienteSelecionado(cli);
      setBuscaCliente(formatarNomeCliente(cli));
      setServicoIds(agendamentoEdicao.servicos.map((s) => s.servicoId));
      setProfissionalId(agendamentoEdicao.profissionalId);
      setDataStr(obterPartesBrasil(agendamentoEdicao.inicio).dataStr);
      setInicioIso(agendamentoEdicao.inicio);
      setObservacoes(agendamentoEdicao.observacoes ?? '');
    } else if (slotInicial) {
      setClienteSelecionado(null);
      setBuscaCliente('');
      setServicoIds([]);
      setProfissionalId(slotInicial.profissionalId);
      setDataStr(obterPartesBrasil(slotInicial.inicioIso).dataStr);
      setInicioIso(slotInicial.inicioIso);
      setObservacoes('');
    } else {
      setClienteSelecionado(null);
      setBuscaCliente('');
      setServicoIds([]);
      setProfissionalId('');
      setDataStr(dataPadrao || obterHojeBrasilStr());
      setInicioIso('');
      setObservacoes('');
    }

    const carregar = async () => {
      setCarregandoCatalogo(true);
      try {
        const [profs, srvs] = await Promise.all([
          profissionaisApi.listar(empresa.id, true),
          servicosApi.listar(empresa.id, true),
        ]);
        setProfissionais(profs);
        setServicos(srvs);
        if (!agendamentoEdicao && !slotInicial && profs.length > 0) {
          setProfissionalId(profs[0].id);
        }
      } catch (err) {
        setErroSubmit(
          err instanceof ApiError
            ? err.message
            : 'Erro ao carregar profissionais e serviços.',
        );
      } finally {
        setCarregandoCatalogo(false);
      }
    };
    void carregar();
  }, [open, empresa.id, agendamentoEdicao, slotInicial, dataPadrao]);

  // Busca somente quando o usuário digitar no input (autocomplete sem lista permanente aberta)
  useEffect(() => {
    if (!open || clienteSelecionado || mostrarNovoCliente) return;
    const termo = buscaCliente.trim();
    if (!termo) {
      setClientesEncontrados([]);
      setSugestoesAbertas(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setBuscandoClientes(true);
      setSugestoesAbertas(true);
      try {
        const lista = await clientesApi.listar(empresa.id, termo);
        setClientesEncontrados(lista);
      } catch {
        setClientesEncontrados([]);
      } finally {
        setBuscandoClientes(false);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [open, empresa.id, buscaCliente, clienteSelecionado, mostrarNovoCliente]);

  const resumoServicos = useMemo(() => {
    const selecionados = servicos.filter((s) => servicoIds.includes(s.id));
    const duracao = selecionados.reduce((acc, s) => acc + s.duracaoMinutos, 0);
    const valor = selecionados.reduce((acc, s) => acc + s.preco, 0);
    return { selecionados, duracao, valor };
  }, [servicos, servicoIds]);

  // Consulta disponibilidade sempre que data, serviço ou profissional mudarem
  useEffect(() => {
    if (!open || !dataStr) return;
    const carregarDisp = async () => {
      setCarregandoDisp(true);
      try {
        const resp = await agendamentosApi.disponibilidade(empresa.id, {
          data: dataStr,
          servicoIds: servicoIds.length > 0 ? servicoIds : undefined,
          duracaoMinutos:
            servicoIds.length === 0 ? empresa.intervaloMinutos : undefined,
          profissionalId: typeof profissionalId === 'number' ? profissionalId : undefined,
          ignorarAgendamentoId: agendamentoEdicao?.id,
        });
        setDisponibilidade(resp);
      } catch {
        setDisponibilidade(null);
      } finally {
        setCarregandoDisp(false);
      }
    };
    void carregarDisp();
  }, [
    open,
    empresa.id,
    empresa.intervaloMinutos,
    dataStr,
    servicoIds,
    profissionalId,
    agendamentoEdicao?.id,
  ]);

  const infoProfissionalDisponibilidade = useMemo(() => {
    if (!disponibilidade || disponibilidade.fechado || typeof profissionalId !== 'number') {
      return null;
    }
    return disponibilidade.profissionais.find((p) => p.profissionalId === profissionalId) ?? null;
  }, [disponibilidade, profissionalId]);

  const horariosDoProfissional = infoProfissionalDisponibilidade?.horariosLivres ?? [];

  useEffect(() => {
    if (
      !open ||
      carregandoDisp ||
      !disponibilidade ||
      disponibilidade.data !== dataStr ||
      typeof profissionalId !== 'number' ||
      !inicioIso
    ) {
      return;
    }

    const mesmosServicosOriginais =
      Boolean(agendamentoEdicao) &&
      servicoIds.length === agendamentoEdicao!.servicos.length &&
      servicoIds.every((id) => agendamentoEdicao!.servicos.some((s) => s.servicoId === id));

    const mantendoOriginalIntacto =
      Boolean(agendamentoEdicao) &&
      inicioIso === agendamentoEdicao!.inicio &&
      profissionalId === agendamentoEdicao!.profissionalId &&
      mesmosServicosOriginais;

    if (mantendoOriginalIntacto) {
      return;
    }

    const slotAindaValido =
      !disponibilidade.fechado &&
      horariosDoProfissional.some((slot) => slot.inicioIso === inicioIso);

    if (!slotAindaValido) {
      const horaAntiga = obterPartesBrasil(inicioIso).horaStr;
      const duracao = resumoServicos.duracao || empresa.intervaloMinutos;
      setAvisoHorarioIndisponivel(
        `O horário ${horaAntiga} não comporta ${duracao} min dentro do turno ou está indisponível nesta data. Selecione um horário livre abaixo.`,
      );
      setInicioIso('');
    }
  }, [
    open,
    carregandoDisp,
    disponibilidade,
    dataStr,
    profissionalId,
    inicioIso,
    horariosDoProfissional,
    agendamentoEdicao,
    servicoIds,
    resumoServicos.duracao,
    empresa.intervaloMinutos,
  ]);

  const abrirCadastroRapidoCliente = () => {
    const texto = buscaCliente.trim();
    const soDigitos = texto.replace(/\D/g, '');
    setErroNovoCliente(null);
    setClienteConflitoTelefone(null);
    setSugestoesAbertas(false);

    if (soDigitos.length >= 6 && soDigitos.length === texto.replace(/[\s()-]/g, '').length) {
      setNovoClienteTelefone(texto);
      setNovoClienteNome('');
      setNovoClienteSobrenome('');
    } else {
      const partes = texto.split(/\s+/).filter(Boolean);
      setNovoClienteNome(partes[0] ?? '');
      setNovoClienteSobrenome(partes.slice(1).join(' '));
      setNovoClienteTelefone('');
    }
    setNovoClienteObs('');
    setMostrarNovoCliente(true);
  };

  const handleCriarClienteRapido = async () => {
    if (!novoClienteNome.trim()) {
      setErroNovoCliente('Informe o nome do cliente.');
      return;
    }
    if (!novoClienteSobrenome.trim()) {
      setErroNovoCliente('Informe o sobrenome do cliente.');
      return;
    }
    if (!novoClienteTelefone.trim()) {
      setErroNovoCliente('Informe o telefone com DDD.');
      return;
    }

    setSalvandoCliente(true);
    setErroNovoCliente(null);
    setClienteConflitoTelefone(null);

    try {
      const criado = await clientesApi.criar(empresa.id, {
        nome: novoClienteNome.trim(),
        sobrenome: novoClienteSobrenome.trim(),
        telefone: novoClienteTelefone.trim(),
        observacoes: novoClienteObs.trim() || undefined,
      });
      setClienteSelecionado(criado);
      setBuscaCliente(formatarNomeCliente(criado));
      setMostrarNovoCliente(false);
      setSugestoesAbertas(false);
      notify({
        variant: 'success',
        title: 'Cliente cadastrado',
        description: `${formatarNomeCliente(criado)} foi selecionado no agendamento.`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        setErroNovoCliente(err.message);
        const digitos = novoClienteTelefone.replace(/\D/g, '');
        if (digitos.length >= 8) {
          try {
            const existentes = await clientesApi.listar(empresa.id, digitos);
            if (existentes.length > 0) {
              setClienteConflitoTelefone(existentes[0]);
            }
          } catch {
            // ignora falha secundária
          }
        }
      } else {
        setErroNovoCliente(
          err instanceof ApiError ? err.message : 'Erro ao cadastrar cliente.',
        );
      }
    } finally {
      setSalvandoCliente(false);
    }
  };

  // Valor único e duração de 1h por serviço ou combo
  const selecionarServicoUnico = (id: number) => {
    setServicoIds([id]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErroSubmit(null);

    if (!clienteSelecionado) {
      setErroSubmit('Selecione ou cadastre o cliente antes de confirmar.');
      return;
    }
    if (typeof profissionalId !== 'number') {
      setErroSubmit('Selecione o profissional.');
      return;
    }
    if (servicoIds.length === 0) {
      setErroSubmit('Selecione o serviço ou combo desejado.');
      return;
    }
    if (!inicioIso) {
      setErroSubmit('Escolha um horário disponível.');
      return;
    }

    setSalvando(true);
    try {
      const resultado = agendamentoEdicao
        ? await agendamentosApi.atualizar(empresa.id, agendamentoEdicao.id, {
            clienteId: clienteSelecionado.id,
            profissionalId,
            servicoIds,
            inicio: inicioIso,
            observacoes: observacoes.trim() || undefined,
          })
        : await agendamentosApi.criar(empresa.id, {
            clienteId: clienteSelecionado.id,
            profissionalId,
            servicoIds,
            inicio: inicioIso,
            observacoes: observacoes.trim() || undefined,
          });

      notify({
        variant: 'success',
        title: ehEdicao ? 'Agendamento atualizado' : 'Agendamento confirmado',
        description: `${formatarNomeCliente(resultado.cliente)} às ${obterPartesBrasil(resultado.inicio).horaStr} com ${resultado.profissional.nome}.`,
      });
      onSaved(resultado);
      onClose();
    } catch (err) {
      setErroSubmit(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar o agendamento.',
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={ehEdicao ? 'Reagendar / Editar Atendimento' : 'Novo Agendamento Rápido'}
      subtitle={`Unidade ativa: ${formatarNomeUnidade(empresa)}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#605C4E]">
            {resumoServicos.duracao > 0 ? (
              <span>
                Valor único:{' '}
                <strong className="tabular-nums-mono text-[#1E5B3A]">
                  {formatarMoeda(resumoServicos.valor)}
                </strong>{' '}
                ·{' '}
                <strong className="tabular-nums-mono text-[#211C0D]">
                  {resumoServicos.duracao} min
                </strong>
              </span>
            ) : (
              <span>Selecione um serviço ou combo</span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              className="rounded-lg border border-[#C8C0A2] bg-white px-4 py-2 text-sm font-medium text-[#3E3929] hover:bg-[#F4F0DC]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-agendamento-rapido"
              disabled={salvando || carregandoCatalogo}
              className="rounded-lg bg-[#211C0D] px-5 py-2 text-sm font-semibold text-[#F8F5E3] transition hover:bg-[#332C15] disabled:opacity-60"
            >
              {salvando
                ? 'Salvando...'
                : ehEdicao
                  ? 'Salvar Alterações'
                  : 'Confirmar Agendamento'}
            </button>
          </div>
        </div>
      }
    >
      <form id="form-agendamento-rapido" onSubmit={handleSubmit} className="space-y-6">
        {erroSubmit ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#EAB8B0] bg-[#FDF0EE] px-4 py-3 text-xs font-medium text-[#7F2222]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erroSubmit}</span>
          </div>
        ) : null}

        {/* 1. CLIENTE: Input de busca estilo autocomplete + Cadastro inline com Sobrenome obrigatório */}
        <section className="rounded-xl border border-[#DDD6BC] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#605C4E]">
              1. Cliente
            </h3>
            {!clienteSelecionado && !mostrarNovoCliente ? (
              <button
                type="button"
                onClick={abrirCadastroRapidoCliente}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B47D00] hover:text-[#7C4C13]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Novo cliente
              </button>
            ) : null}
          </div>

          {clienteSelecionado ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#B6DAC6] bg-[#F2FAF5] px-3.5 py-2.5">
              <div>
                <p className="text-sm font-semibold text-[#16462B]">
                  {formatarNomeCliente(clienteSelecionado)}
                </p>
                <p className="tabular-nums-mono text-xs text-[#2B6B46]">
                  {formatarTelefone(clienteSelecionado.telefone)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setClienteSelecionado(null);
                  setBuscaCliente('');
                }}
                className="rounded-md border border-[#B6DAC6] bg-white px-2.5 py-1 text-xs font-medium text-[#16462B] hover:bg-[#E7F4EC]"
              >
                Trocar
              </button>
            </div>
          ) : mostrarNovoCliente ? (
            <div className="mt-3 space-y-3 rounded-lg border border-[#E6C775] bg-[#FDF9F1] p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#6E4A00]">
                  Cadastro rápido sem sair do agendamento
                </p>
                <button
                  type="button"
                  onClick={() => setMostrarNovoCliente(false)}
                  className="rounded p-1 text-[#605C4E] hover:bg-white"
                  aria-label="Voltar para busca"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#605C4E]">
                    Nome *
                  </label>
                  <input
                    type="text"
                    required
                    value={novoClienteNome}
                    onChange={(e) => setNovoClienteNome(e.target.value)}
                    placeholder="Ex: João"
                    className="w-full rounded-lg border border-[#C8C0A2] bg-white px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#605C4E]">
                    Sobrenome *
                  </label>
                  <input
                    type="text"
                    required
                    value={novoClienteSobrenome}
                    onChange={(e) => setNovoClienteSobrenome(e.target.value)}
                    placeholder="Ex: Silva"
                    className="w-full rounded-lg border border-[#C8C0A2] bg-white px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#605C4E]">
                    Telefone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={novoClienteTelefone}
                    onChange={(e) => setNovoClienteTelefone(e.target.value)}
                    placeholder="(31) 99999-8888"
                    className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-white px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#605C4E]">
                    Observação (opcional)
                  </label>
                  <input
                    type="text"
                    value={novoClienteObs}
                    onChange={(e) => setNovoClienteObs(e.target.value)}
                    placeholder="Ex: Prefere máquina 2"
                    className="w-full rounded-lg border border-[#C8C0A2] bg-white px-3 py-2 text-sm outline-none focus:border-[#B47D00]"
                  />
                </div>
              </div>

              {erroNovoCliente ? (
                <div className="space-y-2 rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] p-2.5 text-xs text-[#7F2222]">
                  <p className="font-medium">{erroNovoCliente}</p>
                  {clienteConflitoTelefone ? (
                    <button
                      type="button"
                      onClick={() => {
                        setClienteSelecionado(clienteConflitoTelefone);
                        setBuscaCliente(formatarNomeCliente(clienteConflitoTelefone));
                        setMostrarNovoCliente(false);
                      }}
                      className="rounded-md border border-[#B6DAC6] bg-white px-2.5 py-1 font-semibold text-[#16462B] hover:bg-[#F2FAF5]"
                    >
                      Usar cliente já cadastrado: {formatarNomeCliente(clienteConflitoTelefone)}
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMostrarNovoCliente(false)}
                  className="rounded-lg border border-[#C8C0A2] bg-white px-3 py-1.5 text-xs font-medium text-[#605C4E]"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleCriarClienteRapido}
                  disabled={salvandoCliente}
                  className="rounded-lg bg-[#F1B014] px-3.5 py-1.5 text-xs font-bold text-[#211C0D] hover:bg-[#F5BE38] disabled:opacity-60"
                >
                  {salvandoCliente ? 'Salvando...' : 'Salvar e selecionar'}
                </button>
              </div>
            </div>
          ) : (
            <div className="relative mt-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#605C4E]" />
                <input
                  type="text"
                  value={buscaCliente}
                  onChange={(e) => setBuscaCliente(e.target.value)}
                  onFocus={() => {
                    if (buscaCliente.trim()) setSugestoesAbertas(true);
                  }}
                  placeholder="Digite o nome, sobrenome ou telefone do cliente..."
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] py-2.5 pl-9 pr-8 text-sm outline-none transition focus:border-[#B47D00] focus:bg-white"
                  autoComplete="off"
                />
                {buscaCliente ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBuscaCliente('');
                      setClientesEncontrados([]);
                      setSugestoesAbertas(false);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#605C4E] hover:bg-[#ECE6CE]"
                    aria-label="Limpar busca de cliente"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {sugestoesAbertas && buscaCliente.trim() ? (
                <div className="mt-1.5 max-h-48 divide-y divide-[#ECE6CE] overflow-y-auto rounded-lg border border-[#C8C0A2] bg-white shadow-lg">
                  {buscandoClientes ? (
                    <p className="px-3 py-3 text-xs text-[#605C4E]">Buscando clientes...</p>
                  ) : clientesEncontrados.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3">
                      <span className="text-xs text-[#605C4E]">
                        Nenhum cliente encontrado para &ldquo;{buscaCliente}&rdquo;.
                      </span>
                      <button
                        type="button"
                        onClick={abrirCadastroRapidoCliente}
                        className="inline-flex items-center gap-1 rounded-md bg-[#F1B014] px-2.5 py-1 text-xs font-bold text-[#211C0D] hover:bg-[#F5BE38]"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Cadastrar agora
                      </button>
                    </div>
                  ) : (
                    clientesEncontrados.map((cli) => {
                      const ultimo = cli.agendamentos?.[0];
                      return (
                        <button
                          key={cli.id}
                          type="button"
                          onClick={() => {
                            setClienteSelecionado(cli);
                            setBuscaCliente(formatarNomeCliente(cli));
                            setSugestoesAbertas(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-[#FEF6DC]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#211C0D]">
                              {formatarNomeCliente(cli)}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#605C4E]">
                              <span className="tabular-nums-mono inline-flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {formatarTelefone(cli.telefone)}
                              </span>
                              {ultimo ? (
                                <span className="tabular-nums-mono text-[11px] text-[#6E4A00]">
                                  Último: {formatarDataHoraCurta(ultimo.inicio)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <span className="shrink-0 text-[11px] font-semibold text-[#B47D00]">
                            Selecionar
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* 2. SERVIÇOS (Seleção única por atendimento — 1h e valor único) */}
        <section className="rounded-xl border border-[#DDD6BC] bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#605C4E]">
              2. Serviço / Combo
            </h3>
            {resumoServicos.duracao > 0 ? (
              <span className="tabular-nums-mono inline-flex items-center gap-1 text-xs font-semibold text-[#6E4A00]">
                <Clock className="h-3.5 w-3.5" />
                {resumoServicos.duracao} min · {formatarMoeda(resumoServicos.valor)}
              </span>
            ) : null}
          </div>

          {servicos.length === 0 ? (
            <p className="mt-3 text-xs text-[#605C4E]">
              Nenhum serviço ativo cadastrado nesta unidade.
            </p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {servicos.map((srv) => {
                const marcado = servicoIds.includes(srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => selecionarServicoUnico(srv.id)}
                    className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition ${
                      marcado
                        ? 'border-[#B47D00] bg-[#FEF6DC] ring-1 ring-[#B47D00]/30'
                        : 'border-[#DDD6BC] bg-[#F8F5E3] hover:border-[#C8C0A2] hover:bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-[#211C0D]">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#B47D00]" />
                        <span className="truncate">{srv.nome}</span>
                      </p>
                      <p className="tabular-nums-mono mt-0.5 text-xs text-[#605C4E]">
                        {srv.duracaoMinutos} min · {formatarMoeda(srv.preco)}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                        marcado
                          ? 'border-[#211C0D] bg-[#211C0D] text-[#F1B014]'
                          : 'border-[#C9BFB2] bg-white'
                      }`}
                    >
                      {marcado ? <Check className="h-3 w-3" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. PROFISSIONAL, DATA E HORÁRIO LIVRE */}
        <section className="space-y-4 rounded-xl border border-[#DDD6BC] bg-white p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#605C4E]">
            3. Profissional e Horário Disponível
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#605C4E]">
                Barbeiro *
              </label>
              <select
                value={profissionalId}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : '';
                  setProfissionalId(val);
                  setInicioIso('');
                  setAvisoHorarioIndisponivel(null);
                }}
                className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              >
                <option value="">Selecione...</option>
                {profissionais.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} · {formatarRotuloTurno(p.turno)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#605C4E]">
                Data *
              </label>
              <input
                type="date"
                value={dataStr}
                onChange={(e) => {
                  setDataStr(e.target.value);
                  setInicioIso('');
                  setAvisoHorarioIndisponivel(null);
                }}
                className="tabular-nums-mono w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
              />
            </div>
          </div>

          {infoProfissionalDisponibilidade &&
          infoProfissionalDisponibilidade.bloqueios.length > 0 ? (
            <div className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3 py-2 text-xs text-[#7F2222]">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Imprevisto / saída registrada nesta data:
              </p>
              <ul className="mt-1 space-y-0.5 pl-5 list-disc">
                {infoProfissionalDisponibilidade.bloqueios.map((bl) => (
                  <li key={bl.id}>
                    <span className="tabular-nums-mono font-semibold">
                      {obterPartesBrasil(bl.inicio).horaStr}–{obterPartesBrasil(bl.fim).horaStr}
                    </span>{' '}
                    · {bl.motivo}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#605C4E]">
                Horários livres{' '}
                {infoProfissionalDisponibilidade
                  ? `(${infoProfissionalDisponibilidade.turnoInicio}–${infoProfissionalDisponibilidade.turnoFim})`
                  : ''}
              </span>
              {inicioIso ? (
                <span className="tabular-nums-mono text-xs font-semibold text-[#1E5B3A]">
                  Selecionado: {obterPartesBrasil(inicioIso).horaStr}
                </span>
              ) : null}
            </div>

            {avisoHorarioIndisponivel ? (
              <p className="mb-2 rounded-lg border border-[#F0BD7A] bg-[#FEF3E2] px-3 py-2 text-xs font-medium text-[#9A4208]">
                {avisoHorarioIndisponivel}
              </p>
            ) : null}

            {carregandoDisp ? (
              <p className="text-xs text-[#605C4E]">Calculando disponibilidade...</p>
            ) : disponibilidade?.fechado ? (
              <p className="rounded-lg border border-[#F0BD7A] bg-[#FEF3E2] px-3 py-2 text-xs text-[#9A4208]">
                {disponibilidade.mensagem}
              </p>
            ) : typeof profissionalId !== 'number' ? (
              <p className="text-xs text-[#605C4E]">Selecione um barbeiro acima.</p>
            ) : horariosDoProfissional.length === 0 ? (
              <p className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3 py-2 text-xs text-[#7F2222]">
                Sem horários livres no turno deste profissional nesta data.
              </p>
            ) : (
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {horariosDoProfissional.map((slot) => {
                  const ativo = inicioIso === slot.inicioIso;
                  return (
                    <button
                      key={slot.inicioIso}
                      type="button"
                      onClick={() => {
                        setInicioIso(slot.inicioIso);
                        setAvisoHorarioIndisponivel(null);
                      }}
                      className={`tabular-nums-mono rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                        ativo
                          ? 'border-[#211C0D] bg-[#211C0D] text-[#F8F5E3]'
                          : 'border-[#DDD5C8] bg-[#F8F5E3] text-[#3B342E] hover:border-[#B47D00] hover:bg-[#FEF6DC]'
                      }`}
                    >
                      {slot.horario}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 4. OBSERVAÇÕES */}
        <section className="rounded-xl border border-[#DDD6BC] bg-white p-4">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#605C4E]">
            Observações do agendamento (opcional)
          </label>
          <textarea
            rows={2}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Ex: Cliente pediu toalha quente; atenção na lateral..."
            className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3] px-3 py-2 text-sm outline-none focus:border-[#B47D00] focus:bg-white"
          />
        </section>
      </form>
    </Drawer>
  );
}
