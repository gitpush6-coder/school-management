import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header({
  navItems = [],
  roleLabel = 'User',
  isMobileOpen,
  onOpenMobileMenu,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const currentRoute = navItems.find((item) => item.path === pathname);
  const pageTitle = currentRoute ? currentRoute.label : 'Page Not Found';

  const displayName = user?.displayName || roleLabel;
  const displayRole =
    user?.role === 'admin'
      ? 'Admin'
      : user?.role === 'teacher'
        ? 'Teacher'
        : roleLabel;

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E5E0D5] print:hidden">
      <div className="h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-2 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332]"
            aria-label="Open navigation menu"
            aria-expanded={isMobileOpen}
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="text-base sm:text-lg font-semibold text-[#252525] truncate tracking-tight">
            {pageTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg bg-[#F2EFE9]/70 border border-[#E5E0D5]">
            <div className="w-7 h-7 rounded-full bg-[#E8F3EC] border border-[#2D6A4F]/25 text-[#1B4332] flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="hidden sm:flex flex-col leading-tight">
              <span className="text-xs font-semibold text-[#252525] max-w-[150px] truncate">
                {displayName}
              </span>
              <span className="text-[11px] font-medium text-[#647067]">
                {displayRole}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] hover:border-[#2D6A4F]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4 text-[#647067]" aria-hidden="true" />
            <span className="hidden sm:inline">
              {isLoggingOut ? 'Signing out...' : 'Sign out'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
