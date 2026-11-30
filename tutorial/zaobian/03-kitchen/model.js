/* Kitchen inventory and meal planning. State contains plain, JSON-serializable data. */
(() => {
  "use strict";

  const NEAR = 3;
  const PLACES = ["冷藏", "冷冻", "常温"];
  const DAY_MS = 86400000;
  const tidy = (value) => (typeof value === "string" ? value.trim() : "");
  const rounded = (value) => Math.round((value + Number.EPSILON) * 1000) / 1000;
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    "k-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const sameName = (left, right) =>
    tidy(left).normalize("NFKC").toLowerCase() ===
    tidy(right).normalize("NFKC").toLowerCase();

  function day(offset = 0) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }
  function dayNumber(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
    const ms = Date.parse(value + "T12:00:00Z");
    return ms / DAY_MS;
  }
  function daysLeft(item) {
    return dayNumber(item.expires) - dayNumber(day());
  }

  function risk(item) {
    const left = daysLeft(item);
    if (left < 0)
      return {
        rank: 0,
        label: "已过期",
        detail: "已过标注日期 " + -left + " 天，不计入可用食材。",
      };
    if (tidy(item.missed))
      return { rank: 1, label: "原计划未用", detail: item.missed };
    if (left > NEAR || !Number.isFinite(left)) return null;
    if (left === 0)
      return {
        rank: 2,
        label: "今天到期",
        detail: "标注的到期日是今天，优先安排。",
      };
    if (left === 1)
      return { rank: 2, label: "明天到期", detail: "明天到标注的到期日。" };
    return {
      rank: 2,
      label: left + " 天内到期",
      detail: "距标注的到期日还有 " + left + " 天。",
    };
  }

  const catalog = globalThis.KitchenChineseCatalog;
  const previous = globalThis.KitchenPreviousCatalog;
  const recipes = catalog.recipes;

  function seed() {
    const items = catalog.items.map(([name, quantity, unit, place, category, offset, missed], index) => ({
      id: "cn-batch-" + (index + 1),
      name, quantity, unit, place: PLACES[place], category,
      expires: offset == null ? "" : day(offset), missed: missed || "",
    }));
    return {
      version: 2, items, shop: copy(catalog.shop),
      plan: catalog.planIds.map((recipeId, index) => ({
        id: "cn-meal-" + recipeId, day: day(index), recipeId, servings: 2, status: "planned",
      })),
      cooks: [],
    };
  }

  function findRecipe(id) {
    return recipes.find(d => d.id === id) || previous.recipes.find(d => d.id === id);
  }

  function equalData(left, right) {
    if (left === right) return true;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
    const keys = Object.keys(left);
    return Array.isArray(left) === Array.isArray(right) &&
      keys.length === Object.keys(right).length &&
      keys.every(key => Object.hasOwn(right, key) && equalData(left[key],right[key]));
  }

  function upgrade(saved) {
    if (saved.version === 2) return saved;
    if (saved.version !== 1) throw new Error('无法读取这个版本的厨房存档。');
    // Every original demo had a unique synthetic first meal on its installation day.
    const firstMeal = saved.plan.find(m => m.id === 'meal-salmon');
    let baseline;
    if (/^\d{4}-\d{2}-\d{2}$/.test(firstMeal?.day || '') && Number.isFinite(dayNumber(firstMeal.day))) {
      baseline = previous.seedAt(firstMeal.day);
      if (equalData(saved, baseline)) return seed();
    }
    // Mine stays mine: edited inventory, ticked shopping items, custom meals and every
    // cooking snapshot are kept. Replace only identifiable, untouched suggested meals.
    const next = {...saved, version: 2};
    if (baseline) {
      next.plan = saved.plan.map(meal => {
        const i = baseline.plan.findIndex(sample => equalData(sample, meal));
        if (i < 0 || saved.cooks.some(c => c.planId === meal.id)) return meal;
        return {...meal, recipeId: catalog.planIds[i]};
      });
    }
    return next;
  }

  const weight = {
    克: 1,
    g: 1,
    千克: 1000,
    公斤: 1000,
    kg: 1000,
    毫克: 0.001,
    mg: 0.001,
  };
  const volume = { 毫升: 1, ml: 1, 升: 1000, l: 1000 };
  function conversion(from, to) {
    const a = tidy(from).normalize("NFKC").toLowerCase(),
      b = tidy(to).normalize("NFKC").toLowerCase();
    if (a === b) return 1;
    for (const group of [weight, volume])
      if (Object.hasOwn(group, a) && Object.hasOwn(group, b))
        return group[a] / group[b];
    return 0;
  }
  const goodQty = (quantity) => Number.isFinite(quantity) && quantity > 0;
  function requireQty(value, label) {
    if (!goodQty(value) || rounded(value) <= 0)
      throw new Error(label + "必须是大于零的有效数字。");
    return value;
  }
  function checkRecipe(dish, servings) {
    if (
      !dish ||
      !Array.isArray(dish.ingredients) ||
      !dish.ingredients.length ||
      !goodQty(dish.servings)
    )
      throw new Error("没有找到这道菜的配料。");
    if (!Number.isSafeInteger(servings) || servings < 1 || servings > 99)
      throw new Error("用餐人数应为 1 到 99 的整数。");
  }
  function lots(state, line) {
    return state.items
      .filter(
        (item) =>
          sameName(item.name, line.name) &&
          conversion(item.unit, line.unit) > 0 &&
          goodQty(item.quantity) &&
          !(daysLeft(item) < 0),
      )
      .sort(
        (a, b) =>
          (a.expires || "9999-12-31").localeCompare(
            b.expires || "9999-12-31",
          ) || String(a.id).localeCompare(String(b.id)),
      );
  }
  function needs(state, dish, servings = dish?.servings) {
    checkRecipe(dish, servings);
    const lines = [];
    for (const ingredient of dish.ingredients) {
      const name = tidy(ingredient.name),
        unit = tidy(ingredient.unit);
      if (!name || !unit) throw new Error("菜谱中的食材缺少名称或单位。");
      const qty =
        (requireQty(ingredient.quantity, "配料用量") * servings) /
        dish.servings;
      const line = lines.find(
        (l) => sameName(name, l.name) && conversion(unit, l.unit) > 0,
      );
      if (line)
        line.required = rounded(
          line.required + qty * conversion(unit, line.unit),
        );
      else lines.push({ name, unit, required: rounded(qty) });
    }
    return lines.map((line) => {
      const available = rounded(
        lots(state, line).reduce(
          (total, item) =>
            total + item.quantity * conversion(item.unit, line.unit),
          0,
        ),
      );
      return {
        ...line,
        available,
        missing: rounded(Math.max(0, line.required - available)),
      };
    });
  }
  function cook(state, dish, servings, token, planId) {
    if (!tidy(token)) throw new Error("做菜记录缺少标识，请重试。");
    const prior = state.cooks.find((c) => c.token === token);
    if (prior) {
      if (
        prior.recipeId !== dish?.id ||
        prior.servings !== servings ||
        (prior.planId || null) !== (planId || null)
      )
        throw new Error("这次做菜的记录与原操作不一致。");
      return prior;
    }
    const plan = planId ? state.plan.find((p) => p.id === planId) : null;
    if (planId && (!plan || plan.recipeId !== dish?.id))
      throw new Error("餐单已变动，请重新选择这顿饭。");
    if (plan?.status === "cooked") throw new Error("这顿饭已经完成。");
    const requirements = needs(state, dish, servings);
    const missing = requirements.filter((r) => r.missing > 0);
    if (missing.length)
      throw new Error(
        "食材不足：" +
          missing
            .map((r) => r.name + "还缺 " + r.missing + " " + r.unit)
            .join("、") +
          "。",
      );
    const used = [];
    for (const line of requirements) {
      let remaining = line.required;
      for (const item of lots(state, line)) {
        if (remaining <= 0) break;
        const factor = conversion(item.unit, line.unit);
        const usedInLineUnit = Math.min(remaining, item.quantity * factor);
        // Keep the original batch and precision so undo can restore a partially used bag of kilograms.
        const taken = Math.min(
          item.quantity,
          Math.round((usedInLineUnit / factor) * 1e9) / 1e9,
        );
        used.push({ item: copy(item), quantity: taken });
        item.quantity = Math.max(
          0,
          Math.round((item.quantity - taken) * 1e9) / 1e9,
        );
        remaining = rounded(remaining - usedInLineUnit);
      }
    }
    state.items = state.items.filter((item) => item.quantity > 0);
    if (plan) plan.status = "cooked";
    const record = {
      token,
      id: token,
      recipeId: dish.id,
      title: dish.title,
      servings,
      day: day(),
      at: new Date().toISOString(),
      planId: planId || null,
      used,
    };
    state.cooks.push(record);
    return record;
  }
  function uncook(state, token) {
    const index = state.cooks.findIndex((record) => record.token === token);
    if (index < 0) throw new Error("这条做菜记录已经撤回或不存在。");
    const record = state.cooks[index];
    for (const { item: was, quantity } of record.used) {
      const existing = state.items.find((item) => item.id === was.id);
      if (
        existing &&
        sameName(existing.name, was.name) &&
        existing.unit === was.unit
      ) {
        existing.quantity =
          Math.round((existing.quantity + quantity) * 1e9) / 1e9;
      } else {
        state.items.push({ ...was, id: existing ? uid() : was.id, quantity });
      }
    }
    state.cooks.splice(index, 1);
    if (record.planId) {
      const meal = state.plan.find((p) => p.id === record.planId);
      if (meal && meal.recipeId === record.recipeId && meal.status === "cooked")
        meal.status = "planned";
    }
    return record;
  }
  function addToShop(state, name, quantity, unit) {
    const label = tidy(name),
      measure = tidy(unit);
    requireQty(quantity, "采购数量");
    if (!label || !measure) throw new Error("请填写食材名称和单位。");
    const existing = state.shop.find(
      (row) =>
        !row.checked &&
        sameName(row.name, label) &&
        conversion(measure, row.unit) > 0,
    );
    if (existing) {
      existing.quantity = rounded(
        existing.quantity + quantity * conversion(measure, existing.unit),
      );
      return existing;
    }
    const row = {
      id: uid(),
      name: label,
      quantity: rounded(quantity),
      unit: measure,
      checked: false,
    };
    state.shop.push(row);
    return row;
  }
  function receive(state, id) {
    const idx = state.shop.findIndex((row) => row.id === id);
    if (idx < 0) throw new Error("采购项已经入库或不存在。");
    const row = state.shop[idx];
    if (!row.checked) throw new Error("请先把这项标为已买，再放入库存。");
    requireQty(row.quantity, "入库数量");
    const known = state.items.find((item) => sameName(item.name, row.name));
    const sample = catalog.items.find((seed) => sameName(seed[0], row.name));
    const suggested = catalog.shop.find(s => sameName(s.name, row.name)) || catalog.purchaseDefaults?.[row.name];
    const dairy = ["印度奶酪", "帕玛森奶酪"].some((name) =>
      sameName(name, row.name),
    );
    const item = {
      id: uid(),
      name: row.name,
      quantity: row.quantity,
      unit: row.unit,
      place:
        known?.place || row.place || suggested?.place || (sample ? PLACES[sample[3]] : dairy ? "冷藏" : "常温"),
      category: known?.category || row.category || suggested?.category || sample?.[4] || (dairy ? "乳品" : "其他"),
      expires: "",
      missed: "",
    };
    // A new purchase is its own batch; it must not inherit an old expiration date.
    state.items.push(item);
    state.shop.splice(idx, 1);
    return item;
  }
  const api = {
    NEAR,
    recipes,
    findRecipe,
    upgrade,
    seed,
    day,
    risk,
    needs,
    cook,
    uncook,
    addToShop,
    receive,
  };
  (typeof window === "undefined" ? globalThis : window).KitchenModel = api;
})();
