export interface Item {
  id: string;
  type: string;
  title: string;
  description: string;
  parentId: string;
  status: string;
  priority: string;
  assignee: string;
  dueDate: string;
  createdDate: string;
  updatedDate: string;
  progress: number;
  relatedIds: string[];
  sprintId: string;
  releaseId: string;
  tags: string[];
  order: number;
}
