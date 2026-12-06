---
name: pf-prune-tests
description: 删去没有验证任何行为的测试。
disable-model-invocation: true
---

# 精简测试

删去所有没有验证任何行为的测试。

**1. 找出每个测试依赖什么**

只保留依赖预期行为的测试。只有该行为发生变化时，才应修改测试。只有该行为发生回归时，测试才应失败。

如果已有其他测试验证同一行为，就删去重复的那个。

遇到以下任一情况，就应删去相应的测试。

当测试**依赖过去的状态**时，它验证的是已经不存在的代码，因此测试本身没有随之修改的理由。

例如

- 某个功能已被移除，测试断言该功能已不存在。移除的代码不会再变化，因此这些测试无法发现回归。
- 某个模块已移到新位置，测试断言旧路径下不存在该模块。

如果测试结果**不依赖被测代码**，那么无论被测代码怎么改，测试都不会失败，因此测试本身没有随之修改的理由。

例如

- 测试验证的是浏览器的行为，例如 `<button>` 能渲染出来，或点击事件会触发。浏览器本身已经过测试。
- 测试用 mock 替换被测单元，再对这个 mock 的返回值做断言。
- 测试断言的条件已经由类型系统保证。

如果测试**依赖具体实现**，即使行为没有变化，代码一改，测试也得跟着改。

例如

- 测试用与被测代码相同的逻辑计算期望值，因此即使代码算错了，测试也能通过。
- 测试断言私有状态、内部调用顺序，或具体调用了哪个辅助函数。

**2. 删减测试**

- 删去所有没有以预期行为为依据的测试。
- 如果其中某个测试还覆盖了别处依赖的行为，就改为围绕该行为重写这个测试。
- 删除仅为已删测试而存在的生产代码。

**完成标准**

- 保留下来的每个测试都以预期行为为依据。
- 每个测试都会在它所验证的行为发生回归时失败，也只会在这种情况下失败。
- 没有测试对已经不存在的代码做断言。
- 没有两个测试重复验证同一行为。
- 没有仅为测试而存在的生产代码。

**示例**

```diff
--- a/pricing.test.ts
+++ b/pricing.test.ts
@@ 已改写，原测试计算期望值时重复了被测代码的逻辑 @@
 test("applies the discount", () => {
-  const price = 100;
-  expect(applyDiscount(price, 0.2)).toBe(price - price * 0.2);
+  expect(applyDiscount(100, 0.2)).toBe(80);
 });
--- a/cart.test.ts
+++ b/cart.test.ts
@@ 原测试断言私有状态，现改为验证调用方能观察到的行为 @@
 test("adds an item to the cart", () => {
   const cart = new Cart();
   cart.add(book);
-  expect(cart._items.length).toBe(1);
+  expect(cart.total()).toBe(book.price);
 });
@@ 已删除，checkout.test.ts 已经验证了同一总额 @@
-test("total includes tax", () => {
-  expect(cartTotal([book], { tax: 0.1 })).toBe(11);
-});
--- a/export.test.ts
+++ b/export.test.ts
@@ 已删除，原测试验证的代码已经不存在 @@
-test("legacy exporter is gone", () => {
-  expect(existsSync("src/export/legacy.ts")).toBe(false);
-});
--- a/session.test.ts
+++ b/session.test.ts
@@ 已连同仅为该测试而存在的生产代码一起删除 @@
-test("clears the cache", () => {
-  _resetCacheForTests();
-  expect(_getCacheSize()).toBe(0);
-});
--- a/session.ts
+++ b/session.ts
@@ @@
-export function _resetCacheForTests() { cache.clear(); }
-export function _getCacheSize() { return cache.size; }
```
