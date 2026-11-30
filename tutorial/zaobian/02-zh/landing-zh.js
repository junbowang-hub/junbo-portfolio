/* Merran · 简体中文展示版；基于上游 d4724f1，按 AGPL-3.0-or-later 分发。 */
;(()=>{
// Generated sample photography, using Merran's default marble photo prompt.
const dishes = new Set([
  "chicken",
  "saag",
  "krapow",
  "rigatoni",
  "salmon",
  "tacos",
  "orzo",
  "pancakes",
  "birria",
  "stew",
  "chickpea",
  "fish-tacos",
  "tinga",
  "scampi",
  "soup",
  "oats",
])

function recipePhoto(dish, base) {
  if (!dishes.has(dish)) throw new Error(`Unknown recipe photo: ${dish}`)
  const src = `${base}images/recipes/${dish}`
  // Recipe names are adjacent; decorative images avoid repeating those labels.
  return `<img src="${src}-320.webp" srcset="${src}-320.webp 320w, ${src}-960.webp 960w" sizes="(max-width: 600px) 80vw, 400px" width="960" height="720" alt="" loading="lazy" decoding="async">`
}


function paintDishes(root = document) {
  root.querySelectorAll("[data-dish]").forEach((el) => {
    if (!el.querySelector("img"))
      el.insertAdjacentHTML(
        "afterbegin",
        recipePhoto(el.dataset.dish, "./")
      )
  })
}

// Amounts the way the app shows them: US fractions, or grams for baking.
const FRACS = [
  [0, ""],
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
  [1, ""],
]
function frac(n) {
  let whole = Math.floor(n),
    rest = n - whole,
    best = FRACS[0]
  for (const f of FRACS)
    if (Math.abs(rest - f[0]) < Math.abs(rest - best[0])) best = f
  if (best[0] === 1) {
    whole += 1
    best = FRACS[0]
  }
  if (!whole && !best[1]) return "⅛"
  return whole ? (best[1] ? `${whole} ${best[1]}` : `${whole}`) : best[1]
}
function amount(line, scale, grams) {
  const q = line.q * scale
  if (grams && line.g) return `${Math.round(q * line.g)} 克`
  const unit = line.u ? (q > 1 && line.us ? ` ${line.us}` : ` ${line.u}`) : ""
  return `${frac(q)}${unit}`
}

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const ic = (n, cls = "") =>
  `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${n}"></use></svg>`
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
const store = {
  get(k) {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v)
    } catch {}
  },
}

function icons(root = document) {
  $$("i[data-i]", root).forEach((el) => {
    const t = document.createElement("template")
    t.innerHTML = ic(el.dataset.i, el.className)
    el.replaceWith(t.content)
  })
  $$("[data-stars]", root).forEach((el) => {
    const n = +el.dataset.stars
    el.innerHTML = [1, 2, 3, 4, 5]
      .map((i) => ic(i <= n ? "StarFill" : "Star", i <= n ? "" : "off"))
      .join("")
    el.setAttribute("aria-label", `5 星中评 ${n} 星`)
  })
}

/* ---------- Palette and light/dark ---------- */
const root = document.documentElement
const PALS = {
  sage: "鼠尾草与奶油白",
  paprika: "红椒与亚麻色",
  castiron: "铸铁灰与藏红花",
}
const isDark = () =>
  root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches
function setPal(p) {
  if (p === "sage") delete root.dataset.palette
  else root.dataset.palette = p
  $$("[data-pal]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.pal === p))
  )
  $("#pal-name").textContent = PALS[p]
  store.set("merran-palette", p)
}
function syncMode() {
  $$("[data-mode] use").forEach((u) =>
    u.setAttribute("href", isDark() ? "#i-Moon02" : "#i-Sun03")
  )
}

/* ---------- The app window ---------- */
function closeAccountMenus(except) {
  $$(".demo-account[open]").forEach((menu) => {
    if (menu !== except) menu.open = false
  })
}
function go(screen) {
  closeAccountMenus()
  $$("#app [data-screen]").forEach(
    (s) => (s.hidden = s.dataset.screen !== screen)
  )
  $$("#app [data-go]").forEach((b) =>
    b.dataset.go === screen
      ? b.setAttribute("aria-current", "page")
      : b.removeAttribute("aria-current")
  )
  $("#app-main").scrollTop = 0
}

