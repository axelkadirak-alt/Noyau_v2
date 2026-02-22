import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import axios from "axios";
import { 
  TrendingUp, 
  Package, 
  ClipboardList, 
  Users, 
  ArrowRight,
  Clock,
  CheckCircle,
  Truck,
  FileSpreadsheet
} from "lucide-react";

export default function Dashboard() {
  const { user, token } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const isFournisseur = user?.user_type === "fournisseur";

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      if (isFournisseur) {
        const [statsRes, ordersRes] = await Promise.all([
          axios.get(`${API}/dashboard/stats`, { headers, withCredentials: true }),
          axios.get(`${API}/orders`, { headers, withCredentials: true })
        ]);
        setStats(statsRes.data);
        setRecentOrders(ordersRes.data.slice(0, 5));
      } else {
        const ordersRes = await axios.get(`${API}/orders`, { headers, withCredentials: true });
        setRecentOrders(ordersRes.data.slice(0, 5));
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      toast.loading("Export vers Google Sheets en cours...");
      const response = await axios.post(`${API}/export/google-sheets`, {}, { headers, withCredentials: true });
      toast.dismiss();
      toast.success(response.data.message);
    } catch (error) {
      toast.dismiss();
      toast.error("Erreur lors de l'export");
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      en_attente: "bg-yellow-100 text-yellow-800",
      confirmee: "bg-blue-100 text-blue-800",
      livree: "bg-green-100 text-green-800",
      annulee: "bg-red-100 text-red-800"
    };
    return colors[status] || "bg-slate-100 text-slate-800";
  };

  const getStatusLabel = (status) => {
    const labels = {
      en_attente: "En attente",
      confirmee: "Confirmée",
      livree: "Livrée",
      annulee: "Annulée"
    };
    return labels[status] || status;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-[#1a4731] border-t-transparent rounded-full animate-spin"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="animate-fadeIn" data-testid="dashboard-page">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
            Bonjour, {user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-slate-600 mt-1">
            {isFournisseur 
              ? "Gérez vos commandes et analysez vos performances" 
              : "Découvrez les produits de vos fournisseurs"
            }
          </p>
        </div>

        {/* Supplier Dashboard */}
        {isFournisseur && stats && (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 stagger-children">
              <div className="card-hover p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-[#1a4731]/10 rounded-xl flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-[#1a4731]" />
                  </div>
                </div>
                <p className="text-sm text-slate-500 mb-1">CA Total</p>
                <p className="font-heading text-2xl font-bold text-slate-900 price-display">
                  {stats.total_ca.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </p>
              </div>

              <div className="card-hover p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-[#f59e0b]/10 rounded-xl flex items-center justify-center">
                    <Clock className="w-6 h-6 text-[#f59e0b]" />
                  </div>
                </div>
                <p className="text-sm text-slate-500 mb-1">En attente</p>
                <p className="font-heading text-2xl font-bold text-slate-900">
                  {stats.orders_pending}
                </p>
              </div>

              <div className="card-hover p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-500 mb-1">Livrées</p>
                <p className="font-heading text-2xl font-bold text-slate-900">
                  {stats.orders_delivered}
                </p>
              </div>

              <div className="card-hover p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <p className="text-sm text-slate-500 mb-1">Clients actifs</p>
                <p className="font-heading text-2xl font-bold text-slate-900">
                  {stats.active_clients}
                </p>
              </div>
            </div>

            {/* Quick Actions + Top Products */}
            <div className="grid md:grid-cols-2 gap-6 mb-8">
              {/* Top Products */}
              <div className="card-hover p-6">
                <h2 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                  Top Produits
                </h2>
                {stats.top_products.length > 0 ? (
                  <div className="space-y-3">
                    {stats.top_products.map((product, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-[#1a4731] text-white text-xs flex items-center justify-center font-semibold">
                            {i + 1}
                          </span>
                          <span className="text-slate-900">{product.name}</span>
                        </div>
                        <span className="font-heading font-semibold text-[#1a4731]">
                          {product.revenue.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 text-sm">Aucune vente pour le moment</p>
                )}
              </div>

              {/* Quick Actions */}
              <div className="card-hover p-6">
                <h2 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                  Actions rapides
                </h2>
                <div className="space-y-3">
                  <Link to="/products/new" className="block">
                    <Button className="w-full justify-between btn-primary h-12" data-testid="add-product-btn">
                      <span className="flex items-center gap-2">
                        <Package className="w-5 h-5" />
                        Ajouter un produit
                      </span>
                      <ArrowRight className="w-5 h-5" />
                    </Button>
                  </Link>
                  <Link to="/orders" className="block">
                    <Button className="w-full justify-between btn-outline h-12" data-testid="view-orders-btn">
                      <span className="flex items-center gap-2">
                        <ClipboardList className="w-5 h-5" />
                        Voir les commandes
                      </span>
                      <ArrowRight className="w-5 h-5" />
                    </Button>
                  </Link>
                  <Button 
                    onClick={handleExport} 
                    className="w-full justify-between btn-outline h-12"
                    data-testid="export-sheets-btn"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-5 h-5" />
                      Exporter vers Google Sheets
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Supermarket Dashboard */}
        {!isFournisseur && (
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            {/* Quick Actions */}
            <div className="card-hover p-6">
              <h2 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                Commencer
              </h2>
              <div className="space-y-3">
                <Link to="/catalogue" className="block">
                  <Button className="w-full justify-between btn-primary h-12" data-testid="browse-catalogue-btn">
                    <span className="flex items-center gap-2">
                      <Package className="w-5 h-5" />
                      Parcourir le catalogue
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                </Link>
                <Link to="/cart" className="block">
                  <Button className="w-full justify-between btn-outline h-12" data-testid="view-cart-btn">
                    <span className="flex items-center gap-2">
                      <ClipboardList className="w-5 h-5" />
                      Voir mon panier
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Stats summary */}
            <div className="card-hover p-6">
              <h2 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                Mes commandes
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-yellow-50 rounded-xl">
                  <p className="font-heading text-2xl font-bold text-yellow-700">
                    {recentOrders.filter(o => o.status === "en_attente").length}
                  </p>
                  <p className="text-sm text-yellow-600">En attente</p>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-xl">
                  <p className="font-heading text-2xl font-bold text-green-700">
                    {recentOrders.filter(o => o.status === "livree").length}
                  </p>
                  <p className="text-sm text-green-600">Livrées</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recent Orders */}
        <div className="card-hover p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading font-semibold text-lg text-slate-900">
              Commandes récentes
            </h2>
            <Link to="/orders" className="text-[#1a4731] font-medium text-sm hover:underline">
              Voir tout
            </Link>
          </div>

          {recentOrders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-2 text-sm font-medium text-slate-500">N° Commande</th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-slate-500">
                      {isFournisseur ? "Client" : "Fournisseur"}
                    </th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-slate-500">Total HT</th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-slate-500">Statut</th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-slate-500">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.order_id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 px-2">
                        <Link to={`/orders/${order.order_id}`} className="font-medium text-[#1a4731] hover:underline">
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="py-3 px-2 text-slate-600">
                        {isFournisseur ? order.buyer_name : order.supplier_name}
                      </td>
                      <td className="py-3 px-2 font-heading font-semibold">
                        {order.total_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </td>
                      <td className="py-3 px-2">
                        <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-slate-500 text-sm">
                        {new Date(order.created_at).toLocaleDateString('fr-FR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8">
              <Truck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">Aucune commande pour le moment</p>
              {!isFournisseur && (
                <Link to="/catalogue">
                  <Button className="btn-primary mt-4">
                    Découvrir le catalogue
                  </Button>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
