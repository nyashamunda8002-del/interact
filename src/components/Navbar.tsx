import { ArrowLeft, ShieldCheck, ShoppingCart, User as UserIcon } from 'lucide-react';

interface NavbarProps {
  view: 'member' | 'admin-login' | 'admin-dashboard';
  cartCount: number;
  isAdminAuthenticated: boolean;
  onNavigate: (view: 'member' | 'admin-login' | 'admin-dashboard') => void;
  onJumpToCart: () => void;
}

export function InteractEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/Screenshot_2026-09-23_120603_c59253de.png"
      alt="Interact Club Logo"
      referrerPolicy="no-referrer"
      className={`${className} rounded-full bg-white p-0.5 object-contain shrink-0`}
    />
  );
}

export function Navbar({
  view,
  cartCount,
  isAdminAuthenticated,
  onNavigate,
  onJumpToCart,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#0B2545] text-white border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('member')}
          className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <InteractEmblem className="w-7 h-7 text-sky-300 shrink-0" />
          <span>INTERACT CLUB</span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
          {view === 'member' ? (
            <>
              <a
                href="#member-details"
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Member Details
              </a>
              <a
                href="#catalog"
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Shop Regalia
              </a>
              <button
                type="button"
                onClick={onJumpToCart}
                className="inline-flex items-center gap-1.5 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>My Cart</span>
                <span className="tabular-nums">({cartCount})</span>
              </button>
              <a
                href="#size-guide"
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Size Guide
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('member')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Member Storefront
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isAdminAuthenticated ? 'admin-dashboard' : 'admin-login')}
                className="text-white font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Executive Dashboard
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {view === 'member' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onJumpToCart}
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1D63DC] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span className="tabular-nums">{cartCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isAdminAuthenticated ? 'admin-dashboard' : 'admin-login')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D63DC] hover:bg-[#1E56BE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {isAdminAuthenticated ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Dashboard</span>
                  </>
                ) : (
                  <>
                    <UserIcon className="w-4 h-4" />
                    <span>Login</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('member')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#0B2545] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Storefront</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