/* ---------- Tabs (chapters) ---------- */
function setupTabs(feat) {
  const tabs = $$('[role="tab"]', feat)
  const note = $(".tab-note", feat)
  const select = (t, focus) => {
    tabs.forEach((x) => {
      const on = x === t
      x.setAttribute("aria-selected", String(on))
      x.tabIndex = on ? 0 : -1
    })
    const id = t.getAttribute("aria-controls")
    $$('[role="tabpanel"]', feat).forEach((p) => {
      p.hidden = p.id !== id
      if (p.id === id) p.setAttribute("aria-labelledby", t.id)
    })
    if (note) note.textContent = $("span", t)?.textContent ?? ""
    if (focus) t.focus()
    feat.dispatchEvent(new CustomEvent("tab", { detail: t }))
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => {
      select(t)
      const bar = t.parentElement
      if (bar.scrollWidth > bar.clientWidth)
        bar.scrollTo({
          left: t.offsetLeft - 16,
          behavior: calm ? "auto" : "smooth",
        })
    })
    t.addEventListener("keydown", (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
        e.key
      ]
      if (!d) return
      e.preventDefault()
      select(tabs[(i + d + tabs.length) % tabs.length], true)
    })
  })
  select(
    tabs.find((t) => t.getAttribute("aria-selected") === "true") ?? tabs[0]
  )
}

/* ---------- Recipes: swap ---------- */
function setupSwap() {
  const sw = $("#swapdemo")
  const line = $("[data-swaptext]", sw)
  const dlg = $("[data-swapdlg]", sw)
  const steps = $("[data-swapsteps]", sw)
  const s2 = $("[data-step2]", sw)
  const orig = $("[data-showorig]", sw)
  const open = $("[data-swapopen]", sw)
  const LINE = line.innerHTML
  const NEW = s2.innerHTML
  const OLD =
    "拌入浓缩番茄膏和辣椒碎，翻炒 3 分钟，直到呈砖红色。"
  const undo = () => {
    line.innerHTML = LINE
    dlg.hidden = false
    steps.hidden = true
    open.setAttribute("aria-expanded", "true")
    s2.innerHTML = NEW
    orig.textContent = "看原步骤"
  }
  $("[data-swapuse]", sw).onclick = () => {
    line.innerHTML = `<b>½ 杯</b> 番茄沙司，<b>1 撮</b> 糖<span class="was">替换 <b>2 汤匙</b> 浓缩番茄膏 · <button class="b b-link b-xs" data-undo>撤销</button></span>`
    dlg.hidden = true
    steps.hidden = false
    open.setAttribute("aria-expanded", "false")
    line.closest("li").classList.remove("flash")
    void line.offsetWidth
    line.closest("li").classList.add("flash")
    $("[data-undo]", sw).onclick = undo
  }
  open.onclick = () => dlg.hidden && undo()
  orig.onclick = () => {
    const showOld = orig.textContent.trim() === "看原步骤"
    s2.innerHTML = showOld ? OLD : NEW
    orig.textContent = showOld ? "看替换后的步骤" : "看原步骤"
  }
}

/* ---------- Recipes: scale and grams ---------- */
const PANCAKES = [
  { q: 2, u: "杯", us: "杯", g: 120, t: "中筋面粉" },
  { q: 2, u: "汤匙", g: 12.5, t: "糖" },
  { q: 2, u: "茶匙", g: 4, t: "泡打粉" },
  { q: 1.75, u: "杯", us: "杯", g: 245, t: "酪乳" },
  { q: 2, t: "大个鸡蛋", one: "大个鸡蛋" },
  { q: 4, u: "汤匙", g: 14.2, t: "融化的黄油" },
]
function setupScale() {
  const el = $("#scaledemo")
  let serv = 4,
    grams = false
  const draw = () => {
    const k = serv / 4
    $("[data-serv]", el).textContent = `${serv} 人份`
    $("[data-ings]", el).innerHTML = PANCAKES.map((l) => {
      const name = l.one && l.q * k <= 1 ? l.one : l.t
      return `<li><span class="cb"></span><span><b>${amount(l, k, grams)}</b> ${name}</span></li>`
    }).join("")
    $$("[data-unit]", el).forEach((b) =>
      b.setAttribute("aria-pressed", String((b.dataset.unit === "g") === grams))
    )
  }
  $$("[data-scale]", el).forEach(
    (b) =>
      (b.onclick = () => {
        serv = Math.min(12, Math.max(1, serv + +b.dataset.scale))
        draw()
      })
  )
  $$("[data-unit]", el).forEach(
    (b) =>
      (b.onclick = () => {
        grams = b.dataset.unit === "g"
        draw()
      })
  )
  draw()
}

