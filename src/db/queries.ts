import { db } from "./client";
import {
  activities,
  activityAssignees,
  activityComments,
  activityJourneys,
  activityStatusUpdates,
  assignees,
  journeys,
  knowledge,
  knowledgeJourneys,
  omErrorAssignees,
  omErrorJourneys,
  omErrors,
  savedQueries,
  stages,
} from "./schema";
import { asc, eq, sql, desc } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import type { CommentEntry, KnowledgeView, OmErrorView } from "@/lib/types";

/**
 * Tags do Data Cache. As leituras abaixo ficam em cache (sem ida ao banco a
 * cada navegação) e só são invalidadas quando uma server action chama
 * `revalidateTag(...)` com a tag correspondente. Ver `src/app/actions/*`.
 */
export const CACHE_TAGS = {
  meta: "meta",
  activities: "activities",
  queries: "queries",
  knowledge: "knowledge",
  omErrors: "om-errors",
} as const;

export type ActivityView = Awaited<ReturnType<typeof getActivities>>[number];

export const getStages = unstable_cache(
  async () => db.select().from(stages).orderBy(asc(stages.position)),
  ["stages"],
  { tags: [CACHE_TAGS.meta] },
);

export const getJourneys = unstable_cache(
  async () => db.select().from(journeys).orderBy(asc(journeys.name)),
  ["journeys"],
  { tags: [CACHE_TAGS.meta] },
);

// Ordem da equipe: alfabética, com o balde "Outros" sempre por último. A
// posição aqui também define a cor do avatar (ver `avatarHue`).
export const getAssignees = unstable_cache(
  async () =>
    db
      .select()
      .from(assignees)
      .orderBy(sql`${assignees.name} = 'Outros'`, asc(assignees.name)),
  ["assignees"],
  { tags: [CACHE_TAGS.meta] },
);

export const getActivities = unstable_cache(_getActivities, ["activities"], {
  // Depende de atividades + metadados (stage/journey/equipe fazem join).
  tags: [CACHE_TAGS.activities, CACHE_TAGS.meta],
});

async function _getActivities() {
  const [rows, statusRows, commentRows, assigneeRows, journeyRows] =
    await Promise.all([
      db
        .select({
          id: activities.id,
          name: activities.name,
          dueDate: activities.dueDate,
          priority: activities.priority,
          position: activities.position,
          stageId: activities.stageId,
          blockedBy: activities.blockedBy,
          completedAt: activities.completedAt,
          createdAt: activities.createdAt,
          updatedAt: activities.updatedAt,
          updatedById: activities.updatedById,
          stageName: stages.name,
          stageColor: stages.color,
        })
        .from(activities)
        .leftJoin(stages, eq(stages.id, activities.stageId))
        .orderBy(asc(activities.position)),
      db
        .select()
        .from(activityStatusUpdates)
        .orderBy(desc(activityStatusUpdates.createdAt)),
      db
        .select()
        .from(activityComments)
        .orderBy(asc(activityComments.createdAt)),
      // Na ordem da equipe (a mesma de getAssignees).
      db
        .select({
          activityId: activityAssignees.activityId,
          assigneeId: activityAssignees.assigneeId,
        })
        .from(activityAssignees)
        .innerJoin(assignees, eq(assignees.id, activityAssignees.assigneeId))
        .orderBy(sql`${assignees.name} = 'Outros'`, asc(assignees.name)),
      // Em ordem alfabética, a mesma dos seletores de jornada.
      db
        .select({
          activityId: activityJourneys.activityId,
          journeyId: activityJourneys.journeyId,
          journeyName: journeys.name,
        })
        .from(activityJourneys)
        .innerJoin(journeys, eq(journeys.id, activityJourneys.journeyId))
        .orderBy(asc(journeys.name)),
    ]);

  const journeysByActivity = new Map<string, { id: string; name: string }[]>();
  for (const r of journeyRows) {
    const entry = { id: r.journeyId, name: r.journeyName };
    const arr = journeysByActivity.get(r.activityId);
    if (arr) arr.push(entry);
    else journeysByActivity.set(r.activityId, [entry]);
  }

  const assigneesByActivity = new Map<string, string[]>();
  for (const r of assigneeRows) {
    const arr = assigneesByActivity.get(r.activityId);
    if (arr) arr.push(r.assigneeId);
    else assigneesByActivity.set(r.activityId, [r.assigneeId]);
  }

  const statusByActivity = new Map<
    string,
    { id: string; content: string; createdAt: Date }[]
  >();
  for (const s of statusRows) {
    const arr = statusByActivity.get(s.activityId);
    const entry = { id: s.id, content: s.content, createdAt: s.createdAt };
    if (arr) arr.push(entry);
    else statusByActivity.set(s.activityId, [entry]);
  }

  const commentsByActivity = new Map<string, CommentEntry[]>();
  for (const c of commentRows) {
    const arr = commentsByActivity.get(c.activityId);
    const entry = {
      id: c.id,
      authorId: c.authorId,
      content: c.content,
      createdAt: c.createdAt,
    };
    if (arr) arr.push(entry);
    else commentsByActivity.set(c.activityId, [entry]);
  }

  return rows.map((r) => {
    const history = statusByActivity.get(r.id) ?? [];
    const jornadas = journeysByActivity.get(r.id) ?? [];
    return {
      ...r,
      position: String(r.position),
      assigneeIds: assigneesByActivity.get(r.id) ?? [],
      journeyIds: jornadas.map((j) => j.id),
      journeyNames: jornadas.map((j) => j.name),
      statusUpdates: history,
      lastStatus: history[0]?.content ?? null,
      comments: commentsByActivity.get(r.id) ?? [],
    };
  });
}

