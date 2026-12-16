import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';

function SidebarBrand() {
  return (
    <div className="h-16 px-5 flex items-center gap-3 border-b border-[#2D6A4F]/60 shrink-0">
      <div className="w-9 h-9 rounded-lg bg-[#E8F3EC] text-[#1B4332] border border-[#B4832E]/50 flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
        TP
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white truncate tracking-tight">
          Teacher Productivity
        </p>
        <p className="text-[11px] font-medium text-[#E8F3EC]/80 truncate">
          AASHA SM
        </p>
      </div>
    </div>
  );
}

function SidebarNav({ navItems, homePath, onNavigate }) {
  return (
    <nav
      className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      aria-label="Main navigation"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === homePath}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4832E] ${
                isActive
                  ? 'bg-[#E8F3EC] text-[#1B4332] font-semibold shadow-xs'
                  : 'text-[#E8F3EC]/85 hover:bg-[#2D6A4F]/70 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#1B4332]' : 'text-[#E8F3EC]/70'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default function Sidebar({
  navItems = [],
  homePath = '/',
  isMobileOpen,
  onClose,
}) {
  useEffect(() => {
    if (!isMobileOpen) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onClose]);

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside
        className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-[#1B4332] text-white border-r border-[#143326] z-30 print:hidden"
        aria-label="Sidebar"
      >
        <SidebarBrand />
        <SidebarNav navItems={navItems} homePath={homePath} />
      </aside>

      {/* Mobile & tablet slide-out drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#143326]/60 backdrop-blur-[1px] transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-64 max-w-[82vw] bg-[#1B4332] text-white border-r border-[#143326] flex flex-col shadow-xl">
            <div className="flex items-center justify-between pr-3 border-b border-[#2D6A4F]/60">
              <div className="h-16 px-4 flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#E8F3EC] text-[#1B4332] border border-[#B4832E]/50 flex items-center justify-center font-bold text-xs shrink-0">
                  TP
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    Teacher Productivity
                  </p>
                  <p className="text-[11px] text-[#E8F3EC]/80 truncate">
                    AASHA SM
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-[#E8F3EC]/80 hover:text-white hover:bg-[#2D6A4F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4832E]"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <SidebarNav
              navItems={navItems}
              homePath={homePath}
              onNavigate={onClose}
            />
          </aside>
        </div>
      )}
    </>
  );
}
