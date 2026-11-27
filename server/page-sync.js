/**
 * 页面 mtime 对比：把“磁盘上的文件变了”这件事变成可补发的通知。
 *
 * fs.watch 只是尽力而为：原子写入（临时文件 + rename）、同一毫秒内的连续写入、
 * 监听器重建、SSE 断线，都可能让某次改动没有通知到浏览器。所以每轮 Pi 运行
 * 结束后再对比一次全站 mtime，把漏掉的改动补发一次 —— 前端按 mtime 去重，
 * 补发不会造成多余的重绘。
 */

/** mtime 是浮点毫秒，比较时留一点容差，避免同一次写入读出 0.1ms 的抖动。 */
const TOLERANCE_MS = 2;

const toMap = (value) => {
  if (value instanceof Map) return value;
  if (!value || typeof value !== "object") return new Map();
  return new Map(Object.entries(value));
};

export function isSameMtime(a, b) {
  if (a == null || b == null) return false;
  const left = Number(a);
  const right = Number(b);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
  return Math.abs(left - right) <= TOLERANCE_MS;
}

/**
 * 找出新增的、或 mtime 变了的页面。
 *
 * @param {Map<string, number>|Record<string, number>|null} before 运行开始时的快照
 * @param {Map<string, number>|Record<string, number>|null} after  运行结束时的快照
 * @returns {string[]} 变化过的页面名（升序）
 */
export function diffPageMtimes(before, after) {
  const prev = toMap(before);
  const next = toMap(after);
  const changed = [];
  for (const [name, mtime] of next) {
    const old = prev.get(name);
    if (old == null) {
      changed.push(name);
      continue;
    }
    if (!isSameMtime(old, mtime)) changed.push(name);
  }
  return changed.sort();
}
