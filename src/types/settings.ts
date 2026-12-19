// User settings and preferences types

export interface SessionTag {
  id: string;
  name: string;
  color: string; // HEX color code
  createdAt: string; // ISO timestamp
}

export interface UserTags {
  tags: SessionTag[];
}
