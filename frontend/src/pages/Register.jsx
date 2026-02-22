import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../App";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { Mail, Lock, Eye, EyeOff, ArrowLeft, User, Phone, Building, MapPin } from "lucide-react";

export default function Register() {
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
    phone: "",
    company_name: "",
    address: "",
    user_type: searchParams.get("type") || "supermarche"
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }

    if (formData.password.length < 6) {
      toast.error("Le mot de passe doit contenir au moins 6 caractères");
      return;
    }

    setLoading(true);

    try {
      const { confirmPassword, ...data } = formData;
      const user = await register(data);
      toast.success(`Bienvenue sur Fresh B2B, ${user.name} !`);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erreur lors de l'inscription");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    loginWithGoogle();
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-lg mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-8 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Retour
        </Link>

        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 bg-[#1a4731] rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-xl font-heading">FB</span>
          </div>
          <span className="font-heading font-bold text-2xl text-[#1a4731]">Fresh B2B</span>
        </div>

        <h1 className="font-heading text-3xl font-bold text-slate-900 mb-2">
          Créer un compte
        </h1>
        <p className="text-slate-600 mb-8">
          Rejoignez la plateforme en quelques minutes
        </p>

        {/* User Type Selection */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <button
            type="button"
            onClick={() => setFormData({ ...formData, user_type: "supermarche" })}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              formData.user_type === "supermarche"
                ? "border-[#1a4731] bg-[#1a4731]/5"
                : "border-slate-200 hover:border-slate-300"
            }`}
            data-testid="user-type-supermarche"
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
              formData.user_type === "supermarche" ? "bg-[#1a4731] text-white" : "bg-slate-100 text-slate-600"
            }`}>
              <Building className="w-5 h-5" />
            </div>
            <p className="font-semibold text-slate-900">Supermarché</p>
            <p className="text-sm text-slate-500">Je veux passer des commandes</p>
          </button>

          <button
            type="button"
            onClick={() => setFormData({ ...formData, user_type: "fournisseur" })}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              formData.user_type === "fournisseur"
                ? "border-[#1a4731] bg-[#1a4731]/5"
                : "border-slate-200 hover:border-slate-300"
            }`}
            data-testid="user-type-fournisseur"
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
              formData.user_type === "fournisseur" ? "bg-[#1a4731] text-white" : "bg-slate-100 text-slate-600"
            }`}>
              <User className="w-5 h-5" />
            </div>
            <p className="font-semibold text-slate-900">Fournisseur</p>
            <p className="text-sm text-slate-500">Je veux vendre mes produits</p>
          </button>
        </div>

        {/* Google Signup */}
        <Button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full h-12 bg-white border-2 border-slate-200 text-slate-900 hover:bg-slate-50 hover:border-slate-300 rounded-xl font-medium mb-6"
          data-testid="google-register-btn"
        >
          <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          S'inscrire avec Google
        </Button>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-4 bg-slate-50 text-slate-500">ou avec email</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name" className="text-slate-700 font-medium">
                Nom complet
              </Label>
              <div className="relative mt-2">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Jean Dupont"
                  className="pl-12 h-12 rounded-xl border-slate-200"
                  required
                  data-testid="register-name-input"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="phone" className="text-slate-700 font-medium">
                Téléphone
              </Label>
              <div className="relative mt-2">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <Input
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="06 12 34 56 78"
                  className="pl-12 h-12 rounded-xl border-slate-200"
                  data-testid="register-phone-input"
                />
              </div>
            </div>
          </div>

          <div>
            <Label htmlFor="company_name" className="text-slate-700 font-medium">
              Nom de l'entreprise
            </Label>
            <div className="relative mt-2">
              <Building className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                id="company_name"
                name="company_name"
                value={formData.company_name}
                onChange={handleChange}
                placeholder="Mon Supermarché SARL"
                className="pl-12 h-12 rounded-xl border-slate-200"
                required
                data-testid="register-company-input"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="address" className="text-slate-700 font-medium">
              Adresse
            </Label>
            <div className="relative mt-2">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                id="address"
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="123 Rue du Commerce, 75001 Paris"
                className="pl-12 h-12 rounded-xl border-slate-200"
                data-testid="register-address-input"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="email" className="text-slate-700 font-medium">
              Email
            </Label>
            <div className="relative mt-2">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="votre@email.com"
                className="pl-12 h-12 rounded-xl border-slate-200"
                required
                data-testid="register-email-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="password" className="text-slate-700 font-medium">
                Mot de passe
              </Label>
              <div className="relative mt-2">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="pl-12 h-12 rounded-xl border-slate-200"
                  required
                  data-testid="register-password-input"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="confirmPassword" className="text-slate-700 font-medium">
                Confirmer
              </Label>
              <div className="relative mt-2">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="pl-12 pr-12 h-12 rounded-xl border-slate-200"
                  required
                  data-testid="register-confirm-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-12 btn-primary text-lg mt-6"
            data-testid="register-submit-btn"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              "Créer mon compte"
            )}
          </Button>
        </form>

        <p className="mt-8 text-center text-slate-600">
          Déjà inscrit ?{" "}
          <Link to="/login" className="text-[#1a4731] font-semibold hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}
