export interface Comment {
  id: string;
  itemId: string;
  parentId: string;
  user: string;
  text: string;
  timestamp: string;
  editedAt: string;
  resolved: boolean;
}
