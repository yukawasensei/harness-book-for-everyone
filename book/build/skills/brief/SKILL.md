---
name: brief
description: 把创意和用户明确的约束整理到可编辑简报。
---

读取 brief.md 和用户当前请求。保留已有约束与其来源。把用户明确给出的类型、受众、目标时长、主题、必需元素、避用项写入 YAML，对应 sources 字段写 user。缺少但可以推断的内容写入正文建议，或用 ask_user 提供 2–4 个具体选项。保留创意原文和备注。只采用 StoredBrief 格式中的已知字段，未填写的 sources 可以是空映射 {}。用 check 的 brief 范围检查简报。
