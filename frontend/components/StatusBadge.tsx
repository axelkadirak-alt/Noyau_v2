type Status = "ok" | "low" | "stockout" | "overstock" | "expiring_soon";

const label: Record<Status, string> = {
  ok: "OK",
  low: "Bas",
  stockout: "Rupture",
  overstock: "Surstock",
  expiring_soon: "DLC proche",
};

const cls: Record<Status, string> = {
  ok: "badge-ok",
  low: "badge-low",
  stockout: "badge-stockout",
  overstock: "badge-over",
  expiring_soon: "badge-exp",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${cls[status]}`}>{label[status]}</span>;
}
