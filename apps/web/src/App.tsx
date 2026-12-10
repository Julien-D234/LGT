import { Routes, Route, Navigate } from 'react-router-dom';
import type { Permission } from '@ticketing/shared';
import RequireAuth from './auth/RequireAuth';
import RequirePermission from './auth/RequirePermission';
import Layout from './components/Layout';
import Login from './pages/Login/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import Tickets from './pages/Tickets/Tickets';
import TicketDetail from './pages/TicketDetail/TicketDetail';
import NewTicket from './pages/NewTicket/NewTicket';
import MyTickets from './pages/MyTickets/MyTickets';
import MagicLink from './pages/MagicLink/MagicLink';
import AdminUsers from './pages/Admin/AdminUsers';
import AdminRoles from './pages/Admin/AdminRoles';
import AdminGroups from './pages/Admin/AdminGroups';
import AdminSettings from './pages/Admin/AdminSettings';
import AdminSla from './pages/Admin/AdminSla';
import MyData from './pages/MyData/MyData';

export default function App(): JSX.Element {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/t/:token" element={<MagicLink />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/tickets" element={<Tickets />} />
        <Route path="/tickets/:id" element={<TicketDetail />} />
        <Route path="/new" element={<NewTicket />} />
        <Route path="/new/:groupSlug" element={<NewTicket />} />
        <Route path="/my-tickets" element={<MyTickets />} />
        <Route path="/me/data" element={<MyData />} />
        <Route
          path="/admin/users"
          element={
            <RequirePermission permissions={['user.manage' as Permission]}>
              <AdminUsers />
            </RequirePermission>
          }
        />
        <Route
          path="/admin/roles"
          element={
            <RequirePermission permissions={['role.manage' as Permission]}>
              <AdminRoles />
            </RequirePermission>
          }
        />
        <Route
          path="/admin/groups"
          element={
            <RequirePermission permissions={['group.manage' as Permission]}>
              <AdminGroups />
            </RequirePermission>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <RequirePermission permissions={['settings.manage' as Permission]}>
              <AdminSettings />
            </RequirePermission>
          }
        />
        <Route
          path="/admin/sla"
          element={
            <RequirePermission permissions={['settings.manage' as Permission]}>
              <AdminSla />
            </RequirePermission>
          }
        />
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
