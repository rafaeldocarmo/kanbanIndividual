"use client";

import * as React from "react";
import { toast } from "sonner";
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PeopleToggle } from "@/components/team/people-toggle";
import { useTeam } from "@/components/team/team-provider";
import { OM_ERROR_STATUSES, type OmErrorView } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Journey, OmErrorStatus } from "@/db/schema";

export type OmErrorValues = {
  symptom: string;
  detail: string | null;
  journeyIds: string[];
  assigneeIds: string[];
  status: OmErrorStatus;
  handledBy: string | null;
  defectId: string | null;
  fixedAt: string | null;
};

export function OmErrorEditor({
  error,
  journeys,
  handlers,
  onCancel,
  onSave,
}: {
  error: OmErrorView;
  journeys: Journey[];
  /** Nomes já usados em "quem trata", para sugerir enquanto digita. */
  handlers: string[];
  onCancel: () => void;
  onSave: (values: OmErrorValues) => void;
}) {
  const { me, team } = useTeam();
  const [symptom, setSymptom] = React.useState(error.symptom);
  const [detail, setDetail] = React.useState(error.detail ?? "");
  const [journeyIds, setJourneyIds] = React.useState(error.journeyIds);
  const [assigneeIds, setAssigneeIds] = React.useState(error.assigneeIds);
  const [status, setStatus] = React.useState<OmErrorStatus>(error.status);
  const [handledBy, setHandledBy] = React.useState(error.handledBy ?? "");
  const [defectId, setDefectId] = React.useState(error.defectId ?? "");
  const [fixedAt, setFixedAt] = React.useState(error.fixedAt ?? "");
  const symptomRef = React.useRef<HTMLTextAreaElement>(null);

  const sugestoes = React.useMemo(() => {
    const nomes = new Set([...team.map((m) => m.name), ...handlers]);
    return [...nomes];
  }, [team, handlers]);

  const toggleJourney = (id: string) => {
    const next = journeyIds.includes(id)
      ? journeyIds.filter((j) => j !== id)
      : [...journeyIds, id];
    setJourneyIds(journeys.filter((j) => next.includes(j.id)).map((j) => j.id));
  };

  const submit = () => {
    const s = symptom.trim();
    if (!s) {
      toast.error("Descreva o erro");
      symptomRef.current?.focus();
      return;
    }
    onSave({
      symptom: s,
      detail: detail.trim() || null,
      journeyIds,
      assigneeIds,
      status,
      handledBy: handledBy.trim() || null,
      defectId: defectId.trim() || null,
      fixedAt: fixedAt || null,
    });
  };

  return (
    <div className="grid gap-3">
      <Textarea
        ref={symptomRef}
        value={symptom}
        onChange={(e) => setSymptom(e.target.value)}
        placeholder="Como o erro aparece (a mensagem inteira, se ajudar)"
        className="min-h-[72px] text-base font-medium leading-snug"
        maxLength={300}
      />

      <div className="grid gap-1.5">
        <label className="text-xs font-medium text-[var(--color-muted-foreground)]">
          Responsáveis
        </label>
        <PeopleToggle value={assigneeIds} onChange={setAssigneeIds} showNames />
      </div>

      <div className="grid gap-1.5">
        <label className="text-xs font-medium text-[var(--color-muted-foreground)]">
          Jornadas
        </label>
        <div role="group" aria-label="Jornadas" className="flex flex-wrap gap-1">
          {journeys.map((j) => {
            const on = journeyIds.includes(j.id);
            return (
              <button
                key={j.id}
                type="button"
                onClick={() => toggleJourney(j.id)}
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
      </div>

      <div className="flex flex-wrap gap-2">
        <Select
          value={status}
          onValueChange={(v) => setStatus(v as OmErrorStatus)}
        >
          <SelectTrigger className="w-[165px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {OM_ERROR_STATUSES.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          value={handledBy}
          onChange={(e) => setHandledBy(e.target.value)}
          placeholder="Quem trata fora (DXC, MOBILE…)"
          list="om-handlers"
          className="w-[210px]"
          maxLength={80}
        />
        <datalist id="om-handlers">
          {sugestoes.map((nome) => (
            <option key={nome} value={nome} />
          ))}
        </datalist>

        <Input
          value={defectId}
          onChange={(e) => setDefectId(e.target.value)}
          placeholder="Defeito (DFT/INC)"
          className="w-[170px]"
          maxLength={60}
        />

        <label className="flex items-center gap-2 text-xs text-[var(--color-muted-foreground)]">
          Corrigido em
          <Input
            type="date"
            value={fixedAt}
            onChange={(e) => setFixedAt(e.target.value)}
            className="w-[150px]"
            aria-label="Data da correção"
          />
        </label>
      </div>

      <div className="grid gap-1.5">
        <label className="text-xs font-medium text-[var(--color-muted-foreground)]">
          Causa e contexto
        </label>
        <Textarea
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Quando acontece, o que já se investigou. Aceita # título, - lista, `código` e links."
          className="min-h-[140px]"
          maxLength={20000}
        />
      </div>

      <div className="flex items-center gap-2">
        <Button onClick={submit} disabled={!me}>
          Salvar
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <span className="ml-auto text-xs text-[var(--color-muted-foreground)]">
          {me ? "Ctrl+Enter salva" : "Escolha quem você é no topo para escrever"}
        </span>
      </div>
    </div>
  );
}
