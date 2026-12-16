export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
export function folderDepth(
  id: string,
  folders: { id: string; parentId?: string }[],
): number {
  const visited = new Set<string>();
  let depth = 0;
  let current = folders.find((f) => f.id === id);
  while (current?.parentId && !visited.has(current.id)) {
    visited.add(current.id);
    depth++;
    current = folders.find((f) => f.id === current?.parentId);
  }
  return depth;
}
