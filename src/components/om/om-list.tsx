"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Bug, ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import { TeamPicker } from "@/components/team/assignee-picker";
import { JourneyPicker } from "@/components/om/om-journeys";
import {
  groupByStatus,
  resolveMove,
  statusOfOver,
  type OmMove,
} from "@/components/om/om-move";
import { OM_ERROR_STATUSES } from "@/lib/types";
import { stalenessFrom } from "@/lib/team";
import { cn } from "@/lib/utils";
import type { OmErrorView } from "@/lib/types";
import type { Journey, OmErrorStatus } from "@/db/schema";

function Row({
  error,
  journeys,
  onClick,
  onAssign,
  onJourneys,
}: {
  error: OmErrorView;
  journeys: Journey[];
  onClick: (error: OmErrorView) => void;
  onAssign: (error: OmErrorView, ids: string[]) => void;
  onJourneys: (error: OmErrorView, ids: string[]) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: error.id, data: { type: "card", status: error.status } });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  };

  const stale =
    error.status === "defeito"
      ? null
      : stalenessFrom(error.updatedAt, Date.now());

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group flex items-start gap-2 border-b border-[var(--color-border)] px-3 py-2.5 last:border-b-0 hover:bg-[var(--color-muted)]"
    >
      <button
        {...attributes}
        {...listeners}
        aria-label="Arrastar"
        className="mt-0.5 cursor-grab touch-none rounded p-1 opacity-0 transition group-hover:opacity-60 hover:opacity-100 active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4 text-[var(--color-muted-foreground)]" />
      </button>

      <span className="mt-0.5">
        <TeamPicker
          ids={error.assigneeIds}
          size={20}
          reserve={2}
          onChange={(ids) => onAssign(error, ids)}
        />
      </span>

      <button
        onClick={() => onClick(error)}
        className="min-w-0 flex-1 text-left text-sm leading-snug"
      >
        {error.symptom}
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-3 pl-2 text-[11px] text-[var(--color-muted-foreground)]">
        {error.defectId && (
          <span className="flex items-center gap-1 text-[var(--color-foreground)]">
            <Bug className="h-3 w-3" />
            {error.defectId}
          </span>
        )}
        {error.handledBy && <span className="truncate">{error.handledBy}</span>}
        <JourneyPicker
          journeys={journeys}
          ids={error.journeyIds}
          onChange={(ids) => onJourneys(error, ids)}
        />
        {stale && (
          <span
            className={cn(
              "font-medium tabular-nums",
              stale.level === "alert"
                ? "text-[var(--color-danger)]"
                : "text-[var(--color-warning)]",
            )}
          >
            há {stale.days} d
          </span>
        )}
      </div>
    </div>
  );
}

function Group({
  status,
  label,
  items,
  journeys,
  collapsed,
  onToggle,
  onCardClick,
  onAssign,
  onJourneys,
}: {
  status: OmErrorStatus;
  label: string;
  items: OmErrorView[];
  journeys: Journey[];
  collapsed: boolean;
  onToggle: () => void;
  onCardClick: (error: OmErrorView) => void;
  onAssign: (error: OmErrorView, ids: string[]) => void;
  onJourneys: (error: OmErrorView, ids: string[]) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `group:${status}`,
    data: { type: "column", status },
  });

  return (
    <section className="border-b border-[var(--color-border)] last:border-b-0">
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-[var(--color-muted)]"
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 text-[var(--color-muted-foreground)]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[var(--color-muted-foreground)]" />
        )}
        <span className="text-sm font-semibold">{label}</span>
        <span className="ml-1 rounded-full bg-[var(--color-muted)] px-2 py-0.5 text-xs text-[var(--color-muted-foreground)]">
          {items.length}
        </span>
      </button>
      {!collapsed && (
        <SortableContext
          items={items.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          <div
            ref={setNodeRef}
            className={cn(
              "min-h-[8px]",
              isOver && items.length === 0 && "bg-[var(--color-accent)]",
            )}
          >
            {items.map((error) => (
              <Row
                key={error.id}
                error={error}
                journeys={journeys}
                onClick={onCardClick}
                onAssign={onAssign}
                onJourneys={onJourneys}
              />
            ))}
          </div>
        </SortableContext>
      )}
    </section>
  );
}

export function OmList({
  items,
  journeys,
  onCardClick,
  onAssign,
  onJourneys,
  onMove,
}: {
  items: OmErrorView[];
  journeys: Journey[];
  onCardClick: (error: OmErrorView) => void;
  onAssign: (error: OmErrorView, ids: string[]) => void;
  onJourneys: (error: OmErrorView, ids: string[]) => void;
  onMove: (move: OmMove) => void;
}) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<{
    id: string;
    status: OmErrorStatus;
  } | null>(null);
  // "Defeito criado" é histórico: começa recolhido, como o Concluído do Kanban.
  const [collapsed, setCollapsed] = React.useState<Record<string, boolean>>({
    defeito: true,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const effective = React.useMemo(
    () =>
      preview
        ? items.map((e) =>
            e.id === preview.id ? { ...e, status: preview.status } : e,
          )
        : items,
    [items, preview],
  );
  const byStatus = React.useMemo(() => groupByStatus(effective), [effective]);

  const overInfo = (over: { id: string | number; data: { current?: unknown } }) => ({
    id: String(over.id),
    ...(over.data.current as { type?: string; status?: string } | undefined),
  });

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || over.id === active.id) return;
    const current = effective.find((e) => e.id === active.id);
    const target = statusOfOver(effective, overInfo(over));
    if (!current || !target || current.status === target) return;
    // Ao arrastar para um grupo recolhido, abre para a pessoa ver onde caiu.
    setCollapsed((c) => (c[target] ? { ...c, [target]: false } : c));
    setPreview({ id: current.id, status: target });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    setPreview(null);
    if (!over) return;
    const original = items.find((e) => e.id === active.id);
    if (!original) return;
    const move = resolveMove(effective, original, overInfo(over));
    if (move) onMove(move);
  };

  const activeError = activeId
    ? effective.find((e) => e.id === activeId)
    : null;

  return (
    <DndContext
      id="om-list"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
      onDragOver={handleDragOver}
      onDragCancel={() => {
        setActiveId(null);
        setPreview(null);
      }}
      onDragEnd={handleDragEnd}
    >
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-sm">
        {OM_ERROR_STATUSES.map((s) => (
          <Group
            key={s.id}
            status={s.id}
            label={s.label}
            items={byStatus.get(s.id) ?? []}
            journeys={journeys}
            collapsed={!!collapsed[s.id]}
            onToggle={() =>
              setCollapsed((c) => ({ ...c, [s.id]: !c[s.id] }))
            }
            onCardClick={onCardClick}
            onAssign={onAssign}
            onJourneys={onJourneys}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {activeError ? (
          <div className="max-w-xl truncate rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-sm shadow-lg">
            {activeError.symptom}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
