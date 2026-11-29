import { useOutletContext } from 'react-router-dom';
import type { Empresa } from '../types/api';

export interface EmpresaOutletContext {
  empresa: Empresa;
  recarregarEmpresa: () => Promise<void>;
}

export function useEmpresaAtiva() {
  return useOutletContext<EmpresaOutletContext>();
}
