const IS_STATIC_HOST =
  window.location.hostname.includes("github.io") ||
  (!["127.0.0.1", "localhost"].includes(window.location.hostname)) ||
  (window.location.port !== "" && window.location.port !== "5000");
const API = IS_STATIC_HOST ? "" : "/api";
const DIRECT_APIS = {
  cheapshark: "https://www.cheapshark.com/api/1.0",
  freetogame: "https://www.freetogame.com/api",
  gamerpower: "https://www.gamerpower.com/api",
};
let currentTab = "deals";
let currentPage = 0;
let stores = {};

const els = {
  grid: document.getElementById("grid"),
  pagination: document.getElementById("pagination"),
  modal: document.getElementById("modal"),
  modalBody: document.getElementById("modal-body"),
  heroTitle: document.getElementById("hero-title"),
  heroSub: document.getElementById("hero-sub"),
  heroStats: document.getElementById("hero-stats"),
};

const FALLBACK_IMAGE = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="#111"/><path d="M0 319L480 0M0 0L480 319" stroke="#292929" stroke-width="2"/><text x="240" y="150" fill="#777" font-family="monospace" font-size="18" text-anchor="middle">NO IMAGE</text><text x="240" y="178" fill="#b30000" font-family="monospace" font-size="14" text-anchor="middle">GAME CATALOG</text></svg>'
);

async function fetchJson(path) {
  if (IS_STATIC_HOST) {
    const [pathname, query = ""] = path.split("?");
    const params = new URLSearchParams(query);
    let dataPath = "";

    if (pathname === "/cheapshark/deals") dataPath = "./data/deals.json";
    else if (pathname === "/cheapshark/stores") dataPath = "./data/stores.json";
    else if (pathname === "/freetogame/games") dataPath = "./data/freetogame.json";
    else if (pathname === "/gamerpower/giveaways") dataPath = "./data/gamerpower.json";

    if (dataPath) {
      const res = await fetch(dataPath, { cache: "no-store" });
      if (!res.ok) throw new Error(`Не удалось загрузить локальные данные (HTTP ${res.status})`);
      let data = await res.json();
      if (!Array.isArray(data)) data = [];

      if (data.length === 0) {
        let fallbackUrl = "";
        if (pathname === "/cheapshark/deals") fallbackUrl = `${DIRECT_APIS.cheapshark}/deals?${params}`;
        else if (pathname === "/cheapshark/stores") fallbackUrl = `${DIRECT_APIS.cheapshark}/stores`;
        else if (pathname === "/freetogame/games") fallbackUrl = `${DIRECT_APIS.freetogame}/games?${params}`;
        else if (pathname === "/gamerpower/giveaways") fallbackUrl = `${DIRECT_APIS.gamerpower}/giveaways?${params}`;

        if (fallbackUrl) {
          try {
            const fallbackResponse = await fetch(fallbackUrl);
            if (fallbackResponse.ok) {
              const fallbackData = await fallbackResponse.json();
              if (Array.isArray(fallbackData)) data = fallbackData;
            }
          } catch (error) {
            console.warn("Direct API fallback failed", error);
          }
        }
      }

      if (pathname === "/cheapshark/deals") {
        const title = (params.get("title") || "").trim().toLowerCase();
        const storeID = params.get("storeID") || "";
        const onSale = params.get("onSale") || "";
        data = data.filter(item => {
          const titleMatch = !title || String(item.title || "").toLowerCase().includes(title);
          const storeMatch = !storeID || String(item.storeID || "") === storeID;
          const saleMatch = !onSale || item.isOnSale === "1" || item.isOnSale === 1;
          return titleMatch && storeMatch && saleMatch;
        });
      } else if (pathname === "/freetogame/games") {
        const platform = params.get("platform") || "";
        const category = params.get("category") || "";
        data = data.filter(item => {
          const platformMatch = !platform || String(item.platform || "").toLowerCase().includes(platform);
          const categoryMatch = !category || String(item.genre || "").toLowerCase().includes(category);
          return platformMatch && categoryMatch;
        });
      } else if (pathname === "/gamerpower/giveaways") {
        const type = params.get("type") || "";
        const platform = params.get("platform") || "";
        data = data.filter(item => {
          const typeMatch = !type || String(item.type || "").toLowerCase() === type.toLowerCase();
          const platformMatch = !platform || String(item.platforms || "").toLowerCase().includes(platform);
          return typeMatch && platformMatch;
        });
      }
      return data;
    }
  }

  let url = `${API}${path}`;
  if (IS_STATIC_HOST) {
    if (path.startsWith("/cheapshark/")) {
      url = `${DIRECT_APIS.cheapshark}${path.replace("/cheapshark", "")}`;
    } else if (path.startsWith("/freetogame/")) {
      url = `${DIRECT_APIS.freetogame}${path.replace("/freetogame", "")}`;
    } else if (path.startsWith("/gamerpower/")) {
      url = `${DIRECT_APIS.gamerpower}${path.replace("/gamerpower", "")}`;
    }
  }
  const res = await fetch(url, { headers: { "X-Requested-With": "XMLHttpRequest" } });
  if (!res.ok) throw new Error(`Сервис вернул HTTP ${res.status}`);
  const data = await res.json();
  if (data && data.error) throw new Error(data.error);
  return data;
}

