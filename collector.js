"use strict";
// The base collection and its odds live in index.html. Bonus art never enters a paid draw.
const $ = (id) => document.getElementById(id);
const lowMotion = matchMedia("(prefers-reduced-motion: reduce)");
const seasonNames = ["Spring", "Summer", "Autumn", "Winter"];
const extras = [
  ["Petal Parade", "These flowers were for you. I changed my mind."],
  ["Berry Break", "You may hold the umbrella. The boba is mine."],
  ["Boo, Darling", "The pumpkin has better manners than you."],
  ["Cocoa Queen", "I make an exception for tiny marshmallows."],
  ["One More Match", "It was lag. Obviously. Get back in the queue."],
  ["Crowned in Gold", "All 36? Fine. You have my undivided attention."],
].map(([title, desc], i) => ({
  title,
  desc,
  id: "b" + i,
  num: "✦ 0" + (i + 1),
  rarity: i === 5 ? "GOLD" : "B",
  type: seasonNames[i] || "Secret",
  sprite: i,
}));
const all = [...POOL, ...extras];
const byId = (id) => all.find((c) => c.id === id);
const costs = { C: 3, R: 6, SR: 12 };
const seasonIndex = () => Math.floor(((new Date().getMonth() + 10) % 12) / 3);
function dayKey() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function node(tag, cls = "", label = "") {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = label;
  return el;
}
function button(text, fn, cls = "soft") {
  const el = node("button", cls, text);
  el.type = "button";
  el.onclick = fn;
  return el;
}
function sprite(item) {
  const el = node("span", "sprite");
  el.style.backgroundPosition = (item.sprite % 3) * 50 + "% " + Math.floor(item.sprite / 3) * 100 + "%";
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", item.title);
  return el;
}
let timeout;
function toast(msg) {
  $("notice").textContent = msg;
  $("notice").hidden = false;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("notice").hidden = true), 3500);
}
function storageAlert(msg) {
  $("storageAlert").textContent = msg;
  $("storageAlert").hidden = false;
}
const union = (...arrays) => [...new Set(arrays.flat())];
const numberOK = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000000;
const validDay = (s) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  !isNaN(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);
function validate(data) {
  if (
    !data ||
    typeof data.collection !== "object" ||
    !data.collection ||
    Array.isArray(data.collection)
  )
    throw Error("Missing collection");
  const collection = {};
  for (const [id, count] of Object.entries(data.collection)) {
    if (!byId(id) || !numberOK(count) || count === 0 || (id.startsWith("b") && count !== 1))
      throw Error("Invalid card");
    collection[id] = count;
  }
  function list(key, valid) {
    const a = data[key] ?? [];
    if (!Array.isArray(a) || a.length > 10000 || !a.every(valid)) throw Error("Invalid " + key);
    return union(a);
  }
  const owned = (id) => !!byId(id) && !!collection[id];
  return {
    collection,
    favorites: list("favorites", owned),
    pins: list("pins", owned).slice(0, 3),
    trades: list("trades", (id) => owned(id) && !!costs[byId(id).rarity]),
    daily: list("daily", validDay),
    title: typeof data.title === "string" ? data.title : "",
    badges: list("badges", (key) => typeof key === "string" && /^[a-z0-9]{1,16}$/.test(key)),
  };
}
function blank() {
  return {
    ...validate({ collection: {} }),
    pulls: FREE_PULLS_START,
    nextFreeAt: null,
    redeemed: [],
    sound: true,
  };
}
let readOnly = false;
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return blank();
    const x = JSON.parse(raw);
    if (
      !numberOK(x.pulls) ||
      (x.nextFreeAt != null && (!Number.isSafeInteger(x.nextFreeAt) || x.nextFreeAt < 0)) ||
      !Array.isArray(x.redeemed ?? []) ||
      !(x.redeemed ?? []).every((h) => typeof h === "string")
    )
      throw Error();
    return {
      ...validate(x),
      pulls: x.pulls,
      nextFreeAt: x.nextFreeAt || null,
      redeemed: x.redeemed || [],
      sound: x.sound !== false,
    };
  } catch {
    readOnly = true;
    storageAlert(
      "Storage unavailable or unreadable. Your previous save will stay untouched. Changes in this session are temporary.",
    );
    return blank();
  }
}
let state = load(),
  sfxOn = state.sound,
  filter = "ALL",
  pulling = false,
  busy = false,
  viewId = "",
  tabDate = dayKey();
