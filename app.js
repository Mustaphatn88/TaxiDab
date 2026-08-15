(function () {
  "use strict";

  var DB_KEY = "taxidab_entries_v1";
  var PREFS_KEY = "taxidab_prefs_v1";

  var STATUS_META = {
    work: { emoji: "\uD83D\uDE95", label: "Travail", cls: "st-work" },
    rest: { emoji: "\uD83C\uDF19", label: "Repos", cls: "st-rest" },
    breakdown: { emoji: "\uD83D\uDD27", label: "Panne", cls: "st-breakdown" }
  };

  var entries = load(DB_KEY, []);
  var prefs = load(PREFS_KEY, { restDays: 6, breakdownDays: 2 });
  var currentStatus = "work";
  var confirmId = null;
  var confirmTimer = null;
  var toastTimer = null;

  var els = {
    headerDate: $("#headerDate"),
    statusSelector: $("#statusSelector"),
    inRecette: $("#inRecette"),
    inFuel: $("#inFuel"),
    inPersonal: $("#inPersonal"),
    valNetPatron: $("#valNetPatron"),
    valNetChauffeur: $("#valNetChauffeur"),
    btnSave: $("#btnSave"),
    bottomNav: $("#bottomNav"),
    toast: $("#toast"),
    monthNet: $("#monthNet"),
    badgeActive: $("#badgeActive"),
    monthMeta: $("#monthMeta"),
    monthPatron: $("#monthPatron"),
    monthFuel: $("#monthFuel"),
    monthRecette: $("#monthRecette"),
    barWork: $("#barWork"),
    barRest: $("#barRest"),
    barBreakdown: $("#barBreakdown"),
    cntWork: $("#cntWork"),
    cntRest: $("#cntRest"),
    cntBreakdown: $("#cntBreakdown"),
    historyList: $("#historyList"),
    historyEmpty: $("#historyEmpty"),
    avgDaily: $("#avgDaily"),
    avgSource: $("#avgSource"),
    cntRestDays: $("#cntRestDays"),
    cntBreakdownDays: $("#cntBreakdownDays"),
    forecastCard: $("#forecastCard"),
    forecastValue: $("#forecastValue"),
    forecastMeta: $("#forecastMeta"),
    forecastNotice: $("#forecastNotice")
  };

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function persist() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(entries));
    } catch (e) {}
  }

  function persistPrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function monthKey() {
    return todayKey().slice(0, 7);
  }

  function fmtDisplayDate(key) {
    var parts = key.split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  }

  function parseNum(raw) {
    if (raw === null || raw === undefined) return 0;
    var clean = String(raw).trim().replace(/\s+/g, "").replace(",", ".");
    var n = parseFloat(clean);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function fmt(n) {
    return n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " DT";
  }

  function sum(list, key) {
    return list.reduce(function (acc, e) {
      return acc + (e[key] || 0);
    }, 0);
  }

  function compute(recette, fuel, personal) {
    var partChauffeur = recette / 3;
    var partPatron = (recette / 3) * 2;
    return {
      partChauffeur: partChauffeur,
      partPatron: partPatron,
      netPatron: partPatron - fuel,
      netChauffeur: partChauffeur - personal
    };
  }

  function sortEntries() {
    entries.sort(function (a, b) {
      if (a.date === b.date) {
        return String(b.id).localeCompare(String(a.id));
      }
      return String(b.date).localeCompare(String(a.date));
    });
  }

  function toast(message, tone) {
    els.toast.textContent = message;
    els.toast.dataset.tone = tone || "ok";
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("show");
    }, 2400);
  }

  function setValue(el, text) {
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  function refreshLive() {
    var recette = parseNum(els.inRecette.value);
    var fuel = parseNum(els.inFuel.value);
    var personal = parseNum(els.inPersonal.value);
    var r = compute(recette, fuel, personal);
    setValue(els.valNetPatron, fmt(r.netPatron));
    setValue(els.valNetChauffeur, fmt(r.netChauffeur));
  }

  function handleSave() {
    var recette = parseNum(els.inRecette.value);
    if (currentStatus === "work" && recette <= 0) {
      toast("\u26A0 Entrez d'abord votre recette totale", "warn");
      els.inRecette.focus();
      return;
    }
    var fuel = parseNum(els.inFuel.value);
    var personal = parseNum(els.inPersonal.value);
    var r = compute(recette, fuel, personal);
    var key = todayKey();
    var meta = STATUS_META[currentStatus];
    entries.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      date: key,
      label: fmtDisplayDate(key),
      status: currentStatus,
      recette: recette,
      fuel: fuel,
      personal: personal,
      partChauffeur: r.partChauffeur,
      partPatron: r.partPatron,
      netPatron: r.netPatron,
      netChauffeur: r.netChauffeur
    });
    sortEntries();
    persist();
    els.btnSave.classList.add("saved");
    setTimeout(function () {
      els.btnSave.classList.remove("saved");
    }, 700);
    toast("\u2713 Journ\u00E9e " + (currentStatus === "work" ? "de travail" : meta.label.toLowerCase()) + " enregistr\u00E9e");
    els.inRecette.value = "";
    els.inFuel.value = "";
    els.inPersonal.value = "";
    refreshLive();
  }

  var SCREEN_INDEX = { "screen-fast": 0, "screen-dash": 1, "screen-copilot": 2 };

  function showScreen(id) {
    $$(".screen").forEach(function (s) {
      var on = s.id === id;
      s.classList.toggle("active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
    });
    $$(".nav-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.screen === id);
    });
    els.bottomNav.dataset.active = String(SCREEN_INDEX[id] || 0);
    if (id === "screen-dash") renderDashboard();
    if (id === "screen-copilot") renderCopilot();
  }

  function entriesOfMonth() {
    var mk = monthKey();
    return entries.filter(function (e) {
      return String(e.date).indexOf(mk) === 0;
    });
  }

  function renderDashboard() {
    var month = entriesOfMonth();
    var net = sum(month, "netChauffeur");
    var patron = sum(month, "partPatron");
    var fuel = sum(month, "fuel");
    var recette = sum(month, "recette");

    setValue(els.monthNet, fmt(net));
    var active = net > 0;
    els.badgeActive.classList.toggle("on", active);
    els.badgeActive.textContent = active ? "\u2191 ACTIF" : "INACTIF";
    els.monthMeta.textContent =
      month.length === 0
        ? "Enregistrez votre premi\u00E8re journ\u00E9e"
        : month.length + " journ\u00E9e" + (month.length > 1 ? "s" : "") + " ce mois";
    setValue(els.monthPatron, fmt(patron));
    setValue(els.monthFuel, fmt(fuel));
    setValue(els.monthRecette, fmt(recette));

    var counts = { work: 0, rest: 0, breakdown: 0 };
    entries.forEach(function (e) {
      if (counts[e.status] !== undefined) counts[e.status]++;
    });
    var total = Math.max(1, entries.length);
    els.barWork.style.width = ((counts.work / total) * 100).toFixed(1) + "%";
    els.barRest.style.width = ((counts.rest / total) * 100).toFixed(1) + "%";
    els.barBreakdown.style.width = ((counts.breakdown / total) * 100).toFixed(1) + "%";
    els.cntWork.textContent = counts.work + " j";
    els.cntRest.textContent = counts.rest + " j";
    els.cntBreakdown.textContent = counts.breakdown + " j";

    renderHistory();
  }

  function renderHistory() {
    els.historyList.innerHTML = "";
    if (entries.length === 0) {
      els.historyEmpty.style.display = "";
      return;
    }
    els.historyEmpty.style.display = "none";
    entries.forEach(function (entry, i) {
      var meta = STATUS_META[entry.status] || STATUS_META.work;
      var label = entry.label || fmtDisplayDate(entry.date);
      var card = document.createElement("div");
      card.className = "entry";
      card.dataset.id = entry.id;
      card.style.animationDelay = Math.min(i * 45, 400) + "ms";
      card.innerHTML =
        '<div class="entry-top">' +
        '<div class="entry-date">' +
        "<strong>" + label + "</strong>" +
        '<span class="entry-status ' + meta.cls + '">' + meta.emoji + " " + meta.label + "</span>" +
        "</div>" +
        '<button type="button" class="entry-del" aria-label="Supprimer">\uD83D\uDDD1\uFE0F</button>' +
        "</div>" +
        '<div class="entry-grid">' +
        "<span>Recette</span><b>" + fmt(entry.recette || 0) + "</b>" +
        "<span>Part patron</span><b>" + fmt(entry.partPatron || 0) + "</b>" +
        "<span>Carburant</span><b>" + fmt(entry.fuel || 0) + "</b>" +
        '<span>Mon net</span><b class="cell-net">' + fmt(entry.netChauffeur || 0) + "</b>" +
        "</div>";
      card.querySelector(".entry-del").addEventListener("click", function () {
        handleDelete(entry.id, card);
      });
      els.historyList.appendChild(card);
    });
  }

  function handleDelete(id, card) {
    if (confirmId === id) {
      clearTimeout(confirmTimer);
      confirmId = null;
      ejectEntry(id, card);
      return;
    }
    confirmId = id;
    card.classList.add("confirm");
    card.querySelector(".entry-del").textContent = "\u2713 Supprimer";
    confirmTimer = setTimeout(function () {
      card.classList.remove("confirm");
      card.querySelector(".entry-del").textContent = "\uD83D\uDDD1\uFE0F";
      confirmId = null;
    }, 4000);
  }

  function ejectEntry(id, card) {
    var h = card.offsetHeight;
    card.style.height = h + "px";
    card.classList.add("eject");
    card.style.height = "0px";
    card.style.marginBottom = "0px";
    card.style.padding = "0px";
    card.style.borderWidth = "0px";
    setTimeout(function () {
      entries = entries.filter(function (e) {
        return e.id !== id;
      });
      persist();
      renderDashboard();
      toast("\uD83D\uDDD1\uFE0F Journ\u00E9e supprim\u00E9e", "warn");
    }, 380);
  }

  function renderCopilot() {
    var workDays = entries.filter(function (e) {
      return e.status === "work";
    });
    var avg =
      workDays.length > 0
        ? sum(workDays, "netChauffeur") / workDays.length
        : 0;

    setValue(els.avgDaily, fmt(avg));
    els.avgSource.textContent =
      workDays.length > 0
        ? "Bas\u00E9 sur " + workDays.length + " journ\u00E9e" + (workDays.length > 1 ? "s" : "") + " de travail enregistr\u00E9e" + (workDays.length > 1 ? "s" : "")
        : "Aucune journ\u00E9e de travail enregistr\u00E9e";

    els.cntRestDays.textContent = String(prefs.restDays);
    els.cntBreakdownDays.textContent = String(prefs.breakdownDays);

    if (workDays.length < 3) {
      els.forecastCard.classList.add("hidden");
      els.forecastNotice.classList.remove("hidden");
      return;
    }

    els.forecastCard.classList.remove("hidden");
    els.forecastNotice.classList.add("hidden");
    var workDaysForecast = Math.max(0, 30 - prefs.restDays - prefs.breakdownDays);
    setValue(els.forecastValue, fmt(workDaysForecast * avg));
    els.forecastMeta.textContent =
      "\u2248 " + workDaysForecast + " jours de travail \u00D7 " + fmt(avg);
  }

  function adjustCounter(key, dir) {
    var next = Math.min(29, Math.max(0, (prefs[key] || 0) + dir));
    prefs[key] = next;
    persistPrefs();
    renderCopilot();
  }

  function bindEvents() {
    [els.inRecette, els.inFuel, els.inPersonal].forEach(function (input) {
      input.addEventListener("input", refreshLive);
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") handleSave();
      });
    });

    els.btnSave.addEventListener("click", handleSave);

    $$(".seg-btn", els.statusSelector).forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (currentStatus === btn.dataset.status) return;
        currentStatus = btn.dataset.status;
        $$(".seg-btn", els.statusSelector).forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        els.statusSelector.dataset.status = currentStatus;
        var meta = STATUS_META[currentStatus];
        toast(meta.emoji + " Mode " + meta.label);
      });
    });

    $$(".nav-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showScreen(btn.dataset.screen);
      });
    });

    $$(".counter-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        adjustCounter(btn.dataset.key, parseInt(btn.dataset.dir, 10));
      });
    });
  }

  function init() {
    sortEntries();
    var d = new Date();
    var week = d.toLocaleDateString("fr-FR", { weekday: "long" });
    els.headerDate.textContent =
      week.charAt(0).toUpperCase() +
      week.slice(1) +
      d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    bindEvents();
    refreshLive();
    renderDashboard();
    renderCopilot();
    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      navigator.serviceWorker.register("service-worker.js").catch(function () {});
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
