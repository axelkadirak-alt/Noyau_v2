import { useState, useEffect } from "react";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { toast } from "sonner";
import axios from "axios";
import { 
  Users,
  TrendingUp,
  ShoppingCart,
  Clock
} from "lucide-react";

export default function Clients() {
  const { user, token } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/dashboard/clients`, { headers, withCredentials: true });
      setClients(response.data);
    } catch (error) {
      console.error("Error fetching clients:", error);
      toast.error("Erreur lors du chargement des clients");
    } finally {
      setLoading(false);
    }
  };

  if (user?.user_type !== "fournisseur") {
    return (
      <DashboardLayout>
        <div className="card-hover p-12 text-center">
          <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
            Accès réservé aux fournisseurs
          </h3>
          <p className="text-slate-500">
            Cette page est uniquement accessible aux comptes fournisseurs.
          </p>
        </div>
      </DashboardLayout>
    );
  }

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
      <div className="animate-fadeIn" data-testid="clients-page">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
            Mes clients
          </h1>
          <p className="text-slate-600 mt-1">
            {clients.length} client(s) actif(s)
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
          <div className="card-hover p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#1a4731]/10 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-[#1a4731]" />
              </div>
              <div>
                <p className="font-heading text-xl font-bold text-slate-900">{clients.length}</p>
                <p className="text-sm text-slate-500">Clients</p>
              </div>
            </div>
          </div>
          <div className="card-hover p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#f59e0b]/10 rounded-lg flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-[#f59e0b]" />
              </div>
              <div>
                <p className="font-heading text-xl font-bold text-slate-900">
                  {clients.reduce((sum, c) => sum + c.orders_count, 0)}
                </p>
                <p className="text-sm text-slate-500">Commandes</p>
              </div>
            </div>
          </div>
          <div className="card-hover p-4 col-span-2 md:col-span-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="font-heading text-xl font-bold text-slate-900">
                  {clients.reduce((sum, c) => sum + c.total_spent, 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </p>
                <p className="text-sm text-slate-500">CA Total</p>
              </div>
            </div>
          </div>
        </div>

        {/* Clients List */}
        {clients.length > 0 ? (
          <div className="card-hover overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Client</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Commandes</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Total dépensé</th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Dernière commande</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => (
                    <tr key={client.buyer_id} className="border-b border-slate-100 hover:bg-slate-50" data-testid={`client-${client.buyer_id}`}>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#1a4731] rounded-lg flex items-center justify-center text-white font-semibold">
                            {client.buyer_name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-slate-900">{client.buyer_name}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium bg-slate-100 text-slate-700">
                          <ShoppingCart className="w-3 h-3" />
                          {client.orders_count}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="font-heading font-semibold text-[#1a4731]">
                          {client.total_spent.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Clock className="w-4 h-4" />
                          {new Date(client.last_order).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="card-hover p-12 text-center">
            <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
              Aucun client
            </h3>
            <p className="text-slate-500">
              Vos clients apparaîtront ici dès qu'ils passeront leur première commande.
            </p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