const owned = (c) => !!state.collection[c.id];
const countBase = () => POOL.filter(owned).length;
const countBonus = () => extras.filter(owned).length;
const petalBalance = (s) =>
  Object.values(s.collection).reduce((n, c) => n + c - 1, 0) +
  s.daily.length -
  s.trades.reduce((n, id) => n + costs[byId(id).rarity], 0);
const petals = () => Math.max(0, petalBalance(state));
function achievements() {
  return [
    ["first", "First spark", "Collect a base card", countBase(), 1, "Summoner", "✧"],
    ["hearts", "Heart keeper", "Favorite 3 cards", state.favorites.length, 3, "Sweetheart", "♥"],
    ["display", "Front row", "Pin 3 cards", state.pins.length, 3, "Curator", "♢"],
    [
      "rare",
      "Velvet touch",
      "Collect a rare card",
      POOL.filter((c) => c.rarity === "R" && owned(c)).length,
      1,
      "Velvet Rose",
      "❀",
    ],
    ["half", "Halfway home", "Collect 18 base cards", countBase(), 18, "Garden Keeper", "☽"],
    [
      "ssr",
      "Starstruck",
      "Collect an SSR",
      POOL.filter((c) => c.rarity === "SSR" && owned(c)).length,
      1,
      "Star Chaser",
      "✵",
    ],
    [
      "cycle",
      "Four seasons",
      "Claim 4 seasonal cards",
      extras.slice(0, 4).filter(owned).length,
      4,
      "Keeper of Seasons",
      "❆",
    ],
    ["crown", "Full collection", "Collect all 36 base cards", countBase(), 36, "Abyssal Royalty", "♕"],
  ];
}
function earn() {
  const earned = [];
  for (const [key, name, , n, goal] of achievements()) {
    if (n >= goal && !state.badges.includes(key)) {
      state.badges.push(key);
      earned.push(name);
    }
  }
  if (state.badges.includes("hearts")) state.collection.b4 = 1;
  if (countBase() === 36) state.collection.b5 = 1;
  return earned;
}
function save() {
  if (readOnly) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    storageAlert("Couldn’t save. Use Backups to export your binder before leaving this page.");
    return false;
  }
}
function commit() {
  const unlocked = earn();
  save();
  render();
  if (unlocked.length) toast("Badge earned · " + unlocked.join(" · "));
}
function panel(title, cls = "") {
  // Pause the reveal when another view covers it.
  $("revealedSlot").querySelector("video")?.pause();
  const dlg = $("panel");
  dlg.className = cls;
  $("panelHeading").textContent = title;
  const body = $("content");
  body.replaceChildren();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  $("dismiss").focus({ preventScroll: true });
  return body;
}
function closePanel() {
  $("panel").close();
}
$("dismiss").onclick = closePanel;
$("panel").onclick = (e) => {
  if (
    e.target === $("panel") &&
    (e.clientX < $("panel").getBoundingClientRect().left ||
      e.clientX > $("panel").getBoundingClientRect().right ||
      e.clientY < $("panel").getBoundingClientRect().top ||
      e.clientY > $("panel").getBoundingClientRect().bottom)
  )
    closePanel();
};
$("panel").onclose = () => {
  viewId = "";
  $("content").replaceChildren();
};
function text(p) {
  return node("p", "copy", p);
}
function cardBack(c) {
  const face = node("span", "backface");
  face.append(
    node("span", "lockmark", "✦"),
    node("span", "sigil", "E"),
    node("small", "", c.num + "  ·  " + c.rarity),
  );
  return face;
}
function mini(c) {
  if (!owned(c)) {
    const slot = node("div", "mini-card locked r-" + c.rarity);
    slot.setAttribute("aria-label", "Locked " + c.num);
    slot.append(cardBack(c));
    return slot;
  }
  const el = button("", () => viewer(c), "mini-card unlocked r-" + c.rarity);
  el.dataset.card = c.id;
  const art = node("span", "mini-art");
  art.append(
    c.sprite !== undefined
      ? sprite(c)
      : c.image
        ? createCardImage(c, "mini-emoji", c.emoji)
        : node("span", "mini-emoji", c.emoji),
  );
  el.append(
    art,
    node("span", "mini-name", c.title),
    node("span", "mini-meta", c.num + " · " + c.rarity),
  );
  if (c.video) art.append(node("span", "movie-label", "▶ Video"));
  if (state.collection[c.id] > 1) el.append(node("span", "mini-count", "×" + state.collection[c.id]));
  if (state.favorites.includes(c.id)) el.append(node("span", "marked", "♥"));
  return el;
}
function actions(c, inside) {
  const row = node("div", "tools");
  function choice(key, yes, no) {
    const active = state[key].includes(c.id);
    const b = button(
      active ? yes : no,
      () => {
        if (!active && key === "pins" && state.pins.length === 3) {
          if (inside) {
            $("pinHint").textContent = "Three cards pinned. Unpin one in Showcase first.";
          } else toast("Three cards pinned. Unpin one in Showcase first.");
          return;
        }
        state[key] = active ? state[key].filter((id) => id !== c.id) : [...state[key], c.id];
        const bonus = !owned(extras[4]) && state.favorites.length >= 3;
        commit();
        refreshActions(c);
        if (bonus) {
          if (inside)
            $("pinHint").textContent = "Secret chibi unlocked! Open the Bonus filter to see it.";
          else toast("Secret chibi unlocked! See Bonus in your binder.");
        }
        const next = $(inside ? "viewerActions" : "stageActions").querySelector("." + key);
        next.focus({ preventScroll: true });
        if (!active) next.classList.add("pop");
      },
      "soft " + key + (active ? " selected" : ""),
    );
    b.setAttribute("aria-pressed", String(active));
    return b;
  }
  row.id = inside ? "viewerActions" : "stageActions";
  row.append(choice("favorites", "♥ Loved", "♡ Favorite"));
  if (inside) row.append(choice("pins", "◆ Unpin", "◇ Pin"));
  else row.append(button("⤢ View", () => viewer(c)));
  return row;
}
let lastCard = null;
function refreshActions(c) {
  if (lastCard === c && $("stageActions")) $("stageActions").replaceWith(actions(c, false));
  if (viewId === c.id && $("viewerActions")) $("viewerActions").replaceWith(actions(c, true));
}
function viewer(c) {
  viewId = c.id;
  const body = panel("Card " + c.num, "viewer");
  const order = all.filter(owned);
  const move = (dir) => viewer(order[(order.indexOf(c) + dir + order.length) % order.length]);
  const nav = node("div", "nav");
  const art = buildCardElement(c, state.collection[c.id] > 1 ? "×" + state.collection[c.id] : "");
  if (order.length > 1) {
    nav.append(
      button("‹ Previous", () => move(-1), "link"),
      node("small", "", order.indexOf(c) + 1 + " / " + order.length),
      button("Next ›", () => move(1), "link"),
    );
  }
  const hint = node("small", "hint");
  hint.id = "pinHint";
  hint.setAttribute("role", "status");
  body.append(art, actions(c, true), hint, nav);
  if (state.badges.includes("crown")) art.classList.add("royal");
}
$("panel").addEventListener("keydown", (e) => {
  if (e.target.tagName === "VIDEO" || !viewId || !$("panel").classList.contains("viewer")) return;
  const links = $("content").querySelectorAll(".nav button");
  if (e.key === "ArrowRight") links[1]?.click();
  if (e.key === "ArrowLeft") links[0]?.click();
});
function renderBook() {
  const filters = {
    ALL: ["All", POOL],
    C: ["Common"],
    R: ["Rare"],
    SR: ["Epic"],
    SSR: ["SSR"],
    B: ["Bonus", extras],
    F: ["♥ Favorites", all.filter((c) => state.favorites.includes(c.id))],
  };
  const list = $("filters");
  list.replaceChildren();
  for (const [key, pair] of Object.entries(filters)) {
    pair[1] ??= POOL.filter((c) => c.rarity === key);
    const b = button(
      pair[0] + " " + (key === "B" ? countBonus() + "/" : "") + pair[1].length,
      () => {
        filter = key;
        renderBook();
        $("filters").querySelector(".active").focus({ preventScroll: true });
      },
      "filter-btn" + (key === filter ? " active" : ""),
    );
    b.dataset.filter = key;
    b.setAttribute("aria-pressed", String(key === filter));
    list.append(b);
  }
  const cards = filters[filter][1];
  $("bookGrid").replaceChildren(...cards.map(mini));
  if (filter === "B")
    $("bookGrid").prepend(
      text(
        "Four free seasonal cards return every year. Favorite three cards to find the gamer. Complete the base binder to meet the queen.",
      ),
    );
  if (!cards.length) $("bookGrid").append(text("Open a card and tap ♡ to keep it here."));
  const title =
    achievements().find((a) => a[0] === state.title && state.badges.includes(a[0]))?.[5] ||
    POOL.find((c) => c.id === state.title && c.type === "TITLE" && owned(c))?.title.replace(
      "Title: ",
      "",
    );
  $("titleDisplay").hidden = !title;
  $("titleDisplay").textContent = title ? "♕  " + title : "";
  $("bookProgress").textContent = countBase() + " / 36";
  $("progress").style.width = (countBase() / 36) * 100 + "%";
  $("exchangeBtn").textContent = "❀ Exchange · " + petals();
  $("medalsBtn").textContent = "✧ Badges · " + state.badges.length;
}
function renderSeason() {
  const i = seasonIndex(),
    c = extras[i],
    box = $("season"),
    claimed = owned(c);
  const today = state.daily.includes(dayKey());
  const preview = node("div", "seasonPic");
  preview.append(sprite(c));
  const info = node("div", "seasonInfo");
  const btn = button(
    claimed ? "View card" : "Claim free card",
    () => {
      if (i !== seasonIndex()) {
        renderSeason();
        return;
      }
      if (!owned(c)) {
        state.collection[c.id] = 1;
        commit();
        playChime("R");
      }
      viewer(c);
    },
    "soft seasonBtn",
  );
  const daily = button(
    today ? "✓ Daily petal claimed" : "❀ Claim daily petal",
    () => {
      if (!state.daily.includes(dayKey())) {
        state.daily.push(dayKey());
        commit();
        toast("One petal saved for the exchange.");
      }
    },
    "link daily",
  );
  daily.disabled = today;
  info.append(
    node("div", "eyebrow", seasonNames[i] + " · Bonus card"),
    node("h2", "", c.title),
    node(
      "p",
      "",
      ["Mar – May", "Jun – Aug", "Sep – Nov", "Dec – Feb"][i] +
        "  ·  " +
        (claimed ? "Collected" : "Seasonal gift"),
    ),
    btn,
    daily,
  );
  box.replaceChildren(preview, info);
}
function profile() {
  const body = panel("My showcase");
  const options = [
    ["", "Garden Visitor"],
    ...achievements()
      .filter((a) => state.badges.includes(a[0]))
      .map((a) => [a[0], a[5]]),
    ...POOL.filter((c) => c.type === "TITLE" && owned(c)).map((c) => [
      c.id,
      c.title.replace("Title: ", ""),
    ]),
  ];
  const sel = node("select");
  sel.setAttribute("aria-label", "Profile title");
  for (const [k, v] of options) sel.add(new Option(v, k, false, k === state.title));
  sel.onchange = () => {
    state.title = sel.value;
    save();
    renderBook();
  };
  const rack = node("div", "rack");
  for (let i = 0; i < 3; i++) {
    const c = byId(state.pins[i]);
    if (c) {
      const wrap = node("div");
      wrap.append(
        mini(c),
        button(
          "Unpin",
          () => {
            state.pins.splice(i, 1);
            commit();
            profile();
          },
          "link",
        ),
      );
      rack.append(wrap);
    } else rack.append(button("＋ Pin", () => choosePin(), "slot"));
  }
  body.append(
    node("div", "eyebrow", "Your title"),
    sel,
    rack,
    text("Pin up to three cards. Your showcase stays on this device."),
    button("Browse badges", badges),
  );
}
function choosePin() {
  const body = panel("Choose a card"),
    grid = node("div", "book-grid");
  for (const c of all.filter((c) => owned(c) && !state.pins.includes(c.id))) {
    const el = mini(c);
    el.onclick = () => {
      if (state.pins.length < 3) state.pins.push(c.id);
      commit();
      profile();
    };
    grid.append(el);
  }
  body.append(
    grid.children.length ? grid : text("Collect a card first, then come back to pin it."),
    button("Back to showcase", profile),
  );
}
function badges() {
  const body = panel("Collector badges");
  body.append(
    text(
      "Each badge unlocks a title for your showcase. Earn Heart keeper and Full collection for two secret chibis.",
    ),
  );
  for (const [key, name, task, n, goal, title, sign] of achievements()) {
    const got = state.badges.includes(key);
    const row = node("div", "award" + (got ? " earned" : "")),
      label = node("div");
    label.append(node("strong", "", name), node("small", "", got ? "Title · " + title : task));
    row.append(node("span", "icon", sign), label, node("b", "", got ? "✓" : n + "/" + goal));
    body.append(row);
  }
  body.append(button("My showcase", profile));
}
function exchange() {
  const body = panel("Petal exchange");
  body.append(
    node("h3", "", "❀ " + petals() + " petals"),
    text(
      "Each duplicate adds one petal. Claim another free each day. Trade petals for a missing card of your choice. Counts keep your lifetime copies. SSR cards are summon-only.",
    ),
  );
  const select = node("select");
  select.setAttribute("aria-label", "Choose a missing card");
  for (const c of POOL.filter((c) => !owned(c) && costs[c.rarity])) {
    select.add(new Option(c.num + " " + c.title + " · " + costs[c.rarity] + " ❀", c.id));
  }
  if (!select.length) {
    body.append(text("All exchange cards collected!"));
    return;
  }
  const go = button("Trade", () => {
    const c = byId(select.value);
    if (!c || owned(c) || !(costs[c.rarity] <= petals())) return exchange();
    const confirm = panel("Confirm trade");
    confirm.append(
      text("Spend " + costs[c.rarity] + " petals on " + c.num + " " + c.title + "?"),
      button("Cancel", exchange),
      button(
        "Confirm trade",
        () => {
          if (owned(c) || !(costs[c.rarity] <= petals())) return exchange();
          state.collection[c.id] = 1;
          state.trades.push(c.id);
          commit();
          viewer(c);
        },
        "soft selected",
      ),
    );
  });
  select.onchange = () => {
    const cost = costs[byId(select.value).rarity];
    go.disabled = cost > petals();
    go.textContent = go.disabled
      ? "Need " + (cost - petals()) + " more petals"
      : "Trade " + cost + " petals";
  };
  select.onchange();
  body.append(select, go);
}
// Merge collections by maximum count so re-importing the same file is idempotent.
// These files never carry pull balances, clocks, redeemable codes or redemption history.
function backups() {
  const body = panel("Binder backups");
  const file = node("input");
  file.type = "file";
  file.accept = ".json,application/json";
  file.hidden = true;
  const result = node("div", "importResult");
  result.setAttribute("role", "status");
  const exp = button(
    "Export binder",
    () => {
      const data = { format: "evelynn-binder", version: 1, ...validate(state) };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = node("a");
      a.href = url;
      a.download = "Evelynn-Binder-" + dayKey() + ".json";
      body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    },
    "soft selected",
  );
  file.onchange = async () => {
    result.replaceChildren();
    const f = file.files[0];
    if (!f) return;
    try {
      if (f.size > 512000) throw Error();
      const data = JSON.parse(await f.text());
      if (data.format !== "evelynn-binder" || data.version !== 1) throw Error();
      const incoming = validate(data);
      if (
        petalBalance(incoming) < 0 ||
        incoming.daily.some((d) => d > dayKey()) ||
        incoming.badges.some((k) => !achievements().some((a) => a[0] === k))
      )
        throw Error();
      result.append(
        text(
          "Found " +
            Object.keys(incoming.collection).length +
            " cards, including bonuses. Merge into this binder?",
        ),
        button(
          "Merge binder",
          () => {
            const merged = validate(state);
            for (const [id, n] of Object.entries(incoming.collection))
              merged.collection[id] = Math.max(merged.collection[id] || 0, n);
            for (const key of ["pins", "favorites", "badges", "trades", "daily"])
              merged[key] = union(merged[key], incoming[key]);
            merged.pins = merged.pins.slice(0, 3);
            if (!merged.title) merged.title = incoming.title;
            if (petalBalance(merged) < 0) {
              result.replaceChildren(
                text(
                  "These saves spent the same petals on different trades. The current binder is unchanged.",
                ),
              );
              return;
            }
            Object.assign(state, merged);
            commit();
            closePanel();
            toast("Binder merged.");
            if (lastCard) refreshActions(lastCard);
          },
          "soft selected",
        ),
      );
    } catch {
      result.replaceChildren(text("That file is not a valid Evelynn binder. Nothing was changed."));
    }
    file.value = "";
  };
  body.append(
    text(
      "This browser holds your collection. Save a copy before clearing site data or switching devices.",
    ),
    exp,
    button("Import JSON", () => file.click()),
    file,
    result,
    text(
      "Includes cards, favorites, badges, showcase and petals. Merging keeps higher copy counts and prioritizes current pins. Pulls, codes and timers stay on their original device.",
    ),
  );
}
function help() {
  const b = panel("How to play");
  b.append(
    text(
      "Start with three free pulls. When you run out, a free pull arrives after 24 hours. No purchase required.",
    ),
    text(
      "Each summon rolls a rarity, then picks a card within that tier. Duplicates earn one petal each. There’s no guaranteed SSR.",
    ),
    text("Common 68% · Rare 23% · Epic 8% · SSR 1%"),
    text(
      "Tap a card to favorite or pin it. Collect a free bonus each season and claim a petal every calendar day. Seasons repeat yearly. Neither bonus cards nor trades change summon odds.",
    ),
    text(
      "Your progress lives in this browser. Use Backups before you move. This game is for adults 18+.",
    ),
    button("View badges", badges),
  );
}
function render() {
  $("pullsLeft").textContent = state.pulls;
  $("pullBtn").textContent = state.pulls ? "✦ Summon ×1" : "How to play";
  $("timerPill").classList.toggle("show", !state.pulls);
  $("sfxBtn").textContent = sfxOn ? "♫ Sound on" : "♫ Sound off";
  $("sfxBtn").setAttribute("aria-pressed", String(sfxOn));
  renderBook();
  renderSeason();
  timer();
}
function timer() {
  if (dayKey() !== tabDate) {
    tabDate = dayKey();
    renderSeason();
  }
  if (state.pulls) {
    $("modalTimer").style.display = "none";
    return;
  }
  if (!state.nextFreeAt) {
    state.nextFreeAt = Date.now() + RESET_MS;
    save();
  }
  if (Date.now() >= state.nextFreeAt) {
    state.pulls = 1;
    state.nextFreeAt = null;
    save();
    render();
    if ($("payModal").classList.contains("open"))
      $("modalTitle").textContent = "Your free pull is ready";
    return;
  }
  const txt = formatCountdown(state.nextFreeAt - Date.now() + 999);
  $("timerText").textContent = txt;
  $("modalTimer").textContent = "Free pull in " + txt;
  $("modalTimer").style.display = "inline-block";
}
function summon() {
  if (pulling || busy) return;
  timer();
  if (!state.pulls) {
    help();
    return;
  }
  pulling = true;
  $("pullBtn").disabled = true;
  const c = rollItem(),
    n = (state.collection[c.id] || 0) + 1;
  state.pulls--;
  state.collection[c.id] = n;
  if (!state.pulls) state.nextFreeAt = Date.now() + RESET_MS;
  // Save the result and the debit together, even if the player closes mid-animation.
  const awards = earn();
  save();
  lastCard = null;
  $("pullsLeft").textContent = state.pulls;
  const orb = $("orbWrap"),
    slot = $("revealedSlot");
  slot.replaceChildren();
  orb.hidden = false;
  orb.className = "orb-wrap shaking r-" + c.rarity;
  playChime("shake");
  setTimeout(
    () => {
      orb.classList.remove("shaking");
      orb.classList.add("flash");
    },
    lowMotion.matches ? 0 : 660,
  );
  setTimeout(
    () => {
      orb.hidden = true;
      lastCard = c;
      try {
        const card = buildCardElement(c, n === 1 ? "NEW!" : "+1 petal");
        card.classList.add("show");
        slot.replaceChildren(card, actions(c, false));
        render();
        burstSparkles(c.rarity);
        playChime(c.rarity);
        if (awards.length) toast("Badge earned · " + awards.join(" · "));
      } finally {
        pulling = false;
        $("pullBtn").disabled = false;
      }
    },
    lowMotion.matches ? 15 : { C: 860, R: 970, SR: 1120, SSR: 1260 }[c.rarity],
  );
}
// Keep the original SHA-256 format and per-browser history. No plaintext codes are saved.
const pay = $("payModal");
function openPayModal() {
  $("modalTitle").textContent = "Packs & codes";
  $("modalSub").textContent =
    "One free pull 24 hours after you run out. Already have a code? Enter it below.";
  $("codeMsg").textContent = "";
  timer();
  pay.classList.add("open");
  document.querySelector(".wrap").inert = true;
  pay.querySelector(".modal").scrollTop = 0;
  pay.querySelector(".modal-close").focus();
}
function closePayModal() {
  if (!pay.classList.contains("open")) return;
  pay.classList.remove("open");
  document.querySelector(".wrap").inert = false;
  $("codeInput").value = "";
  $("codeBtn").focus();
}
async function redeemCode() {
  const input = $("codeInput"),
    msg = $("codeMsg");
  if (busy) return;
  const raw = input.value.trim().toUpperCase();
  if (pulling) {
    msg.textContent = "Finish your current summon first.";
    return;
  }
  if (!raw) {
    msg.textContent = "Enter your code first.";
    return;
  }
  if (!window.crypto?.subtle) {
    msg.textContent = "Use HTTPS or localhost for codes.";
    return;
  }
  if (readOnly) {
    msg.textContent = "Enable browser storage before redeeming.";
    return;
  }
  busy = true;
  try {
    const hash = await sha256Hex(raw);
    if (!pay.classList.contains("open")) return;
    if (state.redeemed.includes(hash)) {
      msg.textContent = "Already redeemed in this browser.";
      return;
    }
    const bonus = HASHED_CODES[hash];
    if (!numberOK(bonus) || !bonus || !numberOK(state.pulls + bonus)) {
      msg.textContent = "Invalid or expired code.";
      return;
    }
    timer();
    const prev = state;
    state = {
      ...state,
      pulls: state.pulls + bonus,
      nextFreeAt: null,
      redeemed: [...state.redeemed, hash],
    };
    if (!save()) {
      state = prev;
      msg.textContent = "Storage error. Code not applied.";
      return;
    }
    render();
    closePayModal();
    toast("Unlocked +" + bonus + " pull" + (bonus === 1 ? "" : "s") + "!");
    playChime("SR");
  } catch {
    msg.textContent = "Unable to check the code. Please try again.";
  } finally {
    busy = false;
  }
}
$("codeInput").onkeydown = (e) => {
  if (e.key === "Enter") redeemCode();
};
pay.onclick = (e) => {
  if (e.target === pay) closePayModal();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closePayModal();
});
$("sfxBtn").onclick = () => {
  state.sound = sfxOn = !sfxOn;
  save();
  render();
  if (sfxOn) playChime("R");
};
$("pullBtn").onclick = summon;
$("codeBtn").onclick = openPayModal;
$("profileBtn").onclick = profile;
$("exchangeBtn").onclick = exchange;
$("medalsBtn").onclick = badges;
$("saveBtn").onclick = backups;
$("ratesLine").onclick = $("helpBtn").onclick = help;
window.addEventListener("storage", (e) => {
  if (e.key !== STORAGE_KEY) return;
  if (pulling || busy) {
    location.reload();
    return;
  }
  state = load();
  sfxOn = state.sound;
  closePanel();
  render();
  if (!pulling) {
    lastCard = null;
    $("revealedSlot").replaceChildren();
    $("orbWrap").hidden = false;
    $("orbWrap").className = "orb-wrap";
  }
});
earn();
render();
setInterval(timer, 1000);
