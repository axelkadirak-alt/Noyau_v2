import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { useAuth } from "../App";
import { ShoppingCart, Package, TrendingUp, Users, ChevronRight, Check } from "lucide-react";

export default function Landing() {
  const { user } = useAuth();

  const features = [
    {
      icon: <ShoppingCart className="w-6 h-6" />,
      title: "Commandes simplifiées",
      description: "Finis les commandes par WhatsApp ou téléphone. Tout est centralisé."
    },
    {
      icon: <Package className="w-6 h-6" />,
      title: "Catalogue digital",
      description: "Vos produits avec prix, stocks et photos, accessibles 24h/24."
    },
    {
      icon: <TrendingUp className="w-6 h-6" />,
      title: "Statistiques en temps réel",
      description: "Suivez votre CA, vos top produits et vos clients actifs."
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: "Gestion clients",
      description: "Gardez une vue complète sur vos relations commerciales."
    }
  ];

  const benefits = [
    "Zéro erreur de commande",
    "Visibilité stock en temps réel",
    "Données centralisées",
    "Export Google Sheets",
    "Compatible n8n"
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navigation */}
      <nav className="glass fixed top-0 left-0 right-0 z-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-10 h-10 bg-[#1a4731] rounded-xl flex items-center justify-center">
                <span className="text-white font-bold text-lg font-heading">FB</span>
              </div>
              <span className="font-heading font-bold text-xl text-[#1a4731]">Fresh B2B</span>
            </Link>
            
            <div className="flex items-center gap-3">
              {user ? (
                <Link to="/dashboard">
                  <Button className="btn-primary px-6">
                    Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="ghost" className="font-medium">
                      Connexion
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button className="btn-primary px-6">
                      Commencer
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 md:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div className="animate-fadeIn">
              <span className="inline-block px-4 py-2 bg-[#1a4731]/10 text-[#1a4731] rounded-full text-sm font-semibold mb-6">
                Plateforme B2B pour l'alimentaire
              </span>
              <h1 className="font-heading text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight mb-6">
                Digitalisez vos commandes{" "}
                <span className="text-[#1a4731]">alimentaires</span>
              </h1>
              <p className="text-lg text-slate-600 mb-8 leading-relaxed">
                La solution simple et rapide pour les supermarchés ethniques et grossistes. 
                Centralisez vos commandes, suivez vos stocks et analysez vos ventes.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 mb-8">
                <Link to="/register">
                  <Button className="btn-primary h-14 px-8 text-lg w-full sm:w-auto">
                    Démarrer gratuitement
                    <ChevronRight className="w-5 h-5 ml-2" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button className="btn-outline h-14 px-8 text-lg w-full sm:w-auto">
                    J'ai déjà un compte
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap gap-4">
                {benefits.slice(0, 3).map((benefit, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-600">
                    <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center">
                      <Check className="w-3 h-3 text-green-600" />
                    </div>
                    {benefit}
                  </div>
                ))}
              </div>
            </div>

            <div className="relative animate-fadeIn" style={{ animationDelay: "0.2s" }}>
              <div className="relative rounded-2xl overflow-hidden shadow-2xl">
                <img 
                  src="https://images.unsplash.com/photo-1760297516529-94efc9e5bc2e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1ODF8MHwxfHNlYXJjaHwxfHxhZnJpY2FuJTIwc3BpY2VzJTIwbWFya2V0fGVufDB8fHx8MTc3MTc1OTkwNnww&ixlib=rb-4.1.0&q=85&w=800"
                  alt="Marché d'épices coloré"
                  className="w-full h-[400px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1a4731]/60 to-transparent"></div>
                <div className="absolute bottom-6 left-6 right-6">
                  <p className="text-white font-heading font-semibold text-xl">
                    Épiceries • Halal • Afro • Asiatique
                  </p>
                  <p className="text-white/80 text-sm mt-1">
                    Une plateforme adaptée à vos besoins
                  </p>
                </div>
              </div>
              
              {/* Floating card */}
              <div className="absolute -bottom-6 -right-6 bg-white rounded-xl shadow-xl p-4 border border-slate-100 hidden md:block">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#f59e0b] rounded-xl flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-black" />
                  </div>
                  <div>
                    <p className="text-2xl font-heading font-bold text-slate-900">+45%</p>
                    <p className="text-sm text-slate-500">Efficacité commandes</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 md:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              Tout ce dont vous avez besoin
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Une solution complète pour digitaliser votre activité de distribution alimentaire.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 stagger-children">
            {features.map((feature, i) => (
              <div 
                key={i}
                className="card-hover p-6 group"
              >
                <div className="w-14 h-14 bg-[#1a4731]/10 rounded-xl flex items-center justify-center mb-4 text-[#1a4731] group-hover:bg-[#1a4731] group-hover:text-white transition-colors duration-200">
                  {feature.icon}
                </div>
                <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[#1a4731] rounded-3xl p-8 md:p-12 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#f59e0b]/20 rounded-full blur-3xl"></div>
            <div className="relative">
              <h2 className="font-heading text-3xl md:text-4xl font-bold text-white mb-4">
                Prêt à digitaliser vos commandes ?
              </h2>
              <p className="text-white/80 text-lg mb-8 max-w-xl mx-auto">
                Rejoignez les fournisseurs et supermarchés qui ont déjà simplifié leur quotidien.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link to="/register?type=supermarche">
                  <Button className="btn-secondary h-14 px-8 text-lg">
                    Je suis un supermarché
                  </Button>
                </Link>
                <Link to="/register?type=fournisseur">
                  <Button className="bg-white text-[#1a4731] hover:bg-slate-100 h-14 px-8 text-lg font-semibold rounded-xl">
                    Je suis fournisseur
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 md:px-8 border-t border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-[#1a4731] rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm font-heading">FB</span>
              </div>
              <span className="font-heading font-semibold text-[#1a4731]">Fresh B2B</span>
            </div>
            <p className="text-sm text-slate-500">
              © 2024 Fresh B2B. Tous droits réservés.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
