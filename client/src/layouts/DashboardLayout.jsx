import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  LogOut,
  Home,
  PlusCircle,
  History,
  User,
  ShieldAlert,
  ClipboardCheck,
  CalendarClock,
  Briefcase,
  Wallet,
  Users,
  UserCheck,
  ParkingSquare,
  ListChecks,
  Activity,
  CreditCard,
  BarChart3,
  Settings,
  MapPin,
  FileBarChart2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AccessibilityLogo, LanguageSwitcher } from '../components/common/Brand.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { humanizeEnum } from '../utils/format.js';

const ROLE_NAV = {
  CUSTOMER: [
    { to: '/customer', label: 'Dashboard', icon: Home, end: true },
    { to: '/customer/book', label: 'New Booking', icon: PlusCircle },
    { to: '/customer/history', label: 'Trip History', icon: History },
    { to: '/customer/support', label: 'Emergency Support', icon: ShieldAlert },
    { to: '/customer/profile', label: 'Profile & Contacts', icon: User },
  ],
  CAPTAIN: [
    { to: '/captain', label: 'Dashboard', icon: Home, end: true },
    { to: '/captain/onboarding', label: 'Verification & Training', icon: ClipboardCheck },
    { to: '/captain/availability', label: 'Availability', icon: CalendarClock },
    { to: '/captain/assignments', label: 'Assignments', icon: Briefcase },
    { to: '/captain/earnings', label: 'Earnings', icon: Wallet },
    { to: '/captain/profile', label: 'Profile', icon: User },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: Home, end: true },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/captains', label: 'Captains', icon: UserCheck },
    { to: '/admin/parking', label: 'Parking Approval', icon: ParkingSquare },
    { to: '/admin/bookings', label: 'Bookings', icon: ListChecks },
    { to: '/admin/active-trips', label: 'Active Trips', icon: Activity },
    { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    { to: '/admin/safety', label: 'Safety Reports', icon: ShieldAlert },
    { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/admin/settings', label: 'Pricing Settings', icon: Settings },
  ],
  PARKING_PARTNER: [
    { to: '/partner', label: 'Dashboard', icon: Home, end: true },
    { to: '/partner/locations', label: 'Parking Locations', icon: ParkingSquare },
    { to: '/partner/meeting-points', label: 'Meeting Points', icon: MapPin },
    { to: '/partner/coordination', label: 'Booking Coordination', icon: ListChecks },
    { to: '/partner/reports', label: 'Reports', icon: FileBarChart2 },
  ],
};

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const items = ROLE_NAV[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-brand-50/40">
      <a href="#page-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-brand-950/40 lg:hidden no-print"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-72 bg-white border-r border-brand-100 flex flex-col transition-transform lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-20 px-5 flex items-center justify-between border-b border-brand-100 shrink-0">
          <AccessibilityLogo size="sm" showTagline />
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg hover:bg-brand-50"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto p-4 space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors min-h-[46px] ${
                    isActive
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-brand-50 hover:text-brand-950'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-brand-100 space-y-3 shrink-0">
          <div className="rounded-xl bg-brand-50 p-3">
            <p className="text-sm font-bold text-brand-950 truncate">{user?.fullName}</p>
            <p className="text-xs font-medium text-brand-700">{humanizeEnum(user?.role)}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold text-stone-800 hover:bg-red-50 hover:border-red-300 hover:text-red-800 transition-colors min-h-[44px]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-brand-100 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden p-2 rounded-xl border border-brand-200 text-brand-900"
              aria-label="Open sidebar menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200">
              {connected ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" /> Live Updates Active
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" /> Synced via Status
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
