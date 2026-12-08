import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  numeric,
  pgEnum,
  index,
  date,
  boolean,
  primaryKey,
  unique,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const priorityEnum = pgEnum("priority", ["low", "medium", "high"]);

export const stages = pgTable(
  "stages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    color: text("color").notNull().default("#94a3b8"),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    positionIdx: index("stages_position_idx").on(t.position),
  }),
);

export const journeys = pgTable("journeys", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#a5b4fc"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const assignees = pgTable("assignees", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  initials: text("initials").notNull(),
  color: text("color").notNull().default("#cbd5e1"),
  /** Matiz OKLCH do avatar (ver `avatarHue`). Fixo por pessoa: entrar ou sair
   *  alguém da equipe não muda a cor de quem já estava. */
  hue: integer("hue"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const tags = pgTable("tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#fbbf24"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    dueDate: date("due_date"),
    stageId: uuid("stage_id")
      .notNull()
      .references(() => stages.id, { onDelete: "restrict" }),
    /**
     * @deprecated Legado, congelado desde 08/12/2026. As jornadas (uma ou
     * mais) ficam em `activity_journeys`. A coluna fica no banco só porque o
     * app publicado ainda a lê até o próximo deploy.
     */
    journeyId: uuid("journey_id").references(() => journeys.id, {
      onDelete: "set null",
    }),
    /**
     * @deprecated Legado, congelado desde 21/09/2026. Os responsáveis (um ou
     * mais) ficam em `activity_assignees`. Mantido só para poder desfazer.
     */
    assigneeId: uuid("assignee_id").references(() => assignees.id, {
      onDelete: "set null",
    }),
    priority: priorityEnum("priority").notNull().default("medium"),
    position: numeric("position", { precision: 38, scale: 18 }).notNull(),
    // Quem/o que está travando o item: nome de alguém da equipe ou um externo
    // em texto livre (ex.: "Fornecedor (externo)"). Null = não bloqueado.
    blockedBy: text("blocked_by"),
    // Quando entrou em "Concluído" (null fora dele). Alimenta "Concluído nas
    // últimas 24h" — `updated_at` não serve, qualquer comentário o mudaria.
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedById: uuid("updated_by").references(() => assignees.id, {
      onDelete: "set null",
    }),
  },
  (t) => ({
    stageIdx: index("activities_stage_idx").on(t.stageId, t.position),
    assigneeIdx: index("activities_assignee_idx").on(t.assigneeId),
  }),
);

/** Jornadas da atividade — uma atividade pode atender a várias. */
export const activityJourneys = pgTable(
  "activity_journeys",
  {
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    journeyId: uuid("journey_id")
      .notNull()
      .references(() => journeys.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.activityId, t.journeyId] }),
    journeyIdx: index("activity_journeys_journey_idx").on(t.journeyId),
  }),
);

/** Responsáveis da atividade — um ou mais, todos com o mesmo peso. */
export const activityAssignees = pgTable(
  "activity_assignees",
  {
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    assigneeId: uuid("assignee_id")
      .notNull()
      .references(() => assignees.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.activityId, t.assigneeId] }),
    assigneeIdx: index("activity_assignees_assignee_idx").on(t.assigneeId),
  }),
);

export const activityTags = pgTable(
  "activity_tags",
  {
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.activityId, t.tagId] }),
    tagIdx: index("activity_tags_tag_idx").on(t.tagId),
  }),
);

export const activityStatusUpdates = pgTable(
  "activity_status_updates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    activityIdx: index("status_updates_activity_idx").on(
      t.activityId,
      t.createdAt,
    ),
  }),
);

export const activityComments = pgTable(
  "activity_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => assignees.id, {
      onDelete: "set null",
    }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    activityIdx: index("activity_comments_activity_idx").on(
      t.activityId,
      t.createdAt,
    ),
  }),
);

// --- Banco de Conhecimento (espaço da equipe) ---

export const knowledgeKindEnum = pgEnum("knowledge_kind", [
  "procedimento",
  "erro",
  "regra",
  "contato",
]);

