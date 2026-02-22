import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { toast } from "sonner";
import axios from "axios";
import { 
  Search, 
  Filter,
  ClipboardList,
  Eye,
  Clock,
  CheckCircle,
  Truck,
  XCircle
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

export default function Orders() {
  const { user, token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const isFournisseur = user?.user_type === "fournisseur";

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/orders`, { headers, withCredentials: true });
      setOrders(response.data);
    } catch (error) {
      console.error("Error fetching orders:", error);
      toast.error("Erreur lors du chargement des commandes");
    } finally {
      setLoading(false);
    }
  };

  const filteredOrders = orders.filter(order => {
    const matchesSearch = 
      order.order_number.toLowerCase().includes(search.toLowerCase()) ||
      (isFournisseur ? order.buyer_name : order.supplier_name).toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusInfo = (status) => {
    const info = {
      en_attente: { label: "En attente", color: "bg-yellow-100 text-yellow-800", icon: Clock },
      confirmee: { label: "Confirmée", color: "bg-blue-100 text-blue-800", icon: CheckCircle },
      livree: { label: "Livrée", color: "bg-green-100 text-green-800", icon: Truck },
      annulee: { label: "Annulée", color: "bg-red-100 text-red-800", icon: XCircle }
    };
    return info[status] || { label: status, color: "bg-slate-100 text-slate-800", icon: Clock };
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
      <div className="animate-fadeIn" data-testid="orders-page">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
            {isFournisseur ? "Commandes reçues" : "Mes commandes"}
          </h1>
          <p className="text-slate-600 mt-1">
            {isFournisseur 
              ? "Gérez les commandes de vos clients" 
              : "Suivez l'état de vos commandes"
            }
          </p>
        </div>

        {/* Filters */}
        <div className="card-hover p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                type="text"
                placeholder="Rechercher par n° ou client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-12 h-12 rounded-xl border-slate-200"
                data-testid="orders-search"
              />
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-48 h-12 rounded-xl" data-testid="status-filter">
                <Filter className="w-4 h-4 mr-2 text-slate-400" />
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="en_attente">En attente</SelectItem>
                <SelectItem value="confirmee">Confirmée</SelectItem>
                <SelectItem value="livree">Livrée</SelectItem>
                <SelectItem value="annulee">Annulée</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Orders Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { status: "en_attente", label: "En attente" },
            { status: "confirmee", label: "Confirmées" },
            { status: "livree", label: "Livrées" },
            { status: "annulee", label: "Annulées" }
          ].map(({ status, label }) => {
            const count = orders.filter(o => o.status === status).length;
            const info = getStatusInfo(status);
            const Icon = info.icon;
            return (
              <div key={status} className="card-hover p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${info.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-heading text-xl font-bold text-slate-900">{count}</p>
                    <p className="text-sm text-slate-500">{label}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Orders List */}
        {filteredOrders.length > 0 ? (
          <div className="card-hover overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">N° Commande</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">
                      {isFournisseur ? "Client" : "Fournisseur"}
                    </th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Produits</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Total HT</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Statut</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Date</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => {
                    const statusInfo = getStatusInfo(order.status);
                    const StatusIcon = statusInfo.icon;
                    return (
                      <tr key={order.order_id} className="border-b border-slate-100 hover:bg-slate-50" data-testid={`order-row-${order.order_id}`}>
                        <td className="py-4 px-4">
                          <span className="font-medium text-[#1a4731]">{order.order_number}</span>
                        </td>
                        <td className="py-4 px-4 text-slate-600">
                          {isFournisseur ? order.buyer_name : order.supplier_name}
                        </td>
                        <td className="py-4 px-4 text-slate-600">
                          {order.items.length} article(s)
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-heading font-semibold">
                            {order.total_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-slate-500 text-sm">
                          {new Date(order.created_at).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </td>
                        <td className="py-4 px-4">
                          <Link to={`/orders/${order.order_id}`}>
                            <Button size="sm" variant="outline" className="rounded-lg" data-testid={`view-order-${order.order_id}`}>
                              <Eye className="w-4 h-4 mr-1" />
                              Voir
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="card-hover p-12 text-center">
            <ClipboardList className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
              Aucune commande trouvée
            </h3>
            <p className="text-slate-500">
              {orders.length === 0 
                ? (isFournisseur ? "Vous n'avez pas encore reçu de commande" : "Vous n'avez pas encore passé de commande")
                : "Aucune commande ne correspond à vos critères"
              }
            </p>
            {!isFournisseur && orders.length === 0 && (
              <Link to="/catalogue">
                <Button className="btn-primary mt-4">
                  Découvrir le catalogue
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
