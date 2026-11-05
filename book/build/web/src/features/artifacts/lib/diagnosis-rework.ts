import { buildDiagnosisReworkBody } from "./diagnosis-display.js";

/** 按选中诊断问题提交返工，成功后立即启动新一版生成。 */
export async function submitDiagnosisRework(
  input: { diagnosisId: string; issueIds: string[]; note?: string },
  onReview: (body: ReturnType<typeof buildDiagnosisReworkBody>) => Promise<boolean>,
  onRevise: () => void,
): Promise<boolean> {
  if (!input.issueIds.length) return false;
  if (!(await onReview(buildDiagnosisReworkBody(input)))) return false;
  onRevise();
  return true;
}
