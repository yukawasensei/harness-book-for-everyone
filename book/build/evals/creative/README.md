# 创作质量配对盲评

本系列回答同一模型、同一份已确认约束下，四工序工作流是否改善最终文字作品。保留 `reelloom-4stage-v2` 做结构回归；这里的人工观察不更新结构基线，也不构成质量排行榜。

四个原创点子见 [cases.json](cases.json)：悬疑的提前警铃、喜剧的反向礼仪练习、情感日常的退休裁缝、科幻的一秒提前信号。每例均有完整人工 brief，含受众、一分钟目标、至多两人一个地点、视觉风格及实体例外。离线产物独立于演示故事，只验证流程，不证明创作水平。

第 8 章引用的真实运行有一份[公开精简证据包](published/2026-11-05-qwen3.8-27b/README.md)：包含匿名正文、揭盲表、结构与资源统计、两位模型评审的评分和两处缺陷原文，可离线复算。**模型评审，非人工**；评审乙为“任务指定 gpt-6-astra，实际模型身份未独立核实”。完整运行仍保留在被忽略的 `runs/`，公开包不包含会话或完整请求响应。

在 `book/build/` 运行：

```bash
EVAL_FAKE=1 npm run eval:creative
# 同一个配置重复生成，每次独立匿名配对
EVAL_FAKE=1 REPEAT=2 SEED=example npm run eval:creative
# 消融：每次只替换一个机制
EVAL_FAKE=1 ARMS=single,harness-no-directions npm run eval:creative
EVAL_FAKE=1 ARMS=harness,harness+diagnosis npm run eval:creative
# 第三方方向选择；必须与创作模型不同，仅选方向，不代替人评分
EVAL_FAKE=1 DIRECTION_STRATEGY=third-party SELECTOR_MODEL_ID=deepseek/deepseek-flash npm run eval:creative
```

示例命令默认使用离线假模型。真实运行去掉 `EVAL_FAKE=1`，创作模型沿用现有 `MODEL_ID` 配置，两组共用该模型。第三方选择模型须已在包内模型配置登记；其调用、token 和耗时计入流程成本。固定选 D1 为默认策略，记录策略与结果；选择失败不会偷偷回退 D1。`ARMS` 每次接受两个不同组。

`single` 一次调用获得点子、`briefInput` 投影的同一份确认约束及完整四工序 JSON 契约，直接产出四份作品。结构判定只校验，不重试、不修补派生字段；不合规原文保存在私有记录中。盲评呈现另做只读投影，不改变结构结果。`harness` 在本次运行目录的临时项目中保存 brief，先真实提出方向，由评测策略选定，再依次生成并自动采用四工序。门禁拒绝按现有有界循环处理，不运行诊断。`harness-no-directions` 显式 skip；`harness+diagnosis` 每阶段一次独立只读诊断，按 blocker/major 问题调用现有返工入口，最多返工一次再采用，无论诊断是否还有潜在问题。自动采用与返工只发生在评测项目。

两组使用同一个确认输入函数、交付长度（四拍、1–3 场、2–6 镜）和每次响应 token 上限。默认 `CREATIVE_MAX_TOKENS=8192`、每会话 `CREATIVE_TIMEOUT_MS=600000`，SDK 自动重试关闭；创作评测对 Ollama 的 OpenAI 兼容端点显式使用 `max_tokens`（服务端映射为 `num_predict`），避免 SDK 默认的 `max_completion_tokens` 被忽略；Harness 轮数预算沿用 8/20/8/24，方向提案单独一次故事会话，诊断最多 8 轮。**总调用预算不同**，这是工作流比较，必须同时看成本。上下游按现有会话与版本来源读取；所有阶段额外携带同一份已确认约束。结构通过不等于语义约束全部满足。

命令输出目录形如 `evals/creative/runs/<model>/<timestamp>/`，整个 runs 目录被 Git 忽略。每次生成：

```text
<run_dir>/
  blind/
    <case>-A.md
    <case>-B.md
    ratings.template.json
  key.json
  records/<case>-<arm>.json
  projects/<temporary-project>/...
  run.json
```

