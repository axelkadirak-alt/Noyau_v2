import Link from "next/link";
import { BarChart3, Boxes, FileSpreadsheet, LineChart, Package, Upload } from "lucide-react";

const items = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/analyze", label: "Analyser Excel", icon: FileSpreadsheet },
  { href: "/stock", label: "Stock", icon: Boxes },
  { href: "/products", label: "Produits", icon: Package },
  { href: "/sales", label: "Ventes & trends", icon: LineChart },
  { href: "/forecast", label: "Réassort & forecast", icon: Upload },
];

export function Sidebar() {
  return (
    <aside className="w-60 border-r border-border bg-panel min-h-screen p-5 flex flex-col gap-2">
      <div className="text-lg font-semibold mb-6">Noyau<span className="text-primary">.</span></div>
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="flex items-center gap-2 text-sm text-muted hover:text-text hover:bg-border/40 rounded-md px-3 py-2 transition"
        >
          <Icon size={16} /> {label}
        </Link>
      ))}
    </aside>
  );
}
