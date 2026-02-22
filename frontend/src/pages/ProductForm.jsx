import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { toast } from "sonner";
import axios from "axios";
import { ArrowLeft, Package, Save, ImageIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

const CATEGORIES = [
  "Riz & Céréales",
  "Épices & Condiments",
  "Fruits & Légumes",
  "Viandes & Poissons",
  "Boissons",
  "Conserves",
  "Produits laitiers",
  "Snacks & Confiseries",
  "Produits surgelés",
  "Huiles & Sauces",
  "Pâtes & Semoules",
  "Autres"
];

const ORIGINS = [
  "France",
  "Maroc",
  "Sénégal",
  "Côte d'Ivoire",
  "Cameroun",
  "Thaïlande",
  "Inde",
  "Pakistan",
  "Chine",
  "Turquie",
  "Italie",
  "Espagne",
  "Autre"
];

export default function ProductForm() {
  const { productId } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const isEdit = !!productId;

  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price_ht: "",
    price_promo: "",
    stock: "",
    photo_url: "",
    moq: "1",
    origin: "",
    description: ""
  });
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEdit);

  useEffect(() => {
    if (isEdit) {
      fetchProduct();
    }
  }, [productId]);

  const fetchProduct = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/products/${productId}`, { headers, withCredentials: true });
      const product = response.data;
      setFormData({
        name: product.name || "",
        category: product.category || "",
        price_ht: product.price_ht?.toString() || "",
        price_promo: product.price_promo?.toString() || "",
        stock: product.stock?.toString() || "",
        photo_url: product.photo_url || "",
        moq: product.moq?.toString() || "1",
        origin: product.origin || "",
        description: product.description || ""
      });
    } catch (error) {
      console.error("Error fetching product:", error);
      toast.error("Produit non trouvé");
      navigate("/products");
    } finally {
      setFetching(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.category || !formData.price_ht || !formData.stock) {
      toast.error("Veuillez remplir tous les champs obligatoires");
      return;
    }

    setLoading(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const data = {
        name: formData.name,
        category: formData.category,
        price_ht: parseFloat(formData.price_ht),
        price_promo: formData.price_promo ? parseFloat(formData.price_promo) : null,
        stock: parseInt(formData.stock),
        photo_url: formData.photo_url || null,
        moq: parseInt(formData.moq) || 1,
        origin: formData.origin || null,
        description: formData.description || null
      };

      if (isEdit) {
        await axios.put(`${API}/products/${productId}`, data, { headers, withCredentials: true });
        toast.success("Produit mis à jour");
      } else {
        await axios.post(`${API}/products`, data, { headers, withCredentials: true });
        toast.success("Produit créé");
      }
      
      navigate("/products");
    } catch (error) {
      console.error("Error saving product:", error);
      toast.error(error.response?.data?.detail || "Erreur lors de l'enregistrement");
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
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
      <div className="animate-fadeIn max-w-2xl" data-testid="product-form-page">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate("/products")}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900 mb-4 group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Retour aux produits
          </button>

          <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
            {isEdit ? "Modifier le produit" : "Nouveau produit"}
          </h1>
          <p className="text-slate-600 mt-1">
            {isEdit ? "Mettez à jour les informations du produit" : "Ajoutez un nouveau produit à votre catalogue"}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Image Preview */}
          <div className="card-hover p-6">
            <Label className="text-slate-700 font-medium mb-3 block">Photo du produit</Label>
            <div className="flex gap-4 items-start">
              <div className="w-32 h-32 bg-slate-100 rounded-xl overflow-hidden flex-shrink-0">
                {formData.photo_url ? (
                  <img 
                    src={formData.photo_url} 
                    alt="Aperçu"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = "";
                      e.target.parentElement.innerHTML = '<div class="w-full h-full flex items-center justify-center"><svg class="w-12 h-12 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg></div>';
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ImageIcon className="w-12 h-12 text-slate-300" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <Input
                  name="photo_url"
                  value={formData.photo_url}
                  onChange={handleChange}
                  placeholder="https://exemple.com/image.jpg"
                  className="rounded-xl border-slate-200"
                  data-testid="product-photo-url"
                />
                <p className="text-xs text-slate-500 mt-2">
                  Entrez l'URL de l'image du produit
                </p>
              </div>
            </div>
          </div>

          {/* Basic Info */}
          <div className="card-hover p-6 space-y-4">
            <h3 className="font-heading font-semibold text-lg text-slate-900">Informations générales</h3>
            
            <div>
              <Label htmlFor="name" className="text-slate-700 font-medium">
                Nom du produit *
              </Label>
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Ex: Riz Basmati Premium 5kg"
                className="mt-2 h-12 rounded-xl border-slate-200"
                required
                data-testid="product-name"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="category" className="text-slate-700 font-medium">
                  Catégorie *
                </Label>
                <Select value={formData.category} onValueChange={(v) => handleSelectChange("category", v)}>
                  <SelectTrigger className="mt-2 h-12 rounded-xl" data-testid="product-category">
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="origin" className="text-slate-700 font-medium">
                  Origine
                </Label>
                <Select value={formData.origin} onValueChange={(v) => handleSelectChange("origin", v)}>
                  <SelectTrigger className="mt-2 h-12 rounded-xl" data-testid="product-origin">
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {ORIGINS.map(origin => (
                      <SelectItem key={origin} value={origin}>{origin}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="description" className="text-slate-700 font-medium">
                Description
              </Label>
              <Textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Description du produit..."
                className="mt-2 rounded-xl border-slate-200"
                rows={3}
                data-testid="product-description"
              />
            </div>
          </div>

          {/* Pricing */}
          <div className="card-hover p-6 space-y-4">
            <h3 className="font-heading font-semibold text-lg text-slate-900">Prix et stock</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="price_ht" className="text-slate-700 font-medium">
                  Prix HT (€) *
                </Label>
                <Input
                  id="price_ht"
                  name="price_ht"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price_ht}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="mt-2 h-12 rounded-xl border-slate-200"
                  required
                  data-testid="product-price"
                />
              </div>

              <div>
                <Label htmlFor="price_promo" className="text-slate-700 font-medium">
                  Prix promo (€)
                </Label>
                <Input
                  id="price_promo"
                  name="price_promo"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price_promo}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="mt-2 h-12 rounded-xl border-slate-200"
                  data-testid="product-price-promo"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="stock" className="text-slate-700 font-medium">
                  Stock disponible *
                </Label>
                <Input
                  id="stock"
                  name="stock"
                  type="number"
                  min="0"
                  value={formData.stock}
                  onChange={handleChange}
                  placeholder="0"
                  className="mt-2 h-12 rounded-xl border-slate-200"
                  required
                  data-testid="product-stock"
                />
              </div>

              <div>
                <Label htmlFor="moq" className="text-slate-700 font-medium">
                  Quantité minimum (MOQ)
                </Label>
                <Input
                  id="moq"
                  name="moq"
                  type="number"
                  min="1"
                  value={formData.moq}
                  onChange={handleChange}
                  placeholder="1"
                  className="mt-2 h-12 rounded-xl border-slate-200"
                  data-testid="product-moq"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/products")}
              className="flex-1 h-12 rounded-xl"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="flex-1 h-12 btn-primary"
              data-testid="save-product-btn"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  {isEdit ? "Enregistrer" : "Créer le produit"}
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
