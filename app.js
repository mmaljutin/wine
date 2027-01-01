// Вход в Supabase, загрузка вин и оценок, кэш для магазина без связи.
"use strict";
(async () => {
  const $ = id => document.getElementById(id);
  const login = $("login"), main = document.querySelector("main");
  const { url, key } = window.CONFIG || {};
  if (!url || !key) { login.hidden = false; $("loginStatus").textContent = "Приложение ещё не настроено (config.js)."; return; }

  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* кэш не обязателен */ } };
  let session = read("session");

  async function auth(grant, body) {
    const r = await fetch(url + "/auth/v1/token?grant_type=" + grant, {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify(body)
    });
    if (!r.ok) throw Object.assign(new Error("auth"), { status: r.status });
    const j = await r.json();
    session = { access: j.access_token, refresh: j.refresh_token, until: Date.now() + j.expires_in * 1000 };
    write("session", session);
  }
  let refreshing = null;
  async function token() {
    if (session.until - Date.now() > 60000) return session.access;
    refreshing ||= auth("refresh_token", { refresh_token: session.refresh }).finally(() => refreshing = null);
    try { await refreshing; }
    catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) signOut(); throw e; }
    return session.access;
  }
  async function api(path, options = {}) {
    const access = await token();
    const r = await fetch(url + "/rest/v1/" + path, {
      ...options, headers: { apikey: key, Authorization: "Bearer " + access, "Content-Type": "application/json", ...options.headers }
    });
    if (!r.ok) throw new Error("api " + r.status);
    const text = await r.text(); // при повторном сохранении база отвечает 200 с пустым телом
    return text ? JSON.parse(text) : null;
  }
  function signOut() {
    for (const k of ["session", "wines", "ratings"]) localStorage.removeItem(k);
    location.reload();
  }

  const asDoc = row => ({ id: row.slug, data: () => ({
    score: row.score == null ? "" : Number(row.score).toFixed(1), note: row.note, name: row.name,
    price: row.price, date: row.rated_on, deleted: row.deleted }) });

  let listener = null, failed = null;
  async function pullRatings() {
    try {
      const rows = await api("ratings?select=*");
      write("ratings", rows);
      listener({ docs: rows.map(asDoc) });
    } catch (e) {
      const cached = read("ratings");
      if (cached) listener({ docs: cached.map(asDoc) });
      failed();
    }
  }
  const db = {
    doc: path => ({ set: async d => {
      const row = { slug: path.split("/")[1], score: d.score ? Number(d.score) : null, note: d.note || "", name: d.name,
        price: d.price, rated_on: d.date, deleted: !!d.deleted };
      await api("ratings?on_conflict=slug", { method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(row) });
      write("ratings", [...(read("ratings") || []).filter(r => r.slug !== row.slug), row]);
    } }),
    collection: () => ({ onSnapshot: (ok, err) => { listener = ok; failed = err; pullRatings(); } })
  };

  const load = async () => {
    const [wines, settings] = await Promise.all([api("wines?select=data"), api("settings?select=key,value")]);
    if (!wines.length) throw new Error("empty");
    return { wines: wines.map(w => w.data).sort((a, b) => a.ord - b.ord), tips: settings.find(s => s.key === "tips")?.value || "" };
  };
  // после возврата из фона: если список вин изменился, перечитать страницу (не теряя несохранённое)
  let checked = Date.now();
  async function refresh(shown) {
    if (Date.now() - checked < 30000) return;
    checked = Date.now();
    try {
      const fresh = JSON.stringify(await load());
      const unsaved = [...document.querySelectorAll(".status")].some(s => s.textContent === "Не сохранено");
      if (fresh !== shown && !unsaved) { write("wines", JSON.parse(fresh)); location.reload(); }
    } catch { /* без связи остаёмся на том, что есть */ }
  }

  async function open() {
    let data = null;
    try {
      data = await load();
      write("wines", data);
    } catch (e) {
      data = read("wines");
      if (!data) { login.hidden = false; $("loginStatus").textContent = "Не удалось загрузить список. Проверьте связь и откройте снова."; return; }
    }
    const shown = JSON.stringify(data);
    const W = [], X = {}, POP = {}, IMG = {}, BEFORE = {}, SAY = {}, LAND = {};
    for (const { w, x, pop, img, before, say, land } of data.wines) {
      const id = w[0];
      W.push(w); X[id] = x;
      if (pop) POP[id] = pop;
      if (img) IMG[id] = img;
      if (before) BEFORE[id] = before;
      if (say) SAY[id] = say;
      if (land) LAND[id] = land;
    }
    $("tips").innerHTML = data.tips; // пишется только из SQL, приложению запись закрыта
    login.hidden = true; main.hidden = false;
    start(W, X, POP, IMG, BEFORE, SAY, LAND, db);
    document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (listener) pullRatings(); refresh(shown); });
  }

  $("logout").onclick = () => { if (confirm("Выйти? Для входа снова понадобится пароль.")) signOut(); };
  login.onsubmit = async e => {
    e.preventDefault();
    $("loginStatus").textContent = "Вхожу…";
    try { await auth("password", { email: $("email").value, password: $("password").value }); }
    catch (err) { $("loginStatus").textContent = err.status ? "Неверная почта или пароль." : "Нет связи."; return; }
    await open();
  };

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
  if (session) await open(); else login.hidden = false;
})();