let defaultsPromise: Promise<void> | null = null;

const DEFAULT_STAGES: { name: string; color: string; position: number }[] = [
  { name: "Backlog", color: "#94a3b8", position: 1000 },
  { name: "Em Andamento", color: "#3b82f6", position: 2000 },
  { name: "Pendente Terceiros", color: "#f97316", position: 2500 },
  { name: "Concluído", color: "#10b981", position: 3000 },
];

export function ensureDefaults(): Promise<void> {
  if (defaultsPromise) return defaultsPromise;
  defaultsPromise = (async () => {
    const [existingStages, hasJourneys, hasAssignees] = await Promise.all([
      db.select({ name: stages.name }).from(stages),
      db.select({ id: journeys.id }).from(journeys).limit(1),
      db.select({ id: assignees.id }).from(assignees).limit(1),
    ]);

    const inserts: Promise<unknown>[] = [];

    const existingStageNames = new Set(existingStages.map((s) => s.name));
    const missingStages = DEFAULT_STAGES.filter(
      (s) => !existingStageNames.has(s.name),
    );
    if (missingStages.length > 0) {
      inserts.push(db.insert(stages).values(missingStages));
    }

    if (hasJourneys.length === 0) {
      inserts.push(
        db.insert(journeys).values([
          { name: "Cross-Sell", color: "#a78bfa" },
          { name: "NBA", color: "#34d399" },
          { name: "Base", color: "#60a5fa" },
        ]),
      );
    }
    if (hasAssignees.length === 0) {
      inserts.push(
        db.insert(assignees).values([
          { name: "Rafael", initials: "RA", hue: 255 },
          { name: "Ricardo", initials: "RI", hue: 150 },
          { name: "Sergio", initials: "SE", hue: 345 },
          { name: "Vinicius", initials: "VI", hue: 310 },
          { name: "Outros", initials: "OU", hue: 205 },
        ]),
      );
    }
    if (inserts.length > 0) await Promise.all(inserts);
  })();

  defaultsPromise.catch(() => {
    defaultsPromise = null;
  });

  return defaultsPromise;
}

// Mais recém-atualizados primeiro: o que a equipe mexeu por último fica à vista.
export const getKnowledge = unstable_cache(_getKnowledge, ["knowledge"], {
  // Depende do conhecimento + metadados (as jornadas entram nas listas).
  tags: [CACHE_TAGS.knowledge, CACHE_TAGS.meta],
});

