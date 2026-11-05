import { DirectionsCard, type DirectionOption } from "@/features/chat";

export const MOCK_DIRECTIONS: DirectionOption[] = [
  {
    option_id: "D1",
    title: "填满时刻表",
    logline: "志愿者急于完成时刻表，与修表师为失约时间争执。",
    protagonist_choice: "把旧日失约写进公共时刻表",
    ending: "向众人公开迟到的告别",
    brief_fit: "候船亭与计时器承载具体冲突",
    risk: "公开秘密的代价需要充分铺垫",
  },
  {
    option_id: "D2",
    title: "留给风的一格",
    logline: "志愿者与坚持留白的孩子争执后，选择听完修表师的告别。",
    protagonist_choice: "放下填满表格的目标，陪伴他人等待",
    ending: "时刻表保留一格空白，让告别有自己的时间",
    brief_fit: "三分钟、三个角色与候船亭空间，温柔克制",
    risk: "需要用停顿与具体动作承载含蓄的冲突",
  },
  {
    option_id: "D3",
    title: "最后一次开航",
    logline: "修表师拒绝离开候船亭，志愿者必须在陪伴与离去间选择。",
    protagonist_choice: "决定登船，把计时器留给修表师",
    ending: "二人分别，空白格成为下一次重逢的约定",
    brief_fit: "沿用计时器与候船亭，以分别回应告别主题",
    risk: "离去的主动性可能削弱温柔的基调",
  },
];

export function DirectionsDemos() {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold">故事方向卡（DirectionsCard）</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">交互状态（待选择）</h3>
          <DirectionsCard
            version={1}
            options={MOCK_DIRECTIONS}
            onSelect={() => {}}
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">已选状态（附意见）</h3>
          <DirectionsCard
            version={1}
            options={MOCK_DIRECTIONS}
            selection={{
              direction_set: 1,
              selected_option_id: "D2",
              note: "保留结尾处的停顿与环境音",
            }}
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">已跳过状态</h3>
          <DirectionsCard
            version={1}
            options={MOCK_DIRECTIONS}
            selection={{
              direction_set: 1,
              skipped: true,
              note: "已有明确剧本大纲，直接生成草稿",
            }}
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">已被替代状态</h3>
          <DirectionsCard
            version={1}
            options={MOCK_DIRECTIONS}
            isReplaced
          />
        </div>
      </div>
    </section>
  );
}