/* ---------- Plan: fill the week ---------- */
const FILL = [
  {
    day: "周日 · 晚餐",
    opts: [
      ["炖牛肉", "stew", "尝点新菜"],
      ["咖喱鹰嘴豆", "chickpea", "尝点新菜"],
      ["墨式炖牛肉塔可", "birria", "食谱库新收录"],
    ],
  },
  {
    day: "周一 · 晚餐",
    opts: [
      ["奶油番茄汤", "soup", "素食之夜"],
      ["希腊风味米形面", "orzo", "素食之夜 · 20 分钟"],
    ],
  },
  {
    day: "周二 · 晚餐",
    opts: [
      ["鱼肉塔可", "fish-tacos", "塔可之夜"],
      ["墨式烟熏鸡肉塔可", "tinga", "塔可之夜 · 鸡腿肉特价"],
    ],
  },
  {
    day: "周三 · 晚餐",
    opts: [
      ["味噌三文鱼", "salmon", "鱼鲜之夜 · 正好用完三文鱼"],
      ["蒜香黄油虾", "scampi", "鱼鲜之夜 · 20 分钟"],
    ],
  },
]
function setupFill() {
  const el = $("#filldemo")
  const pick = FILL.map(() => 0)
  let added = false
  const draw = () => {
    $("[data-fill-rows]", el).innerHTML = FILL.map((f, i) => {
      const [name, dish, why] = f.opts[pick[i]]
      return `<li class="entry ${added ? "fresh" : ""}" style="background:var(--muted)"><div class="ph" data-dish="${dish}"></div><div class="txt"><p class="cap">${f.day}</p><p class="meal-name">${name}</p><p class="sub"><span class="chip chip-acc">${why}</span></p></div>${added ? `<span class="sent">${ic("Tick02")}已加入</span>` : `<button class="b b-out b-ic b-sm" data-reroll="${i}" aria-label="为${f.day}换一道菜">${ic("Refresh")}</button>`}</li>`
    }).join("")
    paintDishes(el)
    const add = $("[data-fill-add]", el)
    add.disabled = added
    add.textContent = added ? "已加入用餐计划" : "把这 4 顿加入计划"
    $("[data-fill-undo]", el).hidden = !added
    $("[data-fill-note]", el).textContent = added
      ? "示例：已加入 4 顿晚餐。点“从用餐计划添加”即可生成采购清单。"
      : "以下是示例推荐，实际结果会参考最近的菜单。"
  }
  el.addEventListener("click", (e) => {
    const r = e.target.closest("[data-reroll]")
    if (r) {
      const i = +r.dataset.reroll
      pick[i] = (pick[i] + 1) % FILL[i].opts.length
      draw()
    }
    if (e.target.closest("[data-fill-add]")) {
      added = true
      draw()
    }
    if (e.target.closest("[data-fill-undo]")) {
      added = false
      draw()
    }
  })
  draw()
}

/* ---------- Shop: Fry's, pantry count ---------- */
function setupFrys() {
  const el = $("#frysdemo")
  const btn = $("[data-frys]", el)
  const prices = $$("[data-pr]", el).map((p) => p.innerHTML)
  const total = $("[data-frys-total]", el).innerHTML
  let sent = false
  btn.onclick = () => {
    sent = !sent
    $$("[data-pr]", el).forEach(
      (p, i) =>
        (p.innerHTML = sent
          ? `<span class="sent">${ic("Tick02")}已发送</span>`
          : prices[i])
    )
    $("[data-frys-total]", el).innerHTML = sent
      ? `<span class="mf">仅为预览。使用 Merran 时仍需到商店购物车核对并结账。</span>`
      : total
    btn.className = sent ? "b b-out b-lg" : "b b-pri b-lg"
    btn.textContent = sent ? "重置预览" : "预览将 5 项加入 Fry's 购物车"
  }
}
const AFTER = {
  chicken: ["", true],
  rice: [" · 1 杯"],
  limes: [" · 1 汤匙"],
  cilantro: [" · 半把"],
  pb: [" · 有存货"],
}
function setupCount() {
  const el = $("#countdemo")
  const btn = $("[data-cookbtn]", el)
  const before = Object.fromEntries(
    $$("[data-row]", el).map((r) => [
      r.dataset.row,
      $("[data-amt]", r).textContent,
    ])
  )
  const note = $("[data-countnote]", el)
  const NOTE = note.textContent
  let cooked = false
  btn.onclick = () => {
    cooked = !cooked
    $$("[data-row]", el).forEach((r) => {
      const [amt, gone] = AFTER[r.dataset.row]
      $("[data-amt]", r).textContent = cooked
        ? gone
          ? " · 已用完"
          : amt
        : before[r.dataset.row]
      r.classList.toggle("gone", cooked && !!gone)
      $$(".chip-acc", r).forEach((tag) => (tag.hidden = cooked))
      r.classList.remove("flash")
      void r.offsetWidth
      if (amt !== before[r.dataset.row] || gone) r.classList.add("flash")
    })
    note.textContent = cooked
      ? "本次示例扣除鸡腿肉、1 杯米、2 汤匙青柠汁和半把香菜。花生酱未预留给这顿饭，也没有记录用量，因此保留。"
      : NOTE
    btn.className = cooked ? "b b-out" : "b b-pri"
    btn.textContent = cooked ? "恢复为计划中" : "标记已做"
  }
}

