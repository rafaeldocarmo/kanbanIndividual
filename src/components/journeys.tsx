"use client";

import { Check, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { Isolate } from "@/components/team/assignee-picker";
import { cn } from "@/lib/utils";
import type { Journey } from "@/db/schema";

/** Selos das jornadas do erro; um erro pode bater em mais de uma. */
export function JourneyChips({
  journeys,
  ids,
  max = 2,
  empty = "icone",
}: {
  journeys: Journey[];
  ids: string[];
  max?: number;
  /** Sem jornada: um "+" discreto no cartão, a palavra na ficha. */
  empty?: "icone" | "texto";
}) {
  const nomes = journeys.filter((j) => ids.includes(j.id)).map((j) => j.name);
  if (nomes.length === 0) {
    return empty === "texto" ? (
      <span className="text-[var(--color-muted-foreground)]">sem jornada</span>
    ) : (
      <Plus
        className="h-3 w-3 text-[var(--color-muted-foreground)]"
        aria-hidden
      />
    );
  }
  const mostrados = nomes.length > max ? nomes.slice(0, max - 1) : nomes;
  const extra = nomes.length - mostrados.length;
  return (
    <span className="flex items-center gap-1" title={nomes.join(", ")}>
      {mostrados.map((n) => (
        <span
          key={n}
          className="rounded-full border border-[var(--color-border)] px-1.5 py-0.5"
        >
          {n}
        </span>
      ))}
      {extra > 0 && <span className="tabular-nums">+{extra}</span>}
    </span>
  );
}

/**
 * Escolha de uma ou mais jornadas num formulário: um botão por jornada, que
 * liga/desliga. Irmão do `PeopleToggle`.
 */
export function JourneyToggle({
  journeys,
  value,
  onChange,
}: {
  journeys: Journey[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) => {
    const next = value.includes(id)
      ? value.filter((x) => x !== id)
      : [...value, id];
    onChange(journeys.filter((j) => next.includes(j.id)).map((j) => j.id));
  };

  return (
    <div role="group" aria-label="Jornadas" className="flex flex-wrap gap-1">
      {journeys.map((j) => {
        const on = value.includes(j.id);
        return (
          <button
            key={j.id}
            type="button"
            onClick={() => toggle(j.id)}
            aria-pressed={on}
            className={cn(
              "rounded-full px-2.5 py-1 text-sm transition",
              on
                ? "bg-[var(--color-card)] ring-1 ring-[var(--color-ring)]"
                : "text-[var(--color-muted-foreground)] opacity-70 hover:opacity-100",
            )}
          >
            {j.name}
          </button>
        );
      })}
    </div>
  );
}

/** Mesma ideia do seletor de pessoas: trocar sem abrir o cartão. */
export function JourneyPicker({
  journeys,
  ids,
  onChange,
  empty = "icone",
}: {
  journeys: Journey[];
  ids: string[];
  onChange: (ids: string[]) => void;
  empty?: "icone" | "texto";
}) {
  const setIds = (next: string[]) => {
    const ordered = journeys
      .filter((j) => next.includes(j.id))
      .map((j) => j.id);
    if (ordered.join() === ids.join()) return;
    onChange(ordered);
  };

  return (
    <Isolate>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Jornadas do erro. Alterar"
            className="flex items-center gap-1 rounded-full px-0.5 transition hover:bg-[var(--color-muted)] data-[state=open]:bg-[var(--color-muted)]"
          >
            <JourneyChips journeys={journeys} ids={ids} empty={empty} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-[12rem]">
          <DropdownMenuLabel>Jornadas</DropdownMenuLabel>
          {journeys.map((j) => {
            const marcada = ids.includes(j.id);
            return (
              <DropdownMenuItem
                key={j.id}
                onSelect={() => setIds([j.id])}
                className="pr-1"
              >
                <span className="flex-1">{j.name}</span>
                <button
                  type="button"
                  // Só o clique para aqui: o pointerdown precisa chegar ao item.
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIds(
                      marcada
                        ? ids.filter((id) => id !== j.id)
                        : [...ids, j.id],
                    );
                  }}
                  aria-label={
                    marcada ? `Remover ${j.name}` : `Adicionar ${j.name}`
                  }
                  title={marcada ? `Remover ${j.name}` : `Adicionar ${j.name}`}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded transition hover:bg-[var(--color-muted)]",
                    marcada
                      ? "text-[var(--color-foreground)]"
                      : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]",
                  )}
                >
                  {marcada ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                </button>
              </DropdownMenuItem>
            );
          })}
          {ids.length > 0 && (
            <DropdownMenuItem onSelect={() => setIds([])}>
              Sem jornada
            </DropdownMenuItem>
          )}
          <p className="px-2 pb-1 pt-1.5 text-[11px] leading-snug text-[var(--color-muted-foreground)]">
            Clique no nome para trocar · + para somar
          </p>
        </DropdownMenuContent>
      </DropdownMenu>
    </Isolate>
  );
}
