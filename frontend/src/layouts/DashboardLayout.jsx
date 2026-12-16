import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

export default function DashboardLayout({
  navItems = [],
  homePath = '/',
  roleLabel = 'User',
}) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#252525] print:bg-white print:min-h-0">
      <Sidebar
        navItems={navItems}
        homePath={homePath}
        isMobileOpen={isMobileOpen}
        onClose={() => setIsMobileOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen print:pl-0 print:min-h-0">
        <Header
          navItems={navItems}
          roleLabel={roleLabel}
          isMobileOpen={isMobileOpen}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print:p-0 print:max-w-none">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