/* ---------- Cook view ---------- */
const RECIPE = {
  name: "花生酱汁鸡肉米饭",
  ings: [
    "<b>1 杯</b> 茉莉香米",
    "<b>2 磅</b> 鸡腿肉",
    "<b>1 汤匙</b> 无明显气味的食用油",
    "<b>⅓ 杯</b> 花生酱",
    "<b>2 汤匙</b> 青柠汁",
    "<b>2 汤匙</b> 酱油",
    "<b>1 瓣</b> 大蒜，磨成蒜泥",
    "<b>半把</b> 香菜",
  ],
  steps: [
    {
      t: "将米淘净，加 1 ½ 杯水，盖上盖子煮 {18 分钟}。",
      m: 18,
      uses: [0],
    },
    {
      t: "把鸡肉表面的水擦干，两面撒上盐和胡椒。",
      uses: [1],
    },
    {
      t: "热油煎鸡腿肉，每面约 {6 分钟}，直到中心温度达到 74°C（165°F）。",
      m: 6,
      uses: [1, 2],
    },
    {
      t: "把花生酱、青柠汁、酱油和蒜泥搅匀，再加些温水调稀。",
      uses: [3, 4, 5, 6],
    },
    {
      t: "鸡肉切片放在米饭上，淋上酱汁，配香菜和青柠上桌。",
      uses: [7],
    },
  ],
}
const COOKS = []
function Cook(host, init) {
  const N = RECIPE.steps.length
  const s = {
    page: 3,
    hands: false,
    heard: "",
    timers: [],
    used: new Set(),
    ticked: new Set(),
    stars: 0,
    saved: false,
  }
  let wait = 0
  const sub = () =>
    s.page === 0
      ? "备齐食材 · 预览"
      : s.page > N
        ? "完成 · 做得怎么样？"
        : `第 ${s.page} / ${N} 步 · 预览`
  const timersHTML = () =>
    `<div class="tchips">${s.timers.map((t, i) => `<span class="tchip ${t.left <= 0 ? "done" : ""}">${ic("Timer02")}<span>${t.label}</span><span data-left>${t.left <= 0 ? "完成" : mmss(t.left)}</span><button data-plus="${i}" aria-label="延长一分钟">+1</button><button data-tx="${i}" aria-label="停止计时">${ic("Cancel01")}</button></span>`).join("")}</div>`
  const stepText = (st) =>
    st.t.replace(
      /\{(.+?)\}/,
      (_, w) =>
        `<button class="tbtn" data-start="${st.m}">${ic("Timer02")}${w}</button>`
    )
  function body() {
    if (s.page === 0)
      return `<p class="caps">备齐食材</p><h2>先把食材备齐</h2><p class="mf">把食材取出、量好，备齐一样就勾选一样。这道菜做 4 人份。</p><p class="lastnote"><b>上次记录（10 月 9 日）</b> 盐可以再多一点</p><ul class="ilist">${RECIPE.ings.map((x, i) => `<li class="${s.ticked.has(i) ? "ck" : ""}"><button class="cb" role="checkbox" aria-checked="${s.ticked.has(i)}" data-ing="${i}" aria-label="已备好">${ic("Tick02")}</button><span>${x}</span></li>`).join("")}</ul>`
    if (s.page > N) {
      const stars = `<div class="bigstars" role="group" aria-label="评分">${[1, 2, 3, 4, 5].map((i) => `<button data-star="${i}" aria-label="${i} 星">${ic(i <= s.stars ? "StarFill" : "Star", i <= s.stars ? "" : "off")}</button>`).join("")}</div>`
      if (!s.saved)
        return `<p class="caps">完成</p><h2>做得怎么样？</h2>${stars}<div class="composer" style="min-height:5.5rem;align-items:flex-start;color:var(--foreground)"><span>盐可以再多一点，出锅时挤点青柠会更好吃。</span></div><button class="b b-pri b-lg" data-save style="justify-self:start">保存</button>`
      return `<p class="caps">完成</p><h2>做得怎么样？</h2>${stars}<p class="resolved">${ic("Tick02")}<span>已保存，这道菜的评分是 ${s.stars} 星。</span></p><div class="prop fadein"><div class="row" style="flex-wrap:wrap"><span class="bdg bdg-sec">修改建议</span><span class="fw5">鸡肉米饭</span></div><p class="t-sm mf">盐增至 1 ½ 茶匙，出锅时挤少许青柠汁。</p><div class="row"><button class="b b-pri b-sm">应用到食谱</button><button class="b b-ghost b-sm">忽略</button></div></div>`
    }
    const st = RECIPE.steps[s.page - 1]
    const next = RECIPE.steps[s.page]
    return `<p class="step-txt">${stepText(st)}</p><div class="forstep"><p class="t-sm fw5 mf">这一步要用</p><ul>${st.uses.map((i) => `<li><button aria-pressed="${s.used.has(i)}" data-use="${i}">${RECIPE.ings[i]}</button></li>`).join("")}</ul></div>${next ? `<p class="nextp"><b>下一步</b> ${next.t.replace(/[{}]/g, "")}</p>` : ""}`
  }
  // Each change draws the view again. The button that had focus gets it back
  // (or, once a timer it stopped is gone, New timer), so keyboard users keep
  // their place.
  function focusedKey() {
    const el = document.activeElement
    if (!el || !host.contains(el)) return null
    const [name, value] = Object.entries(el.dataset)[0] ?? []
    if (!name) return null
    const attr = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    return { attr, value, timer: name === "plus" || name === "tx" }
  }
  function refocus(key) {
    if (!key) return
    const same = host.querySelector(`[data-${key.attr}="${key.value}"]`)
    const fallback = key.timer ? $("[data-newtimer]", host) : null
    ;(same ?? fallback ?? $("[data-next]", host))?.focus()
  }
  function render() {
    const key = focusedKey()
    draw()
    refocus(key)
  }
  function draw() {
    const listen = s.hands
      ? `<div class="listen"><i></i><span class="fw5">语音预览</span><span class="mf">${s.heard ? `模拟指令：“${s.heard}”` : "未启用麦克风，稍后会模拟“下一步”指令。"}</span></div>`
      : ""
    const last = s.page === N
    const fwd =
      s.page === 0
        ? `开始${ic("ArrowRight02")}`
        : s.page > N
          ? "再做一次"
          : last
            ? "完成烹饪"
            : `下一步${ic("ArrowRight02")}`
    host.innerHTML = `<div class="cook"><div class="cook-h"><button class="b b-out" data-exit>${ic("Cancel01")}退出</button><div class="t"><b>${RECIPE.name}</b><span>${sub()}</span></div><div class="row"><button class="b b-ic ${s.hands ? "b-pri" : "b-out"}" data-hands aria-pressed="${s.hands}" aria-label="免手操作">${ic("Mic01")}</button><button class="b b-out b-ic" data-newtimer aria-label="新建计时器">${ic("Timer02")}</button></div>${listen}${s.timers.length ? timersHTML() : ""}</div><nav class="cprog" aria-label="烹饪进度">${Array.from({ length: N + 1 }, (_, i) => `<i class="${i <= Math.min(s.page, N) ? "on" : ""}"></i>`).join("")}</nav><div class="cook-main">${body()}</div><div class="cook-f"><button class="b b-out b-lg" data-back ${s.page === 0 ? "disabled" : ""}>${ic("ArrowLeft02")}上一步</button><button class="b b-pri b-lg" data-next>${fwd}</button></div></div>`
  }
  function hear() {
    clearTimeout(wait)
    if (!s.hands || s.page < 1 || s.page >= N) return
    wait = setTimeout(
      () => {
        s.heard = "下一步"
        s.page += 1
        render()
      },
      calm ? 600 : 2600
    )
  }
  host.addEventListener("click", (e) => {
    const t = e.target.closest("button")
    if (!t || t.disabled) return
    const d = t.dataset
    if ("next" in d)
      ((s.page = s.page > N ? 0 : s.page + 1),
        (s.heard = ""),
        (s.saved = s.page > N ? false : s.saved))
    else if ("back" in d) ((s.page = Math.max(0, s.page - 1)), (s.heard = ""))
    else if ("exit" in d) s.page = 0
    else if ("hands" in d) {
      s.hands = !s.hands
      s.heard = ""
      hear()
    } else if ("start" in d)
      s.timers.push({ label: `${d.start} 分钟`, left: d.start * 60 })
    else if ("newtimer" in d) s.timers.push({ label: "10 分钟", left: 600 })
    else if ("plus" in d)
      s.timers[+d.plus].left = Math.max(0, s.timers[+d.plus].left) + 60
    else if ("tx" in d) s.timers.splice(+d.tx, 1)
    else if ("use" in d)
      s.used.has(+d.use) ? s.used.delete(+d.use) : s.used.add(+d.use)
    else if ("ing" in d)
      s.ticked.has(+d.ing) ? s.ticked.delete(+d.ing) : s.ticked.add(+d.ing)
    else if ("star" in d) s.stars = +d.star
    else if ("save" in d) {
      s.stars ||= 4
      s.saved = true
    } else return
    render()
  })
  const api = {
    // A tab opens its part of cooking. Timers, ticks, the rating and the
    // note carry on across tabs, as they do in the app.
    set(mode) {
      clearTimeout(wait)
      s.heard = ""
      s.hands = mode === "hands"
      s.page = { ready: 0, step: 3, hands: 2, done: N + 1 }[mode] ?? s.page
      render()
      hear()
    },
    // Only the times change, in place, so focus stays where it is.
    tick() {
      if (!s.timers.length) return
      s.timers.forEach((t) => t.left > 0 && (t.left -= 1))
      $$(".tchip", host).forEach((chip, i) => {
        const t = s.timers[i]
        if (!t) return
        chip.classList.toggle("done", t.left <= 0)
        $("[data-left]", chip).textContent = t.left <= 0 ? "完成" : mmss(t.left)
      })
    },
  }
  Object.assign(s, init)
  render()
  COOKS.push(api)
  return api
}