async function loadStores() {
  try {
    const data = await fetchJson("/cheapshark/stores");
    data.forEach((s) => { stores[s.storeID] = s.storeName; });
  } catch (e) {
    console.warn("stores load failed", e);
  }
}

function storeName(id) {
  return stores[id] || `Store ${id}`;
}

function esc(html) {
  const d = document.createElement("div");
  d.textContent = html == null ? "" : String(html);
  return d.innerHTML;
}

function toFloat(val) {
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : 0;
}

function worthText(val) {
  const text = val == null ? "" : String(val).trim();
  return text ? text.replace(/^\$/, "") : "0";
}

function priceText(deal) {
  const sale = toFloat(deal.salePrice);
  const norm = toFloat(deal.normalPrice);
  const savingsRaw = deal.savings == null ? null : String(deal.savings).replace("%", "");
  const save = savingsRaw == null ? Math.max(0, norm - sale) : toFloat(savingsRaw);
  return `
    <div class="card-price">$${sale.toFixed(2)}</div>
    ${norm > sale ? `<span class="card-price-old">$${norm.toFixed(2)}</span><span class="tag">-${save.toFixed(0)}%</span>` : `<span class="tag">БЕЗ СКИДКИ</span>`}
    <div style="font-size:10px;color:var(--muted);margin-top:4px;">${storeName(deal.storeID)}</div>
  `;
}

function tagHtml(t) {
  return `<span class="tag">${esc(t)}</span>`;
}

function renderCard(game) {
  try {
    const type = game.type || "deal";
    const source = game.source || type;
    let img = game.thumb || game.thumbnail || game.image || "";
    if (!img && game.images && game.images.icon) img = game.images.icon;
    if (!img) img = FALLBACK_IMAGE;

    let title = game.title || game.name || "Неизвестная игра";
    let meta = "";
    let tags = [];
    let badge = "";

    if (type === "deal") {
      const metaScore = game.metacriticScore ? `Metacritic: ${esc(game.metacriticScore)}` : "";
      const dealRating = game.dealRating ? `Оценка сделки: ${esc(game.dealRating)}/10` : "";
      meta = `<span>${metaScore}</span><span>${dealRating}</span>`;
      const savePct = game.savings == null ? "" : String(game.savings).replace("%", "");
      tags = [savePct ? `${savePct}% скидка` : "Скидка"];
      if (game.isOnSale) tags.push("Распродажа");
      badge = `<div class="card-class">ПЛАТНО</div>`;
    } else if (type === "ftg") {
      meta = `<span>${esc(game.genre || "")}</span><span>${esc(game.platform || "")}</span>`;
      tags = [esc(game.category || ""), esc(game.platform || "")];
      badge = `<div class="card-class">БЕСПЛАТНО</div>`;
    } else if (type === "gp") {
      const platforms = game.platforms ? String(game.platforms).split(",").map(p => p.trim()).join(", ") : "";
      meta = `<span>${esc(game.giveawayType || "")}</span><span>${esc(platforms)}</span>`;
      tags = [esc(game.giveawayType || ""), `Стоимость: $${esc(worthText(game.worth))}`];
      badge = `<div class="card-class">РАЗДАЧА</div>`;
    }

    const num = game.dealID != null ? game.dealID : game.id;
    const detailUrl = `/game/${source}?id=${esc(num)}`;

    return `
      <article class="card" data-id="${esc(num)}" data-source="${esc(source)}">
        ${badge}
        <img class="card-img" src="${esc(img)}" alt="${esc(title)}" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">
        <div class="card-title">${esc(title)}</div>
        <div class="card-meta">${meta}</div>
        <div class="card-tags">${tags.map(tagHtml).join("")}</div>
        ${type === "deal" ? `<div style="margin-top:auto;">${priceText(game)}</div>` : ""}
      </article>
    `;
  } catch (e) {
    console.error("renderCard failed", e, game);
    return `<article class="card" style="color:var(--red-bright);text-align:center;padding:20px;">Ошибка отрисовки карточки</article>`;
  }
}

