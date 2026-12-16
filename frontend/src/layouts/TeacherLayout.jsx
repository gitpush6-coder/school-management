import DashboardLayout from './DashboardLayout';
import { teacherNavItems } from '../routes/navItems';

export default function TeacherLayout() {
  return (
    <DashboardLayout
      navItems={teacherNavItems}
      homePath="/teacher"
      roleLabel="Teacher"
    />
  );
}