/* ---------- Assistant ---------- */
const CONVOS = {
  tonight: {
    me: "周六还没安排。用家里的食材能做什么？",
    tools: ["已查看食材库存", "已查看食谱"],
    bot: "<p>周六是意面之夜，家里的淡奶油和帕尔马奶酪正好能用上。有两道菜合适：</p><ul><li><b>奶油柠檬米形面</b>，25 分钟。食材已经齐了。</li><li><b>香辣通心粉</b>，25 分钟。还差浓缩番茄膏。</li></ul>",
    card: {
      kind: "用餐计划",
      title: "周六晚餐",
      rows: [["周六 · 晚餐", "奶油柠檬米形面 · 4 人份"]],
      ok: "加入计划",
      done: "已将 1 餐加入<u>用餐计划</u>",
    },
  },
  lunches: {
    me: "帮我安排下周的简便午餐",
    ctx: "关于 10 月 18—24 日的计划",
    tools: ["已查看下周菜单", "已查看食谱"],
    bot: "<p>这份示例菜单用到了鹰嘴豆和菲达奶酪，周三留出来吃剩菜。</p>",
    card: {
      kind: "用餐计划",
      title: "10 月 19—23 日的午餐",
      rows: [
        ["周一 · 午餐", "希腊风味米形面 · 2 人份"],
        ["周二 · 午餐", "鹰嘴豆沙拉卷 · 2 人份"],
        ["周三 · 午餐", "吃剩菜"],
        ["周四 · 午餐", "奶油番茄汤 · 2 人份"],
        ["周五 · 午餐", "黑豆芝士夹饼 · 2 人份"],
      ],
      ok: "加入计划",
      done: "已将 5 餐加入<u>用餐计划</u>",
    },
  },
  birria: {
    me: "帮我找个炖牛肉塔可的好方子",
    tools: [
      "已查找墨式炖牛肉塔可食谱",
      "已检查 3 个网页能否打开",
    ],
    bot: "<p>这是供导入前核对的搜索结果示例，本预览不会真的上网搜索或核验食谱。</p>",
    card: {
      kind: "来自网络",
      site: "示例食谱网站",
      title: "墨式炖牛肉塔可",
      sum: "示例食谱有辣椒炖汤和蘸肉用的清汤。实际结果取决于模型和原始网页。",
      ok: "导入",
      alt: "打开原网页",
      no: "暂时不用",
      done: "已导入<u>墨式炖牛肉塔可</u>",
    },
  },
  buttermilk: {
    me: "没有酪乳，能用什么替代？",
    ctx: "关于酪乳松饼",
    tools: ["已查看食材库存"],
    bot: "<p>把 <b>1 ¾ 汤匙柠檬汁</b> 加入 <b>1 ¾ 杯牛奶</b>，静置 5 分钟。这两样家里都有。做出来的松饼酸味淡些，一样蓬松。</p>",
    card: {
      kind: "修改建议",
      title: "酪乳松饼",
      sum: "用牛奶和柠檬汁代替酪乳，并加上静置的步骤。",
      ok: "另存为新食谱",
      alt: "修改原食谱",
      done: "已保存<u>牛奶柠檬松饼</u>",
    },
  },
  mushrooms: {
    me: "杰米不喜欢蘑菇",
    tools: [],
    bot: "<p>要把蘑菇加到家人不爱吃的食材里吗？可到“口味偏好”设置回避程度。</p>",
    card: {
      kind: "记下偏好",
      title: "杰米不吃蘑菇",
      sum: "将这项口味加入家庭偏好，可到“设置 → 用餐计划 → 口味偏好”调整回避程度。",
      ok: "记下偏好",
      no: "暂时不用",
      done: "已记下：杰米不吃蘑菇",
    },
  },
}
function cardHTML(c) {
  const rows = c.rows
    ? `<div class="rows">${c.rows.map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join("")}</div>`
    : ""
  const site = c.site
    ? `<p class="t-xs fw6 pri" style="text-transform:uppercase;letter-spacing:.025em">${c.site}</p>`
    : ""
  return `<div class="prop fadein" data-card><div class="row" style="flex-wrap:wrap"><span class="bdg bdg-sec">${c.kind}</span><span class="fw5">${c.title}</span></div>${site}${c.sum ? `<p class="t-sm mf">${c.sum}</p>` : ""}${rows}<div class="row" style="flex-wrap:wrap"><button class="b b-pri b-sm" data-ok>${c.ok}</button>${c.alt ? `<button class="b b-out b-sm" disabled title="仅作演示">${c.alt}</button>` : ""}<button class="b b-ghost b-sm" data-no>${c.no ?? "忽略"}</button></div></div>`
}
let convoRun = 0
function playConvo(key, instant) {
  const c = CONVOS[key]
  const box = $("[data-msgs]")
  const ctx = $("[data-ctx]")
  const run = ++convoRun
  $$("[data-convo]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.convo === key))
  )
  ctx.hidden = !c.ctx
  ctx.textContent = c.ctx ?? ""
  box.innerHTML = `<div class="me fadein">${c.ctx ? `<span class="t-xs mf">${c.ctx}</span>` : ""}<p>${c.me}</p></div><div class="bot" data-bot></div>`
  const bot = $("[data-bot]", box)
  const steps = [
    ...c.tools.map(
      (t) => () =>
        bot.insertAdjacentHTML(
          "beforeend",
          `<p class="tool fadein">${ic("Tick02")}${t}</p>`
        )
    ),
    () =>
      bot.insertAdjacentHTML(
        "beforeend",
        `<div class="fadein grid" style="gap:.75rem">${c.bot}</div>`
      ),
    () => {
      bot.insertAdjacentHTML("beforeend", cardHTML(c.card))
      const card = $("[data-card]", bot)
      card.addEventListener("click", (e) => {
        const ok = e.target.closest("[data-ok]"),
          no = e.target.closest("[data-no]")
        if (ok || no)
          card.outerHTML = `<p class="resolved fadein">${ok ? ic("Tick02") : ""}<span>${ok ? c.card.done : "已忽略"}</span></p>`
      })
    },
  ]
  if (instant || calm) return steps.forEach((f) => f())
  let i = 0
  const nextStep = () => {
    if (run !== convoRun || i >= steps.length) return
    bot.querySelector(".thinking")?.remove()
    steps[i++]()
    if (i < steps.length)
      bot.insertAdjacentHTML(
        "beforeend",
        `<p class="tool thinking"><span class="typing"><i></i><i></i><i></i></span></p>`
      )
    box.scrollTop = box.scrollHeight
    setTimeout(nextStep, 650)
  }
  setTimeout(nextStep, 500)
}

