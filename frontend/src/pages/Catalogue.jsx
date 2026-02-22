import { useState, useEffect } from "react";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { toast } from "sonner";
import axios from "axios";
import { 
  Search, 
  Filter, 
  ShoppingCart, 
  Plus, 
  Minus,
  MapPin,
  Package
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

export default function Catalogue() {
  const { user, token } = useAuth();
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedSupplier, setSelectedSupplier] = useState("all");
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem("cart");
    return saved ? JSON.parse(saved) : {};
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  const fetchData = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const [productsRes, suppliersRes, categoriesRes] = await Promise.all([
        axios.get(`${API}/products`, { headers, withCredentials: true }),
        axios.get(`${API}/suppliers`, { headers, withCredentials: true }),
        axios.get(`${API}/categories`, { headers, withCredentials: true })
      ]);
      setProducts(productsRes.data);
      setSuppliers(suppliersRes.data);
      setCategories(categoriesRes.data);
    } catch (error) {
      console.error("Error fetching catalogue:", error);
      toast.error("Erreur lors du chargement du catalogue");
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
    const matchesSupplier = selectedSupplier === "all" || product.supplier_id === selectedSupplier;
    return matchesSearch && matchesCategory && matchesSupplier;
  });

  const addToCart = (product) => {
    setCart(prev => {
      const current = prev[product.product_id] || { quantity: 0, product };
      const newQuantity = current.quantity + product.moq;
      return {
        ...prev,
        [product.product_id]: { quantity: newQuantity, product }
      };
    });
    toast.success(`${product.name} ajouté au panier`);
  };

  const updateCartQuantity = (productId, delta) => {
    setCart(prev => {
      const current = prev[productId];
      if (!current) return prev;
      
      const product = current.product;
      const newQuantity = current.quantity + (delta * product.moq);
      
      if (newQuantity <= 0) {
        const { [productId]: removed, ...rest } = prev;
        return rest;
      }
      
      return {
        ...prev,
        [productId]: { ...current, quantity: newQuantity }
      };
    });
  };

  const getCartTotal = () => {
    return Object.values(cart).reduce((total, item) => {
      const price = item.product.price_promo || item.product.price_ht;
      return total + (price * item.quantity);
    }, 0);
  };

  const getSupplierName = (supplierId) => {
    const supplier = suppliers.find(s => s.user_id === supplierId);
    return supplier?.company_name || "Fournisseur";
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
      <div className="animate-fadeIn" data-testid="catalogue-page">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
            Catalogue
          </h1>
          <p className="text-slate-600 mt-1">
            Découvrez les produits de nos fournisseurs partenaires
          </p>
        </div>

        {/* Filters */}
        <div className="card-hover p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                type="text"
                placeholder="Rechercher un produit..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-12 h-12 rounded-xl border-slate-200"
                data-testid="catalogue-search"
              />
            </div>
            
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-full md:w-48 h-12 rounded-xl" data-testid="category-filter">
                <Filter className="w-4 h-4 mr-2 text-slate-400" />
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes catégories</SelectItem>
                {categories.map(cat => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
              <SelectTrigger className="w-full md:w-48 h-12 rounded-xl" data-testid="supplier-filter">
                <SelectValue placeholder="Fournisseur" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les fournisseurs</SelectItem>
                {suppliers.map(sup => (
                  <SelectItem key={sup.user_id} value={sup.user_id}>{sup.company_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Products Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 stagger-children">
            {filteredProducts.map(product => {
              const cartItem = cart[product.product_id];
              const hasPromo = product.price_promo && product.price_promo < product.price_ht;
              
              return (
                <div key={product.product_id} className="card-hover overflow-hidden group" data-testid={`product-card-${product.product_id}`}>
                  {/* Image */}
                  <div className="relative h-48 bg-slate-100 overflow-hidden">
                    {product.photo_url ? (
                      <img 
                        src={product.photo_url} 
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-16 h-16 text-slate-300" />
                      </div>
                    )}
                    {hasPromo && (
                      <span className="promo-tag absolute top-3 left-3">
                        PROMO
                      </span>
                    )}
                    {product.stock <= 5 && product.stock > 0 && (
                      <span className="absolute top-3 right-3 bg-red-100 text-red-700 text-xs font-medium px-2 py-1 rounded-full">
                        Stock faible
                      </span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-4">
                    <p className="text-xs text-slate-500 mb-1">{product.category}</p>
                    <h3 className="font-semibold text-slate-900 mb-1 line-clamp-1">{product.name}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mb-3">
                      <MapPin className="w-3 h-3" />
                      {getSupplierName(product.supplier_id)}
                    </p>

                    {/* Price */}
                    <div className="flex items-baseline gap-2 mb-3">
                      <span className="font-heading text-xl font-bold text-[#1a4731] price-display">
                        {(hasPromo ? product.price_promo : product.price_ht).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </span>
                      {hasPromo && (
                        <span className="text-sm text-slate-400 line-through">
                          {product.price_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                        </span>
                      )}
                      <span className="text-xs text-slate-500">HT</span>
                    </div>

                    <p className="text-xs text-slate-500 mb-3">
                      MOQ: {product.moq} unités • Stock: {product.stock}
                    </p>

                    {/* Cart Actions */}
                    {product.stock > 0 ? (
                      cartItem ? (
                        <div className="flex items-center justify-between bg-slate-100 rounded-xl p-2">
                          <button
                            onClick={() => updateCartQuantity(product.product_id, -1)}
                            className="w-10 h-10 rounded-lg bg-white shadow-sm flex items-center justify-center hover:bg-slate-50 transition-colors"
                            data-testid={`cart-minus-${product.product_id}`}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="font-heading font-semibold">{cartItem.quantity}</span>
                          <button
                            onClick={() => updateCartQuantity(product.product_id, 1)}
                            className="w-10 h-10 rounded-lg bg-white shadow-sm flex items-center justify-center hover:bg-slate-50 transition-colors"
                            data-testid={`cart-plus-${product.product_id}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <Button
                          onClick={() => addToCart(product)}
                          className="w-full btn-secondary h-10"
                          data-testid={`add-to-cart-${product.product_id}`}
                        >
                          <ShoppingCart className="w-4 h-4 mr-2" />
                          Ajouter
                        </Button>
                      )
                    ) : (
                      <Button disabled className="w-full h-10 bg-slate-200 text-slate-500">
                        Rupture de stock
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card-hover p-12 text-center">
            <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
              Aucun produit trouvé
            </h3>
            <p className="text-slate-500">
              Essayez de modifier vos filtres de recherche
            </p>
          </div>
        )}

        {/* Floating Cart Summary */}
        {Object.keys(cart).length > 0 && (
          <div className="fixed bottom-20 md:bottom-8 left-4 right-4 md:left-auto md:right-8 md:w-96 z-30">
            <div className="bg-[#1a4731] text-white rounded-2xl p-4 shadow-xl flex items-center justify-between">
              <div>
                <p className="text-sm text-white/80">Panier</p>
                <p className="font-heading font-bold text-xl">
                  {getCartTotal().toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} HT
                </p>
              </div>
              <a href="/cart">
                <Button className="bg-white text-[#1a4731] hover:bg-slate-100 font-semibold rounded-xl">
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  Voir ({Object.keys(cart).length})
                </Button>
              </a>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
