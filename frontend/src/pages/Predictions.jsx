import { useState, useEffect } from "react";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import axios from "axios";
import { 
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Package,
  BarChart3,
  Brain,
  RefreshCw,
  Calendar,
  Target,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Minus
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from "recharts";

const COLORS = ['#1a4731', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444'];

export default function Predictions() {
  const { user, token } = useAuth();
  const [prediction, setPrediction] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchPredictions();
  }, []);

  const fetchPredictions = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const [latestRes, historyRes] = await Promise.all([
        axios.get(`${API}/predictions/latest`, { headers, withCredentials: true }),
        axios.get(`${API}/predictions/history`, { headers, withCredentials: true })
      ]);
      setPrediction(latestRes.data);
      setHistory(historyRes.data);
    } catch (error) {
      console.error("Error fetching predictions:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchPredictions();
    setRefreshing(false);
    toast.success("Prédictions actualisées");
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(`${API}/predictions/generate`, {}, { headers, withCredentials: true });
      
      if (response.data.prediction) {
        setPrediction(response.data.prediction);
        toast.success("Prédictions IA générées avec succès!");
      } else {
        toast.success(response.data.message);
        // Refresh to get the new prediction
        await fetchPredictions();
      }
    } catch (error) {
      console.error("Error generating predictions:", error);
      toast.error(error.response?.data?.detail || "Erreur lors de la génération");
    } finally {
      setGenerating(false);
    }
  };

  const getTrendIcon = (trend) => {
    if (trend === "up") return <ArrowUp className="w-4 h-4 text-green-500" />;
    if (trend === "down") return <ArrowDown className="w-4 h-4 text-red-500" />;
    return <Minus className="w-4 h-4 text-slate-400" />;
  };

  const getAlertColor = (type) => {
    const colors = {
      low_stock: "bg-red-50 border-red-200 text-red-800",
      high_demand: "bg-green-50 border-green-200 text-green-800",
      seasonal: "bg-blue-50 border-blue-200 text-blue-800",
      warning: "bg-yellow-50 border-yellow-200 text-yellow-800"
    };
    return colors[type] || "bg-slate-50 border-slate-200 text-slate-800";
  };

  if (user?.user_type !== "fournisseur") {
    return (
      <DashboardLayout>
        <div className="card-hover p-12 text-center">
          <Brain className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
            Accès réservé aux fournisseurs
          </h3>
          <p className="text-slate-500">
            Les prédictions de ventes sont disponibles uniquement pour les comptes fournisseurs.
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

  // Prepare chart data from history
  const chartData = history?.actuals ? Object.entries(history.actuals).map(([date, data]) => ({
    date: date.slice(5), // MM-DD format
    actual: data.ca,
    orders: data.orders
  })).slice(-14) : [];

  return (
    <DashboardLayout>
      <div className="animate-fadeIn" data-testid="predictions-page">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-gradient-to-br from-[#1a4731] to-[#2d6a4f] rounded-xl flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
                Prédictions IA
              </h1>
            </div>
            <p className="text-slate-600">
              Anticipez vos ventes avec l'intelligence artificielle
            </p>
          </div>
          <div className="flex gap-3">
            <Button 
              onClick={handleGenerate} 
              disabled={generating}
              className="btn-primary"
              data-testid="generate-predictions-btn"
            >
              {generating ? (
                <>
                  <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                  Génération...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 mr-2" />
                  Générer
                </>
              )}
            </Button>
            <Button 
              onClick={handleRefresh} 
              disabled={refreshing}
              className="btn-outline"
              data-testid="refresh-predictions-btn"
            >
              <RefreshCw className={`w-5 h-5 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Actualiser
            </Button>
          </div>
        </div>

        {/* Main Prediction Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {/* Predicted CA */}
          <div className="card-hover p-6 bg-gradient-to-br from-[#1a4731] to-[#2d6a4f] text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <Target className="w-6 h-6" />
              </div>
              <span className="text-xs bg-white/20 px-2 py-1 rounded-full">
                {prediction?.period === "week" ? "Cette semaine" : prediction?.period === "month" ? "Ce mois" : "Prochaine période"}
              </span>
            </div>
            <p className="text-white/80 text-sm mb-1">CA Prévu</p>
            <p className="font-heading text-3xl font-bold">
              {(prediction?.predicted_ca || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
            </p>
            {prediction?.confidence_score > 0 && (
              <p className="text-white/60 text-xs mt-2">
                Confiance: {Math.round((prediction?.confidence_score || 0) * 100)}%
              </p>
            )}
          </div>

          {/* Predicted Orders */}
          <div className="card-hover p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-[#f59e0b]/10 rounded-xl flex items-center justify-center">
                <Package className="w-6 h-6 text-[#f59e0b]" />
              </div>
            </div>
            <p className="text-slate-500 text-sm mb-1">Commandes Prévues</p>
            <p className="font-heading text-3xl font-bold text-slate-900">
              {prediction?.predicted_orders || 0}
            </p>
            <p className="text-slate-400 text-xs mt-2">
              Estimation pour la période
            </p>
          </div>

          {/* Alerts Count */}
          <div className="card-hover p-6">
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                (prediction?.alerts?.length || 0) > 0 ? 'bg-red-100' : 'bg-green-100'
              }`}>
                <AlertTriangle className={`w-6 h-6 ${
                  (prediction?.alerts?.length || 0) > 0 ? 'text-red-600' : 'text-green-600'
                }`} />
              </div>
            </div>
            <p className="text-slate-500 text-sm mb-1">Alertes</p>
            <p className="font-heading text-3xl font-bold text-slate-900">
              {prediction?.alerts?.length || 0}
            </p>
            <p className="text-slate-400 text-xs mt-2">
              {(prediction?.alerts?.length || 0) === 0 ? "Aucune alerte" : "À surveiller"}
            </p>
          </div>
        </div>

        {/* AI Insights */}
        {prediction?.ai_insights && (
          <div className="card-hover p-6 mb-8 border-l-4 border-[#1a4731]">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-[#1a4731]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-5 h-5 text-[#1a4731]" />
              </div>
              <div>
                <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
                  Analyse IA
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  {prediction.ai_insights}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Top Products Predicted */}
          <div className="card-hover p-6">
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#1a4731]" />
              Top Produits Prévus
            </h3>
            {prediction?.top_products?.length > 0 ? (
              <div className="space-y-3">
                {prediction.top_products.slice(0, 5).map((product, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#1a4731] text-white text-xs flex items-center justify-center font-semibold">
                        {i + 1}
                      </span>
                      <div>
                        <p className="font-medium text-slate-900">{product.name}</p>
                        <p className="text-xs text-slate-500">
                          ~{product.predicted_qty} unités prévues
                        </p>
                      </div>
                    </div>
                    {product.confidence && (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                        {Math.round(product.confidence * 100)}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500 text-sm">Aucune prédiction de produit disponible</p>
            )}
          </div>

          {/* Trends */}
          <div className="card-hover p-6">
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#f59e0b]" />
              Tendances par Catégorie
            </h3>
            {prediction?.trends?.length > 0 ? (
              <div className="space-y-3">
                {prediction.trends.map((trend, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                    <span className="font-medium text-slate-900">{trend.category}</span>
                    <div className="flex items-center gap-2">
                      {getTrendIcon(trend.trend)}
                      <span className={`font-semibold ${
                        trend.trend === "up" ? "text-green-600" : 
                        trend.trend === "down" ? "text-red-600" : "text-slate-600"
                      }`}>
                        {trend.trend === "up" ? "+" : trend.trend === "down" ? "-" : ""}{trend.percentage}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500 text-sm">Aucune tendance disponible</p>
            )}
          </div>
        </div>

        {/* Alerts */}
        {prediction?.alerts?.length > 0 && (
          <div className="card-hover p-6 mb-8">
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              Alertes & Recommandations
            </h3>
            <div className="space-y-3">
              {prediction.alerts.map((alert, i) => (
                <div 
                  key={i} 
                  className={`p-4 rounded-xl border ${getAlertColor(alert.type)}`}
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{alert.product || alert.title}</p>
                      <p className="text-sm opacity-80">{alert.message}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Historical Chart */}
        {chartData.length > 0 && (
          <div className="card-hover p-6">
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-6 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#1a4731]" />
              Historique des Ventes (14 derniers jours)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorCA" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1a4731" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#1a4731" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickFormatter={(value) => `${value}€`}
                  />
                  <Tooltip 
                    formatter={(value, name) => [
                      name === 'actual' ? `${value.toLocaleString('fr-FR')} €` : value,
                      name === 'actual' ? 'CA Réel' : 'Commandes'
                    ]}
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px'
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="actual" 
                    stroke="#1a4731" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorCA)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Setup Instructions if no predictions */}
        {!prediction?.prediction_id && (
          <div className="card-hover p-8 text-center border-2 border-dashed border-slate-300">
            <Brain className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
              Configurez les prédictions IA
            </h3>
            <p className="text-slate-500 max-w-md mx-auto mb-4">
              Connectez votre workflow n8n pour recevoir des prédictions automatiques basées sur vos données de vente.
            </p>
            <div className="bg-slate-50 rounded-xl p-4 text-left max-w-lg mx-auto">
              <p className="text-sm font-mono text-slate-600">
                Webhook URL:<br/>
                <span className="text-[#1a4731] font-semibold">
                  {window.location.origin.replace('https://', 'https://').replace(':3000', ':8001')}/api/predictions/webhook
                </span>
              </p>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
