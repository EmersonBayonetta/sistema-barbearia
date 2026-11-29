import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {
  adminApi,
  obterAdminPinArmazenado,
  salvarAdminPinArmazenado,
} from '../lib/api';
import { useToast } from './ToastContext';

interface AdminContextValue {
  isAdmin: boolean;
  autenticarAdmin: (pin: string) => Promise<void>;
  sairModoAdmin: () => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [adminPin, setAdminPin] = useState<string | null>(() => obterAdminPinArmazenado());
  const { notify } = useToast();

  const autenticarAdmin = useCallback(
    async (pin: string) => {
      const limpo = pin.trim();
      await adminApi.verificarPin(limpo);
      salvarAdminPinArmazenado(limpo);
      setAdminPin(limpo);
      notify({
        variant: 'success',
        title: 'Acesso administrativo liberado',
        description: 'Painel pronto para gerenciar unidades, profissionais e serviços.',
      });
    },
    [notify],
  );

  const sairModoAdmin = useCallback(() => {
    salvarAdminPinArmazenado(null);
    setAdminPin(null);
    notify({
      title: 'Sessão administrativa encerrada',
      description: 'Informe o PIN novamente para acessar o painel.',
    });
  }, [notify]);

  return (
    <AdminContext.Provider
      value={{
        isAdmin: Boolean(adminPin),
        autenticarAdmin,
        sairModoAdmin,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin deve ser usado dentro de AdminProvider');
  return ctx;
}