只向评审者分发 `blind/`。两组用相同 Markdown 渲染；分镜正文复用现有导出，移除来源和版本头。按私有 seed 与 case ID 的散列独立交换 A/B，映射写入 `key.json`，评分前不打开。扫描覆盖整个盲评目录：组名、实际创作/选择模型 ID、常见模型标识、版本、方向编号、诊断及运行元数据；匿名化只改盲评呈现，完整原文留在 records。只要保存的产物或原文 JSON 含四工序主体对象，就尽力共用栏目渲染，即使结构校验失败；不在正文标注结构结果。两组的 `final_prompt`、`injected_ids` 均忽略模型手写值，复用 `assembleShotPrompt` 从 `shot_part`、设定及已确认简报按相同模板重拼。缺少、空白或非字符串 `shot_part` 时，两组都以 `action`、`camera` 原文按此顺序换行连接作为镜头部分；动作、运镜、对白等栏目仍原样显示，包括未标注说话人。缺失的嵌套集合按空集合呈现，未解析实体引用保留编号并显示“未提供设定”，不推测外貌。无法读取完整四工序主体对象的两组统一显示“内容无法解析”及安全代码块中的原文附录（附录同样匿名化）；私有原文保持不变。结构失败数和原因另见 records 与 score，不因呈现重拼而转为通过。写作风格、长度和内容缺失仍可能暴露组别，字符串扫描不能保证统计意义上的完全盲法。各组先后执行，每轮交替执行顺序，执行随机性与显示顺序不能混为一谈。

已有运行可以只重新封包，不调用模型、不重新随机、不改 records、key 或 score：

```bash
npm run eval:creative:render -- <run_dir>
```

命令只由程序读取私有 `key.json` 中原有 A/B 映射与种子。先生成临时包并递归扫描内容及文件名，写 `leak-scan.json`；扫描通过才将旧 `blind/` 移到 `blind.prev/`，再替换新包。多次执行依次保留到 `blind.prev.2/` 等，不覆盖旧档。已有评分模板和 `ratings.json` 按原字节保留并纳入扫描；扫描失败不替换现有盲评包，临时目录保留供排查。只分发最新 `blind/`，不要分发旧档、临时包、records 或私有映射。

本地也可以在页面评分，无须手填 JSON：

```bash
HARNESS_DEMO=1 WEB_PORT=5273 API_PORT=3101 npm run dev
# 打开 http://localhost:5273/?rate
```

选择运行与案例后，A/B 可独立滚动；开启“按工序对齐”可同时定位四道工序。
点击“填写评分”查看共用锚点并填写证据理由，变更约一秒后保存到 `blind/ratings.json`。
已打分但理由为空会拒绝保存；未评项保留 `null`。页面不读取私有映射或运行记录，仅本地模式可用。
有未保存改动时，关闭或刷新页面会提示；先补齐理由并确认“已保存”，再切换运行或执行下方揭盲命令。

把 `blind/ratings.template.json` 复制为 `blind/ratings.json` 后填写；也可直接填写模板。五维 1–5 分复用 [rubric.md](../rubric.md) 的锚点，按 `STAGE_DIMENSIONS` 分配到各阶段。已评分阶段必须填写证据理由；偏好为 `A`、`B`、`相同` 或 `null`，已选偏好必须有理由。没有依据留 `null`，不当 0。`constraints` 可独立记录两份作品是否遵守 brief（`pass` / `fail` / `null`），填写时也须给理由；模型诊断不是人工分。

```bash
npm run eval:creative:score -- <run_dir>
```

评分保存之后再运行此命令揭盲，生成 `score.json`、`score.md`。未找到 `ratings.json` 时读取模板，未评分项仍为空；缺失整个案例也保留为未评分。汇总含每组每维均分与有效评分数、偏好、逐题材配对胜负、结构失败、独立约束观察、调用/耗时/token/估算费用（刊例，非账单）及 usage 缺失数。同一维度在多个阶段评分时，每个已填写阶段值均纳入均分；这些值不代表独立作品样本。

私有 records 保存完整 brief 及版本、实际逐次上下文与模型响应、工具/提示及来源条目、提示和拼装协议、选择结果、停止原因、拒绝和错误、调用数、墙钟耗时与 SDK usage。失败不补跑；重复次数由 REPEAT 明确指定。自动选方向的操作耗时计入记录，本框架没有真实人的方向操作耗时。假模型 usage 为合成数据，不能用于估计真实成本。

局限：单一创作模型、四个短小题材、小样本；重复样本不独立。固定 D1 会偏向候选顺序，第三方选择会引入另一模型偏差。作者自己做人评存在熟悉度与自我偏好，应尽可能邀请独立评审、先对齐锚点。当前只能比较整套工作流，机制归因需另做受控消融；不把结构通过率或工具拒绝减少解释成创作质量提升。
