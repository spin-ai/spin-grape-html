import test from "node:test";
import assert from "node:assert/strict";

import { createReloadScheduler } from "../web/src/reload.js";

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

test("短时间内多次通知只触发一次重载", async () => {
  const calls = [];
  const scheduler = createReloadScheduler({ load: async () => calls.push(Date.now()), delay: 20 });

  scheduler.schedule();
  scheduler.schedule();
  scheduler.schedule();
  await tick(60);

  assert.equal(calls.length, 1);
  scheduler.dispose();
});

test("重载进行中进来的通知不会丢，会在本轮结束后补一次", async () => {
  let release;
  const started = [];
  let index = 0;
  const scheduler = createReloadScheduler({
    delay: 0,
    load: () => {
      index += 1;
      started.push(index);
      if (index === 1) return new Promise((resolve) => (release = resolve));
      return Promise.resolve();
    },
  });

  scheduler.schedule();
  await tick(10);
  assert.equal(started.length, 1);

  // 第一次重载还没结束，连续来两次通知
  scheduler.schedule();
  scheduler.schedule();
  assert.equal(scheduler.queued, true);

  release();
  await tick(20);

  assert.deepEqual(started, [1, 2], "应该恰好补跑一次");
  assert.equal(scheduler.queued, false);
  scheduler.dispose();
});

test("有未保存改动时跳过重载，且不会把调度器钉死", async () => {
  let dirty = true;
  const calls = [];
  const scheduler = createReloadScheduler({ load: async () => calls.push("load"), delay: 0, isBusy: () => dirty });

  scheduler.schedule();
  await tick(20);
  assert.deepEqual(calls, []);

  dirty = false;
  scheduler.schedule();
  await tick(20);
  assert.deepEqual(calls, ["load"]);
  scheduler.dispose();
});

test("重载失败后仍能继续调度", async () => {
  const errors = [];
  let attempts = 0;
  const scheduler = createReloadScheduler({
    delay: 0,
    onError: (error) => errors.push(error.message),
    load: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("boom");
    },
  });

  scheduler.schedule();
  await tick(20);
  assert.deepEqual(errors, ["boom"]);

  scheduler.schedule();
  await tick(20);
  assert.equal(attempts, 2);
  scheduler.dispose();
});

test("onError 自己抛错也不会卡住调度", async () => {
  let attempts = 0;
  const scheduler = createReloadScheduler({
    delay: 0,
    onError: () => {
      throw new Error("handler boom");
    },
    load: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("boom");
    },
  });

  scheduler.schedule();
  await tick(20);
  scheduler.schedule();
  await tick(20);
  assert.equal(attempts, 2);
  scheduler.dispose();
});

test("dispose 之后不再触发重载", async () => {
  const calls = [];
  const scheduler = createReloadScheduler({ load: async () => calls.push("load"), delay: 10 });

  scheduler.schedule();
  scheduler.dispose();
  await tick(40);
  assert.deepEqual(calls, []);
});
