import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../App";
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  ClipboardList, 
  Users, 
  BarChart3,
  Brain,
  User,
  LogOut,
  Menu,
  X
} from "lucide-react";
import { useState } from "react";

export const DashboardLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isFournisseur = user?.user_type === "fournisseur";

  const navigationItems = isFournisseur
    ? [
        { path: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
        { path: "/products", label: "Mes produits", icon: Package },
        { path: "/orders", label: "Commandes", icon: ClipboardList },
        { path: "/clients", label: "Clients", icon: Users },
        { path: "/stats", label: "Statistiques", icon: BarChart3 },
        { path: "/predictions", label: "Prédictions IA", icon: Brain },
      ]
    : [
        { path: "/dashboard", label: "Accueil", icon: LayoutDashboard },
        { path: "/catalogue", label: "Catalogue", icon: Package },
        { path: "/cart", label: "Panier", icon: ShoppingCart },
        { path: "/orders", label: "Mes commandes", icon: ClipboardList },
      ];

  const NavLink = ({ item, mobile = false }) => {
    const isActive = location.pathname === item.path;
    const Icon = item.icon;

    return (
      <Link
        to={item.path}
        onClick={() => mobile && setMobileMenuOpen(false)}
        className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
          isActive
            ? "bg-[#1a4731] text-white"
            : "text-slate-600 hover:bg-slate-100"
        }`}
        data-testid={`nav-${item.path.slice(1)}`}
      >
        <Icon className="w-5 h-5" />
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-64 bg-white border-r border-slate-200 flex-col z-40">
        <div className="p-6 border-b border-slate-200">
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#1a4731] rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg font-heading">FB</span>
            </div>
            <span className="font-heading font-bold text-xl text-[#1a4731]">Fresh B2B</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navigationItems.map((item) => (
            <NavLink key={item.path} item={item} />
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-1">
          <Link
            to="/profile"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
              location.pathname === "/profile"
                ? "bg-[#1a4731] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
            data-testid="nav-profile"
          >
            <User className="w-5 h-5" />
            <span>Profil</span>
          </Link>
          <button
            onClick={logout}
            className="flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-red-600 hover:bg-red-50 w-full transition-colors"
            data-testid="nav-logout"
          >
            <LogOut className="w-5 h-5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-40 px-4 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#1a4731] rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm font-heading">FB</span>
          </div>
          <span className="font-heading font-bold text-lg text-[#1a4731]">Fresh B2B</span>
        </Link>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg hover:bg-slate-100"
          data-testid="mobile-menu-btn"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/50" onClick={() => setMobileMenuOpen(false)}>
          <div 
            className="absolute top-16 right-0 w-72 bg-white h-[calc(100vh-4rem)] border-l border-slate-200 p-4 animate-slideIn"
            onClick={(e) => e.stopPropagation()}
          >
            <nav className="space-y-1">
              {navigationItems.map((item) => (
                <NavLink key={item.path} item={item} mobile />
              ))}
            </nav>

            <div className="mt-8 pt-4 border-t border-slate-200 space-y-1">
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-slate-600 hover:bg-slate-100"
              >
                <User className="w-5 h-5" />
                <span>Profil</span>
              </Link>
              <button
                onClick={() => { logout(); setMobileMenuOpen(false); }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-red-600 hover:bg-red-50 w-full"
              >
                <LogOut className="w-5 h-5" />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 mobile-nav-safe">
        <div className="flex items-center justify-around h-16">
          {navigationItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center gap-1 px-4 py-2 ${
                  isActive ? "text-[#1a4731]" : "text-slate-500"
                }`}
                data-testid={`mobile-nav-${item.path.slice(1)}`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs font-medium">{item.label.split(" ")[0]}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="md:ml-64 pt-16 md:pt-0 pb-20 md:pb-0 min-h-screen">
        <div className="p-4 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
