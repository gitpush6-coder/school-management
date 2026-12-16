import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ProtectedRoute, {
  AuthLoadingScreen,
  getRoleHomePath,
} from './ProtectedRoute';
import AdminLayout from '../layouts/AdminLayout';
import TeacherLayout from '../layouts/TeacherLayout';
import LoginPage from '../pages/LoginPage';
import DashboardPage from '../pages/DashboardPage';
import WorksheetsPage from '../pages/WorksheetsPage';
import TeachersPage from '../pages/TeachersPage';
import ClassesPage from '../pages/ClassesPage';
import StudentsPage from '../pages/StudentsPage';
import ReportsPage from '../pages/ReportsPage';
import TimetablePage from '../pages/TimetablePage';
import SettingsPage from '../pages/SettingsPage';
import TeacherDashboardPage from '../pages/teacher/TeacherDashboardPage';
import TeacherClassesPage from '../pages/teacher/TeacherClassesPage';
import TeacherStudentsPage from '../pages/teacher/TeacherStudentsPage';
import TeacherDailyLogsPage from '../pages/teacher/TeacherDailyLogsPage';
import TeacherReportsPage from '../pages/teacher/TeacherReportsPage';
import TeacherTimetablePage from '../pages/teacher/TeacherTimetablePage';
import TeacherMessagesPage from '../pages/teacher/TeacherMessagesPage';
import NotFoundPage from '../pages/NotFoundPage';

function RootRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getRoleHomePath(user.role)} replace />;
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Admin Dashboard Routes */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="worksheets" element={<WorksheetsPage />} />
            <Route path="teachers" element={<TeachersPage />} />
            <Route path="classes" element={<ClassesPage />} />
            <Route path="students" element={<StudentsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="timetable" element={<TimetablePage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage homePath="/admin" />} />
          </Route>
        </Route>

        {/* Teacher Dashboard Routes */}
        <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
          <Route path="/teacher" element={<TeacherLayout />}>
            <Route index element={<TeacherDashboardPage />} />
            <Route path="worksheets" element={<WorksheetsPage />} />
            <Route path="classes" element={<TeacherClassesPage />} />
            <Route path="students" element={<TeacherStudentsPage />} />
            <Route path="logs" element={<TeacherDailyLogsPage />} />
            <Route path="reports" element={<TeacherReportsPage />} />
            <Route path="timetable" element={<TeacherTimetablePage />} />
            <Route path="messages" element={<TeacherMessagesPage />} />
            <Route path="*" element={<NotFoundPage homePath="/teacher" />} />
          </Route>
        </Route>

        {/* Fallback for unknown top-level routes */}
        <Route path="*" element={<NotFoundPage homePath="/" />} />
      </Routes>
    </BrowserRouter>
  );
}