export const knowledge = pgTable("knowledge", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  /**
   * @deprecated Legado, congelado desde 08/12/2026. As jornadas ficam em
   * `knowledge_journeys`.
   */
  journeyId: uuid("journey_id").references(() => journeys.id, {
    onDelete: "set null",
  }),
  kind: knowledgeKindEnum("kind").notNull().default("procedimento"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdById: uuid("created_by").references(() => assignees.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedById: uuid("updated_by").references(() => assignees.id, {
    onDelete: "set null",
  }),
});

/** Jornadas do conhecimento — nenhuma = geral, que vale para todas. */
export const knowledgeJourneys = pgTable(
  "knowledge_journeys",
  {
    knowledgeId: uuid("knowledge_id")
      .notNull()
      .references(() => knowledge.id, { onDelete: "cascade" }),
    journeyId: uuid("journey_id")
      .notNull()
      .references(() => journeys.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.knowledgeId, t.journeyId] }),
    journeyIdx: index("knowledge_journeys_journey_idx").on(t.journeyId),
  }),
);

export const knowledgeRelations = relations(knowledge, ({ many }) => ({
  journeys: many(knowledgeJourneys),
}));

// --- Erros OM (catálogo, dentro da aba Conhecimento) ---

export const omStatusEnum = pgEnum("om_status", [
  "backlog",
  "analise",
  "terceiros",
  "n3",
  "defeito",
]);

export const omErrors = pgTable(
  "om_errors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Como o erro aparece — é o título da linha. */
    symptom: text("symptom").notNull(),
    /** Causa, contexto, o que já se investigou. */
    detail: text("detail"),
    status: omStatusEnum("status").notNull().default("backlog"),
    /** Quem trata: nome de alguém da equipe ou externo (ex.: "DXC"). */
    handledBy: text("handled_by"),
    /** Número do defeito aberto (DFT/INC), quando chega nessa coluna. */
    defectId: text("defect_id"),
    fixedAt: date("fixed_at"),
    /** Ordem dentro da coluna (fractional indexing, como as atividades). */
    position: numeric("position", { precision: 38, scale: 18 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdById: uuid("created_by").references(() => assignees.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedById: uuid("updated_by").references(() => assignees.id, {
      onDelete: "set null",
    }),
  },
  (t) => ({
    statusIdx: index("om_errors_status_idx").on(t.status),
    positionIdx: index("om_errors_position_idx").on(t.status, t.position),
  }),
);

/** Responsáveis do erro — um ou mais, como nas atividades. */
export const omErrorAssignees = pgTable(
  "om_error_assignees",
  {
    omErrorId: uuid("om_error_id")
      .notNull()
      .references(() => omErrors.id, { onDelete: "cascade" }),
    assigneeId: uuid("assignee_id")
      .notNull()
      .references(() => assignees.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.omErrorId, t.assigneeId] }),
    assigneeIdx: index("om_error_assignees_assignee_idx").on(t.assigneeId),
  }),
);

/** Jornadas afetadas pelo erro — um erro pode bater em várias. */
export const omErrorJourneys = pgTable(
  "om_error_journeys",
  {
    omErrorId: uuid("om_error_id")
      .notNull()
      .references(() => omErrors.id, { onDelete: "cascade" }),
    journeyId: uuid("journey_id")
      .notNull()
      .references(() => journeys.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.omErrorId, t.journeyId] }),
    journeyIdx: index("om_error_journeys_journey_idx").on(t.journeyId),
  }),
);

export const omErrorsRelations = relations(omErrors, ({ many }) => ({
  assignees: many(omErrorAssignees),
  journeys: many(omErrorJourneys),
}));

// --- Legado: Notas & Lembretes e "Foco do dia" ---
//
// As telas saíram do app em 02/10/2026, mas as tabelas ficam: os dados ainda
// estão aqui (notas, links e itens do mural) e removê-las do schema faria um
// `db:push` futuro apagar tudo. Nenhuma leitura do app usa estas tabelas.

// --- Notas & Lembretes (espaço pessoal) ---

export const notes = pgTable(
  "notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title"),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    createdIdx: index("notes_created_idx").on(t.createdAt),
  }),
);

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    content: text("content").notNull(),
    dueDate: date("due_date"),
    done: boolean("done").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    dueIdx: index("reminders_due_idx").on(t.done, t.dueDate),
  }),
);

export const links = pgTable(
  "links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    category: text("category"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    createdIdx: index("links_created_idx").on(t.createdAt),
  }),
);

