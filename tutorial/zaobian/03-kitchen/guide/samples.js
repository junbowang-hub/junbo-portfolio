/* Guide interactions use the same recipes and stock rules as the kitchen.
   This intentionally creates a fresh sample state for each page load. */
(() => {
  "use strict";
  const M = window.KitchenModel;
  const {recipes} = window.KitchenChineseCatalog;
  const state = M.seed();
  const byId = id => recipes.find(dish => dish.id === id);
  const tomato = byId("tomato-egg");
  const fish = byId("steamed-bass");
  const tofu = byId("mapo-tofu");
  const address = day => new Intl.DateTimeFormat("zh-CN", {
    month:"numeric", day:"numeric", weekday:"short"
  }).format(new Date(day+"T12:00:00"));
  const escape = text => String(text).replace(/[&<>"']/g, key =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[key]);
  const format = n => new Intl.NumberFormat("zh-CN",{maximumFractionDigits:2}).format(n);
  const portion = (line, scale=1) => format(line.quantity * scale) + " " + line.unit;
  const action = (name,label,value="",primary=false) =>
    `<button type="button" class="b ${primary?"b-pri":"b-out"}" data-guide-do="${name}" value="${escape(value)}">${label}</button>`;
  const img = d => `<img src="../images/${d.id}.webp" alt="${d.title}" width="800" height="600" decoding="async">`;
  const label = d => `${d.category} · ${d.minutes} 分钟 · ${d.servings} 人份`;
  const row = (a,b) => `<div class="g-row"><span>${a}</span><span>${b}</span></div>`;
  const tile = (name,num,detail,target) =>
    `<button type="button" class="card3 tile" data-guide-do="go" value="${target}"><p class="cap">${name}</p><p class="v">${num}</p><p class="d">${detail}</p></button>`;
  const dishCard = d =>
    `<button class="card2 rcard g-card" data-guide-do="detail" value="${d.id}"><div class="ph">${img(d)}</div><div class="rcard-b"><strong>${d.title}</strong><p class="t-sm mf">${label(d)}</p></div></button>`;
  const feature = (d,body) =>
    `<article class="dialog g-feature"><div class="ph">${img(d)}</div><div class="g-feature-body"><span class="t-xs mf">${label(d)}</span><h3>${d.title}</h3>${body}</div></article>`;
  const header = (h,p) => `<div class="phdr"><div class="grid"><h1>${h}</h1><p>${p}</p></div></div>`;
  const catalogIngredientRows = (d,scale=1) => d.ingredients.map(l=>row(l.name,portion(l,scale))).join("");
  const shortage = d => M.needs(state,d).filter(l=>l.missing>0);
  let region="", servings=2, swapped=false, detail=null, addition=0, received="", conversation="weekend";
  function go(tab) {
    document.querySelector(`#app .sb-item[data-go="${tab}"]`)?.click();
  }
  function viewDish(id) {
    detail=byId(id);
    redraw();
    go("recipes");
    document.getElementById("app").scrollIntoView({block:"start"});
  }
  function recipeInfo(d) {
    return header(d.title,label(d)+" · "+d.taste)+
      `<div class="g-recipe-detail"><div class="ph">${img(d)}</div><div><h2>食材 · ${d.servings} 人份</h2>${catalogIngredientRows(d)}</div></div><h2>做法</h2><ol class="g-steps">${d.steps.map(s=>`<li>${escape(s)}</li>`).join("")}</ol><p class="t-sm mf"><a href="${d.sourceUrl}" target="_blank" rel="noopener noreferrer">做法参考 · ${escape(d.sourceLabel.split(" · ")[0])} ↗</a>　<a href="../food-sources.html">菜图来源</a></p><div class="wrap-row">${action("back","回到全部食谱")}${action("plan","加到示例菜单",d.id,true)}</div>`;
  }
  function menu() {
    return state.plan.map(m=>{
      const d=byId(m.recipeId);
      return `<div class="card3 g-menu"><div class="ph">${img(d)}</div><div><span class="mf t-xs">${address(m.day)} · 晚餐</span><strong>${d.title}</strong><small>${m.servings} 人份 · ${d.minutes} 分钟</small></div>${action("detail","做法",d.id)}</div>`;
    }).join("");
  }
  function shopping() {
    return state.shop.map(l=>
      `<div class="g-row"><label><input type="checkbox" data-shop-id="${l.id}" ${l.checked?"checked":""}> ${l.name} · ${portion(l)}</label>${l.checked?action("receive","放入库存",l.id,true):""}</div>`
    ).join("")||'<p class="mf">清单上没有待买的食材。</p>';
  }
  function pantry() {
    const priority=state.items.filter(i=>M.risk(i)).sort((a,b)=>M.risk(a).rank-M.risk(b).rank);
    return header("食材库存",`${state.items.length} 批食材，${priority.length} 批需要优先查看。`)+
      `<section class="soon"><h2>优先处理</h2><div class="soon-cards">${priority.map(i=>`<div class="soon-card"><b>${i.name}</b><p>${M.risk(i).label}</p><small>${M.risk(i).detail}</small></div>`).join("")}</div></section>`+
      ["冷藏","冷冻","常温"].map(place=>`<section class="card3 aisle"><h2>${place}</h2><div class="g-inset">${state.items.filter(i=>i.place===place).map(i=>row(i.name,portion(i))).join("")}</div></section>`).join("");
  }
  function screen(name) {
    switch(name) {
      case "today":
        return header("今天做什么？","从一条清蒸鲈鱼，试试备料、蒸制和计时。")+
          `<article class="card3 next"><div class="ph wide">${img(fish)}</div><div class="next-body"><div class="grid"><span class="t-xs mf">跟做示例</span><h2>${fish.title}</h2><p>${label(fish)}</p></div><div class="wrap-row"><button class="b b-pri b-xl" data-jump="cook">开始做菜</button>${action("detail","看食谱",fish.id)}</div></div></article><div class="glance">${tile("食谱",recipes.length,"道家常菜","recipes")}${tile("计划",state.plan.length,"顿已安排","plan")}${tile("采购",state.shop.length,"项在清单里","list")}</div><div class="sh"><h2>接下来几顿</h2></div>${menu()}`;
      case "recipes": {
        if (detail) return recipeInfo(detail);
        const regions=[...new Set(recipes.map(d=>d.region).filter(Boolean))];
        const tabs=["", ...regions].map(name=>`<button class="b ${name===region?"b-pri":"b-out"} b-sm" data-guide-do="region" value="${escape(name)}" aria-pressed="${name===region}">${name||"全部"}</button>`).join("");
        const dishes=region?recipes.filter(d=>d.region===region):recipes;
        return header("食谱","挑一道看看配料和做法。")+`<div class="wrap-row" aria-label="按菜系筛选">${tabs}</div><div class="rgrid">${dishes.map(dishCard).join("")}</div>`;
      }
      case "plan":return header("用餐计划","示例菜单 · 两人份晚餐")+menu();
      case "list":return header("采购清单","勾选买好的食材，再放进库存。")+shopping();
      case "pantry":return pantry();
    }
  }
  function planSample() {
    const ids=["garlic-spinach","scallion-noodles","mapo-tofu"];
    const d=byId(ids[addition%ids.length]);
    return feature(d,`<p>下一顿可以做${d.title}。</p>${action("suggest","排进示例菜单",d.id,true)}`);
  }
  function example(key) {
    switch(key) {
      case "r1":return feature(tomato,`<p>${tomato.ingredients.slice(0,3).map(l=>l.name).join("、")}</p>${action("detail","展开做法",tomato.id,true)}`);
      case "r2":{
        const d=swapped?byId("garlic-spinach"):tofu;
        const missing=shortage(d);
        return feature(d,`<p>${missing.length?"当前缺 "+missing.map(l=>l.name+" "+l.missing+" "+l.unit).join("、"):"本页示例库存的食材够用。"}</p>${action("swap",swapped?"换回麻婆豆腐":"换成蒜蓉菠菜")}`);
      }
      case "r3":return `<article class="dialog g-box"><h3>${tomato.title}</h3><div class="wrap-row" role="group" aria-label="食材份数">${[1,2,4].map(n=>`<button class="b ${servings===n?"b-pri":"b-out"}" data-guide-do="servings" value="${n}" aria-pressed="${servings===n}">${n} 人份</button>`).join("")}</div>${catalogIngredientRows(tomato,servings/tomato.servings)}</article>`;
      case "r4":return `<div class="dialog g-box"><h3>口味和做法</h3>${recipes.map(d=>row(d.title,d.category+" · "+d.taste)).join("")}</div>`;
      case "r5":return `<div class="dialog g-box"><h3>做法参考</h3>${recipes.map(d=>row(d.title,`<a href="${d.sourceUrl}" target="_blank" rel="noopener noreferrer">${d.sourceLabel.split(" · ")[0]} ↗</a>`)).join("")}</div>`;
      case "p1":return planSample();
      case "p2":return `<div class="dialog g-box"><h3>今晚想吃蒸菜</h3><div class="g-pair">${recipes.filter(d=>d.category==="蒸菜").map(dishCard).join("")}</div></div>`;
      case "p3":return `<div class="dialog g-box"><h3>已安排的晚餐</h3>${menu()}</div>`;
      case "s1":return `<div class="dialog g-box"><h3>${tofu.title} · ${tofu.servings} 人份</h3>${M.needs(state,tofu).map(l=>row(l.name,l.missing?"还差 "+l.missing+" "+l.unit:"够用")).join("")}</div>`;
      case "s2":return `<div class="dialog g-box"><h3>采购清单</h3>${shopping()}</div>`;
      case "s3":return `<div class="dialog g-box"><h3>牛肉末入库记录</h3>${state.items.filter(i=>i.name==="牛肉末").map(i=>row(i.name,portion(i)+" · "+i.place)).join("")||'<p class="mf">清单里记着牛肉末。先去“买回来再入库”，买好后这儿会显示数量。</p>'}</div>`;
      case "s4":{
        const done=state.cooks.some(c=>c.token==="guide-tomato");
        return `<div class="dialog g-box"><h3>做${tomato.title} · ${tomato.servings} 人份</h3><p class="mf">此刻厨房里还有</p>${M.needs(state,tomato).map(l=>row(l.name,l.available+" "+l.unit)).join("")}${action("count",done?"撤销这次扣减":"标记已做","",true)}</div>`;
      }
    }
  }
  const prompts={
    weekend:["steamed-bass","清蒸鲈鱼用葱姜、生抽和热油调味。"],
    quick:["garlic-spinach","蒜蓉菠菜大约 12 分钟，蒜末出香后就能下菜。"],
    spicy:["mapo-tofu","麻婆豆腐有豆瓣酱、豆豉和花椒粉，先炒肉末再烧豆腐。"],
    noodles:["scallion-noodles","葱油拌面要用到一把小葱。葱擦干再下锅，慢慢熬香。"],
    chicken:["mushroom-chicken","鸡腿肉切小块，跟鲜香菇铺在浅盘里，水开再上锅蒸。"]
  };
  function showChat() {
    const [id,answer]=prompts[conversation];
    const question=document.querySelector(`[data-convo="${conversation}"]`);
    document.querySelectorAll("[data-convo]").forEach(b=>b.setAttribute("aria-pressed",String(b===question)));
    document.querySelector("[data-msgs]").innerHTML=`<div class="me"><p>${question.textContent}</p></div><div class="bot"><p>${answer}</p>${feature(byId(id),action("detail","查看食谱",id,true))}</div>`;
  }
  function redraw() {
    document.querySelectorAll("#app [data-screen]").forEach(s=>s.innerHTML=screen(s.dataset.screen));
    document.querySelectorAll("[data-example]").forEach(e=>e.innerHTML=example(e.dataset.example));
  }
  document.addEventListener("change",e=>{
    if (!e.target.matches("[data-shop-id]")) return;
    const row=state.shop.find(i=>i.id===e.target.dataset.shopId);
    if (!row) return;
    row.checked=e.target.checked;
    const scope=e.target.closest("[data-screen],[data-example]");
    redraw();
    scope.querySelector("[data-shop-id]")?.focus({preventScroll:true});
  });
  document.addEventListener("click",e=>{
    const prompt=e.target.closest("[data-convo]");
    if(prompt){conversation=prompt.dataset.convo;showChat();return;}
    const nav=e.target.closest('#app [data-go="recipes"]');
    if(nav && e.isTrusted){detail=null;redraw();}
    const b=e.target.closest("[data-guide-do]");
    if(!b)return;
    const id=b.value,act=b.dataset.guideDo;
    const parent=b.closest("[data-screen],[data-example]");
    if(act==="detail"){viewDish(id);return;}
    if(act==="go"){go(id);return;}
    if(act==="back")detail=null;
    if(act==="region")region=id;
    if(act==="swap")swapped=!swapped;
    if(act==="servings")servings=Number(id);
    if(act==="count"){
      if(state.cooks.some(c=>c.token==="guide-tomato"))M.uncook(state,"guide-tomato");
      else M.cook(state,tomato,tomato.servings,"guide-tomato");
    }
    if(act==="receive"){const lot=M.receive(state,id);received=lot.name;}
    if(act==="suggest"||act==="plan"){
      const offset=state.plan.length;
      state.plan.push({id:"guide-plan-"+offset,day:M.day(offset),servings:byId(id).servings,recipeId:id,status:"planned"});
      if(act==="suggest")addition++;
    }
    redraw();
    if(parent){
      const status=act==="receive"?`${received}已入库。`:act==="plan"||act==="suggest"?`已将${byId(id).title}加到示例菜单。`:"";
      if(status){
        const p=document.createElement("p");p.className="t-sm pri";p.setAttribute("role","status");p.textContent=status;parent.append(p);
      }
      parent.querySelector(`[data-guide-do="${act}"][value="${id}"]`)?.focus({preventScroll:true});
    }
  });
  redraw();
  showChat();
})();
