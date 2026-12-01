import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminShell } from './components/layout/AdminShell';
import { AppShell } from './components/layout/AppShell';
import { AdminProvider } from './context/AdminContext';
import { ToastProvider } from './context/ToastContext';
import { AdminPage } from './pages/AdminPage';
import { AgendamentosPage } from './pages/AgendamentosPage';
import { ClientesPage } from './pages/ClientesPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProfissionaisPage } from './pages/ProfissionaisPage';
import { SelectEmpresaPage } from './pages/SelectEmpresaPage';
import { ServicosPage } from './pages/ServicosPage';

export function App() {
  return (
    <ToastProvider>
      <AdminProvider>
        <BrowserRouter>
          <Routes>
            {/* Rotas principais do Sistema (4 Pontos Fixos do PDF) */}
            <Route path="/" element={<SelectEmpresaPage />} />
            <Route path="/empresa/:empresaId" element={<AppShell />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="agendamentos" element={<AgendamentosPage />} />
              <Route path="clientes" element={<ClientesPage />} />
              <Route path="profissionais" element={<ProfissionaisPage />} />
              <Route path="servicos" element={<ServicosPage />} />
            </Route>

            {/* Rotas exclusivas do Administrador */}
            <Route path="/admin" element={<AdminShell />}>
              <Route index element={<Navigate to="unidades" replace />} />
              <Route path="unidades" element={<AdminPage />} />
              <Route path="empresa/:empresaId/profissionais" element={<ProfissionaisPage />} />
              <Route path="empresa/:empresaId/servicos" element={<ServicosPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AdminProvider>
    </ToastProvider>
  );
}

export default App;
