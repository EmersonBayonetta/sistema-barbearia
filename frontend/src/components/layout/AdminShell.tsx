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
import { AtelierRule, BrandDivider, BrandLogo } from '../ui/BrandMark';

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
      <div className="flex min-h-screen items-center justify-center px-4 py-10 text-[#211C0D]">
        <div className="atelier-card w-full max-w-md overflow-hidden rounded-2xl border border-[#C8C0A2] bg-white shadow-2xl">
          <div className="border-b border-[#383018] bg-[#211C0D] px-6 py-6 text-center text-[#F8F5E3]">
            <AtelierRule />
            <div className="mx-auto mt-3 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#F1B014]/35 bg-[#181408] p-2">
              <BrandLogo className="h-full w-full" />
            </div>
            <h1 className="font-editorial mt-3 text-3xl uppercase tracking-wider text-[#F8F5E3]">
              Painel Administrativo
            </h1>
            <div className="mx-auto mt-2 max-w-xs">
              <BrandDivider label="ACESSO EXCLUSIVO DA GESTÃO" tone="dark" />
            </div>
          </div>

          <form onSubmit={handleLoginAdmin} className="space-y-4 p-6">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#605C4E]">
                PIN do Administrador
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#605C4E]" />
                <input
                  type="password"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Digite o PIN..."
                  className="w-full rounded-lg border border-[#C8C0A2] bg-[#F8F5E3]/55 py-2.5 pl-9 pr-3 text-sm text-[#211C0D] outline-none transition focus:border-[#F1B014] focus:bg-white"
                />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[#605C4E]">
                <Lock className="h-3.5 w-3.5 text-[#B47D00]" />
                PIN padrão de acesso:{' '}
                <span className="tabular-nums-mono font-semibold text-[#211C0D]">1234</span>
              </p>
            </div>

            {erroPin ? (
              <div className="rounded-lg border border-[#EAB8B0] bg-[#FDF0EE] px-3.5 py-2.5 text-xs font-medium text-[#9B2C2C]">
                {erroPin}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={validandoPin}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#211C0D] px-4 py-2.5 text-sm font-semibold text-[#F8F5E3] transition hover:bg-[#322B14] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4 text-[#F1B014]" />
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
    <div className="flex h-full flex-col bg-[#211C0D] text-[#F8F5E3]">
      <AtelierRule />

      <div className="border-b border-[#383018] px-5 py-4">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-24 w-24 drop-shadow-[0_2px_10px_rgba(241,176,20,0.18)]" />
          <div className="mt-2 w-full">
            <BrandDivider label="PAINEL ADMINISTRATIVO" tone="dark" />
          </div>
        </div>
      </div>

      {/* Seletor da Unidade para Profissionais e Serviços */}
      <div className="border-b border-[#383018] bg-[#1A160A] px-4 py-3.5">
        <label
          htmlFor="seletor-unidade-admin"
          className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B7B099]"
        >
          Unidade em gestão
        </label>
        {carregandoEmpresas ? (
          <div className="mt-2 h-8 animate-pulse rounded bg-[#322B14]" />
        ) : empresas.length > 0 ? (
          <select
            id="seletor-unidade-admin"
            value={empIdAtiva}
            onChange={(e) => handleTrocarUnidadeGestao(Number(e.target.value))}
            className="mt-2 w-full rounded-lg border border-[#473E22] bg-[#2B240F] px-2.5 py-2 text-xs font-semibold text-[#F8F5E3] outline-none focus:border-[#F1B014]"
          >
            {empresas.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.apelidoUnidade || emp.nome}
                {!emp.ativa ? ' (Inativa)' : ''}
              </option>
            ))}
          </select>
        ) : (
          <p className="mt-1 text-xs text-[#F4A69E]">Nenhuma unidade cadastrada</p>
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
                      isActive ? 'text-[#F1B014]' : 'text-[#A39B83] group-hover:text-[#F1B014]'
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
          onClick={sairModoAdmin}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#473E22] bg-[#2B240F] px-3 py-2.5 text-xs font-bold text-[#F5C85B] transition hover:bg-[#372D12]"
        >
          <LogOut className="h-4 w-4 text-[#F1B014]" />
          Encerrar sessão Admin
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
                  {empresaSelecionada
                    ? formatarNomeUnidade(empresaSelecionada)
                    : 'Carregando unidades...'}
                </span>
              </div>
              {empresaSelecionada ? (
                <p className="mt-0.5 truncate text-[11px] text-[#605C4E]">
                  Expediente:{' '}
                  <span className="tabular-nums-mono font-semibold text-[#211C0D]">
                    {empresaSelecionada.horarioAbertura}–{empresaSelecionada.horarioFechamento}
                  </span>{' '}
                  · Turnos: 08h–14h e 14h–20h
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
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E6C775] bg-[#FEF6DC] px-2.5 py-1 text-[11px] font-bold text-[#6E4A00]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#9C6B00]" />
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
              <div className="h-24 animate-pulse rounded-xl border border-[#DDD6BC] bg-white" />
              <div className="h-80 animate-pulse rounded-xl border border-[#DDD6BC] bg-white" />
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
