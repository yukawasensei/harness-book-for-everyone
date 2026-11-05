import { Card } from "@/components/ui/card";
import { DiagnosisResult } from "@/features/artifacts";

/** ?design 中的诊断结果示例：有问题 / 无问题。 */
export function DiagnosisDemos() {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold">模型诊断（DiagnosisResult）</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-3">
          <DiagnosisResult
            diagnosis={{
              summary: "第二场可明确人物选择",
              read_scope: [{ stage: "story", version: 1 }, { stage: "script", version: 2 }],
              issues: [{
                issue_id: "I01", dimension: "character", location: "S02",
                quote: "陆岑轻转怀表发条", problem: "选择仍偏被动",
                cause: "缺少可见反馈", fix: "补一句主动决定", severity: "major",
              }],
            }}
            busy={false}
            reworkDisabledReason={null}
            onRework={async () => true}
          />
        </Card>
        <Card className="p-3">
          <DiagnosisResult
            diagnosis={{
              summary: "在本次已读范围内暂无有原文证据的问题",
              read_scope: [{ stage: "script", version: 1 }],
              issues: [],
            }}
            busy={false}
            reworkDisabledReason={null}
            onRework={async () => true}
          />
        </Card>
      </div>
    </section>
  );
}
