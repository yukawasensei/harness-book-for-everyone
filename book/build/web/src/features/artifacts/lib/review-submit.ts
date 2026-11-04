/** 提交修改意见并立即启动新一版生成（弹窗「按意见修改」一键开跑）。 */
export async function submitRequestChangesAndRevise(
  note: string,
  onReview: (operation: "request-changes", note: string) => Promise<boolean>,
  onRevise: () => void,
): Promise<boolean> {
  if (!note.trim()) return false;
  if (!(await onReview("request-changes", note))) return false;
  onRevise();
  return true;
}