export const savedQueries = pgTable(
  "saved_queries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    query: text("query").notNull(),
    position: numeric("position", { precision: 38, scale: 18 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    positionIdx: index("saved_queries_position_idx").on(t.position),
  }),
);

// --- Mural "Foco do dia" (conferência diária com sequência) ---

export const boardStatusEnum = pgEnum("board_status", [
  "risco",
  "atencao",
  "em_dia",
]);

export const boardItems = pgTable(
  "board_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    detail: text("detail"),
    status: boardStatusEnum("status").notNull().default("em_dia"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    createdIdx: index("board_items_created_idx").on(t.createdAt),
  }),
);

export const boardCheckins = pgTable(
  "board_checkins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => boardItems.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    itemDayUniq: unique("board_checkins_item_day_uniq").on(t.itemId, t.day),
    itemIdx: index("board_checkins_item_idx").on(t.itemId),
  }),
);

export const boardItemsRelations = relations(boardItems, ({ many }) => ({
  checkins: many(boardCheckins),
}));

export const boardCheckinsRelations = relations(boardCheckins, ({ one }) => ({
  item: one(boardItems, {
    fields: [boardCheckins.itemId],
    references: [boardItems.id],
  }),
}));

export const stagesRelations = relations(stages, ({ many }) => ({
  activities: many(activities),
}));

export const journeysRelations = relations(journeys, ({ many }) => ({
  activities: many(activities),
}));

export const assigneesRelations = relations(assignees, ({ many }) => ({
  activities: many(activityAssignees),
}));

export const activityAssigneesRelations = relations(
  activityAssignees,
  ({ one }) => ({
    activity: one(activities, {
      fields: [activityAssignees.activityId],
      references: [activities.id],
    }),
    assignee: one(assignees, {
      fields: [activityAssignees.assigneeId],
      references: [assignees.id],
    }),
  }),
);

export const tagsRelations = relations(tags, ({ many }) => ({
  activityTags: many(activityTags),
}));

export const activityTagsRelations = relations(activityTags, ({ one }) => ({
  activity: one(activities, {
    fields: [activityTags.activityId],
    references: [activities.id],
  }),
  tag: one(tags, { fields: [activityTags.tagId], references: [tags.id] }),
}));

export const activitiesRelations = relations(activities, ({ one, many }) => ({
  stage: one(stages, { fields: [activities.stageId], references: [stages.id] }),
  journeys: many(activityJourneys),
  assignees: many(activityAssignees),
  tags: many(activityTags),
  statusUpdates: many(activityStatusUpdates),
  comments: many(activityComments),
}));

export const activityCommentsRelations = relations(
  activityComments,
  ({ one }) => ({
    activity: one(activities, {
      fields: [activityComments.activityId],
      references: [activities.id],
    }),
    author: one(assignees, {
      fields: [activityComments.authorId],
      references: [assignees.id],
    }),
  }),
);

export const activityStatusUpdatesRelations = relations(
  activityStatusUpdates,
  ({ one }) => ({
    activity: one(activities, {
      fields: [activityStatusUpdates.activityId],
      references: [activities.id],
    }),
  }),
);

export type Stage = typeof stages.$inferSelect;
export type Journey = typeof journeys.$inferSelect;
export type Assignee = typeof assignees.$inferSelect;
export type Tag = typeof tags.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type ActivityStatusUpdate = typeof activityStatusUpdates.$inferSelect;
export type ActivityComment = typeof activityComments.$inferSelect;
export type Priority = (typeof priorityEnum.enumValues)[number];
export type Knowledge = typeof knowledge.$inferSelect;
export type OmError = typeof omErrors.$inferSelect;
export type OmErrorStatus = (typeof omStatusEnum.enumValues)[number];
export type KnowledgeKind = (typeof knowledgeKindEnum.enumValues)[number];
export type Note = typeof notes.$inferSelect;
export type Reminder = typeof reminders.$inferSelect;
export type LinkItem = typeof links.$inferSelect;
export type SavedQuery = typeof savedQueries.$inferSelect;
export type BoardItem = typeof boardItems.$inferSelect;
export type BoardCheckin = typeof boardCheckins.$inferSelect;
export type BoardStatus = (typeof boardStatusEnum.enumValues)[number];
