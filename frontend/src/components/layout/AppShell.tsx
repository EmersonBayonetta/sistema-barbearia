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
import { AtelierRule, BrandDivider, BrandLogo } from '../ui/BrandMark';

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
    <div className="flex h-full flex-col bg-[#211C0D] text-[#F8F5E3]">
      <AtelierRule />

      <div className="border-b border-[#383018] px-5 py-4">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-24 w-24 drop-shadow-[0_2px_10px_rgba(241,176,20,0.18)]" />
          <div className="mt-2 w-full">
            <BrandDivider label="RECEPÇÃO & AGENDA" tone="dark" />
          </div>
        </div>
      </div>

      <div className="border-b border-[#383018] bg-[#1A160A] px-4 py-3.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B7B099]">
          Unidade em operação
        </p>
        {carregandoEmpresa ? (
          <div className="mt-1.5 h-5 w-40 animate-pulse rounded bg-[#322B14]" />
        ) : empresa ? (
          <div className="mt-2 flex items-start gap-2.5 border-l-2 border-[#F1B014] pl-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#F8F5E3]">
                {empresa.apelidoUnidade || empresa.nome}
              </p>
              <p className="truncate text-[11px] text-[#C5BEA6]">
                {empresa.matriz
                  ? `${empresa.matriz.nome} · Filial`
                  : empresa.apelidoUnidade
                    ? empresa.nome
                    : 'Unidade principal'}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-xs text-[#F4A69E]">Unidade não carregada</p>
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
                `group relative flex items-center gap-3 rounded-lg border px-3 py-2.5 transition ${
                  isActive
                    ? 'border-[#F1B014]/45 bg-[#2E2712] text-[#F8F5E3] shadow-inner'
                    : 'border-transparent text-[#D6D0BA] hover:bg-[#2A2310] hover:text-[#F8F5E3]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span
                      className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-[#F1B014]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <Icone
                    className={`h-4.5 w-4.5 shrink-0 ${
                      isActive
                        ? 'text-[#F1B014]'
                        : 'text-[#A39B83] group-hover:text-[#F1B014]'
                    }`}
                    strokeWidth={1.7}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-tight">{item.label}</p>
                    <p className="mt-0.5 text-[11px] leading-tight text-[#A39B83]">
                      {item.sublabel}
                    </p>
                  </div>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#383018] p-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F1B014] px-3 py-2.5 text-sm font-bold text-[#211C0D] transition hover:bg-[#F5BE38]"
        >
          <ArrowLeftRight className="h-4 w-4" />
          Alterar empresa
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen text-[#211C0D]">
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {conteudoSidebar}
      </aside>

      {menuMobileAberto ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setMenuMobileAberto(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMenuMobileAberto(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-[#D6D0BA] hover:bg-[#322B14]"
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </button>
            {conteudoSidebar}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6BC] bg-[#F8F5E3]/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuMobileAberto(true)}
              className="rounded-lg border border-[#C8C0A2] bg-[#FFFDF5] p-2 text-[#211C0D] lg:hidden"
              aria-label="Abrir menu lateral"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E6C775] bg-[#FEF6DC] px-2.5 py-0.5 text-xs font-bold text-[#6E4A00]">
                  <Building2 className="h-3.5 w-3.5 text-[#9C6B00]" />
                  {empresa ? formatarNomeUnidade(empresa) : 'Carregando unidade...'}
                </span>
                {empresa && !empresa.ativa ? (
                  <span className="rounded-md border border-[#EAB8B0] bg-[#FDF0EE] px-2 py-0.5 text-[11px] font-semibold text-[#9B2C2C]">
                    Unidade inativa (somente leitura)
                  </span>
                ) : null}
              </div>
              {empresa ? (
                <p className="mt-0.5 truncate text-[11px] text-[#605C4E]">
                  Expediente:{' '}
                  <span className="tabular-nums-mono font-semibold text-[#211C0D]">
                    {empresa.horarioAbertura}–{empresa.horarioFechamento}
                  </span>{' '}
                  · 1º Turno 08h–14h · 2º Turno 14h–20h
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!apiOnline ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAB8B0] bg-[#FDF0EE] px-2.5 py-1 text-[11px] font-semibold text-[#9B2C2C]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9B2C2C]" />
                Sem conexão com o servidor
              </span>
            ) : null}

            <span className="hidden items-center rounded-full border border-[#D4CCB0] bg-[#FFFDF5] px-2.5 py-1 text-[11px] font-medium text-[#605C4E] sm:inline-flex">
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
              <div className="h-24 animate-pulse rounded-xl border border-[#DDD6BC] bg-white" />
              <div className="h-96 animate-pulse rounded-xl border border-[#DDD6BC] bg-white" />
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
