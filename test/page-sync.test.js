import test from "node:test";
import assert from "node:assert/strict";

import { diffPageMtimes, isSameMtime } from "../server/page-sync.js";

test("isSameMtime 容忍浮点抖动", () => {
  assert.equal(isSameMtime(1700000000000.1, 1700000000000.2), true);
  assert.equal(isSameMtime(1700000000000, 1700000000005), false);
  assert.equal(isSameMtime(null, 1), false);
  assert.equal(isSameMtime("不是数字", 1), false);
});

test("diffPageMtimes 找出 mtime 变化的页面", () => {
  const before = new Map([
    ["index.html", 100],
    ["about.html", 200],
  ]);
  const after = new Map([
    ["index.html", 150],
    ["about.html", 200],
  ]);
  assert.deepEqual(diffPageMtimes(before, after), ["index.html"]);
});

test("diffPageMtimes 把新增页面算作变化", () => {
  const changed = diffPageMtimes(new Map([["index.html", 100]]), new Map([
    ["index.html", 100],
    ["pricing.html", 300],
  ]));
  assert.deepEqual(changed, ["pricing.html"]);
});

test("diffPageMtimes 没有变化时返回空数组", () => {
  const same = new Map([["index.html", 100]]);
  assert.deepEqual(diffPageMtimes(same, new Map(same)), []);
});

test("diffPageMtimes 接受普通对象并容忍极小抖动", () => {
  const changed = diffPageMtimes(
    { "index.html": 1000 },
    { "index.html": 1001.4 },
  );
  assert.deepEqual(changed, []);
});

test("diffPageMtimes 处理空快照", () => {
  assert.deepEqual(diffPageMtimes(null, null), []);
  assert.deepEqual(diffPageMtimes(null, new Map([["a.html", 1]])), ["a.html"]);
});
