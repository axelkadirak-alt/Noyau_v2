import { useState, useEffect } from "react";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import axios from "axios";
import { 
  TrendingUp,
  Calendar,
  Package,
  FileSpreadsheet,
  BarChart3,
  ArrowUp,
  ArrowDown
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from "recharts";

const COLORS = ['#1a4731', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6'];

export default function Stats() {
  const { user, token } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/dashboard/stats`, { headers, withCredentials: true });
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
      toast.error("Erreur lors du chargement des statistiques");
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

  if (user?.user_type !== "fournisseur") {
    return (
      <DashboardLayout>
        <div className="card-hover p-12 text-center">
          <BarChart3 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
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

  // Prepare chart data
  const revenueData = [
    { name: "Aujourd'hui", value: stats?.ca_today || 0 },
    { name: "Cette semaine", value: stats?.ca_week || 0 },
    { name: "Ce mois", value: stats?.ca_month || 0 },
    { name: "Total", value: stats?.total_ca || 0 }
  ];

  const ordersData = [
    { name: "En attente", value: stats?.orders_pending || 0, color: "#f59e0b" },
    { name: "Confirmées", value: stats?.orders_confirmed || 0, color: "#3b82f6" },
    { name: "Livrées", value: stats?.orders_delivered || 0, color: "#10b981" }
  ];

  return (
    <DashboardLayout>
      <div className="animate-fadeIn" data-testid="stats-page">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
              Statistiques
            </h1>
            <p className="text-slate-600 mt-1">
              Analysez vos performances commerciales
            </p>
          </div>
          <Button 
            onClick={handleExport} 
            className="btn-outline"
            data-testid="export-stats-btn"
          >
            <FileSpreadsheet className="w-5 h-5 mr-2" />
            Exporter vers Google Sheets
          </Button>
        </div>

        {/* Revenue Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 stagger-children">
          <div className="card-hover p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-slate-500">Aujourd'hui</span>
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
            <p className="font-heading text-2xl font-bold text-slate-900 price-display">
              {(stats?.ca_today || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
            </p>
          </div>

          <div className="card-hover p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-slate-500">Cette semaine</span>
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
            <p className="font-heading text-2xl font-bold text-slate-900 price-display">
              {(stats?.ca_week || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
            </p>
          </div>

          <div className="card-hover p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-slate-500">Ce mois</span>
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
            <p className="font-heading text-2xl font-bold text-slate-900 price-display">
              {(stats?.ca_month || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
            </p>
          </div>

          <div className="card-hover p-6 bg-[#1a4731] text-white">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-white/80">CA Total</span>
              <TrendingUp className="w-4 h-4 text-white/80" />
            </div>
            <p className="font-heading text-2xl font-bold price-display">
              {(stats?.total_ca || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
            </p>
          </div>
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Revenue Chart */}
          <div className="card-hover p-6">
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-6">
              Chiffre d'affaires
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickFormatter={(value) => `${value}€`}
                  />
                  <Tooltip 
                    formatter={(value) => [`${value.toLocaleString('fr-FR')} €`, 'CA']}
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px'
                    }}
                  />
                  <Bar dataKey="value" fill="#1a4731" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Orders Distribution */}
          <div className="card-hover p-6">
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-6">
              Répartition des commandes
            </h3>
            <div className="h-64 flex items-center justify-center">
              {stats?.orders_total > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ordersData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {ordersData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value, name) => [value, name]}
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500">Aucune commande</p>
              )}
            </div>
            <div className="flex justify-center gap-6 mt-4">
              {ordersData.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: item.color }}
                  ></div>
                  <span className="text-sm text-slate-600">{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="card-hover p-6">
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-6">
            Top 5 Produits
          </h3>
          {stats?.top_products?.length > 0 ? (
            <div className="space-y-4">
              {stats.top_products.map((product, i) => {
                const maxRevenue = stats.top_products[0]?.revenue || 1;
                const percentage = (product.revenue / maxRevenue) * 100;
                
                return (
                  <div key={i} className="flex items-center gap-4">
                    <span className="w-8 h-8 rounded-full bg-[#1a4731] text-white text-sm flex items-center justify-center font-semibold">
                      {i + 1}
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-slate-900">{product.name}</span>
                        <span className="font-heading font-semibold text-[#1a4731]">
                          {product.revenue.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-[#1a4731] rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{product.quantity} unités vendues</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">Aucune vente pour le moment</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
