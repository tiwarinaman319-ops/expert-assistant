export type EntityId = string;
export type ISODateString = string;
export type Nullable<T> = T | null;

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const WORKSPACE_THEMES = ["light", "dark", "system"] as const;
export type WorkspaceTheme = (typeof WORKSPACE_THEMES)[number];

export const DOCUMENT_STATUSES = ["uploaded", "indexed"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export interface BaseEntity {
  readonly id: EntityId;
  readonly created_at: ISODateString;
}

export interface OwnedEntity extends BaseEntity {
  readonly owner_id: EntityId;
}

export interface UpdatableEntity {
  readonly updated_at: ISODateString;
}

export interface Categorizable {
  category_id?: Nullable<EntityId>;
}

export interface User extends BaseEntity {
  full_name: string;
  email: string;
}

export interface Task extends OwnedEntity, UpdatableEntity, Categorizable {
  title: string;
  description?: Nullable<string>;
  status: TaskStatus;
  priority: TaskPriority;
  due_date?: Nullable<ISODateString>;
}

export interface Note extends OwnedEntity, UpdatableEntity, Categorizable {
  title: string;
  content: string;
  tags: string[];
}

export interface CalendarEvent extends OwnedEntity {
  title: string;
  description?: Nullable<string>;
  starts_at: ISODateString;
  ends_at?: Nullable<ISODateString>;
  location?: Nullable<string>;
}

export interface WorkspacePreferences {
  theme: WorkspaceTheme;
  compact_mode: boolean;
  default_task_priority: TaskPriority;
  daily_digest_enabled: boolean;
}

export interface UploadedDocument extends OwnedEntity {
  filename: string;
  content_type: string;
  size_bytes: number;
  status: DocumentStatus;
}

type ServerManagedFields = "id" | "owner_id" | "created_at" | "updated_at";

export type CreatePayload<T> = Omit<T, ServerManagedFields>;
export type UpdatePayload<T> = Partial<CreatePayload<T>>;

export type CreateTaskPayload = CreatePayload<Task>;
export type UpdateTaskPayload = UpdatePayload<Task>;

export type CreateNotePayload = CreatePayload<Note>;
export type UpdateNotePayload = UpdatePayload<Note>;

export type CreateCalendarEventPayload = CreatePayload<CalendarEvent>;
export type UpdateCalendarEventPayload = UpdatePayload<CalendarEvent>;

export type UpdateWorkspacePreferencesPayload = Partial<WorkspacePreferences>;