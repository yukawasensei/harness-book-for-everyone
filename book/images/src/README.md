# 书稿讲解图

用 Python 3.10+、ImageMagick 6（含 WebP）、Chrome Headless Shell 和 Noto Sans SC 可变字体。无需启动网站。设好环境变量后，从书稿根目录运行。

```sh
export BOOK_FONT=/path/to/NotoSansSC-VF.ttf
export CHROME=/path/to/chrome-headless-shell
python3 book/images/src/build.py
python3 book/images/src/build.py ch03 ch04
python3 book/images/src/build.py --lang en --out .agent-task/J2/figures/proof-a --svg
python3 book/images/src/build.py cover
```

默认输出中文图和封面到 `book/images/`。指定章节时只重做选中的图。英文标签供试排，定稿后改 `en.json` 即可。加章节时，在 `zh.json` 和 `en.json` 加同名章节与标签键，再加一个 `chNN.py`，由 `figures(d)` 返回图名到 SVG 片段列表的映射。节点标题和说明用换行分隔，表格列用竖线分隔。文件名自动加章节号和语言后缀。

底、字、线用中性色。蓝色代表模型，黄色代表 Harness 和工具，红色代表拦截或停止，紫色代表人。字号至少 30 px。构建会检查图幅和体积，还需在 700 px 宽时逐张核对断行、框线、箭头和分支。可选的 SVG 用于查坐标，实际排版以嵌入指定字体渲染的 WebP 为准。

封面以 `cover-original.webp` 为固定输入，取自本仓库 `3320c06` 的原始封面。不要用已调色的成品覆盖它。第 5 章沿用定稿坐标。复现逐字节一致的样图需使用相同的字体、渲染器和编码器版本。
