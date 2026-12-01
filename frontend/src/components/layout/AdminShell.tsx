import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  GitBranch,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { ApiError, empresasApi, healthApi, subscribeApiHealth } from '../../lib/api';
import { formatarNomeUnidade } from '../../lib/formatters';
import type { Empresa } from '../../types/api';
import { ApiErrorBanner } from '../ui/ApiErrorBanner';
import { BrandDivider, BrandLogo } from '../ui/BrandMark';

export function AdminShell() {
  const { empresaId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin, autenticarAdmin, sairModoAdmin } = useAdmin();

  const [pinInput, setPinInput] = useState('');
  const [validandoPin, setValidandoPin] = useState(false);
  const [erroPin, setErroPin] = useState<string | null>(null);

  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [carregandoEmpresas, setCarregandoEmpresas] = useState(true);
  const [erroEmpresas, setErroEmpresas] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState(true);
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);

  const carregarEmpresas = useCallback(async () => {
    setCarregandoEmpresas(true);
    setErroEmpresas(null);
    try {
      const lista = await empresasApi.listar(false);
      setEmpresas(lista);
      setApiOnline(true);
    } catch (err) {
      setApiOnline(false);
      setErroEmpresas(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar as unidades cadastradas.',
      );
    } finally {
      setCarregandoEmpresas(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      void carregarEmpresas();
    }
  }, [isAdmin, carregarEmpresas]);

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

  const empresaSelecionada = useMemo(() => {
    if (empresas.length === 0) return null;
    const idNum = Number(empresaId);
    if (Number.isInteger(idNum) && idNum > 0) {
      return empresas.find((e) => e.id === idNum) ?? empresas[0];
    }
    return empresas[0];
  }, [empresas, empresaId]);

  const handleLoginAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setErroPin('Digite a senha (PIN) de administrador.');
      return;
    }
    setValidandoPin(true);
    setErroPin(null);
    try {
      await autenticarAdmin(pinInput.trim());
      setPinInput('');
    } catch (err) {
      setErroPin(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível validar o PIN de administrador.',
      );
    } finally {
      setValidandoPin(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10 text-[#111827]">
        <div className="atelier-card w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
          <div className="border-b border-[#1E242C] bg-[#0F1318] px-6 py-6 text-center text-white">
            <div className="mx-auto flex h-20 w-24 items-center justify-center">
              <BrandLogo className="h-full w-full" />
            </div>
            <h1 className="font-editorial mt-3 text-xl font-semibold text-white">
              Painel Administrativo
            </h1>
            <div className="mx-auto mt-2 max-w-xs">
              <BrandDivider label="ACESSO EXCLUSIVO DA GESTÃO" tone="dark" />
            </div>
          </div>

          <form onSubmit={handleLoginAdmin} className="space-y-4 p-6">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#6B7280]">
                PIN do Administrador
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="password"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Digite o PIN..."
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] py-2.5 pl-9 pr-3 text-sm text-[#111827] outline-none transition focus:border-[#111827] focus:bg-white"
                />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[#6B7280]">
                <Lock className="h-3.5 w-3.5 text-[#9CA3AF]" />
                PIN padrão de acesso:{' '}
                <span className="tabular-nums-mono font-semibold text-[#111827]">1234</span>
              </p>
            </div>

            {erroPin ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {erroPin}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={validandoPin}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1F2937] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4 text-[#9CA3AF]" />
              {validandoPin ? 'Validando...' : 'Entrar no Painel Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const empIdAtiva = empresaSelecionada?.id ?? 1;

  const itensMenuAdmin = [
    {
      to: '/admin/unidades',
      label: 'Unidades (Matriz & Filiais)',
      sublabel: 'Estrutura & expediente',
      icon: GitBranch,
    },
    {
      to: `/admin/empresa/${empIdAtiva}/profissionais`,
      label: 'Profissionais',
      sublabel: 'Equipe, turnos & imprevistos',
      icon: UserCheck,
    },
    {
      to: `/admin/empresa/${empIdAtiva}/servicos`,
      label: 'Serviços',
      sublabel: 'Preços & histórico',
      icon: Sparkles,
    },
  ];

  const handleTrocarUnidadeGestao = (novoId: number) => {
    if (location.pathname.includes('/profissionais')) {
      navigate(`/admin/empresa/${novoId}/profissionais`);
    } else if (location.pathname.includes('/servicos')) {
      navigate(`/admin/empresa/${novoId}/servicos`);
    } else {
      navigate(`/admin/empresa/${novoId}/profissionais`);
    }
  };

  const conteudoSidebar = (
    <div className="flex h-full flex-col border-r border-[#1E242C] bg-[#0F1318] text-[#F9FAFB]">
      <div className="border-b border-[#1E242C] px-5 py-5">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-18 w-22" />
          <div className="mt-3 w-full">
            <BrandDivider label="PAINEL ADMINISTRATIVO" tone="dark" />
          </div>
        </div>
      </div>

      {/* Seletor da Unidade para Profissionais e Serviços */}
      <div className="border-b border-[#1E242C] px-4 py-3.5">
        <label
          htmlFor="seletor-unidade-admin"
          className="block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6B7280]"
        >
          Unidade em gestão
        </label>
        {carregandoEmpresas ? (
          <div className="mt-2 h-8 animate-pulse rounded-lg bg-[#1A2028]" />
        ) : empresas.length > 0 ? (
          <select
            id="seletor-unidade-admin"
            value={empIdAtiva}
            onChange={(e) => handleTrocarUnidadeGestao(Number(e.target.value))}
            className="mt-2 w-full rounded-lg border border-[#28303B] bg-[#161B22] px-2.5 py-2 text-xs font-medium text-white outline-none focus:border-[#4B5563]"
          >
            {empresas.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.apelidoUnidade || emp.nome}
                {!emp.ativa ? ' (Inativa)' : ''}
              </option>
            ))}
          </select>
        ) : (
          <p className="mt-1 text-xs text-rose-400">Nenhuma unidade cadastrada</p>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {itensMenuAdmin.map((item) => {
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
          onClick={sairModoAdmin}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#28303B] bg-[#161B22] px-3 py-2 text-xs font-medium text-[#E5E7EB] transition hover:bg-[#1E252E] hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5 text-[#8B95A5]" />
          Encerrar sessão Admin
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
                  {empresaSelecionada
                    ? formatarNomeUnidade(empresaSelecionada)
                    : 'Carregando unidades...'}
                </span>
              </div>
              {empresaSelecionada ? (
                <p className="mt-1 truncate text-[11px] text-[#6B7280]">
                  Expediente:{' '}
                  <span className="tabular-nums-mono font-medium text-[#111827]">
                    {empresaSelecionada.horarioAbertura}–{empresaSelecionada.horarioFechamento}
                  </span>{' '}
                  · Turnos: 08h–14h e 14h–20h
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#374151]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#6B7280]" />
              Área do Administrador
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {erroEmpresas ? (
            <div className="mb-5">
              <ApiErrorBanner
                message={erroEmpresas}
                onRetry={carregarEmpresas}
                retrying={carregandoEmpresas}
              />
            </div>
          ) : null}

          {empresaSelecionada ? (
            <Outlet
              context={{
                empresa: empresaSelecionada,
                recarregarEmpresa: carregarEmpresas,
              }}
            />
          ) : carregandoEmpresas ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
              <div className="h-80 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
