import { Check } from "lucide-react";
import { formatarKwanza } from "../lib/angola";
import type { Plano } from "../types/database";

interface PlanSelectorProps {
  planos: Plano[];
  value: string;
  onChange: (planoId: string) => void;
  name: string;
  idPrefix: string;
  legend?: string;
  legendVariant?: "uppercase" | "normal";
}

export function PlanSelector({
  planos,
  value,
  onChange,
  name,
  idPrefix,
  legend = "Plano",
  legendVariant = "uppercase",
}: PlanSelectorProps) {
  const legendClass =
    legendVariant === "uppercase"
      ? "mb-2 text-[11px] font-extrabold tracking-wider text-muted uppercase"
      : "mb-1.5 text-xs font-bold text-muted";

  if (planos.length > 5) {
    const selectId = `${idPrefix}-select`;
    return (
      <div>
        <label htmlFor={selectId} className={`block ${legendClass}`}>
          {legend}
        </label>
        <select
          id={selectId}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field-input field-select"
          required
        >
          {planos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome} — {formatarKwanza(p.valor_kz)} ({p.duracao_dias}d)
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <fieldset>
      <legend className={legendClass}>{legend}</legend>
      <div className={`grid gap-2 ${planos.length <= 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {planos.map((p) => {
          const ativo = value === p.id;
          const radioId = `${idPrefix}-${p.id}`;
          const nomeCurto = p.nome.split(" ")[0];
          return (
            <div key={p.id} className="relative">
              <input
                id={radioId}
                type="radio"
                name={name}
                value={p.id}
                checked={ativo}
                onChange={() => onChange(p.id)}
                className="radio-card-input visually-hidden"
              />
              <label
                htmlFor={radioId}
                className={`radio-card-label pressable flex cursor-pointer flex-col justify-between rounded-xl border-[1.5px] p-2.5 ${
                  ativo
                    ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                    : "border-transparent bg-[var(--bg-well)] hover:border-[var(--border-input)]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                    {planos.length <= 3 ? nomeCurto : p.nome}
                  </span>
                  {ativo && (
                    <span
                      aria-hidden="true"
                      className="icon-pop flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white"
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <strong className="tabular-nums mt-1.5 text-[13px] font-extrabold text-[var(--brand-ink)]">
                  {formatarKwanza(p.valor_kz)}
                </strong>
                <span className="text-[10px] font-medium text-muted">
                  {p.duracao_dias} {p.duracao_dias === 1 ? "dia" : "dias"}
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
