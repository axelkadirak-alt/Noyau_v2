"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function ProductsPage() {
  const { data: products = [], isLoading } = useSWR<Product[]>("/products", fetcher);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">Produits</h1>
        <p className="text-muted text-sm">{products.length} SKU actifs</p>
      </header>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-muted text-left bg-bg/50">
            <tr>
              <th className="py-3 px-4">SKU</th>
              <th>Libellé</th>
              <th>Unité</th>
              <th>Périssable</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={4} className="py-8 text-center text-muted">Chargement…</td></tr>}
            {products.map((p) => (
              <tr key={p.id} className="border-t border-border">
                <td className="py-2 px-4 font-mono text-xs">{p.sku}</td>
                <td>{p.name}</td>
                <td className="text-muted">{p.unit}</td>
                <td className="text-muted">{p.perishable ? "Oui" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
