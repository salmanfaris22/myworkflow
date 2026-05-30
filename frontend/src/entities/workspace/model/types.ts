import type { Item } from "@/entities/item";
import type { User } from "@/entities/user";
import type { Sprint } from "@/entities/sprint";
import type { Release } from "@/entities/release";
import type { Comment } from "@/entities/comment";
import type { ItemType } from "@/entities/item-type";

export interface WorkspaceState {
  items: Item[];
  sprints: Sprint[];
  releases: Release[];
  users: User[];
  types: ItemType[];
  comments: Comment[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  entity: string;
  entityId: string;
  title: string;
  details: string;
}
