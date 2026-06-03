"use client";

export function NarrativeBox({ text, model }: { text: string | null; model: string | null }) {
  if (!text) return null;
  return (
    <div className="card border-primary/30">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-md font-medium">À faire cette semaine — résumé</h3>
        <span className="text-xs text-muted">{model ?? "fallback texte"}</span>
      </div>
      <div className="text-sm whitespace-pre-wrap leading-relaxed">{text}</div>
    </div>
  );
}
