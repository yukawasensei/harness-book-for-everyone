# Open source prep checklist

本仓库即公开课 **《写给大家看的 Harness 书》 / Harness Book for Everyone**。发布前请确认：

## 发布前检查

- [ ] 根 README 是书的入口：`README.md` 只用中文，`README.en.md` 只用英文；工程实验从 `book/labs.md` 进入
- [ ] `book/zh/` 与 `book/en/` 章节、配图、练习一一对应；正文没有代码、命令、路径、版本号和开发过程
- [ ] 文档与已提交 trace 中无本机绝对家目录；统一用 `<repo-root>` / `workspaceRoot`
- [ ] 无私人称呼、公司产品名、内部代号、私人邮箱
- [ ] 硬件与训练相关表述已泛化（例如「example local GPU ≈24GB VRAM」），不写具体显卡型号
- [ ] 书的插图不含文字，在 `book/images/`；实验图解为 **中英文配套**，在第一篇 `book/harness/assets/`、第二篇 `book/build/assets/`
- [ ] 根目录 `LICENSE`（MIT，copyright 年与 contributors 行正确）
- [ ] 密钥、cookie、SSH、浏览器配置等均未入库（`.env` 勿提交）
- [ ] 远程仓库可见性与发布渠道符合预期

## 本地不要提交

- 含真实密钥、cookie、SSH、浏览器配置的任何文件
- 公司产品名、内部代号、私人邮箱
- 本机绝对家目录路径（用 `<repo-root>` / `workspaceRoot`）

## 配图风格

两类图，各用各的规则：

- **书的插图**（`book/images/*.webp`）：无字、三色丝网印刷风格，中英两版共用。配方见 `skills/book-illustration/SKILL.md`。
- **实验图解**（`book/harness/assets/harness-*.jpg`、`book/build/assets/reelloom-*.jpg`）：纯白底、中英双语标签、16:9、扁平教材矢量。配方见 `skills/harness-diagram/SKILL.md`。

新增或重绘前先读对应的 skill；替换文件时保持文件名不变。
