import type {
  Assignee,
  Journey,
  Knowledge,
  KnowledgeKind,
  OmError,
  OmErrorStatus,
  Stage,
} from "@/db/schema";

export type StatusEntry = { id: string; content: string; createdAt: Date };

export type CommentEntry = {
  id: string;
  authorId: string | null;
  content: string;
  createdAt: Date;
};

export type ActivityView = {
  id: string;
  name: string;
  dueDate: string | null;
  priority: "low" | "medium" | "high";
  position: string;
  stageId: string;
  /** Uma ou mais jornadas (vazio = sem jornada), em ordem alfabética. */
  journeyIds: string[];
  /** Os nomes das mesmas jornadas, na mesma ordem — para os cartões. */
  journeyNames: string[];
  /** Um ou mais responsáveis (vazio = sem responsável), na ordem da equipe. */
  assigneeIds: string[];
  blockedBy: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  updatedById: string | null;
  stageName: string | null;
  stageColor: string | null;
  statusUpdates: StatusEntry[];
  lastStatus: string | null;
  /** Mais antigo → mais recente (ordem de conversa). */
  comments: CommentEntry[];
};

/** Rótulos dos tipos de conhecimento, na ordem em que aparecem nos filtros. */
export const KNOWLEDGE_KINDS: { id: KnowledgeKind; label: string }[] = [
  { id: "procedimento", label: "Procedimento" },
  { id: "erro", label: "Erro conhecido" },
  { id: "regra", label: "Regra/Combinado" },
  { id: "contato", label: "Contato" },
];

export const kindLabel = (kind: KnowledgeKind) =>
  KNOWLEDGE_KINDS.find((k) => k.id === kind)?.label ?? kind;

/** Conhecimento com as jornadas que vêm da tabela de ligação. */
export type KnowledgeView = Knowledge & {
  journeyIds: string[];
  journeyNames: string[];
};

export type KnowledgeBootstrap = {
  journeys: Journey[];
  items: KnowledgeView[];
};

/** Colunas do Kanban OM, na ordem do fluxo. */
export const OM_ERROR_STATUSES: { id: OmErrorStatus; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "analise", label: "Em análise" },
  { id: "terceiros", label: "Pendente Terceiros" },
  { id: "n3", label: "Pendente N3" },
  { id: "defeito", label: "Defeito criado" },
];

export const omStatusLabel = (status: OmErrorStatus) =>
  OM_ERROR_STATUSES.find((s) => s.id === status)?.label ?? status;

/** Erro do OM com as listas que vêm das tabelas de ligação. */
export type OmErrorView = OmError & {
  assigneeIds: string[];
  journeyIds: string[];
};

export type OmErrorsBootstrap = {
  journeys: Journey[];
  items: OmErrorView[];
};

export type GroupBy = "status" | "journey" | "assignee";
export type ViewMode = "list" | "board";
export type Scope = "team" | "mine";
export type Lanes = "none" | "person";

export type BootstrapData = {
  stages: Stage[];
  journeys: Journey[];
  assignees: Assignee[];
  activities: ActivityView[];
};