async function _getKnowledge(): Promise<KnowledgeView[]> {
  const [rows, journeyRows] = await Promise.all([
    db.select().from(knowledge).orderBy(desc(knowledge.updatedAt)),
    db
      .select({
        knowledgeId: knowledgeJourneys.knowledgeId,
        journeyId: knowledgeJourneys.journeyId,
        journeyName: journeys.name,
      })
      .from(knowledgeJourneys)
      .innerJoin(journeys, eq(journeys.id, knowledgeJourneys.journeyId))
      .orderBy(asc(journeys.name)),
  ]);

  const porItem = new Map<string, { id: string; name: string }[]>();
  for (const r of journeyRows) {
    const entry = { id: r.journeyId, name: r.journeyName };
    const arr = porItem.get(r.knowledgeId);
    if (arr) arr.push(entry);
    else porItem.set(r.knowledgeId, [entry]);
  }

  return rows.map((r) => {
    const jornadas = porItem.get(r.id) ?? [];
    return {
      ...r,
      journeyIds: jornadas.map((j) => j.id),
      journeyNames: jornadas.map((j) => j.name),
    };
  });
}

// Ordem das colunas do quadro: posição dentro de cada status.
export const getOmErrors = unstable_cache(_getOmErrors, ["om-errors"], {
  // Depende dos erros + metadados (equipe e jornadas entram nas listas).
  tags: [CACHE_TAGS.omErrors, CACHE_TAGS.meta],
});

async function _getOmErrors(): Promise<OmErrorView[]> {
  const [rows, assigneeRows, journeyRows] = await Promise.all([
    db.select().from(omErrors).orderBy(asc(omErrors.position)),
    // Na ordem da equipe (a mesma de getAssignees).
    db
      .select({
        omErrorId: omErrorAssignees.omErrorId,
        assigneeId: omErrorAssignees.assigneeId,
      })
      .from(omErrorAssignees)
      .innerJoin(assignees, eq(assignees.id, omErrorAssignees.assigneeId))
      .orderBy(sql`${assignees.name} = 'Outros'`, asc(assignees.name)),
    db
      .select({
        omErrorId: omErrorJourneys.omErrorId,
        journeyId: omErrorJourneys.journeyId,
      })
      .from(omErrorJourneys)
      .innerJoin(journeys, eq(journeys.id, omErrorJourneys.journeyId))
      .orderBy(asc(journeys.name)),
  ]);

  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const arr = map.get(key);
    if (arr) arr.push(value);
    else map.set(key, [value]);
  };
  const porErro = new Map<string, string[]>();
  for (const r of assigneeRows) push(porErro, r.omErrorId, r.assigneeId);
  const jornadas = new Map<string, string[]>();
  for (const r of journeyRows) push(jornadas, r.omErrorId, r.journeyId);

  return rows.map((r) => ({
    ...r,
    assigneeIds: porErro.get(r.id) ?? [],
    journeyIds: jornadas.get(r.id) ?? [],
  }));
}

/** Fim da coluna, para o cartão novo entrar embaixo. */
export async function nextPositionForOmStatus(status: string): Promise<number> {
  const result = await db
    .select({ max: sql<string | null>`max(${omErrors.position})` })
    .from(omErrors)
    .where(eq(omErrors.status, status as never));
  const max = result[0]?.max ? Number(result[0].max) : 0;
  return max + 1000;
}

export const getSavedQueries = unstable_cache(
  async () =>
    db.select().from(savedQueries).orderBy(asc(savedQueries.position)),
  ["saved-queries"],
  { tags: [CACHE_TAGS.queries] },
);

// Novas queries entram no topo (menor posição). Reordenação usa fractional indexing.
export async function topPositionForQuery(): Promise<number> {
  const result = await db
    .select({ min: sql<string | null>`min(${savedQueries.position})` })
    .from(savedQueries);
  const min = result[0]?.min ? Number(result[0].min) : null;
  return min === null ? 1000 : min - 1000;
}

export async function nextPositionForStage(stageId: string): Promise<number> {
  const result = await db
    .select({ max: sql<string | null>`max(${activities.position})` })
    .from(activities)
    .where(eq(activities.stageId, stageId));
  const max = result[0]?.max ? Number(result[0].max) : 0;
  return max + 1000;
}
