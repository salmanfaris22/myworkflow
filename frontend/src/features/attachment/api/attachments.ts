import { http } from "@/shared/lib/http/client";

export type Attachment = {
  id: string;
  itemId: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
};

export async function fetchAttachments(itemId: string): Promise<Attachment[]> {
  const { data } = await http.get<Attachment[]>("/attachments", { params: { itemId } });
  return data;
}

export async function uploadAttachment(itemId: string, file: File): Promise<Attachment> {
  const fd = new FormData();
  fd.append("file", file);
  const { data } = await http.post<Attachment>(`/attachments?itemId=${encodeURIComponent(itemId)}`, fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function deleteAttachment(id: string): Promise<void> {
  await http.delete(`/attachments/${id}`);
}

export async function fetchAttachmentBlob(id: string): Promise<Blob> {
  const { data } = await http.get<Blob>(`/attachments/${id}`, { responseType: "blob" });
  return data;
}

export async function downloadAttachment(id: string, filename: string): Promise<void> {
  const data = await fetchAttachmentBlob(id);
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
