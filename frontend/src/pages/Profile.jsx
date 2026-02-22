import { useState } from "react";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { 
  User,
  Building,
  Phone,
  MapPin,
  Save,
  LogOut
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

export default function Profile() {
  const { user, updateProfile, logout } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    company_name: user?.company_name || "",
    address: user?.address || "",
    user_type: user?.user_type || "supermarche"
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await updateProfile(formData);
      toast.success("Profil mis à jour");
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Erreur lors de la mise à jour");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="animate-fadeIn max-w-2xl" data-testid="profile-page">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
            Mon profil
          </h1>
          <p className="text-slate-600 mt-1">
            Gérez vos informations personnelles
          </p>
        </div>

        {/* Profile Card */}
        <div className="card-hover p-6 mb-6">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-200">
            <div className="w-16 h-16 bg-[#1a4731] rounded-2xl flex items-center justify-center text-white text-2xl font-bold">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div>
              <h2 className="font-heading font-semibold text-xl text-slate-900">{user?.name}</h2>
              <p className="text-slate-500">{user?.email}</p>
              <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium mt-2 ${
                user?.user_type === "fournisseur" 
                  ? "bg-[#1a4731]/10 text-[#1a4731]" 
                  : "bg-[#f59e0b]/10 text-[#f59e0b]"
              }`}>
                {user?.user_type === "fournisseur" ? "Fournisseur" : "Supermarché"}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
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
                    className="pl-12 h-12 rounded-xl border-slate-200"
                    data-testid="profile-name"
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
                    className="pl-12 h-12 rounded-xl border-slate-200"
                    data-testid="profile-phone"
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
                  className="pl-12 h-12 rounded-xl border-slate-200"
                  data-testid="profile-company"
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
                  className="pl-12 h-12 rounded-xl border-slate-200"
                  data-testid="profile-address"
                />
              </div>
            </div>

            <div>
              <Label className="text-slate-700 font-medium">
                Type de compte
              </Label>
              <Select 
                value={formData.user_type} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, user_type: value }))}
              >
                <SelectTrigger className="mt-2 h-12 rounded-xl" data-testid="profile-user-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="supermarche">Supermarché</SelectItem>
                  <SelectItem value="fournisseur">Fournisseur</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500 mt-2">
                Attention : changer le type de compte modifie l'accès aux fonctionnalités.
              </p>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 btn-primary mt-6"
              data-testid="save-profile-btn"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  Enregistrer les modifications
                </>
              )}
            </Button>
          </form>
        </div>

        {/* Danger Zone */}
        <div className="card-hover p-6 border-red-200">
          <h3 className="font-heading font-semibold text-lg text-red-600 mb-4">
            Zone de danger
          </h3>
          <Button
            onClick={logout}
            variant="outline"
            className="w-full h-12 border-red-200 text-red-600 hover:bg-red-50"
            data-testid="logout-btn"
          >
            <LogOut className="w-5 h-5 mr-2" />
            Se déconnecter
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
