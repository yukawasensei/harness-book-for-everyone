---
name: brief
description: 把创意和用户明确的约束整理到可编辑简报。
---

读取 brief.md 和用户当前请求。保留已有约束与其来源。把用户明确给出的类型、受众、目标时长、主题、必需元素、避用项写入 YAML，对应 sources 字段写 user。缺少但可以推断的内容写入正文建议，或用 ask_user 提供 2–4 个具体选项。保留创意原文和备注。只采用 StoredBrief 格式中的已知字段，未填写的 sources 可以是空映射 {}。用 check 的 brief 范围检查简报。

`brief.md` 的 frontmatter 示例，按用户实际约束填写。

```yaml
---
genre: 悬疑
audience: 成年观众
target_minutes: 2
theme: 信任
must_include: [一封旧信]
avoid: [血腥描写]
sources:
  genre: user
  audience: user
  target_minutes: user
  theme: user
  must_include: user
  avoid: user
---
```

填写视觉风格时，将下面的 `sources.visual_style` 合并到已有的 `sources` 映射内。

```yaml
visual_style:
  medium: 真人短片
  palette: 冷蓝与暖黄
  lighting: 低照度侧光
  era: 当代
sources:
  visual_style: { medium: user, palette: suggested, lighting: suggested, era: user }
```

`visual_style` 只允许 `medium`、`palette`、`lighting`、`era` 四个短文本子字段，以及可选的 `exceptions` 数组。

可选字段有 `logline_hint`、`max_locations`、`max_characters`、`visual_style`。
字段值与 `sources` 的同名键逐项对应，来源只能是 `user`、`suggested` 或 `accepted`。省略未填写的字段及其来源。`visual_style` 的子字段也逐项对应来源。
禁止自造字段，例如 `duration`、`tone`、`notes`。把创意说明、人物和场景细节写在 frontmatter 下方的 Markdown 正文里。
