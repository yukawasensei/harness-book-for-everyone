/** 固定输入块共用格式；记录版本的标签与结构化内容一起进入会话审计。 */
export function inputBlock(label: string, value: unknown, closing = label): string {
  return `\n\n[${label}]\n${JSON.stringify(value, null, 2)}\n[/${closing}]`;
}
