import { http } from "@/shared/lib/http/client";
import type { Item } from "@/entities/item";

export async function createItem(body: Partial<Item>) {
  const { data } = await http.post<Item>("/items", body);
  return data;
}

export async function updateItem(id: string, body: Item) {
  const { data } = await http.put<Item>(`/items/${id}`, body);
  return data;
}

export async function deleteItem(id: string) {
  await http.delete(`/items/${id}`);
}

export async function reorderItems(
  list: { id: string; order: number; status?: string }[]
) {
  await http.post("/items/reorder", list);
}
