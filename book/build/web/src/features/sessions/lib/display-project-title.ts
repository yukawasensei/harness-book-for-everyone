/** 仅改展示：旧默认名「新任务」显示为「新项目」，不改数据。 */
export function displayProjectTitle(title: string): string {
  return title === "新任务" ? "新项目" : title;
}
