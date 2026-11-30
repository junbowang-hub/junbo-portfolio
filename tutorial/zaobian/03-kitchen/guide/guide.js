/* Merran interactive guide, adapted for 灶边. AGPL-3.0-or-later. */
;(()=>{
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
  store.set("zaobian-guide-palette", p)
}
function syncMode() {
  $$("button[data-mode=''] use").forEach((u) =>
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


const recipe = KitchenChineseCatalog.recipes.find(d => d.id === "steamed-bass");
const stepIngredients = [[0,1,2],[0],[1,2,3,4]];
const RECIPE = {
  name: recipe.title,
  ings: recipe.ingredients.map(i => `<b>${i.quantity} ${i.unit}</b> ${i.name}`),
  steps: recipe.steps.map((text, index) => {
    const minutes = text.match(/(\d+) 分钟/);
    return { t: minutes ? text.replace(minutes[0], `{${minutes[0]}}`) : text,
      m: minutes ? Number(minutes[1]) : undefined, uses: stepIngredients[index] };
  }),
};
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
      return `<p class="caps">备齐食材</p><h2>先把食材备齐</h2><p class="mf">把食材取出、量好，备齐一样就勾选一样。这道菜做 ${recipe.servings} 人份。</p><ul class="ilist">${RECIPE.ings.map((x, i) => `<li class="${s.ticked.has(i) ? "ck" : ""}"><button class="cb" role="checkbox" aria-checked="${s.ticked.has(i)}" data-ing="${i}" aria-label="已备好">${ic("Tick02")}</button><span>${x}</span></li>`).join("")}</ul>`
    if (s.page > N) {
      const stars = `<div class="bigstars" role="group" aria-label="评分">${[1, 2, 3, 4, 5].map((i) => `<button data-star="${i}" aria-label="${i} 星">${ic(i <= s.stars ? "StarFill" : "Star", i <= s.stars ? "" : "off")}</button>`).join("")}</div>`
      if (s.saved)
        return `<p class="caps">完成</p><h2>这次做菜的记录</h2>${stars}<p class="resolved">${ic("Tick02")} 已在本页记下。</p><p data-saved-note></p>`
      return `<p class="caps">完成</p><h2>这条鱼蒸得怎么样？</h2>${stars}<textarea class="composer" aria-label="烹饪笔记" placeholder="记下鱼的大小和实际蒸了几分钟"></textarea><button class="b b-pri b-lg" data-save>记下这次做法</button>`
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
    const savedNote = $("[data-saved-note]", host)
    if (savedNote) savedNote.textContent = s.note || ""
    if ($("textarea",host)) $("textarea",host).value = s.note || ""
    refocus(key)
  }
  function syncClock() {
    const clock = $("[data-clock]");
    if (clock) clock.textContent = s.timers.length ? mmss(s.timers[0].left) : "烹饪";
  }
  function draw() {
    syncClock();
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
  host.addEventListener("input", (e) => { if (e.target.matches("textarea")) s.note = e.target.value })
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
      // Notes may be saved without assigning a rating.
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
      s.page = { ready: 0, step: 2, hands: 1, done: N + 1 }[mode] ?? s.page
      render()
      hear()
    },
    // Only the times change, in place, so focus stays where it is.
    tick() {
      if (!s.timers.length) return
      s.timers.forEach((t) => t.left > 0 && (t.left -= 1))
      syncClock();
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

/* ---------- Boot ---------- */
icons()

setPal(PALS[store.get("zaobian-guide-palette")] ? store.get("zaobian-guide-palette") : "sage")
syncMode()
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncMode)
new MutationObserver(syncMode).observe(root, {
  attributes: true,
  attributeFilter: ["data-theme"],
})
$$("[data-pal]").forEach((b) => (b.onclick = () => setPal(b.dataset.pal)))
$$("button[data-mode='']").forEach(
  (b) =>
    (b.onclick = () => {
      root.dataset.theme = isDark() ? "light" : "dark"
      store.set("zaobian-guide-theme", root.dataset.theme)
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

document.addEventListener("click", e => {
  const nav = e.target.closest("[data-go]");
  if (nav) go(nav.dataset.go);
  const jump=e.target.closest("[data-jump]");
  if (jump) document.getElementById(jump.dataset.jump)?.scrollIntoView({behavior: calm?"auto":"smooth"});
});
const chCook = Cook($("[data-cook='chapter']"), { page:2 });
$("[data-cook-tabs]").addEventListener("tab", e => chCook.set(e.detail.dataset.mode));
$$("[data-tabs]").forEach(setupTabs);
setInterval(() => COOKS.forEach(c => c.tick()), 1000);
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


})();
