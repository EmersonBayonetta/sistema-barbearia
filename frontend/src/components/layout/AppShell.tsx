import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  CalendarDays,
  Menu,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ApiError, empresasApi, healthApi, subscribeApiHealth } from '../../lib/api';
import { formatarNomeUnidade } from '../../lib/formatters';
import type { Empresa } from '../../types/api';
import { ApiErrorBanner } from '../ui/ApiErrorBanner';
import { BrandDivider, BrandLogo } from '../ui/BrandMark';

export function AppShell() {
  const { empresaId } = useParams();
  const idNum = Number(empresaId);
  const navigate = useNavigate();

  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [carregandoEmpresa, setCarregandoEmpresa] = useState(true);
  const [erroEmpresa, setErroEmpresa] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean>(true);
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);

  const carregarEmpresa = async () => {
    if (!Number.isInteger(idNum) || idNum <= 0) {
      navigate('/', { replace: true });
      return;
    }

    setCarregandoEmpresa(true);
    setErroEmpresa(null);
    try {
      const dados = await empresasApi.buscarPorId(idNum);
      setEmpresa(dados);
      setApiOnline(true);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 404) {
        navigate('/', { replace: true });
        return;
      }
      setApiOnline(false);
      setErroEmpresa(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar os dados da unidade.',
      );
    } finally {
      setCarregandoEmpresa(false);
    }
  };

  useEffect(() => {
    void carregarEmpresa();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idNum]);

  useEffect(() => {
    const unsubscribe = subscribeApiHealth(setApiOnline);
    const timer = window.setInterval(async () => {
      try {
        await healthApi.verificar();
        setApiOnline(true);
      } catch {
        setApiOnline(false);
      }
    }, 30_000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, []);

  // Menu lateral seguindo integralmente o Ponto Fixo 3 do PDF:
  // Dashboard inicial + Agendamento, Cliente, Profissional e Serviço
  const itensMenu = [
    {
      to: `/empresa/${idNum}/dashboard`,
      label: 'Dashboard',
      sublabel: 'Não finalizados & gráfico',
      icon: BarChart3,
    },
    {
      to: `/empresa/${idNum}/agendamentos`,
      label: 'Agendamento',
      sublabel: 'Calendário & visão geral',
      icon: CalendarDays,
    },
    {
      to: `/empresa/${idNum}/clientes`,
      label: 'Cliente',
      sublabel: 'Busca & histórico',
      icon: Users,
    },
    {
      to: `/empresa/${idNum}/profissionais`,
      label: 'Profissional',
      sublabel: 'Equipe, turnos & imprevistos',
      icon: UserCheck,
    },
    {
      to: `/empresa/${idNum}/servicos`,
      label: 'Serviço',
      sublabel: 'Preços & histórico',
      icon: Sparkles,
    },
  ];

  const conteudoSidebar = (
    <div className="flex h-full flex-col border-r border-[#1E242C] bg-[#0F1318] text-[#F9FAFB]">
      <div className="border-b border-[#1E242C] px-5 py-5">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-18 w-22" />
          <div className="mt-3 w-full">
            <BrandDivider label="RECEPÇÃO & AGENDA" tone="dark" />
          </div>
        </div>
      </div>

      <div className="border-b border-[#1E242C] px-4 py-3.5">
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#6B7280]">
          Unidade em operação
        </p>
        {carregandoEmpresa ? (
          <div className="mt-2 h-9 animate-pulse rounded-lg bg-[#1A2028]" />
        ) : empresa ? (
          <div className="mt-2 rounded-lg border border-[#1E252E] bg-[#161B22] px-3 py-2">
            <p className="truncate text-sm font-medium text-white">
              {empresa.apelidoUnidade || empresa.nome}
            </p>
            <p className="truncate text-[11px] text-[#8B95A5]">
              {empresa.matriz
                ? `${empresa.matriz.nome} · Filial`
                : empresa.apelidoUnidade
                  ? empresa.nome
                  : 'Unidade principal'}
            </p>
          </div>
        ) : (
          <p className="mt-1 text-xs text-rose-400">Unidade não carregada</p>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {itensMenu.map((item) => {
          const Icone = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuMobileAberto(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2.5 transition ${
                  isActive
                    ? 'bg-[#1E252E] text-white'
                    : 'text-[#8B95A5] hover:bg-[#161B22] hover:text-[#E5E7EB]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icone
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[#6B7280] group-hover:text-[#D1D5DB]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium leading-tight">{item.label}</p>
                    <p className="mt-0.5 text-[11px] leading-tight text-[#6B7280]">
                      {item.sublabel}
                    </p>
                  </div>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#1E242C] p-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#28303B] bg-[#161B22] px-3 py-2 text-xs font-medium text-[#E5E7EB] transition hover:bg-[#1E252E] hover:text-white"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-[#8B95A5]" />
          Alterar empresa
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#111827]">
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {conteudoSidebar}
      </aside>

      {menuMobileAberto ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMenuMobileAberto(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMenuMobileAberto(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-[#8B95A5] hover:bg-[#1E252E] hover:text-white"
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </button>
            {conteudoSidebar}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuMobileAberto(true)}
              className="rounded-lg border border-[#E5E7EB] bg-white p-2 text-[#111827] hover:bg-[#F9FAFB] lg:hidden"
              aria-label="Abrir menu lateral"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F3F4F6] px-2.5 py-0.5 text-xs font-medium text-[#111827]">
                  <Building2 className="h-3.5 w-3.5 text-[#6B7280]" />
                  {empresa ? formatarNomeUnidade(empresa) : 'Carregando unidade...'}
                </span>
                {empresa && !empresa.ativa ? (
                  <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                    Unidade inativa (somente leitura)
                  </span>
                ) : null}
              </div>
              {empresa ? (
                <p className="mt-1 truncate text-[11px] text-[#6B7280]">
                  Expediente:{' '}
                  <span className="tabular-nums-mono font-medium text-[#111827]">
                    {empresa.horarioAbertura}–{empresa.horarioFechamento}
                  </span>{' '}
                  · 1º Turno 08h–14h · 2º Turno 14h–20h
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!apiOnline ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                Sem conexão com o servidor
              </span>
            ) : null}

            <span className="hidden items-center rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#6B7280] sm:inline-flex">
              Atendimento / Recepção
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {erroEmpresa ? (
            <div className="mb-5">
              <ApiErrorBanner
                message={erroEmpresa}
                onRetry={carregarEmpresa}
                retrying={carregandoEmpresa}
              />
            </div>
          ) : null}

          {empresa ? (
            <Outlet context={{ empresa, recarregarEmpresa: carregarEmpresa }} />
          ) : carregandoEmpresa ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
              <div className="h-96 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