/* ---------- Boot ---------- */
icons()
paintDishes()
setPal(PALS[store.get("merran-palette")] ? store.get("merran-palette") : "sage")
syncMode()
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncMode)
new MutationObserver(syncMode).observe(root, {
  attributes: true,
  attributeFilter: ["data-theme"],
})
$$("[data-pal]").forEach((b) => (b.onclick = () => setPal(b.dataset.pal)))
$$("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      root.dataset.theme = isDark() ? "light" : "dark"
      store.set("starlight-theme", root.dataset.theme)
    })
)

const nav = $(".nav")
addEventListener(
  "scroll",
  () => nav.classList.toggle("scrolled", scrollY > 8),
  { passive: true }
)

$("[data-sidebar-toggle]").onclick = (event) => {
  const collapsed = $("#app").classList.toggle("sidebar-collapsed")
  event.currentTarget.setAttribute("aria-expanded", String(!collapsed))
}
$("#app").addEventListener("keydown", (event) => {
  if (event.key === "Escape")
    $$(".demo-account[open]").forEach((menu) => {
      menu.open = false
      menu.querySelector("summary").focus()
    })
})
// The account menu closes when something else is clicked, like a menu does.
document.addEventListener("click", (event) =>
  closeAccountMenus(event.target.closest(".demo-account"))
)
// The preview shows more buttons than it acts on. One that's only for show
// says so, rather than seeming to do nothing.
const ACTS =
  "[data-go], [data-jump], [data-mode], [data-sidebar-toggle], [data-switch], [data-check], .item .cb"
