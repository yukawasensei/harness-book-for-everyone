# 真实创作盲评公开摘录 · 2026-11-05

用于核对[第 8 章](../../../../chapters/p08.md)的历史观察。创作模型为 `ollama/qwen3.8:27b`，四题材各运行两组一次，默认 D1，每次响应上限 8192 token。没有新增生成、补跑或修复原作品。**两位评审均为模型评审，非人工评分**；评审乙为“任务指定 gpt-6-astra，实际模型身份未独立核实”。小样本、篇幅差、模型偏好及部分顺序失败均限制结论，不能当质量排行榜。

| 文件 | 内容与来源 |
|---|---|
| `blind/*.md` | 四题材 × A/B 共八份匿名正文，按原文件字节保留；这是唯一应分发给新评审的目录 |
| [unblinding.json](unblinding.json) | 历史 A/B 揭盲表；评分后再打开；未公开随机种子 |
| [structure-and-cost.json](structure-and-cost.json) | 八份原始记录的结构结果、错误、调用/拒绝/token/耗时及汇总；另列全文字符数 |
| [briefs.json](briefs.json) | 两组共用的已确认输入；不属于原评审收到的盲包 |
| [rubric.json](rubric.json) | 两位评审共用的五维评分锚点 |
| [ratings-judge-a.json](ratings-judge-a.json)、[ratings-judge-b.json](ratings-judge-b.json) | 原始逐阶段分数、证据理由及偏好；身份说明已明确改为模型评审；约束观察原样保留 null |
| [judge-a-orders.json](judge-a-orders.json) | 甲的有效 AB/BA 分数与偏好，已映射回原 A/B；失败顺序不计零分 |
| [scores-summary.json](scores-summary.json) | 按揭盲表重算两位评审的均分、有效数 n、偏好；同维度跨阶段计入，n 不是独立作品数 |
| [defect-excerpts.json](defect-excerpts.json) | 悬疑 S03-02、科幻 S01-02 的原始剧本、镜头、道具及简报片段，带源记录 JSON Pointer |
| [provenance.json](provenance.json) | 原运行的相对位置、提取方法、源文件 SHA-256；源完整记录仅本地保存，不是本包的运行依赖 |
| [SHA256SUMS.json](SHA256SUMS.json)、[verify.mjs](verify.mjs) | 包内完整性与离线复算检查；不请求模型、不写项目 |

完整会话 jsonl、项目文件和大段请求响应未公开。因此可以复算本包统计并阅读原文，不能仅凭本包重新审计每一次模型/工具调用；资源数来自保存的逐作品记录，而不是重新运行或独立计量。

## 第 8 章数字对照

下表的两组顺序始终为 single / harness。结构结果保留原始 `structure_pass`，盲包对提示词的统一重拼不把失败改为通过。

| 第 8 章说法 | 精确值 | 本包位置 |
|---|---|---|
| 4 个原创题材 | 悬疑、喜剧、情感/日常、科幻 | `unblinding.json → pairs` |
| 结构通过 1/4 / 4/4 | 仅 single 日常通过；harness 全通过 | `structure-and-cost.json → arms、records[].structure_pass/errors` |
| 调用 4 / 71 次 | 4 / 71；工具执行另为 0 / 77 | 同文件 `arms.*.model_calls/tool_calls` |
| harness 拒绝 11 次 | 4 + 3 + 1 + 3 = 11，四份最终均通过 | 同文件 `records[].rejected_calls、errors` |
| token 约 4.3 万 / 37.6 万，约 9 倍 | 43,011 / 376,233，8.7474 倍 | 同文件 `arms.*.totalTokens、ratios`；usage 含缓存 token |
| 耗时约 12.2 / 24.7 分钟，约 2 倍 | 734,678 / 1,481,788 ms，即 12.2446 / 24.6965 分钟，2.0169 倍 | 同文件 `arms.*.duration_ms、ratios`；逐作品之和，含自动选方向 0 / 16 ms |
| 甲偏好 harness 3:1 single | 悬疑/喜剧/科幻选 harness，日常选 single | `scores-summary.json → judges.judge_a.preferences/paired` |
| 甲有 2 个题材仅单顺序有效 | 悬疑、日常仅 AB 有效；共 6 个有效顺序、2 个失败顺序 | `judge-a-orders.json`；合并分数按均值 .5 向上取整 |
| 乙偏好 harness 4:0 single | 四题材均选 harness，single 为 0 | `scores-summary.json → judges.judge_b.preferences/paired` |
| harness 全文长度 1.36–2.19 倍 | 四题材依次 1.7052、1.8175、1.3568、2.1911；四舍五入即 1.71、1.82、1.36、2.19 | `structure-and-cost.json → blind_lengths`；Unicode 码点，含换行 |
| 乙故事吸引力 3.75 vs 3.0 | harness 3.75 / single 3.0，n 各 4 | `scores-summary.json → judges.judge_b.arms.*.appeal` |
| 乙可拍性 3.0 vs 3.25 | harness 3.0 / single 3.25，n 各 4 | 同上 `filmability` |
| 乙提示词可用性 2.75 vs 3.0 | harness 2.75 / single 3.0，n 各 4 | 同上 `usability` |

悬疑红转绿与无条件红色例外同时出现在 [suspense-A.md](blind/suspense-A.md) 的 S03-02；科幻第二次“两下”与分镜“各一次”见 [scifi-A.md](blind/scifi-A.md) 的 S01 剧本、S01-02 分镜。`defect-excerpts.json` 另保留原始字段，未修正冲突。喜剧 single 全镜“无”对白可核对 [comedy-A.md](blind/comedy-A.md)。

第 8 章的早期固定夹具 Qwen/DeepSeek 数字属于 **2026-11-04、4stage-v1**，不是本次创作对照。已公开的[历史对照报告](../../../runs/compare-4stage-qwen-vs-deepseek.md)包含 4/4、1/18 vs 4/22、解码 9 vs 0、374,669 vs 93,316 ms、86,648 vs 118,469 token 的逐工序依据。不要拿它们填 v2 基线。2026-11-11 最初连通性检查失败；重启 Ollama 后[首轮真实 v2 评测](../../../runs/2026-11-11-4stage-v2-qwen.md)通过 3/4，分镜板在思考中耗尽单次输出上限、未交稿。随后显式关闭服务端思考，保持 8192 token 上限和检查标准不变，[新一轮评测](../../../runs/2026-11-11-4stage-v2-qwen-thinking-off.md)通过 4/4，已建立 `evals/baselines/4stage-v2.json`；首轮失败记录保留，本包历史创作数据未变。

## 离线核对

在 `book/build` 运行：

```sh
node evals/creative/published/2026-11-05-qwen3.8-27b/verify.mjs
```

检查包内文件 SHA-256、总量小于 1 MB、资源加总、逐维评分与偏好、甲双顺序合并、全文长度和两处原文证据。校验通过不能证明模型评分客观，也不能证明没有其他语义缺陷。
