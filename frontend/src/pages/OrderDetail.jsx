import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import axios from "axios";
import { 
  ArrowLeft,
  Package,
  Clock,
  CheckCircle,
  Truck,
  XCircle,
  FileText,
  Building,
  Phone,
  Mail
} from "lucide-react";

export default function OrderDetail() {
  const { orderId } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const isFournisseur = user?.user_type === "fournisseur";

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/orders/${orderId}`, { headers, withCredentials: true });
      setOrder(response.data);
    } catch (error) {
      console.error("Error fetching order:", error);
      toast.error("Commande non trouvée");
      navigate("/orders");
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (newStatus) => {
    setUpdating(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.put(
        `${API}/orders/${orderId}/status`,
        { status: newStatus },
        { headers, withCredentials: true }
      );
      setOrder(response.data);
      toast.success(`Statut mis à jour : ${getStatusLabel(newStatus)}`);
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error(error.response?.data?.detail || "Erreur lors de la mise à jour");
    } finally {
      setUpdating(false);
    }
  };

  const getStatusInfo = (status) => {
    const info = {
      en_attente: { label: "En attente", color: "bg-yellow-100 text-yellow-800 border-yellow-200", icon: Clock },
      confirmee: { label: "Confirmée", color: "bg-blue-100 text-blue-800 border-blue-200", icon: CheckCircle },
      livree: { label: "Livrée", color: "bg-green-100 text-green-800 border-green-200", icon: Truck },
      annulee: { label: "Annulée", color: "bg-red-100 text-red-800 border-red-200", icon: XCircle }
    };
    return info[status] || { label: status, color: "bg-slate-100 text-slate-800", icon: Clock };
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

  if (!order) return null;

  const statusInfo = getStatusInfo(order.status);
  const StatusIcon = statusInfo.icon;

  return (
    <DashboardLayout>
      <div className="animate-fadeIn" data-testid="order-detail-page">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate("/orders")}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-4 group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Retour aux commandes
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
                Commande {order.order_number}
              </h1>
              <p className="text-slate-600 mt-1">
                Passée le {new Date(order.created_at).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>

            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border ${statusInfo.color}`}>
              <StatusIcon className="w-5 h-5" />
              <span className="font-semibold">{statusInfo.label}</span>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Order Items */}
          <div className="lg:col-span-2 space-y-6">
            {/* Items */}
            <div className="card-hover overflow-hidden">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                <h2 className="font-heading font-semibold text-lg text-slate-900">
                  Articles commandés ({order.items.length})
                </h2>
              </div>

              <div className="divide-y divide-slate-100">
                {order.items.map((item, index) => (
                  <div key={index} className="p-4 flex items-center gap-4">
                    <div className="w-16 h-16 bg-slate-100 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Package className="w-8 h-8 text-slate-300" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-slate-900">{item.product_name}</h4>
                      <p className="text-sm text-slate-500">
                        {item.quantity} × {item.price_unit.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-heading font-semibold text-[#1a4731]">
                        {item.total.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-slate-50 px-6 py-4 border-t border-slate-200">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-slate-900">Total HT</span>
                  <span className="font-heading font-bold text-2xl text-[#1a4731]">
                    {order.total_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Notes */}
            {order.notes && (
              <div className="card-hover p-6">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="w-5 h-5 text-slate-400" />
                  <h3 className="font-semibold text-slate-900">Notes</h3>
                </div>
                <p className="text-slate-600">{order.notes}</p>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Party Info */}
            <div className="card-hover p-6">
              <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                {isFournisseur ? "Client" : "Fournisseur"}
              </h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#1a4731]/10 rounded-lg flex items-center justify-center">
                    <Building className="w-5 h-5 text-[#1a4731]" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-900">
                      {isFournisseur ? order.buyer_name : order.supplier_name}
                    </p>
                    <p className="text-sm text-slate-500">Entreprise</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Status Actions (Supplier only) */}
            {isFournisseur && order.status !== "annulee" && order.status !== "livree" && (
              <div className="card-hover p-6">
                <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                  Actions
                </h3>
                <div className="space-y-3">
                  {order.status === "en_attente" && (
                    <Button
                      onClick={() => updateStatus("confirmee")}
                      disabled={updating}
                      className="w-full btn-primary h-12"
                      data-testid="confirm-order-btn"
                    >
                      {updating ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <CheckCircle className="w-5 h-5 mr-2" />
                          Confirmer la commande
                        </>
                      )}
                    </Button>
                  )}
                  {order.status === "confirmee" && (
                    <Button
                      onClick={() => updateStatus("livree")}
                      disabled={updating}
                      className="w-full bg-green-600 hover:bg-green-700 text-white h-12 font-semibold rounded-xl"
                      data-testid="deliver-order-btn"
                    >
                      {updating ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Truck className="w-5 h-5 mr-2" />
                          Marquer comme livrée
                        </>
                      )}
                    </Button>
                  )}
                  <Button
                    onClick={() => updateStatus("annulee")}
                    disabled={updating}
                    variant="outline"
                    className="w-full h-12 border-red-200 text-red-600 hover:bg-red-50"
                    data-testid="cancel-order-btn"
                  >
                    <XCircle className="w-5 h-5 mr-2" />
                    Annuler la commande
                  </Button>
                </div>
              </div>
            )}

            {/* Cancel for buyer */}
            {!isFournisseur && order.status === "en_attente" && (
              <div className="card-hover p-6">
                <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                  Actions
                </h3>
                <Button
                  onClick={() => updateStatus("annulee")}
                  disabled={updating}
                  variant="outline"
                  className="w-full h-12 border-red-200 text-red-600 hover:bg-red-50"
                  data-testid="cancel-order-btn"
                >
                  {updating ? (
                    <div className="w-5 h-5 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <XCircle className="w-5 h-5 mr-2" />
                      Annuler ma commande
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Timeline */}
            <div className="card-hover p-6">
              <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                Historique
              </h3>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-[#1a4731] mt-2"></div>
                  <div>
                    <p className="font-medium text-slate-900">Commande créée</p>
                    <p className="text-sm text-slate-500">
                      {new Date(order.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>
                {order.updated_at !== order.created_at && (
                  <div className="flex gap-3">
                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-2"></div>
                    <div>
                      <p className="font-medium text-slate-900">Dernière mise à jour</p>
                      <p className="text-sm text-slate-500">
                        {new Date(order.updated_at).toLocaleDateString('fr-FR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
