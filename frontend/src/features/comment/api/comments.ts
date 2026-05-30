import { http } from "@/shared/lib/http/client";

export async function createComment(itemId: string, text: string, parentId = "") {
  await http.post("/comments", { itemId, text, parentId });
}

export async function updateComment(id: string, body: { text?: string; resolved?: boolean }) {
  await http.put(`/comments/${id}`, body);
}

export async function deleteComment(id: string) {
  await http.delete(`/comments/${id}`);
}
