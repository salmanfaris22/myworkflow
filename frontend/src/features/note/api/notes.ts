import { http } from "@/shared/lib/http/client";
import type { Note } from "@/entities/note";

export async function fetchNotes(): Promise<Note[]> {
  const { data } = await http.get<Note[]>("/notes");
  return data ?? [];
}

export async function createNote(note: Partial<Note>): Promise<Note> {
  const { data } = await http.post<Note>("/notes", note);
  return data;
}

export async function updateNote(id: string, note: Partial<Note>): Promise<Note> {
  const { data } = await http.put<Note>(`/notes/${id}`, note);
  return data;
}

export async function deleteNote(id: string): Promise<void> {
  await http.delete(`/notes/${id}`);
}
