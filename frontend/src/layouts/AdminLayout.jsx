import DashboardLayout from './DashboardLayout';
import { adminNavItems } from '../routes/navItems';

export default function AdminLayout() {
  return (
    <DashboardLayout
      navItems={adminNavItems}
      homePath="/admin"
      roleLabel="Admin"
    />
  );
}
