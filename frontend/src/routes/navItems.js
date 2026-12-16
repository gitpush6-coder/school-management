import {
  LayoutDashboard,
  FileText,
  Users,
  BookOpen,
  GraduationCap,
  ClipboardList,
  CalendarDays,
  MessageSquareText,
  Settings,
} from 'lucide-react';

export const adminNavItems = [
  {
    label: 'Dashboard',
    path: '/admin',
    icon: LayoutDashboard,
    description: 'Overview of teaching activities and school operations.',
  },
  {
    label: 'Worksheet Generator',
    path: '/admin/worksheets',
    icon: FileText,
    description: 'Create printable learning activities for Nursery through Class 4.',
  },
  {
    label: 'Teachers',
    path: '/admin/teachers',
    icon: Users,
    description: 'Manage teacher profiles and classroom assignments.',
  },
  {
    label: 'Classes',
    path: '/admin/classes',
    icon: BookOpen,
    description: 'Organize classes and grade sections from Nursery to Class 4.',
  },
  {
    label: 'Students',
    path: '/admin/students',
    icon: GraduationCap,
    description: 'Maintain student records and class rosters.',
  },
  {
    label: 'Daily Logs & Reports',
    path: '/admin/reports',
    icon: ClipboardList,
    description: 'Record daily observations and generate monthly progress summaries.',
  },
  {
    label: 'Timetable & Substitutes',
    path: '/admin/timetable',
    icon: CalendarDays,
    description: 'Manage teacher timetables, leave records, and substitute coverage.',
  },
  {
    label: 'Settings',
    path: '/admin/settings',
    icon: Settings,
    description: 'Configure school details and application preferences.',
  },
];

export const teacherNavItems = [
  {
    label: 'Dashboard',
    path: '/teacher',
    icon: LayoutDashboard,
    description: 'Overview of your classes, worksheets, and daily teaching tasks.',
  },
  {
    label: 'Worksheet Generator',
    path: '/teacher/worksheets',
    icon: FileText,
    description: 'Create printable learning activities for Nursery through Class 4.',
  },
  {
    label: 'My Classes',
    path: '/teacher/classes',
    icon: BookOpen,
    description: 'View classes and grade sections assigned to you.',
  },
  {
    label: 'My Students',
    path: '/teacher/students',
    icon: GraduationCap,
    description: 'View students in your assigned classes.',
  },
  {
    label: 'Daily Logs',
    path: '/teacher/logs',
    icon: ClipboardList,
    description: 'Record daily classroom observations for your students.',
  },
  {
    label: 'Student Progress Reports',
    path: '/teacher/reports',
    icon: FileText,
    description: 'Review and prepare individual monthly progress summaries.',
  },
  {
    label: 'My Timetable',
    path: '/teacher/timetable',
    icon: CalendarDays,
    description: 'View your weekly teaching schedule and substitute updates.',
  },
  {
    label: 'Parent Messages',
    path: '/teacher/messages',
    icon: MessageSquareText,
    description: 'Prepare parent updates in English or Marathi and copy to share.',
  },
];
