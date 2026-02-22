import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { toast } from "sonner";
import axios from "axios";
import { 
  Plus, 
  Search, 
  Package,
  Pencil,
  Trash2,
  AlertCircle
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";

export default function Products() {
  const { user, token } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deleteProduct, setDeleteProduct] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/my-products`, { headers, withCredentials: true });
      setProducts(response.data);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("Erreur lors du chargement des produits");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteProduct) return;
    
    setDeleting(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await axios.delete(`${API}/products/${deleteProduct.product_id}`, { headers, withCredentials: true });
      setProducts(prev => prev.filter(p => p.product_id !== deleteProduct.product_id));
      toast.success("Produit supprimé");
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("Erreur lors de la suppression");
    } finally {
      setDeleting(false);
      setDeleteProduct(null);
    }
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(search.toLowerCase()) ||
    product.category.toLowerCase().includes(search.toLowerCase())
  );

  if (user?.user_type !== "fournisseur") {
    return (
      <DashboardLayout>
        <div className="card-hover p-12 text-center">
          <AlertCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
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
      <div className="animate-fadeIn" data-testid="products-page">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
              Mes produits
            </h1>
            <p className="text-slate-600 mt-1">
              {products.length} produit(s) dans votre catalogue
            </p>
          </div>
          <Link to="/products/new">
            <Button className="btn-primary" data-testid="add-product-btn">
              <Plus className="w-5 h-5 mr-2" />
              Ajouter un produit
            </Button>
          </Link>
        </div>

        {/* Search */}
        <div className="card-hover p-4 mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              type="text"
              placeholder="Rechercher un produit..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-12 h-12 rounded-xl border-slate-200"
              data-testid="products-search"
            />
          </div>
        </div>

        {/* Products Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 stagger-children">
            {filteredProducts.map(product => {
              const hasPromo = product.price_promo && product.price_promo < product.price_ht;
              
              return (
                <div key={product.product_id} className="card-hover overflow-hidden group" data-testid={`product-${product.product_id}`}>
                  {/* Image */}
                  <div className="relative h-40 bg-slate-100 overflow-hidden">
                    {product.photo_url ? (
                      <img 
                        src={product.photo_url} 
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-12 h-12 text-slate-300" />
                      </div>
                    )}
                    {hasPromo && (
                      <span className="promo-tag absolute top-3 left-3">
                        PROMO
                      </span>
                    )}
                    {product.stock <= 5 && (
                      <span className={`absolute top-3 right-3 text-xs font-medium px-2 py-1 rounded-full ${
                        product.stock === 0 
                          ? "bg-red-100 text-red-700" 
                          : "bg-yellow-100 text-yellow-700"
                      }`}>
                        {product.stock === 0 ? "Rupture" : `Stock: ${product.stock}`}
                      </span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-4">
                    <p className="text-xs text-slate-500 mb-1">{product.category}</p>
                    <h3 className="font-semibold text-slate-900 mb-2 line-clamp-1">{product.name}</h3>

                    <div className="flex items-baseline gap-2 mb-3">
                      <span className="font-heading text-lg font-bold text-[#1a4731] price-display">
                        {(hasPromo ? product.price_promo : product.price_ht).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </span>
                      {hasPromo && (
                        <span className="text-sm text-slate-400 line-through">
                          {product.price_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                        </span>
                      )}
                      <span className="text-xs text-slate-500">HT</span>
                    </div>

                    <p className="text-xs text-slate-500 mb-4">
                      MOQ: {product.moq} • Stock: {product.stock}
                      {product.origin && ` • ${product.origin}`}
                    </p>

                    <div className="flex gap-2">
                      <Link to={`/products/${product.product_id}/edit`} className="flex-1">
                        <Button variant="outline" className="w-full rounded-lg" data-testid={`edit-${product.product_id}`}>
                          <Pencil className="w-4 h-4 mr-1" />
                          Modifier
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        className="rounded-lg text-red-600 border-red-200 hover:bg-red-50"
                        onClick={() => setDeleteProduct(product)}
                        data-testid={`delete-${product.product_id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card-hover p-12 text-center">
            <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
              {products.length === 0 ? "Aucun produit" : "Aucun résultat"}
            </h3>
            <p className="text-slate-500 mb-4">
              {products.length === 0 
                ? "Commencez par ajouter votre premier produit" 
                : "Aucun produit ne correspond à votre recherche"
              }
            </p>
            {products.length === 0 && (
              <Link to="/products/new">
                <Button className="btn-primary">
                  <Plus className="w-5 h-5 mr-2" />
                  Ajouter un produit
                </Button>
              </Link>
            )}
          </div>
        )}

        {/* Delete Dialog */}
        <AlertDialog open={!!deleteProduct} onOpenChange={() => setDeleteProduct(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Supprimer ce produit ?</AlertDialogTitle>
              <AlertDialogDescription>
                Êtes-vous sûr de vouloir supprimer "{deleteProduct?.name}" ? Cette action est irréversible.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-red-600 hover:bg-red-700"
              >
                {deleting ? "Suppression..." : "Supprimer"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
