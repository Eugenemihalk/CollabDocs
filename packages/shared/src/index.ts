export type Role = 'OWNER' | 'EDITOR' | 'COMMENTER' | 'VIEWER';
export type Action = 'read' | 'edit' | 'comment' | 'history' | 'manage';
const permissions: Record<Role, readonly Action[]> = {
  OWNER: ['read', 'edit', 'comment', 'history', 'manage'],
  EDITOR: ['read', 'edit', 'comment', 'history'],
  COMMENTER: ['read', 'comment'],
  VIEWER: ['read'],
};
export function can(role: Role, action: Action): boolean {
  return permissions[role].includes(action);
}
export interface ApiSuccess<T> {
  success: true;
  data: T;
}
export interface ApiFailure {
  success: false;
  error: { code: string; message: string };
}
export interface DocumentEvent {
  documentId: string;
}
