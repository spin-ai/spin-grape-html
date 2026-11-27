/**
 * 画布重载调度器。
 *
 * 一次“让 Pi 改一下”往往对应磁盘上的好几次写入（edit 一次、write 一次、
 * 格式化又一次）。如果每个文件变更通知都完整重绘一次画布，代价是：
 * 闪烁、滚动位置抖动、撤销栈被清空，而且这些重绘还会和 Pi 的下一笔写入
 * 抢时间，最后看到的可能不是最终结果。
 *
 * 这个调度器负责三件事：
 *  1. 合并：短时间内的多次通知只重绘一次（尾延迟 delay）
 *  2. 不丢：正在重绘时进来的通知会排队，本轮结束后再补一次
 *  3. 不卡死：重绘失败或调用方“忙”（有未保存改动）时，不能把队列钉死
 */
export function createReloadScheduler({ load, delay = 180, isBusy = () => false, onError } = {}) {
  if (typeof load !== "function") throw new TypeError("createReloadScheduler 需要一个 load 函数");

  let timer = null;
  let inFlight = false;
  let queued = false;
  let disposed = false;

  function schedule() {
    if (disposed) return;
    if (inFlight) {
      queued = true;
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void run();
    }, delay);
    timer?.unref?.();
  }

  async function run() {
    if (disposed || inFlight) {
      if (!disposed) queued = true;
      return;
    }
    if (isBusy()) return;

    inFlight = true;
    try {
      await load();
    } catch (error) {
      try {
        onError?.(error);
      } catch {
        /* 错误处理本身出错也不能影响调度 */
      }
    } finally {
      inFlight = false;
      if (queued && !disposed) {
        queued = false;
        schedule();
      }
    }
  }

  function dispose() {
    disposed = true;
    queued = false;
    clearTimeout(timer);
    timer = null;
  }

  return {
    schedule,
    run,
    dispose,
    get busy() {
      return inFlight;
    },
    get queued() {
      return queued;
    },
  };
}
