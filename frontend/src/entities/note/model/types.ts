export type NoteSection = "today" | "goals" | "review" | "notes" | "vault";

export interface Note {
  id: string;
  user: string;
  section: NoteSection | string;
  title: string;
  body: string;
  pinned: boolean;
  secret: boolean;
  remindAt: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}
