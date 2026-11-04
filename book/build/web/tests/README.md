# Web 测试

在 `book/build/` 运行 `npm test`，会收集 `*.test.ts` 和 `*.test.tsx`。

`workbench-browser.html` 与 `workbench-interactions.browser.tsx` 是保留的浏览器回归测试，
不由 `npm test` 收集。它们挂载真实 Workbench / AppShell，覆盖 effect 更新循环、
版本与工序切换、锚点预览，以及桌面右栏和窄屏抽屉。静态渲染无法验证这些 effect 与布局行为。
测试使用离线网络夹具，不调用模型、不写入项目；TypeScript 和 ESLint 可检查测试代码。

先启动开发服务，并读取当前 ego 指南：

```sh
HARNESS_DEMO=1 WEB_PORT=5273 API_PORT=3101 npm run dev
# 另一个终端
ego-browser skill
```

通过 ego 运行（WSL 若命令不在 PATH，用 `~/.local/bin/ego-browser`）：

```sh
ego-browser nodejs <<'EOF'
const task = await taskSpace("workbench-regression");
console.log({ spaceId: task.spaceId });
const page = task.page("p1");
await page.goto("http://127.0.0.1:5273/tests/workbench-browser.html");
await page.cdp("Emulation.setDeviceMetricsOverride", {
  width: 1440, height: 900, deviceScaleFactor: 1, mobile: false,
});
console.log(await page.evaluate(async () => {
  const tests = await import("/tests/workbench-interactions.browser.tsx");
  return {
    workbench: await tests.runVersionLoopRegression(),
    desktop: await tests.runShellOpenRegression(true),
  };
}));
await page.cdp("Emulation.setDeviceMetricsOverride", {
  width: 900, height: 900, deviceScaleFactor: 1, mobile: false,
});
console.log(await page.evaluate(async () => {
  const tests = await import("/tests/workbench-interactions.browser.tsx");
  return tests.runShellOpenRegression(false);
}));
await task.finish({ keep: [] });
EOF
```

断言失败会抛出错误；成功返回提交次数、请求与弹窗数量。结束后在服务终端按 Ctrl+C。
这些组件回归测试不能替代实际应用交稿流程的浏览器验收。