function attachCardHandlers(list) {
  const cards = els.grid.querySelectorAll(".card");
  cards.forEach((card, i) => {
    const game = list[i];
    if (!game) return;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      openDetail(game);
    };
    card.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openDetail(game);
      }
    };
  });
}

function renderPagination(total, pageSize, onPageChange) {
  const wrap = els.pagination;
  wrap.innerHTML = "";
  if (total === 0 && currentPage === 0) return;

  const prev = document.createElement("button");
  prev.textContent = "← НАЗАД";
  prev.disabled = currentPage === 0;
  prev.onclick = (e) => {
    e.preventDefault();
    if (currentPage > 0) {
      currentPage -= 1;
      onPageChange();
    }
  };
  wrap.appendChild(prev);

  const indicator = document.createElement("button");
  indicator.className = "active";
  indicator.textContent = `СТРАНИЦА ${currentPage + 1}`;
  indicator.disabled = true;
  wrap.appendChild(indicator);

  const next = document.createElement("button");
  next.textContent = "ДАЛЕЕ →";
  next.disabled = total < pageSize;
  next.onclick = (e) => {
    e.preventDefault();
    if (total >= pageSize) {
      currentPage += 1;
      onPageChange();
    }
  };
  wrap.appendChild(next);
}

function showLoader(show) {
  if (show) {
    els.grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px;">ЗАГРУЗКА ДОСЬЕ...</div>`;
  }
}

function setError(msg) {
  els.grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--red-bright);padding:40px;">ОШИБКА: ${esc(msg)}</div>`;
  els.heroStats.textContent = "0 РЕЗУЛЬТАТОВ";
  els.pagination.innerHTML = "";
}

function setNoResults(message = "По заданным фильтрам ничего не найдено") {
  els.grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px;">${esc(message)}</div>`;
  els.pagination.innerHTML = "";
}

async function switchTab(tab) {
  currentTab = tab;
  currentPage = 0;
  const url = new URL(location.href);
  if (tab === "deals") url.searchParams.delete("tab");
  else url.searchParams.set("tab", tab);
  history.replaceState({}, "", `${url.pathname}${url.search}`);
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tab));
  ["controls-deals", "controls-freetogame", "controls-gamerpower"].forEach(id => {
    document.getElementById(id).style.display = id === `controls-${tab}` ? "block" : "none";
  });
  if (tab === "deals") {
    els.heroTitle.textContent = "ПЛАТНЫЕ ПК-ИГРЫ";
    els.heroSub.textContent = "Поиск по названиям, обложки и актуальные цены";
    await loadDeals();
  } else if (tab === "freetogame") {
    els.heroTitle.textContent = "БЕСПЛАТНЫЕ ПК-ИГРЫ";
    els.heroSub.textContent = "Описания, скриншоты, издатели и системные требования";
    await loadFtg();
  } else if (tab === "gamerpower") {
    els.heroTitle.textContent = "БЕСПЛАТНО СЕЙЧАС";
    els.heroSub.textContent = "Активные раздачи игр от GamerPower";
    await loadGp();
  }
}

