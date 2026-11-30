/* 灶边, a local-first kitchen workbench, adapted from the Merran public preview. */
(() => {
  "use strict";
  const M = window.KitchenModel;
  const storageKey = "zaobian-kitchen-v1";
  const page = document.querySelector("main");
  const dialog = document.querySelector("#dialog");
  const content = document.querySelector("#dialog-content");
  const routes = [
    ["today", "今天", "Home01"],
    ["recipes", "食谱", "CookBook"],
    ["plan", "计划", "Calendar03"],
    ["shopping", "清单", "ShoppingBasket01"],
    ["pantry", "食材库存", "Fridge"],
  ];
  const places = ["冷藏", "冷冻", "常温"];
  const categories = [
    "蔬菜",
    "水果",
    "水产",
    "肉蛋",
    "乳品",
    "主食",
    "调味",
    "其他",
  ];
  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const icon = (name) =>
    '<svg class="ico icon" aria-hidden="true"><use href="#i-' +
    name +
    '"></use></svg>';
  const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2);
  const number = (value) =>
    new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 }).format(value);
  const dishById = M.findRecipe;
  const dateText = (iso, options = { month: "long", day: "numeric" }) =>
    new Intl.DateTimeFormat("zh-CN", options).format(
      new Date(iso + "T12:00:00"),
    );
  const currentDish = (id) => M.recipes.some(dish => dish.id === id);
  const photo = (id) => currentDish(id) ? "./images/" + encodeURIComponent(id) + ".webp" :
    "../02-zh/images/recipes/" + encodeURIComponent(id) + "-960.webp";
  const illustratedDishes = new Set(["mushroom-chicken", "garlic-spinach", "pork-vermicelli"]);
  const imageLabel = (id) => illustratedDishes.has(id) || !currentDish(id) ? "AI 成品示意图" : "成品实拍";
  const distinct = (items) =>
    new Set(
      items.map((item) => item.name.trim().normalize("NFKC").toLowerCase()),
    ).size;
  const option = (value, selected) =>
    "<option" +
    (value === selected ? " selected" : "") +
    ">" +
    escape(value) +
    "</option>";
  const button = (action, text, attrs = "", css = "secondary") =>
    '<button type="button" class="' +
    css +
    '" data-action="' +
    action +
    '" ' +
    attrs +
    ">" +
    text +
    "</button>";
  const qty = (item) => number(item.quantity) + " " + escape(item.unit);
  let state,
    memoryOnly = false,
    corrupt = false,
    returnTo = null;
  let term = "",
    zone = "全部",
    dishFilter = M.recipes.find(d => d.region && d.region === new URLSearchParams(location.search).get("cuisine"))?.region || "全部",
    dishTerm = "",
    weekOffset = 0,
    modal = null,
    busy = false,
    toastTimer;
  function readState() {
    let raw;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      memoryOnly = true;
      return state || M.seed();
    }
    if (!raw) return state || M.seed();
    try {
      const saved = JSON.parse(raw);
      if (
        ![1, 2].includes(saved.version) ||
        !["items", "shop", "plan", "cooks"].every((k) =>
          Array.isArray(saved[k]),
        )
      )
        throw new Error();
      return M.upgrade(saved);
    } catch {
      corrupt = true;
      return state || M.seed();
    }
  }
  state = readState();
  function save(next) {
    if (corrupt)
      throw new Error(
        "这份浏览器记录暂时无法读取。请从原浏览器备份数据后再编辑。",
      );
    if (!memoryOnly) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        throw new Error("浏览器无法保存更改，请检查可用空间或站点存储权限。");
      }
    }
    state = next;
  }
  if (!corrupt && !memoryOnly) {
    const initialize = () => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw === null) save(state);
        else if (JSON.parse(raw).version === 1) save(M.upgrade(JSON.parse(raw)));
      } catch {
        memoryOnly = true;
        const note = document.querySelector("#store-status");
        if (note) note.textContent = "本次会话暂存，关闭后不会保存";
      }
    };
    if (navigator.locks?.request) navigator.locks.request(storageKey, initialize);
    else initialize();
  }
  const status = document.querySelector("#store-status");
  if (memoryOnly) status.textContent = "本次会话暂存，关闭后不会保存";
  if (corrupt) status.textContent = "存储异常，仅供查看";
  function toast(message) {
    const el = document.querySelector("#toast");
    el.textContent = message;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), 3400);
  }
  function errorMsg(message) {
    if (!dialog.open) return toast(message);
    const box = dialog.querySelector(".error");
    if (box) {
      box.textContent = message;
      box.scrollIntoView({ block: "nearest" });
    }
  }
  async function transact(update, onSuccess) {
    if (busy) return;
    busy = true;
    try {
      const run = () => {
        const draft = JSON.parse(JSON.stringify(readState()));
        const result = update(draft);
        save(draft);
        return result;
      };
      const result = navigator.locks?.request
        ? await navigator.locks.request(storageKey, run)
        : run();
      render();
      onSuccess?.(result);
    } catch (e) {
      errorMsg(e.message || "这次更改未能保存。");
    } finally {
      busy = false;
    }
  }
  function active() {
    const hash = location.hash.slice(1);
    return routes.some((r) => r[0] === hash) ? hash : "today";
  }
  function nav() {
    for (const [selector, mobile] of [
      ["#nav", false],
      ["#mobile-nav", true],
    ]) {
      document.querySelector(selector).innerHTML = routes
        .map(([id, label, symbol]) => {
          const current = active() === id ? ' aria-current="page"' : "";
          const contents = mobile
            ? "<span>" + icon(symbol) + "</span>" + label
            : icon(symbol) + '<span class="lbl">' + label + "</span>";
          return (
            '<a class="' +
            (mobile ? "bottom-link" : "sb-item") +
            '" href="#' +
            id +
            '" aria-label="' +
            label +
            '"' +
            current +
            ">" +
            contents +
            "</a>"
          );
        })
        .join("");
    }
  }
  function mast(title, intro = "", action = "") {
    return (
      '<div class="mast"><div><div class="dateline">' +
      icon("Calendar03") +
      dateText(M.day(), {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
      }) +
      "</div><h1>" +
      title +
      "</h1>" +
      (intro ? '<p class="lead">' + intro + "</p>" : "") +
      "</div>" +
      action +
      "</div>"
    );
  }
  function urgent() {
    return state.items
      .filter((i) => M.risk(i))
      .sort(
        (a, b) =>
          M.risk(a).rank - M.risk(b).rank ||
          (a.expires || "9999").localeCompare(b.expires || "9999"),
      );
  }
  function availability(d, servings = d.servings) {
    return M.needs(state, d, servings).filter((m) => m.missing > 0);
  }
  function primaryDish() {
    const risks = new Set(
      urgent()
        .filter((i) => M.risk(i).rank !== 0)
        .map((i) => i.name),
    );
    const score = (d) => d.ingredients.filter((i) => risks.has(i.name)).length;
    return [...M.recipes].sort(
      (a, b) =>
        Number(!availability(b).length) - Number(!availability(a).length) ||
        score(b) - score(a),
    )[0];
  }
  function recipeAttrs(dish, meal) {
    return `data-id="${escape(dish.id)}"${meal ? ' data-plan="' + escape(meal.id) + '"' : ""}`;
  }

  function dishPreview(dish, showLabel = false) {
    return `<div class="ph${showLabel ? " wide" : ""}" data-dish="${escape(dish.id)}">
      <img src="${photo(dish.id)}" alt="${escape(dish.title)}">
      ${showLabel ? '<span class="ai">' + imageLabel(dish.id) + "</span>" : ""}
    </div>`;
  }

  function dashboardDayCard(day, index) {
    const meal = state.plan.find((m) => m.day === day && dishById(m.recipeId));
    const label = index === 0 ? "明天" : dateText(day, { weekday: "long" });
    if (!meal) {
      return `<button type="button" class="card3 dayc kitchen-card-action" data-action="plan-add" data-day="${day}">
        <span class="cap">${label}</span><span class="mf">还没安排</span><span class="t-sm fw5 pri">安排一道菜</span></button>`;
    }
    const dish = dishById(meal.recipeId);
    return `<button type="button" class="card3 dayc kitchen-card-action" data-action="recipe" ${recipeAttrs(dish, meal)}>
      <span class="cap">${label}</span><span class="fw6">${escape(dish.title)}</span>
      <span class="t-sm mf">${escape(dish.category)} · ${meal.servings} 人份</span></button>`;
  }

  function dashboardShelf() {
    const cooked = [...state.cooks].reverse();
    const recentIds = [...new Set(cooked.map((r) => r.recipeId))]
      .filter(currentDish)
      .slice(0, 3);
    const dishes = recentIds.length
      ? recentIds.map(dishById)
      : M.recipes.filter((d) => ["tomato-egg", "steamed-bass", "mushroom-chicken"].includes(d.id));
    return `<section class="grid restored-section"><div class="sh"><h2>${recentIds.length ? "再做一次" : "食谱推荐"}</h2>
      <a href="#recipes">全部食谱 ${icon("ArrowRight01")}</a></div>
      <div class="shelf">${dishes
        .map((d) => {
          const last = cooked.find((r) => r.recipeId === d.id);
          const detail = last
            ? "上次做于 " + dateText(last.day)
            : d.minutes + " 分钟 · " + d.servings + " 人份";
          return `<div><button type="button" class="kitchen-dish-choice" data-action="recipe" ${recipeAttrs(d)}>
          ${dishPreview(d)}<span class="shelf-label">${escape(d.title)}</span><span class="t-xs mf">${escape(detail)}</span>
        </button></div>`;
        })
        .join("")}</div></section>`;
  }

  function today() {
    const date = M.day();
    const dayPlan = state.plan.filter(
      (m) => m.day === date && dishById(m.recipeId),
    );
    const meal = dayPlan.find((m) => m.status === "planned");
    const dish = meal ? dishById(meal.recipeId) : primaryDish();
    const servings = meal?.servings ?? dish.servings;
    const needs = M.needs(state, dish, servings);
    const ready = needs.filter((x) => !x.missing);
    const missing = needs.filter((x) => x.missing);
    const attrs = recipeAttrs(dish, meal);
    const remaining = state.shop.filter((i) => !i.checked);
    const soon = urgent();
    const soonPick = soon.find((i) => M.risk(i).rank === 2) || soon[0];
    const monday = -((new Date().getDay() + 6) % 7);
    const week = state.plan.filter(
      (m) => m.day >= M.day(monday) && m.day <= M.day(monday + 6),
    );
    const cookingToday = state.cooks.filter((r) => r.day === date);
    const hour = new Date().getHours();
    const greeting =
      hour < 6
        ? "夜深了"
        : hour < 11
          ? "早上好"
          : hour < 14
            ? "中午好"
            : hour < 18
              ? "下午好"
              : "晚上好";
    const foodNames = ready
      .slice(0, 3)
      .map((i) => escape(i.name))
      .join("、");
    let remainder = `<a class="pri fw5" href="#plan">查看今天的菜单</a>`;
    if (cookingToday.length)
      remainder =
        "今日已做 · " + cookingToday.map((r) => escape(r.title)).join("、");
    else if (dayPlan.length > 1)
      remainder =
        "今天还有 · " +
        dayPlan
          .filter((m) => m !== meal)
          .map((m) => escape(dishById(m.recipeId).title))
          .join("、");
    return `<div class="grid restored-heading"><h1 class="today-greeting">${greeting}</h1><p class="mf">${dateText(date, { month: "long", day: "numeric", weekday: "long" })}</p></div>
      <article class="card3 next">
        ${dishPreview(dish, true)}
        <div class="next-body"><div class="grid restored-section"><p class="when">${meal ? "今天" : "今日推荐"} · ${escape(dish.category)}</p>
          <h3>${escape(dish.title)}</h3>
          <div class="wrap-row"><span class="fact">${servings} 人份</span><span class="fact">${dish.minutes} 分钟</span><span class="fact acc">${meal ? "已排入菜单" : missing.length ? "待补食材" : "食材齐了"}</span></div>
          <p class="t-sm mf">${foodNames ? "家里已有：" + foodNames + "。" : "可在做法中查看需要的食材。"}</p></div>
          <div class="wrap-row restored-actions">
            ${button(missing.length ? "recipe" : "today-cook", icon("CookingPot") + (missing.length ? "查看缺料" : "开始做菜"), attrs, "b b-pri b-xl")}
            ${button(missing.length ? "recipe" : "today-cooked", icon(missing.length ? "CookBook" : "Tick02") + (missing.length ? "看做法" : "标记已做"), attrs, "b b-out b-xl")}
            ${button("recipe", icon("MoreHorizontal"), attrs + ' aria-label="查看食材和做法" title="查看食材和做法"', "b b-out b-ic b-xl")}
          </div><p class="todayline">${remainder}</p></div></article>
      <div class="glance">
        <a href="#plan" class="card3 tile kitchen-card-action"><span class="cap">本周</span><span class="v">已安排 ${week.length} 餐</span><span class="d">其中 ${week.filter((m) => m.status === "cooked").length} 餐已做完</span></a>
        <a href="#shopping" class="card3 tile kitchen-card-action"><span class="cap">采购清单</span><span class="v">${remaining.length} 项待买</span><span class="d trunc">${
          remaining
            .slice(0, 3)
            .map((i) => escape(i.name))
            .join("、") || "暂时没有待买的食材"
        }</span></a>
        <button type="button" data-action="show-priority" class="card3 tile warn kitchen-card-action"><span class="cap">优先处理</span><span class="v">${soonPick ? escape(soonPick.name) : "暂无"}</span><span class="d">${soonPick ? escape(M.risk(soonPick).label) + (soon.length > 1 ? "，另有 " + (soon.length - 1) + " 批" : "") : "食材状态良好"}</span></button>
      </div>
      <section class="grid restored-section"><div class="sh"><h2>接下来几天</h2><a href="#plan">菜单 ${icon("ArrowRight01")}</a></div>
        <div class="days">${[1, 2, 3].map((n, i) => dashboardDayCard(M.day(n), i)).join("")}</div></section>
      ${dashboardShelf()}`;
  }

  function todayCook(trigger, alreadyMade = false) {
    const dish = dishById(trigger.dataset.id);
    const meal = state.plan.find((m) => m.id === trigger.dataset.plan);
    if (!dish) return;
    const servings = meal?.servings ?? dish.servings;
    if (
      (meal && meal.status === "cooked") ||
      availability(dish, servings).length
    )
      return recipeView(dish.id, servings, meal?.id);
    const current = {
      type: "cook",
      id: dish.id,
      servings,
      planId: meal?.id,
      step: 0,
      token: uid(),
    };
    if (!alreadyMade) return cookingView(current);
    modal = current;
    const lines = M.needs(state, dish, servings)
      .map(
        (i) =>
          `<div class="ingredient-row"><span>${escape(i.name)}</span><span>${number(i.required)} ${escape(i.unit)}</span></div>`,
      )
      .join("");
    showDialog(
      "确认这顿饭已做完",
      `<p>${escape(dish.title)} · ${servings} 人份，将扣除以下食材。</p>${lines}`,
      button("close", "取消") +
        button("finish-cook", "做完并扣库存", "", "primary"),
    );
  }

  function stockGroups(rows) {
    if (!rows.length) return '<p class="t-sm mf">没有符合条件的食材。</p>';
    const groups = new Map();
    rows.forEach((i) => {
      const category = ["蔬菜", "水果"].includes(i.category)
        ? "蔬果"
        : i.category;
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(i);
    });
    return [...groups]
      .map(
        ([category, items]) =>
          `<section class="card3 aisle"><h2>${escape(category)} <span>${items.length}</span></h2>
        <ul>${items
          .map((i) => {
            const risk = M.risk(i);
            const mark = risk
              ? `<span class="chip ${risk.rank === 0 ? "chip-past" : risk.rank === 1 ? "chip-acc" : "chip-soon"}">${escape(risk.label)}</span>`
              : i.expires
                ? `<span class="chip chip-sec">${dateText(i.expires)}到期</span>`
                : "";
            return `<li class="prow"><span class="nm fw5">${escape(i.name)}<span class="mf stock-amount"> · ${qty(i)}</span></span>
            <span class="tags"><span class="chip chip-sec">${escape(i.place)}</span>${mark}</span>
            <span class="acts">${button("edit-item", "编辑", 'data-id="' + escape(i.id) + '" aria-label="编辑' + escape(i.name) + '"', "b b-out b-sm")}</span>
          </li>`;
          })
          .join("")}</ul></section>`,
      )
      .join("");
  }
  const search = (id, label, value) =>
    '<label class="search">' +
    icon("Search01") +
    '<span class="sr">' +
    label +
    '</span><input id="' +
    id +
    '" type="search" placeholder="' +
    label +
    '" value="' +
    escape(value) +
    '"></label>';
  function chips(values, selected, action) {
    return (
      '<div class="filters">' +
      values
        .map((label) =>
          button(
            action,
            escape(label),
            'data-value="' +
              escape(label) +
              '" aria-pressed="' +
              (label === selected) +
              '"',
            "pill",
          ),
        )
        .join("") +
      "</div>"
    );
  }
  function filteredItems() {
    return state.items.filter(
      (i) =>
        (zone === "全部" ||
          i.place === zone ||
          (zone === "优先处理" && M.risk(i))) &&
        [i.name, i.category, i.place].some((x) =>
          x.toLowerCase().includes(term.trim().toLowerCase()),
        ),
    );
  }
  function pantry() {
    const priorities = state.items.filter((i) => M.risk(i));
    const expired = priorities.find((i) => M.risk(i).rank === 0);
    const dish = primaryDish();
    const locations = ["全部", ...places, "优先处理"];
    return `<div class="phdr"><div class="grid restored-heading"><h1>食材库存</h1>
      <p>家里有 ${distinct(state.items)} 种食材，${priorities.length} 批需要优先处理</p></div>
      <div class="wrap-row restored-actions">
        ${button("add-item", icon("Add01") + "记食材", "", "b b-out")}
        <details class="location-filters"><summary class="b b-out b-ic" aria-label="筛选存放处" title="筛选存放处">${icon("MoreHorizontal")}</summary>
          <div class="location-filter-menu">${locations.map((value) => button("zone", value, 'data-value="' + value + '" aria-pressed="' + (value === zone) + '"', "b " + (value === zone ? "b-pri" : "b-ghost"))).join("")}</div></details>
      </div></div>
      <label class="input restored-query">${icon("Search01")}<span class="sr">查找食材、分类或存放处</span>
        <input type="search" id="item-query" placeholder="查找食材，例如“菠菜”或“大米”" value="${escape(term)}"></label>
      <section class="soon"><div class="wrap-row restored-soon-head"><div><h2>优先处理</h2><p class="t-sm mf">${priorities.length ? "这 " + priorities.length + " 批食材需要先看一眼。" : "暂时没有需要优先处理的食材。"}</p></div>
        <div class="wrap-row restored-actions">${expired ? button("edit-item", "处理过期食材", 'data-id="' + escape(expired.id) + '"', "b b-out") : ""}
          ${button("recipe", icon("CookBook") + "看看能做什么", recipeAttrs(dish), "b b-pri")}
        </div></div>
        ${
          priorities.length
            ? '<div class="soon-cards">' +
              priorities
                .map((i) => {
                  const risk = M.risk(i);
                  return `<button class="soon-card kitchen-card-action" type="button" data-action="edit-item" data-id="${escape(i.id)}" title="${escape(risk.detail)}">
            <span class="w ${risk.rank === 0 ? "past" : risk.rank === 2 ? "urgent" : ""}">${escape(risk.label)}</span><b>${escape(i.name)}</b>
            <span>${risk.rank === 1 ? escape(i.missed) : qty(i) + " · " + escape(i.place)}</span></button>`;
                })
                .join("") +
              "</div>"
            : ""
        }</section>
      ${zone === "全部" ? "" : '<div class="wrap-row"><span class="chip chip-acc">筛选：' + escape(zone) + "</span>" + button("zone", "清除筛选", 'data-value="全部"', "b b-link") + "</div>"}
      <div class="stock-groups" id="stock-result">${stockGroups(filteredItems())}</div>`;
  }
  function filteredDishes() {
    const query = dishTerm.trim();
    return M.recipes.filter(
      (d) =>
        recipeMatches(d, dishFilter) &&
        [d.title, d.region || "", ...d.ingredients.map((i) => i.name)].some((s) =>
          s.includes(query),
        ),
    );
  }

  function cards() {
    const dishes = filteredDishes();
    if (!dishes.length)
      return '<p class="card3 buy-empty">没有找到对应食谱，可按菜名或食材再搜一次。</p>';
    return (
      '<div class="rgrid">' +
      dishes
        .map((d) => {
          const missing = availability(d).length;
          const badge = missing ? `缺 ${missing} 种食材` : "食材齐了";
          return `<button type="button" class="card2 rcard recipe-card" data-action="recipe" data-id="${escape(d.id)}" aria-label="${escape(d.title)}">
        <span class="ph"><img src="${photo(d.id)}" width="960" height="720" alt="" loading="lazy"></span>
        <span class="rcard-b"><span role="heading" aria-level="3" class="work-card-name">${escape(d.title)}</span>
          <span class="rmeta"><span>${icon("Clock01")}${d.minutes} 分钟</span><span>${d.servings} 人份</span></span>
          <span class="bdgs"><span class="bdg ${missing ? "bdg-sec" : "bdg-acc"}">${badge}</span><span class="bdg bdg-sec">${escape(d.category)}</span></span>
        </span></button>`;
        })
        .join("") +
      "</div>"
    );
  }

  function recipes() {
    const filters = [
      "全部",
      "现有食材能做",
      ...new Set(M.recipes.map((d) => d.region).filter(Boolean)),
      ...new Set(M.recipes.map((d) => d.category)),
      "30 分钟以内",
    ];
    const tags = filters
      .map((label) => {
        const count = M.recipes.filter((d) => recipeMatches(d, label)).length;
        const selected = dishFilter === label;
        return button(
          "dish-filter",
          `${escape(label)} <span>${count}</span>`,
          `data-value="${escape(label)}" aria-label="${escape(label)}" aria-pressed="${selected}"`,
          "b b-sm " + (selected ? "b-pri" : "b-out"),
        );
      })
      .join("");
    const historyButton = button(
      "history",
      icon("Clock01") + "烹饪记录",
      "",
      "b b-out",
    );
    return (
      workHeader("食谱", `共 ${M.recipes.length} 道食谱`, historyButton) +
      `<div class="fbar work-fbar"><div class="wrap-row work-tools"><label class="input">${icon("Search01")}
          <input id="dish-query" aria-label="搜索菜名、食材或菜系" type="search" value="${escape(dishTerm)}" placeholder="搜索菜名、食材或菜系"></label></div>
        <div class="qtags" aria-label="筛选食谱">${tags}</div></div><div id="dish-result">${cards()}</div>`
    );
  }

  function weekStart() {
    const weekday = (new Date().getDay() + 6) % 7;
    return -weekday + weekOffset * 7;
  }

  function planMeal(meal) {
    const d = dishById(meal.recipeId);
    if (!d) return "";
    const done = meal.status === "cooked";
    const remove = done
      ? ""
      : button(
          "remove-plan",
          icon("Cancel01"),
          `data-id="${escape(meal.id)}" aria-label="移除${escape(d.title)}"`,
          "b b-ghost b-ic b-sm",
        );
    return `<div class="meal"><div class="meal-h"><span class="cap">${escape(d.category)}</span></div>
      <div class="entry"><button class="plan-dish" type="button" data-action="recipe" data-id="${escape(d.id)}" data-plan="${escape(meal.id)}" aria-label="${escape(d.title)}">
        <span class="ph"><img src="${photo(d.id)}" width="96" height="96" alt=""></span>
        <span class="txt"><span class="meal-name">${escape(d.title)}</span><span class="sub">${done ? "已做 · " : ""}${meal.servings} 人份 · ${d.minutes} 分钟</span></span></button>${remove}</div></div>`;
  }

  function planDay(day) {
    const meals = state.plan.filter((m) => m.day === day);
    const isToday = day === M.day();
    const add = button(
      "plan-add",
      icon("Add01") + "安排一道菜",
      `data-day="${day}"`,
      "addmeal",
    );
    return `<section class="card3 day week-row${isToday ? " today" : ""}"><div class="day-h">
      <h2>${dateText(day, { weekday: "long" })}</h2><span class="t-sm mf">${dateText(day)}</span>
      ${isToday ? '<span class="bdg bdg-pri">今天</span>' : ""}</div><div class="meals">${meals.map(planMeal).join("")}
      <div class="meal"><div class="meal-h"><span class="cap">添加餐食</span></div>${add}</div></div></section>`;
  }

  function plan() {
    const offset = weekStart();
    const days = Array.from({ length: 7 }, (_, i) => M.day(offset + i));
    const entries = state.plan.filter((m) => days.includes(m.day));
    const past = days.filter((day) => day < M.day());
    const archive = past.length > 0 && past.length < 7;
    const range = dateText(days[0]) + " 至 " + dateText(days[6]);
    const move =
      button(
        "week-prev",
        icon("ArrowLeft01"),
        'aria-label="上一周"',
        "b b-out b-ic",
      ) +
      '<span class="fw6 week-range">' +
      range +
      "</span>" +
      button(
        "week-next",
        icon("ArrowRight01"),
        'aria-label="下一周"',
        "b b-out b-ic",
      );
    const summary = `<div class="wsum"><span>已安排 <b>${entries.length}</b> 道菜</span><span>已做 <b>${entries.filter((m) => m.status === "cooked").length}</b> 道</span></div>`;
    const earlier = archive
      ? `<details class="day-archive"><summary class="folded"><span class="trunc">本周已过去的 ${past.length} 天</span><span class="t-sm fw6 pri">查看</span></summary>${past.map(planDay).join("")}</details>`
      : "";
    return (
      workHeader(
        "一周菜单",
        weekOffset === 0 ? "本周，" + range : range,
        button("week-now", "返回本周", "", "b b-out") +
          button(
            "plan-add",
            icon("Add01") + "安排一道菜",
            `data-day="${days.includes(M.day()) ? M.day() : days[0]}"`,
            "b b-pri",
          ),
      ) +
      '<div class="weekrow work-week"><div class="row">' +
      move +
      "</div>" +
      summary +
      "</div>" +
      earlier +
      (archive ? days.filter((day) => day >= M.day()) : days)
        .map(planDay)
        .join("")
    );
  }

  function shoppingRows(items, title) {
    if (!items.length) return "";
    const rows = items
      .map((i) => {
        const receive = i.checked
          ? button(
              "receive",
              "放入库存",
              `data-id="${escape(i.id)}"`,
              "b b-out b-sm",
            )
          : "";
        const remove = button(
          "remove-shop",
          icon("Cancel01"),
          `data-id="${escape(i.id)}" aria-label="移除采购项${escape(i.name)}"`,
          "b b-ghost b-sm b-ic",
        );
        return `<li class="item simple-row work-shopping-item${i.checked ? " done" : ""}">
        <label class="cb lg shop-check">${icon("Tick02")}<input type="checkbox" data-check="${escape(i.id)}" aria-label="已买${escape(i.name)}" ${i.checked ? "checked" : ""}></label>
        <span class="nm">${escape(i.name)}<span> · ${qty(i)}</span></span><span class="work-shopping-actions">${receive}${remove}</span></li>`;
      })
      .join("");
    return `<section class="card3 aisle"><h2>${title} <span>${items.length}</span></h2><ul>${rows}</ul></section>`;
  }

  function shopping() {
    const bought = state.shop.filter((i) => i.checked);
    const pending = state.shop.filter((i) => !i.checked);
    const percent = state.shop.length
      ? Math.round((bought.length / state.shop.length) * 100)
      : 0;
    const recipesLink =
      '<a class="b b-pri" href="#recipes">' +
      icon("CookBook") +
      "从食谱备料</a>";
    const summary = `<div class="stores"><div class="card3 store picked"><div class="row"><h3>我的采购清单</h3></div>
      <p class="t-sm mf">待买 ${pending.length} 项 · 已买 ${bought.length} 项</p>
      <div class="progress" aria-hidden="true"><i style="width:${percent}%"></i></div></div></div>`;
    return (
      workHeader("采购清单", `还有 ${pending.length} 项待买`, recipesLink) +
      summary +
      button(
        "add-shop",
        icon("Add01") + "添加要买的食材",
        "",
        "input work-shopping-add",
      ) +
      (state.shop.length
        ? shoppingRows(pending, "待采购") + shoppingRows(bought, "已买，待入库")
        : '<p class="card3 buy-empty">采购清单是空的。可以手动记一项，也可以从食谱补齐缺料。</p>')
    );
  }
  function workHeader(title, summary, tools = "") {
    return `<div class="phdr"><div class="grid work-phdr-copy"><h1>${title}</h1><p>${summary}</p></div>
      <div class="wrap-row work-tools">${tools}</div></div>`;
  }

  function recipeMatches(d, filter) {
    if (filter === "现有食材能做") return availability(d).length === 0;
    if (filter === "30 分钟以内") return d.minutes <= 30;
    return filter === "全部" || d.category === filter || d.region === filter;
  }

  const screens = { today, pantry, recipes, plan, shopping };

  function selectorFor(el) {
    if (!el || !("dataset" in el)) return "";
    if (el.id) return "#" + CSS.escape(el.id);
    if (el.dataset.action || el.dataset.check)
      return ["action", "id", "value", "day", "check"]
        .filter((k) => el.dataset[k] !== undefined)
        .map((k) => "[data-" + k + '="' + CSS.escape(el.dataset[k]) + '"]')
        .join("");
    return "";
  }
  function render() {
    const focused = document.activeElement;
    const selector = page.contains(focused) ? selectorFor(focused) : "";
    nav();
    const screen = page.querySelector(".scr");
    screen.dataset.screen = active();
    document.querySelector('.topbar [data-action="add-item"]').hidden =
      active() === "pantry";
    screen.innerHTML = screens[active()]();
    document.title = routes.find((r) => r[0] === active())[1] + " · 灶边";
    if (selector) page.querySelector(selector)?.focus({ preventScroll: true });
  }
  function showDialog(title, body, actions = "") {
    const wasOpen = dialog.open;
    const focusedId = wasOpen ? document.activeElement?.id : "";
    if (!wasOpen) returnTo = selectorFor(document.activeElement);
    content.innerHTML =
      '<div class="dialog-pad"><div class="dialog-head"><h2 id="dialog-title" tabindex="-1">' +
      escape(title) +
      "</h2>" +
      button("close", icon("Cancel01"), 'aria-label="关闭"', "icon-button") +
      '</div><div class="dialog-body">' +
      body +
      '</div><p class="error" role="alert"></p>' +
      (actions ? '<div class="dialog-actions">' + actions + "</div>" : "") +
      "</div>";
    if (!wasOpen) dialog.showModal();
    dialog.scrollTop = 0;
    const preferred =
      modal?.type === "cook"
        ? '[data-action="cook-next"],[data-action="finish-cook"]'
        : modal?.type === "item" || modal?.type === "shop"
          ? 'input[name="name"]'
          : focusedId === "recipe-servings"
            ? "#recipe-servings"
            : "#dialog-title";
    dialog.querySelector(preferred)?.focus({ preventScroll: true });
  }
  function close() {
    if (dialog.open) dialog.close();
    modal = null;
  }
  function itemForm(id) {
    const existing = state.items.find((i) => i.id === id);
    if (id && !existing) return errorMsg("这批食材已移出。");
    const i = existing || {
      name: "",
      quantity: "",
      unit: "克",
      place: "冷藏",
      category: "其他",
      expires: "",
      missed: "",
    };
    modal = {
      type: "item",
      id,
      before: existing ? JSON.stringify(existing) : null,
    };
    const fields =
      '<form id="item-form" class="form-grid"><label class="full">食材名称<input name="name" required maxlength="45" value="' +
      escape(i.name) +
      '" placeholder="例如：菠菜"></label><label>数量<input name="quantity" type="number" min=".001" max="9999999" step=".001" required value="' +
      escape(i.quantity) +
      '"></label><label>单位<input name="unit" list="units" maxlength="8" required value="' +
      escape(i.unit) +
      '"><datalist id="units">' +
      ["克", "千克", "毫升", "升", "个", "盒", "根", "袋", "把"]
        .map((u) => option(u, ""))
        .join("") +
      '</datalist></label><label>存放处<select name="place">' +
      places.map((v) => option(v, i.place)).join("") +
      '</select></label><label>分类<select name="category">' +
      [...new Set([...categories, i.category])]
        .map((v) => option(v, i.category))
        .join("") +
      '</select></label><label class="full">到期日期（可留空）<input type="date" name="expires" value="' +
      escape(i.expires) +
      '"></label><label class="full">未用上的餐食（可留空）<input name="missed" maxlength="100" value="' +
      escape(i.missed) +
      '" placeholder="例如：周五的晚餐取消了"></label></form>';
    showDialog(
      id ? "编辑食材" : "记一批食材",
      fields,
      (id ? button("confirm-delete-item", "移出这批食材", "", "danger") : "") +
        '<button type="submit" form="item-form" class="primary">保存食材</button>',
    );
  }
  function stockFormSubmit(form) {
    const data = new FormData(form),
      values = Object.fromEntries(data.entries());
    const i = {
      ...values,
      name: values.name.trim(),
      quantity: Number(values.quantity),
      unit: values.unit.trim(),
      missed: values.missed.trim(),
    };
    if (!i.name || !i.unit || !Number.isFinite(i.quantity) || i.quantity <= 0)
      return errorMsg("请填写食材名称、有效数量和单位。");
    const { id, before } = modal;
    transact(
      (s) => {
        if (id) {
          const old = s.items.find((v) => v.id === id);
          if (!old) throw new Error("这批食材已移出。");
          if (JSON.stringify(old) !== before)
            throw new Error("这批食材的余量或信息已更新。请关闭后重新编辑。");
          Object.assign(old, i);
        } else {
          s.items.push({ ...i, id: uid() });
        }
      },
      () => {
        close();
        toast("食材已保存");
      },
    );
  }
  function shopForm() {
    modal = { type: "shop" };
    showDialog(
      "记一项采购",
      '<form class="form-grid" id="shop-form"><label class="full">食材名称<input name="name" maxlength="45" required></label><label>数量<input name="quantity" type="number" min=".001" max="9999999" step=".001" required value="1"></label><label>单位<input name="unit" maxlength="8" required value="个"></label></form>',
      '<button form="shop-form" class="primary">加入采购清单</button>',
    );
  }
  function planForm(day, id, servings) {
    const dish = dishById(id) || M.recipes[0];
    modal = { type: "plan" };
    showDialog(
      "安排一道菜",
      '<form class="form-grid" id="plan-form"><label class="full">菜谱<select name="dish">' +
        (currentDish(dish.id) ? M.recipes : [dish, ...M.recipes])
          .map(
            (r) =>
              '<option value="' +
              r.id +
              '" ' +
              (r.id === dish.id ? "selected" : "") +
              ">" +
              escape(r.title) +
              "</option>",
          )
          .join("") +
        '</select></label><label>哪天做<input required type="date" name="day" value="' +
        escape(day || M.day()) +
        '"></label><label>几人份<input required type="number" step="1" min="1" max="12" name="servings" value="' +
        (servings || dish.servings) +
        '"></label></form>',
      '<button form="plan-form" class="primary">加入菜单</button>',
    );
  }
  function recipeView(id, servings, planId) {
    const d = dishById(id);
    if (!d) return;
    const m = state.plan.find((m) => m.id === planId);
    servings = servings || m?.servings || d.servings;
    const needs = M.needs(state, d, servings);
    const lack = needs.filter((i) => i.missing > 0);
    modal = { type: "recipe", id, servings, planId };
    const select =
      '<label class="inline-controls">用餐人数<select class="box" style="width:auto" id="recipe-servings" ' +
      (m ? "disabled" : "") +
      ">" +
      Array.from(
        { length: 12 },
        (_, i) =>
          '<option value="' +
          (i + 1) +
          '"' +
          (servings === i + 1 ? " selected" : "") +
          ">" +
          (i + 1) +
          " 人份</option>",
      ).join("") +
      '</select><span class="sub">约 ' +
      d.minutes +
      " 分钟</span></label>";
    const ingredients = needs
      .map(
        (i) =>
          '<div class="ingredient-row"><span>' +
          escape(i.name) +
          "</span><span>" +
          number(i.required) +
          " " +
          escape(i.unit) +
          (i.missing
            ? " <small>缺 " +
              number(i.missing) +
              " " +
              escape(i.unit) +
              "</small>"
            : "") +
          "</span></div>",
      )
      .join("");
    showDialog(
      d.title,
      '<img class="detail-photo" src="' +
        photo(id) +
        '" alt="' +
        escape(d.title) +
        '成品">' +
        (currentDish(id) ? '<p class="photo-credit"><a href="./food-sources.html#' + (illustratedDishes.has(id) ? 'illustrations' : encodeURIComponent(id)) + '" target="_blank" rel="noopener">' + imageLabel(id) + ' · 图片来源</a></p>' : "") +
        select +
        (d.taste ? '<p class="sub">' + [d.region, d.taste].filter(Boolean).map(escape).join(" · ") + '</p>' : "") +
        (d.sourceUrl ? '<p class="sub"><a href="' + escape(d.sourceUrl) + '" target="_blank" rel="noopener noreferrer">参考做法 · ' + escape(d.sourceLabel || "原作者") + '</a></p>' : "") +
        "<p><b>食材用量</b></p>" +
        ingredients +
        '<details class="recipe-method"><summary>查看做法（' + d.steps.length + ' 步）</summary><ol>' +
        d.steps.map(step => '<li>' + escape(step) + '</li>').join('') + '</ol></details>' +
        '<p class="sub">' +
        (lack.length ? "库存不足，补齐后即可开做。" : "现有库存够做这道菜。") +
        "</p>",
      (planId ? "" : button("recipe-plan", "安排到菜单")) +
        (m?.status === "cooked"
          ? '<span class="state-tag">这顿饭已做完</span>'
          : lack.length
            ? button("add-missing", "把缺料加入采购清单", "", "primary")
            : button("start-cook", "开始做菜", "", "primary")),
    );
  }
  function cookingView(current) {
    modal = current;
    const d = dishById(current.id),
      last = current.step === d.steps.length - 1;
    const track =
      '<div class="step-track" aria-hidden="true">' +
      d.steps
        .map(
          (_, i) =>
            '<i class="' + (i <= current.step ? "filled" : "") + '"></i>',
        )
        .join("") +
      "</div>";
    showDialog(
      d.title,
      '<p class="sub">第 ' +
        (current.step + 1) +
        " 步，共 " +
        d.steps.length +
        " 步 · " +
        current.servings +
        " 人份</p>" +
        track +
        '<p class="step-text">' +
        escape(d.steps[current.step]) +
        "</p>" +
        (last
          ? '<p class="sub">点下方按钮后，按这次的份量从库存扣减。</p>'
          : ""),
      (current.step
        ? button("cook-prev", "上一步")
        : button("cook-back", "查看用量")) +
        button(
          last ? "finish-cook" : "cook-next",
          last ? "做完并扣库存" : "下一步",
          "",
          "primary",
        ),
    );
  }
  function showHistory() {
    modal = { type: "history" };
    const list = [...state.cooks]
      .reverse()
      .map(
        (r) =>
          '<div class="simple-row"><span>' +
          escape(r.title) +
          "<br><small>" +
          dateText(r.day) +
          " · " +
          r.servings +
          " 人份</small></span>" +
          button(
            "undo-cook",
            "撤回扣减",
            'data-id="' + escape(r.token) + '"',
            "as-link",
          ) +
          "</div>",
      )
      .join("");
    showDialog(
      "烹饪记录",
      list ||
        '<p class="empty">还没有已完成的菜。做完后的实际用量会记在这里。</p>',
    );
  }
  function about() {
    modal = { type: "about" };
    showDialog(
      "关于灶边",
      '<p>灶边是基于 Merran 公开交互样例制作的中文个人厨房工作台。首次打开会放入一组示例库存，你可以按自己的冰箱修改。数据保存在当前浏览器。</p><p>界面、标识、库存操作与中文配方经过改编。中式家常菜的做法已按两人份整理，菜图的作者、授权和生成说明可在来源页查看。</p><p class="sub">Merran © 2026 Kyle Johnson。代码采用 AGPL-3.0-or-later，公共文档采用 CC BY 4.0。</p><div class="about-links"><a href="./food-sources.html">中式菜谱与图片来源</a><a href="./guide/index.html#pantry">打开完整功能导览（示例数据）</a><a href="../02-zh/index.html#pantry">查看原样中文版</a><a href="../01-original/index.html#pantry">对照英文原版</a><a href="../source.zip" download>下载本版本完整源码</a><a href="https://github.com/merran-app/merran" target="_blank" rel="noopener">Merran 上游仓库</a></div>',
    );
  }
  function addMissing() {
    const current = modal,
      d = dishById(current.id);
    transact(
      (s) => {
        const missing = M.needs(s, d, current.servings).filter(
          (i) => i.missing > 0,
        );
        let added = 0;
        for (const row of missing) {
          const wanted = {
            items: s.shop.map((x) => ({ ...x, expires: "" })),
            plan: [],
            shop: [],
            cooks: [],
          };
          const single = {
            ...d,
            servings: 1,
            ingredients: [
              { name: row.name, unit: row.unit, quantity: row.missing },
            ],
          };
          const remainder = M.needs(wanted, single, 1)[0].missing;
          if (remainder) {
            M.addToShop(s, row.name, remainder, row.unit);
            added++;
          }
        }
        return added;
      },
      (added) => {
        close();
        location.hash = "shopping";
        toast(added ? "缺料已加入采购清单" : "缺料已经在采购清单里");
      },
    );
  }
  function findRow(rows, id) {
    const r = rows.find((i) => i.id === id);
    if (!r) throw new Error("记录已变动，请重新打开。");
    return r;
  }
  const actions = {
    "today-cook": (b) => todayCook(b),
    "today-cooked": (b) => todayCook(b, true),
    "add-item": () => itemForm(),
    "edit-item": (b) => itemForm(b.dataset.id),
    close: close,
    about: about,
    "show-priority": () => {
      zone = "优先处理";
      term = "";
      location.hash = "pantry";
      if (active() === "pantry") render();
    },
    zone: (b) => {
      zone = b.dataset.value;
      render();
      page
        .querySelector(".location-filters summary")
        ?.focus({ preventScroll: true });
    },
    "dish-filter": (b) => {
      dishFilter = b.dataset.value;
      render();
    },
    recipe: (b) => recipeView(b.dataset.id, undefined, b.dataset.plan),
    "add-shop": shopForm,
    "confirm-delete-item": () => {
      const id = modal.id;
      const i = state.items.find((i) => i.id === id);
      if (!i) return;
      modal = { type: "delete", id };
      showDialog(
        "移出这批食材",
        "<p>从库存中移出" + escape(i.name) + "（" + qty(i) + "）？</p>",
        button("back-item", "返回编辑") +
          button("delete-item", "确认移出", "", "primary"),
      );
    },
    "back-item": () => itemForm(modal.id),
    "delete-item": () => {
      const id = modal.id;
      transact(
        (s) => {
          findRow(s.items, id);
          s.items = s.items.filter((i) => i.id !== id);
        },
        () => {
          close();
          toast("已移出这批食材");
        },
      );
    },
    "plan-add": (b) => planForm(b.dataset.day),
    "recipe-plan": () => planForm(M.day(), modal.id, modal.servings),
    "remove-plan": (b) =>
      transact(
        (s) => {
          const m = findRow(s.plan, b.dataset.id);
          if (m.status === "cooked") throw new Error("这顿饭已经做完。");
          s.plan = s.plan.filter((x) => x.id !== m.id);
        },
        () => toast("已从菜单移除"),
      ),
    "week-prev": () => {
      weekOffset--;
      render();
    },
    "week-next": () => {
      weekOffset++;
      render();
    },
    "week-now": () => {
      weekOffset = 0;
      render();
    },
    "remove-shop": (b) =>
      transact(
        (s) => {
          findRow(s.shop, b.dataset.id);
          s.shop = s.shop.filter((i) => i.id !== b.dataset.id);
        },
        () => toast("已移出采购清单"),
      ),
    receive: (b) =>
      transact(
        (s) => M.receive(s, b.dataset.id),
        (i) => toast(i.name + "已入库，存放在" + i.place),
      ),
    "add-missing": addMissing,
    "start-cook": () =>
      cookingView({ ...modal, type: "cook", step: 0, token: uid() }),
    "cook-next": () => cookingView({ ...modal, step: modal.step + 1 }),
    "cook-prev": () => cookingView({ ...modal, step: modal.step - 1 }),
    "cook-back": () => recipeView(modal.id, modal.servings, modal.planId),
    "finish-cook": () => {
      const c = modal;
      transact(
        (s) => M.cook(s, dishById(c.id), c.servings, c.token, c.planId),
        (r) => {
          modal = { type: "receipt" };
          showDialog(
            "这顿饭做好了",
            "<p>" +
              escape(r.title) +
              " · " +
              r.servings +
              " 人份。以下用量已从库存扣减。</p>" +
              M.needs(state, dishById(c.id), c.servings)
                .map(
                  (i) =>
                    '<div class="ingredient-row"><span>' +
                    escape(i.name) +
                    "</span><span>" +
                    number(i.required) +
                    " " +
                    escape(i.unit) +
                    "</span></div>",
                )
                .join(""),
            button("history", "查看烹饪记录") +
              button("close", "完成", "", "primary"),
          );
        },
      );
    },
    history: showHistory,
    "undo-cook": (b) =>
      transact(
        (s) => M.uncook(s, b.dataset.id),
        () => {
          showHistory();
          toast("这次用掉的食材已还原");
        },
      ),
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest(".skip-kitchen")) {
      e.preventDefault();
      page.focus();
      return;
    }
    const btn = e.target.closest("[data-action]");
    if (btn && actions[btn.dataset.action]) actions[btn.dataset.action](btn);
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "recipe-servings" && modal?.type === "recipe")
      recipeView(modal.id, Number(e.target.value), modal.planId);
    if (e.target.matches("[data-check]")) {
      const id = e.target.dataset.check,
        checked = e.target.checked;
      transact((s) => {
        findRow(s.shop, id).checked = checked;
      });
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "item-query") {
      term = e.target.value;
      document.querySelector("#stock-result").innerHTML =
        stockGroups(filteredItems());
    }
    if (e.target.id === "dish-query") {
      dishTerm = e.target.value;
      document.querySelector("#dish-result").innerHTML = cards();
    }
  });
  document.addEventListener("submit", (e) => {
    if (!["item-form", "shop-form", "plan-form"].includes(e.target.id)) return;
    e.preventDefault();
    if (!e.target.reportValidity()) return;
    if (e.target.id === "item-form") return stockFormSubmit(e.target);
    const d = new FormData(e.target);
    if (e.target.id === "shop-form")
      return transact(
        (s) =>
          M.addToShop(
            s,
            d.get("name"),
            Number(d.get("quantity")),
            d.get("unit"),
          ),
        () => {
          close();
          toast("已加入采购清单");
        },
      );
    const date = d.get("day"),
      count = Number(d.get("servings")),
      id = d.get("dish");
    transact(
      (s) => {
        if (
          !dishById(id) ||
          !(count >= 1 && count <= 12 && Number.isInteger(count)) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date)
        )
          throw new Error("请检查菜谱、日期和人数。");
        s.plan.push({
          id: uid(),
          day: date,
          recipeId: id,
          servings: count,
          status: "planned",
        });
      },
      () => {
        close();
        const start = Date.parse(
          M.day(weekStart() - weekOffset * 7) + "T12:00:00Z",
        );
        weekOffset = Math.floor(
          (Date.parse(date + "T12:00:00Z") - start) / (7 * 86400000),
        );
        location.hash = "plan";
        render();
        toast("已加入" + dateText(date) + "的菜单");
      },
    );
  });
  window.addEventListener("hashchange", () => {
    returnTo = null;
    close();
    render();
    page.focus({ preventScroll: true });
    page.scrollTop = 0;
  });
  window.addEventListener("storage", (e) => {
    if (e.key === storageKey) {
      state = readState();
      render();
      if (dialog.open && modal?.type === "recipe")
        recipeView(modal.id, modal.servings, modal.planId);
    }
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    modal = null;
    if (document.activeElement === document.body)
      ((returnTo && document.querySelector(returnTo)) || page).focus({
        preventScroll: true,
      });
    returnTo = null;
  });
  document.querySelector(".mobile-store-status").textContent =
    status.textContent;
  const shell = document.querySelector("#app");
  const collapse = document.querySelector("#toggle-sidebar");
  collapse.addEventListener("click", () => {
    const collapsed = shell.classList.toggle("sidebar-collapsed");
    collapse.setAttribute("aria-expanded", String(!collapsed));
    collapse.setAttribute("aria-label", collapsed ? "展开侧栏" : "收起侧栏");
  });
  document.addEventListener("click", (event) => {
    document.querySelectorAll(".demo-account[open]").forEach((account) => {
      if (!account.contains(event.target) || event.target.closest("a,button"))
        account.open = false;
    });
  });
  if (location.hash === "#main")
    history.replaceState(null, "", location.pathname + location.search);
  render();
})();
