import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, API } from "../App";
import DashboardLayout from "../components/layout/DashboardLayout";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { toast } from "sonner";
import axios from "axios";
import { 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus,
  ArrowRight,
  Package,
  AlertCircle
} from "lucide-react";

export default function Cart() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem("cart");
    return saved ? JSON.parse(saved) : {};
  });
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState([]);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSuppliers = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API}/suppliers`, { headers, withCredentials: true });
      setSuppliers(response.data);
    } catch (error) {
      console.error("Error fetching suppliers:", error);
    }
  };

  const updateQuantity = (productId, delta) => {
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

  const removeFromCart = (productId) => {
    setCart(prev => {
      const { [productId]: removed, ...rest } = prev;
      return rest;
    });
    toast.success("Produit retiré du panier");
  };

  const clearCart = () => {
    setCart({});
    localStorage.removeItem("cart");
    toast.success("Panier vidé");
  };

  // Group items by supplier
  const cartBySupplier = Object.values(cart).reduce((acc, item) => {
    const supplierId = item.product.supplier_id;
    if (!acc[supplierId]) {
      acc[supplierId] = [];
    }
    acc[supplierId].push(item);
    return acc;
  }, {});

  const getSupplierName = (supplierId) => {
    const supplier = suppliers.find(s => s.user_id === supplierId);
    return supplier?.company_name || "Fournisseur";
  };

  const getSupplierTotal = (items) => {
    return items.reduce((total, item) => {
      const price = item.product.price_promo || item.product.price_ht;
      return total + (price * item.quantity);
    }, 0);
  };

  const getTotalCart = () => {
    return Object.values(cart).reduce((total, item) => {
      const price = item.product.price_promo || item.product.price_ht;
      return total + (price * item.quantity);
    }, 0);
  };

  const submitOrder = async (supplierId) => {
    const items = cartBySupplier[supplierId];
    if (!items || items.length === 0) return;

    setLoading(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const orderData = {
        supplier_id: supplierId,
        items: items.map(item => ({
          product_id: item.product.product_id,
          quantity: item.quantity,
          price_unit: item.product.price_promo || item.product.price_ht
        })),
        notes: notes
      };

      const response = await axios.post(`${API}/orders`, orderData, { headers, withCredentials: true });
      
      // Remove ordered items from cart
      setCart(prev => {
        const newCart = { ...prev };
        items.forEach(item => {
          delete newCart[item.product.product_id];
        });
        return newCart;
      });

      toast.success(`Commande ${response.data.order_number} passée avec succès !`);
      navigate(`/orders/${response.data.order_id}`);
    } catch (error) {
      console.error("Error submitting order:", error);
      toast.error(error.response?.data?.detail || "Erreur lors de la commande");
    } finally {
      setLoading(false);
    }
  };

  const cartIsEmpty = Object.keys(cart).length === 0;

  return (
    <DashboardLayout>
      <div className="animate-fadeIn" data-testid="cart-page">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-slate-900">
              Mon panier
            </h1>
            <p className="text-slate-600 mt-1">
              {cartIsEmpty 
                ? "Votre panier est vide" 
                : `${Object.keys(cart).length} produit(s) dans votre panier`
              }
            </p>
          </div>
          {!cartIsEmpty && (
            <Button 
              onClick={clearCart} 
              variant="outline" 
              className="text-red-600 border-red-200 hover:bg-red-50"
              data-testid="clear-cart-btn"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Vider
            </Button>
          )}
        </div>

        {cartIsEmpty ? (
          <div className="card-hover p-12 text-center">
            <ShoppingCart className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="font-heading font-semibold text-lg text-slate-900 mb-2">
              Votre panier est vide
            </h3>
            <p className="text-slate-500 mb-6">
              Parcourez le catalogue pour ajouter des produits
            </p>
            <a href="/catalogue">
              <Button className="btn-primary">
                Voir le catalogue
              </Button>
            </a>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Cart Items */}
            <div className="lg:col-span-2 space-y-6">
              {Object.entries(cartBySupplier).map(([supplierId, items]) => (
                <div key={supplierId} className="card-hover overflow-hidden">
                  {/* Supplier Header */}
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading font-semibold text-lg text-slate-900">
                        {getSupplierName(supplierId)}
                      </h3>
                      <span className="font-heading font-bold text-[#1a4731]">
                        {getSupplierTotal(items).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} HT
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-slate-100">
                    {items.map(({ product, quantity }) => {
                      const price = product.price_promo || product.price_ht;
                      const hasPromo = product.price_promo && product.price_promo < product.price_ht;
                      
                      return (
                        <div key={product.product_id} className="p-4 flex gap-4" data-testid={`cart-item-${product.product_id}`}>
                          {/* Image */}
                          <div className="w-20 h-20 bg-slate-100 rounded-xl overflow-hidden flex-shrink-0">
                            {product.photo_url ? (
                              <img 
                                src={product.photo_url} 
                                alt={product.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Package className="w-8 h-8 text-slate-300" />
                              </div>
                            )}
                          </div>

                          {/* Details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-medium text-slate-900 line-clamp-1">{product.name}</h4>
                                <p className="text-sm text-slate-500">{product.category}</p>
                              </div>
                              <button
                                onClick={() => removeFromCart(product.product_id)}
                                className="text-slate-400 hover:text-red-500 p-1"
                                data-testid={`remove-${product.product_id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between mt-3">
                              <div className="flex items-center gap-2">
                                <span className="font-heading font-semibold text-[#1a4731]">
                                  {price.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                                </span>
                                {hasPromo && (
                                  <span className="text-xs text-slate-400 line-through">
                                    {product.price_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 bg-slate-100 rounded-lg p-1">
                                <button
                                  onClick={() => updateQuantity(product.product_id, -1)}
                                  className="w-8 h-8 rounded-md bg-white shadow-sm flex items-center justify-center hover:bg-slate-50"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-heading font-semibold w-10 text-center">{quantity}</span>
                                <button
                                  onClick={() => updateQuantity(product.product_id, 1)}
                                  className="w-8 h-8 rounded-md bg-white shadow-sm flex items-center justify-center hover:bg-slate-50"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            <p className="text-sm text-slate-500 mt-2">
                              Sous-total: <span className="font-semibold text-slate-900">
                                {(price * quantity).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                              </span>
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Order Button */}
                  <div className="p-4 bg-slate-50 border-t border-slate-200">
                    <Button
                      onClick={() => submitOrder(supplierId)}
                      disabled={loading}
                      className="w-full btn-primary h-12"
                      data-testid={`order-supplier-${supplierId}`}
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          Commander chez {getSupplierName(supplierId)}
                          <ArrowRight className="w-5 h-5 ml-2" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="card-hover p-6 sticky top-8">
                <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">
                  Récapitulatif
                </h3>

                <div className="space-y-3 mb-6">
                  {Object.entries(cartBySupplier).map(([supplierId, items]) => (
                    <div key={supplierId} className="flex justify-between text-sm">
                      <span className="text-slate-600">{getSupplierName(supplierId)}</span>
                      <span className="font-medium">
                        {getSupplierTotal(items).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-200 pt-4 mb-6">
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-900">Total HT</span>
                    <span className="font-heading font-bold text-xl text-[#1a4731]">
                      {getTotalCart().toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                    </span>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="text-sm font-medium text-slate-700 mb-2 block">
                    Notes pour le fournisseur
                  </label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Instructions de livraison, remarques..."
                    className="rounded-xl border-slate-200"
                    rows={3}
                    data-testid="order-notes"
                  />
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-yellow-800">
                    Les commandes seront passées séparément pour chaque fournisseur.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