async function loadDeals() {
  showLoader(true);
  const title = document.getElementById("search-deals") ? document.getElementById("search-deals").value.trim() : "";
  const storeID = document.getElementById("store-filter") ? document.getElementById("store-filter").value : "";
  const onSale = document.getElementById("onsale-filter") ? document.getElementById("onsale-filter").value : "";
  const pageSize = 60;
  const params = new URLSearchParams({ pageSize: String(pageSize), pageNumber: String(currentPage), sortBy: "Savings", desc: "1" });
  if (title) params.set("title", title);
  if (storeID) params.set("storeID", storeID);
  if (onSale) params.set("onSale", onSale);

  try {
    const data = await fetchJson(`/cheapshark/deals?${params}`);
    const list = Array.isArray(data) ? data : [];
    const normalizedList = list.map(d => ({ ...d, type: "deal", source: "cheapshark" }));
    if (normalizedList.length === 0) {
      setNoResults(currentPage > 0 ? "На этой странице больше нет результатов" : "По заданным фильтрам ничего не найдено");
    } else {
      els.grid.innerHTML = normalizedList.map(d => renderCard(d)).join("");
      attachCardHandlers(normalizedList);
    }
    els.heroStats.textContent = `${list.length} РЕЗУЛЬТАТОВ`;
    renderPagination(list.length, pageSize, loadDeals);
  } catch (e) {
    setError(e.message);
  } finally {
    showLoader(false);
  }
}

async function loadFtg() {
  showLoader(true);
  const platform = document.getElementById("ftg-platform") ? document.getElementById("ftg-platform").value : "";
  const category = document.getElementById("ftg-category") ? document.getElementById("ftg-category").value : "";
  const search = document.getElementById("search-ftg") ? document.getElementById("search-ftg").value.trim().toLowerCase() : "";
  const params = new URLSearchParams();
  if (platform) params.set("platform", platform);
  if (category) params.set("category", category);

  try {
    const data = await fetchJson(`/freetogame/games?${params}`);
    const sourceList = Array.isArray(data) ? data : [];
    const list = search
      ? sourceList.filter(g => `${g.title || ""} ${g.short_description || ""} ${g.genre || ""}`.toLowerCase().includes(search))
      : sourceList;
    const normalizedList = list.map(g => ({ ...g, type: "ftg", source: "freetogame" }));
    if (normalizedList.length === 0) setNoResults();
    else {
      els.grid.innerHTML = normalizedList.map(g => renderCard(g)).join("");
      attachCardHandlers(normalizedList);
    }
    els.heroStats.textContent = `${normalizedList.length} РЕЗУЛЬТАТОВ`;
    els.pagination.innerHTML = "";
  } catch (e) {
    setError(e.message);
  } finally {
    showLoader(false);
  }
}

async function loadGp() {
  showLoader(true);
  const type = document.getElementById("gp-type") ? document.getElementById("gp-type").value : "";
  const platform = document.getElementById("gp-platform") ? document.getElementById("gp-platform").value : "";
  const search = document.getElementById("search-gp") ? document.getElementById("search-gp").value.trim().toLowerCase() : "";
  const params = new URLSearchParams();
  if (!type) params.set("type", "game");
  else if (type) params.set("type", type);
  if (platform) params.set("platform", platform);

  try {
    const data = await fetchJson(`/gamerpower/giveaways?${params}`);
    const sourceList = Array.isArray(data) ? data : [];
    let freeList = sourceList;
    if (search) {
      freeList = freeList.filter(g =>
        `${g.title || ""} ${g.description || ""} ${g.platforms || ""}`.toLowerCase().includes(search)
      );
    }
    const normalizedList = freeList.map(g => ({
      ...g,
      giveawayType: g.type || "",
      type: "gp",
      source: "gamerpower",
    }));
    if (normalizedList.length === 0) setNoResults();
    else {
      els.grid.innerHTML = normalizedList.map(g => renderCard(g)).join("");
      attachCardHandlers(normalizedList);
    }
    els.heroStats.textContent = `${normalizedList.length} БЕСПЛАТНЫХ РАЗДАЧ`;
    els.pagination.innerHTML = "";
  } catch (e) {
    setError(e.message);
  } finally {
    showLoader(false);
  }
}