const demoNote = $("[data-demo-note]")
let demoNoteTimer = 0
$("#app").addEventListener("click", (event) => {
  const button = event.target.closest("button")
  if (!button || button.matches(ACTS)) return
  demoNote.textContent =
    "这个按钮仅供预览，安装 Merran 后即可使用。"
  clearTimeout(demoNoteTimer)
  demoNoteTimer = setTimeout(() => (demoNote.textContent = ""), 3000)
})
$$("#app [data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)))
$$("[data-jump]").forEach(
  (b) =>
    (b.onclick = () =>
      document
        .getElementById(b.dataset.jump)
        .scrollIntoView({ behavior: calm ? "auto" : "smooth" }))
)
$("#app").addEventListener("click", (e) => {
  const cb = e.target.closest(".item .cb")
  if (!cb) return
  const on = cb.getAttribute("aria-checked") !== "true"
  cb.setAttribute("aria-checked", String(on))
  cb.closest(".item").classList.toggle("done", on)
})
$$("[data-switch], [data-check]").forEach(
  (b) =>
    (b.onclick = () =>
      b.setAttribute(
        "aria-checked",
        String(b.getAttribute("aria-checked") !== "true")
      ))
)

const chCook = Cook($("[data-cook='chapter']"), {
  page: 3,
  timers: [{ label: "18 分钟", left: 12 * 60 + 41 }],
})
$("[data-cook-tabs]").addEventListener(
  "tab",
  (e) => e.detail.dataset.mode && chCook.set(e.detail.dataset.mode)
)
$$("[data-tabs]").forEach(setupTabs)
setupSwap()
setupScale()
setupFill()
setupFrys()
setupCount()

$$("[data-convo]").forEach(
  (b) => (b.onclick = () => playConvo(b.dataset.convo))
)
playConvo("tonight", true)

// The install tabs work like the chapters' tabs, arrow keys included.
setupTabs($(".term"))
const tt = $$(".term-tab")
$("[data-copy]").addEventListener("click", (e) => {
  const tab = tt.find((t) => t.getAttribute("aria-selected") === "true")
  const panel = document.getElementById(tab.getAttribute("aria-controls"))
  const text =
    panel.tagName === "PRE"
      ? panel.textContent
          .split("\n")
          .filter((l) => l.startsWith("$ ") || l.startsWith("    "))
          .map((l) => (l.startsWith("$ ") ? l.slice(2) : l))
          .join("\n")
      : panel.innerText
  const label = $("span", e.currentTarget)
  const done = (msg) => {
    label.textContent = msg
    setTimeout(() => (label.textContent = "复制"), 1600)
  }
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
    () => done("已复制"),
    () => {
      const r = document.createRange()
      r.selectNodeContents(panel)
      getSelection().removeAllRanges()
      getSelection().addRange(r)
      done("已选中")
    }
  )
})

setInterval(() => {
  $$("[data-count]").forEach((el) => {
    const left = (+el.dataset.count || 342) - 1
    el.dataset.count = left > 0 ? left : 342
    el.textContent = mmss(left > 0 ? left : 342)
  })
  COOKS.forEach((c) => c.tick())
}, 1000)

})();
