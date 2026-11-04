type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;
const browserStorage: StorageAccess = () => window.localStorage;
const key = (projectId: string) => `storyboard-studio.selected-thread.${projectId}`;

export function restoreSelectedThread(projectId: string, access: StorageAccess = browserStorage): string {
  try { return access().getItem(key(projectId)) || "main"; }
  catch { return "main"; }
}
export function rememberSelectedThread(projectId: string, threadId: string, access: StorageAccess = browserStorage) {
  try { access().setItem(key(projectId), threadId); }
  catch { /* 存储不可用时仍能切换会话。 */ }
}