function openDetail(game) {
  let body = "";
  if (game.type === "deal") {
    const sale = toFloat(game.salePrice);
    const norm = toFloat(game.normalPrice);
    const save = norm > 0 ? ((norm - sale) / norm * 100).toFixed(0) : 0;
    body = `
      <h2>${esc(game.title)}</h2>
      <div class="dossier">
        <div class="field"><span class="k">Источник</span><span>CheapShark</span></div>
        <div class="field"><span class="k">Магазин</span><span>${storeName(game.storeID)}</span></div>
        <div class="field"><span class="k">Цена со скидкой</span><span class="content" style="color:var(--amber);font-weight:bold">$${sale.toFixed(2)}</span></div>
        <div class="field"><span class="k">Обычная цена</span><span>$${norm.toFixed(2)}</span></div>
        <div class="field"><span class="k">Экономия</span><span>${save}%</span></div>
        <div class="field"><span class="k">Оценка сделки</span><span>${game.dealRating || "—"}/10</span></div>
        <div class="field"><span class="k">Metacritic</span><span>${game.metacriticScore || "—"}</span></div>
        <div class="field"><span class="k">ID сделки</span><span>${esc(game.dealID)}</span></div>
      </div>
      <div class="content"><strong>Описание:</strong> ${esc(game.description || "Описание недоступно.")}</div>
      <div class="modal-actions">
        <a href="https://www.cheapshark.com/redirect?dealID=${esc(game.dealID)}" target="_blank">Купить в магазине</a>
        ${IS_STATIC_HOST ? "" : `<a href="./game/cheapshark?id=${esc(game.dealID)}">Открыть страницу игры</a>`}
      </div>
    `;
  } else if (game.type === "ftg") {
    body = `
      <h2>${esc(game.title)}</h2>
      <div class="dossier">
        <div class="field"><span class="k">Источник</span><span>FreeToGame</span></div>
        <div class="field"><span class="k">Жанр</span><span>${esc(game.genre)}</span></div>
        <div class="field"><span class="k">Платформа</span><span>${esc(game.platform)}</span></div>
        <div class="field"><span class="k">Издатель</span><span>${esc(game.publisher)}</span></div>
        <div class="field"><span class="k">Разработчик</span><span>${esc(game.developer)}</span></div>
        <div class="field"><span class="k">Дата выхода</span><span>${esc(game.release_date)}</span></div>
        <div class="field"><span class="k">ID игры</span><span>${esc(game.id)}</span></div>
      </div>
      <div class="content"><strong>Описание:</strong> ${esc(game.short_description || "Описание недоступно.")}</div>
      <div class="screenshot-row">${(game.screenshots || []).map(s => `<img src="${esc(s.url)}" alt="screenshot">`).join("")}</div>
      <div class="modal-actions">
        <a href="${esc(game.freetogame_profile_url)}" target="_blank">Страница на FreeToGame</a>
        ${IS_STATIC_HOST ? "" : `<a href="./game/freetogame?id=${esc(game.id)}">Открыть страницу игры</a>`}
      </div>
    `;
  } else if (game.type === "gp") {
    body = `
      <h2>${esc(game.title)}</h2>
      <div class="dossier">
        <div class="field"><span class="k">Источник</span><span>GamerPower</span></div>
        <div class="field"><span class="k">Тип</span><span>${esc(game.giveawayType || game.type)}</span></div>
        <div class="field"><span class="k">Платформы</span><span>${esc(game.platforms)}</span></div>
        <div class="field"><span class="k">Оригинальная стоимость</span><span>$${esc(worthText(game.worth))}</span></div>
        <div class="field"><span class="k">Опубликовано</span><span>${esc(game.published_date)}</span></div>
        <div class="field"><span class="k">Завершается</span><span>${esc(game.end_date)}</span></div>
        <div class="field"><span class="k">ID раздачи</span><span>${esc(game.id)}</span></div>
      </div>
      <div class="content">${esc(game.description || "")}</div>
      <div class="content" style="margin-top:10px;"><strong>Инструкция:</strong> ${esc(game.instructions || "—")}</div>
      <div class="modal-actions">
        <a href="${esc(game.open_giveaway_url)}" target="_blank">Получить игру</a>
        ${game.image ? `<img src="${esc(game.image)}" style="width:100%;max-width:300px;margin-top:10px;border:1px solid var(--border)">` : ""}
        ${IS_STATIC_HOST ? "" : `<a href="./game/gamerpower?id=${esc(game.id)}">Открыть страницу игры</a>`}
      </div>
    `;
  }
  els.modalBody.innerHTML = body;
  els.modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  els.modal.classList.remove("open");
  document.body.style.overflow = "";
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

// Enter key search
["search-deals", "search-ftg", "search-gp"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (currentTab === "deals") loadDeals();
      else if (currentTab === "freetogame") loadFtg();
      else loadGp();
    }
  });
});

loadStores().then(() => {
  const tab = new URLSearchParams(location.search).get("tab");
  if (["deals", "freetogame", "gamerpower"].includes(tab)) {
    switchTab(tab);
  } else {
    switchTab("deals");
  }
});
