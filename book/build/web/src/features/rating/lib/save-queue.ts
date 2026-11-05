/** PUT 串行发送，后到的整份快照合并为最新一份，避免旧请求覆盖新编辑。 */
export function createSaveQueue(send: (payload: string) => Promise<void>) {
  let running: Promise<void> | undefined;
  let pending: string | undefined;
  async function drain() {
    while (pending !== undefined) {
      const payload = pending; pending = undefined;
      await send(payload);
    }
  }
  return (payload: string) => {
    pending = payload;
    if (!running) running = drain().finally(() => { running = undefined; });
    return running;
  };
}
