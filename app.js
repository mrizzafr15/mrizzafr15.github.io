(function () {
  "use strict";

  function formatRp(num) {
    var val = Math.round(Number(num) || 0);
    var sign = val < 0 ? "-" : "";
    return sign + "Rp" + Math.abs(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function formatPct(num) {
    var val = Number(num) || 0;
    return val.toFixed(1).replace(".", ",") + "%";
  }

  function roundupHundred(num) {
    if (!isFinite(num) || num <= 0) return 0;
    return Math.ceil(num / 100) * 100;
  }

  function numVal(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback || 0;
    var parsed = parseFloat(String(el.value).replace(",", "."));
    return isFinite(parsed) ? parsed : (fallback || 0);
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function bindCopy(btnId, feedbackId, getSummary) {
    var btn = document.getElementById(btnId);
    var fb = document.getElementById(feedbackId);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var text = getSummary();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          if (fb) fb.textContent = "Ringkasan disalin.";
          setTimeout(function () { if (fb) fb.textContent = ""; }, 2500);
        }).catch(function () {
          fallbackCopy(text, fb);
        });
      } else {
        fallbackCopy(text, fb);
      }
    });
  }

  function fallbackCopy(text, fb) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      if (fb) fb.textContent = "Ringkasan disalin.";
      setTimeout(function () { if (fb) fb.textContent = ""; }, 2500);
    } catch (e) {
      if (fb) fb.textContent = "Gagal menyalin otomatis.";
    }
    document.body.removeChild(ta);
  }

  // ---------------------------------------------------------------------------
  // 1. SEARCH / FILTER DIRECTORY (+ CATEGORY PILLS)
  // ---------------------------------------------------------------------------
  function initSearch() {
    var input = document.getElementById("calc-search");
    if (!input) return;
    var items = Array.prototype.slice.call(document.querySelectorAll("[data-search-item]"));
    var counter = document.getElementById("search-count");
    var catBtns = Array.prototype.slice.call(document.querySelectorAll("[data-cat-filter]"));
    var activeCat = "semua";

    function applyFilter() {
      var q = input.value.trim().toLowerCase();
      var visible = 0;
      items.forEach(function (el) {
        var hay = (el.getAttribute("data-search-item") || "").toLowerCase();
        var cat = (el.getAttribute("data-cat") || "").toLowerCase();
        var matchCat = activeCat === "semua" || cat === activeCat;
        var matchQ = !q || hay.indexOf(q) !== -1;
        var match = matchCat && matchQ;
        el.classList.toggle("is-hidden", !match);
        if (match) visible += 1;
      });
      if (counter) {
        if (q) {
          counter.textContent = "Menampilkan " + visible + " hasil untuk \"" + input.value.trim() + "\".";
        } else if (activeCat !== "semua") {
          counter.textContent = "Menampilkan " + visible + " halaman pada kategori ini.";
        } else {
          counter.textContent = "Menampilkan seluruh " + items.length + " kalkulator & panduan siap pakai.";
        }
      }
    }

    catBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCat = btn.getAttribute("data-cat-filter") || "semua";
        catBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        applyFilter();
      });
    });

    input.addEventListener("input", applyFilter);
    applyFilter();
  }

  // ---------------------------------------------------------------------------
  // 2. MARKETPLACE CALCULATOR
  // ---------------------------------------------------------------------------
  function initMarketplaceCalc() {
    var root = document.getElementById("calc-marketplace");
    if (!root) return;

    var config = {
      platform: root.getAttribute("data-platform") || "Shopee",
      regularAdmin: parseFloat(root.getAttribute("data-regular-admin")) || 10,
      mallAdmin: parseFloat(root.getAttribute("data-mall-admin")) || 11.7,
      defaultDynamic: parseFloat(root.getAttribute("data-default-dynamic")) || 4,
      dynamicCap: parseFloat(root.getAttribute("data-dynamic-cap")) || 0,
      processingFee: parseFloat(root.getAttribute("data-processing-fee")) || 1250
    };

    var mode = "profit"; // "profit" | "price"
    var latestSummary = "";

    var btnModeProfit = document.getElementById("mode-profit");
    var btnModePrice = document.getElementById("mode-price");
    var wrapSellPrice = document.getElementById("wrap-sell-price");
    var wrapTargetMargin = document.getElementById("wrap-target-margin");
    var btnRegular = document.getElementById("seller-regular");
    var btnMall = document.getElementById("seller-mall");
    var chkXtra = document.getElementById("chk-xtra");
    var inpAdmin = document.getElementById("inp-admin");
    var inpDynamic = document.getElementById("inp-dynamic");

    function updateMode(next) {
      mode = next;
      if (btnModeProfit) btnModeProfit.classList.toggle("is-active", mode === "profit");
      if (btnModePrice) btnModePrice.classList.toggle("is-active", mode === "price");
      if (wrapSellPrice) wrapSellPrice.classList.toggle("is-hidden", mode === "price");
      if (wrapTargetMargin) wrapTargetMargin.classList.toggle("is-hidden", mode === "profit");
      compute();
    }

    if (btnModeProfit) btnModeProfit.addEventListener("click", function () { updateMode("profit"); });
    if (btnModePrice) btnModePrice.addEventListener("click", function () { updateMode("price"); });

    if (btnRegular) {
      btnRegular.addEventListener("click", function () {
        btnRegular.classList.add("is-active");
        if (btnMall) btnMall.classList.remove("is-active");
        if (inpAdmin) inpAdmin.value = config.regularAdmin;
        compute();
      });
    }

    if (btnMall) {
      btnMall.addEventListener("click", function () {
        btnMall.classList.add("is-active");
        if (btnRegular) btnRegular.classList.remove("is-active");
        if (inpAdmin) inpAdmin.value = config.mallAdmin;
        compute();
      });
    }

    if (chkXtra) {
      chkXtra.addEventListener("change", function () {
        if (inpDynamic) {
          inpDynamic.value = chkXtra.checked ? config.defaultDynamic : 0;
        }
        compute();
      });
    }

    function calcFeeBreakdown(netPrice, adminPct, dynPct, procFee) {
      var adminFee = netPrice * (adminPct / 100);
      var rawDyn = netPrice * (dynPct / 100);
      var dynFee = (config.dynamicCap > 0) ? Math.min(rawDyn, config.dynamicCap) : rawDyn;
      return {
        adminFee: adminFee,
        dynFee: dynFee,
        procFee: procFee,
        totalFee: adminFee + dynFee + procFee,
        capped: config.dynamicCap > 0 && rawDyn > config.dynamicCap
      };
    }

    function computeMinPrice(totalCost, adminPct, dynPct, procFee, targetPct) {
      var denomUncapped = 1 - (adminPct / 100) - (dynPct / 100) - (targetPct / 100);
      var candidate = denomUncapped > 0.01 ? roundupHundred((totalCost + procFee) / denomUncapped) : 0;
      if (config.dynamicCap > 0 && candidate * (dynPct / 100) > config.dynamicCap) {
        var denomCapped = 1 - (adminPct / 100) - (targetPct / 100);
        if (denomCapped > 0.01) {
          candidate = roundupHundred((totalCost + procFee + config.dynamicCap) / denomCapped);
        }
      }
      return candidate;
    }

    function compute() {
      var hpp = Math.max(0, numVal("inp-hpp", 0));
      var packing = Math.max(0, numVal("inp-packing", 0));
      var sellPrice = Math.max(0, numVal("inp-price", 0));
      var discount = Math.max(0, numVal("inp-discount", 0));
      var adminPct = Math.max(0, numVal("inp-admin", config.regularAdmin));
      var dynPct = (chkXtra && !chkXtra.checked) ? 0 : Math.max(0, numVal("inp-dynamic", config.defaultDynamic));
      var procFee = Math.max(0, numVal("inp-proc", config.processingFee));
      var targetMargin = Math.max(0, Math.min(80, numVal("inp-target-margin", 25)));
      var totalCost = hpp + packing;

      var netPrice = mode === "price"
        ? computeMinPrice(totalCost, adminPct, dynPct, procFee, targetMargin)
        : Math.max(0, sellPrice - discount);

      var fees = calcFeeBreakdown(netPrice, adminPct, dynPct, procFee);
      var payout = netPrice - fees.totalFee;
      var profit = payout - totalCost;
      var marginPct = netPrice > 0 ? (profit / netPrice) * 100 : 0;
      var minSafePrice = computeMinPrice(totalCost, adminPct, dynPct, procFee, targetMargin);

      var heroLabel = mode === "price"
        ? "Saran harga jual minimal (target " + formatPct(targetMargin) + ")"
        : "Laba bersih per pesanan";
      var heroVal = mode === "price" ? formatRp(netPrice) : formatRp(profit);

      setText("res-hero-label", heroLabel);
      setText("res-hero-value", heroVal);

      var heroEl = document.getElementById("res-hero-value");
      var pillEl = document.getElementById("res-status-pill");
      if (heroEl) {
        heroEl.classList.remove("is-danger", "is-warn");
        if (profit < 0) heroEl.classList.add("is-danger");
        else if (marginPct < 15) heroEl.classList.add("is-warn");
      }
      if (pillEl) {
        pillEl.className = "status-pill";
        if (netPrice <= 0) {
          pillEl.textContent = "Masukkan harga jual";
          pillEl.classList.add("status-warn");
        } else if (profit < 0) {
          pillEl.textContent = "Rugi / boncos (" + formatPct(marginPct) + ")";
          pillEl.classList.add("status-danger");
        } else if (marginPct < 15) {
          pillEl.textContent = "Margin tipis (" + formatPct(marginPct) + ")";
          pillEl.classList.add("status-warn");
        } else {
          pillEl.textContent = "Margin aman (" + formatPct(marginPct) + ")";
          pillEl.classList.add("status-safe");
        }
      }

      setText("res-net-price", formatRp(netPrice));
      setText("res-admin-fee", "-" + formatRp(fees.adminFee));
      setText("res-dyn-fee", "-" + formatRp(fees.dynFee) + (fees.capped ? " (cap " + formatRp(config.dynamicCap) + ")" : ""));
      setText("res-proc-fee", "-" + formatRp(fees.procFee));
      setText("res-total-fee", "-" + formatRp(fees.totalFee));
      setText("res-payout", formatRp(payout));
      setText("res-cost", "-" + formatRp(totalCost));
      setText("res-profit", formatRp(profit));
      setText("res-min-price", formatRp(minSafePrice));

      // Split bar
      var denomBar = Math.max(netPrice, totalCost + fees.totalFee, 1);
      var costPct = Math.min(100, (totalCost / denomBar) * 100);
      var feePct = Math.min(100 - costPct, (fees.totalFee / denomBar) * 100);
      var profPct = profit > 0 ? Math.max(0, 100 - costPct - feePct) : 0;

      var segCost = document.getElementById("seg-cost");
      var segFee = document.getElementById("seg-fee");
      var segProfit = document.getElementById("seg-profit");
      if (segCost) segCost.style.width = costPct.toFixed(1) + "%";
      if (segFee) segFee.style.width = feePct.toFixed(1) + "%";
      if (segProfit) {
        segProfit.style.width = (profit < 0 ? 10 : profPct).toFixed(1) + "%";
        segProfit.className = profit < 0 ? "split-seg-loss" : "split-seg-profit";
      }

      latestSummary = [
        "Ringkasan HitungDagang (" + config.platform + ")",
        "Harga bersih: " + formatRp(netPrice),
        "Potongan admin (" + formatPct(adminPct) + "): " + formatRp(fees.adminFee),
        "Program XTRA/Dinamis (" + formatPct(dynPct) + "): " + formatRp(fees.dynFee),
        "Biaya proses: " + formatRp(fees.procFee),
        "Dana cair: " + formatRp(payout),
        "Total modal (HPP + packing): " + formatRp(totalCost),
        "Laba bersih/order: " + formatRp(profit) + " (" + formatPct(marginPct) + ")",
        "Harga minimal aman (target " + formatPct(targetMargin) + "): " + formatRp(minSafePrice)
      ].join("\n");
    }

    root.querySelectorAll("input, select").forEach(function (el) {
      el.addEventListener("input", compute);
      el.addEventListener("change", compute);
    });

    bindCopy("btn-copy-summary", "copy-feedback", function () { return latestSummary; });
    compute();
  }

  // ---------------------------------------------------------------------------
  // 3. HPP & OJOL MARKUP CALCULATOR
  // ---------------------------------------------------------------------------
  function initHppCalc() {
    var root = document.getElementById("calc-hpp");
    if (!root) return;

    var listEl = document.getElementById("ing-list");
    var btnAdd = document.getElementById("btn-add-ing");
    var unitLabel = root.getAttribute("data-unit") || "porsi";
    var latestSummary = "";

    function createRow(name, cost) {
      var row = document.createElement("div");
      row.className = "ing-row";
      row.innerHTML =
        '<input type="text" class="plain-input ing-name" placeholder="Nama bahan / kemasan">' +
        '<div class="input-wrap"><span class="input-prefix">Rp</span>' +
        '<input type="number" class="ing-cost" min="0" step="100"></div>' +
        '<button type="button" class="btn-remove" aria-label="Hapus baris">x</button>';
      row.querySelector(".ing-name").value = name || "";
      row.querySelector(".ing-cost").value = cost || 0;
      row.querySelector(".ing-cost").addEventListener("input", compute);
      row.querySelector(".ing-name").addEventListener("input", compute);
      row.querySelector(".btn-remove").addEventListener("click", function () {
        if (listEl.children.length > 1) {
          row.remove();
          compute();
        }
      });
      return row;
    }

    if (listEl) {
      var initial = [];
      try {
        initial = JSON.parse(root.getAttribute("data-ingredients") || "[]");
      } catch (e) {
        initial = [];
      }
      listEl.innerHTML = "";
      initial.forEach(function (item) {
        listEl.appendChild(createRow(item.name, item.cost));
      });
    }

    if (btnAdd && listEl) {
      btnAdd.addEventListener("click", function () {
        listEl.appendChild(createRow("Bahan tambahan", 1000));
        compute();
      });
    }

    function compute() {
      var totalBatch = 0;
      if (listEl) {
        listEl.querySelectorAll(".ing-cost").forEach(function (inp) {
          var v = parseFloat(inp.value);
          if (isFinite(v) && v > 0) totalBatch += v;
        });
      }
      var yieldQty = Math.max(1, numVal("inp-yield", 1));
      var targetMargin = Math.max(1, Math.min(80, numVal("inp-hpp-margin", 30)));
      var hppUnit = totalBatch / yieldQty;
      var offlinePrice = roundupHundred(hppUnit / (1 - targetMargin / 100));
      var offlineProfit = offlinePrice - hppUnit;

      // Ojol effective commission with PPN 11% on commission
      var ppn = 0.11;
      var gofoodPrice = roundupHundred((offlinePrice + 1000) / (1 - 0.20 * (1 + ppn)));
      var grabfoodPrice = roundupHundred(offlinePrice / (1 - 0.25 * (1 + ppn)));
      var shopeefoodPrice = roundupHundred(offlinePrice / (1 - 0.20 * (1 + ppn)));

      setText("res-hpp-unit", formatRp(hppUnit));
      setText("res-hpp-batch", formatRp(totalBatch));
      setText("res-offline-price", formatRp(offlinePrice));
      setText("res-offline-profit", formatRp(offlineProfit));
      setText("res-gf-price", formatRp(gofoodPrice));
      setText("res-gr-price", formatRp(grabfoodPrice));
      setText("res-sf-price", formatRp(shopeefoodPrice));
      setText("res-unit-pill", "Margin " + formatPct(targetMargin) + " per " + unitLabel);

      latestSummary = [
        "Ringkasan HPP HitungDagang",
        "Total modal per batch: " + formatRp(totalBatch) + " (" + yieldQty + " " + unitLabel + ")",
        "HPP per " + unitLabel + ": " + formatRp(hppUnit),
        "Saran harga jual offline (" + formatPct(targetMargin) + "): " + formatRp(offlinePrice),
        "Laba bersih offline: " + formatRp(offlineProfit),
        "Saran harga GoFood (20% + PPN 11% + Rp1.000): " + formatRp(gofoodPrice),
        "Saran harga GrabFood (25% + PPN 11%): " + formatRp(grabfoodPrice),
        "Saran harga ShopeeFood (20% + PPN 11%): " + formatRp(shopeefoodPrice)
      ].join("\n");
    }

    root.querySelectorAll("input").forEach(function (el) {
      el.addEventListener("input", compute);
    });
    bindCopy("btn-copy-hpp", "copy-feedback-hpp", function () { return latestSummary; });
    compute();
  }

  // ---------------------------------------------------------------------------
  // 4. OJOL MARKUP CALCULATOR
  // ---------------------------------------------------------------------------
  function initOjolCalc() {
    var root = document.getElementById("calc-ojol");
    if (!root) return;
    var latestSummary = "";

    function compute() {
      var offlinePrice = Math.max(0, numVal("inp-ojol-offline", 20000));
      var hpp = Math.max(0, numVal("inp-ojol-hpp", 12000));
      var commPct = Math.max(0, Math.min(50, numVal("inp-ojol-comm", 20)));
      var ppnPct = Math.max(0, Math.min(20, numVal("inp-ojol-ppn", 11)));
      var fixedFee = Math.max(0, numVal("inp-ojol-fixed", 1000));
      var promo = Math.max(0, numVal("inp-ojol-promo", 0));

      var effRate = (commPct / 100) * (1 + ppnPct / 100);
      var denom = Math.max(0.05, 1 - effRate);
      var recPrice = roundupHundred((offlinePrice + fixedFee + promo) / denom);
      var commCut = recPrice * effRate;
      var netReceived = recPrice - commCut - fixedFee - promo;
      var netProfit = netReceived - hpp;
      var offlineProfit = offlinePrice - hpp;

      setText("res-ojol-price", formatRp(recPrice));
      setText("res-ojol-eff-rate", formatPct(effRate * 100));
      setText("res-ojol-cut", "-" + formatRp(commCut));
      setText("res-ojol-fixed", "-" + formatRp(fixedFee));
      setText("res-ojol-promo", "-" + formatRp(promo));
      setText("res-ojol-payout", formatRp(netReceived));
      setText("res-ojol-profit", formatRp(netProfit));
      setText("res-ojol-offline-profit", formatRp(offlineProfit));

      // Comparison rows
      var gf = roundupHundred((offlinePrice + 1000 + promo) / (1 - 0.20 * (1 + ppnPct / 100)));
      var gr = roundupHundred((offlinePrice + promo) / (1 - 0.25 * (1 + ppnPct / 100)));
      var sf = roundupHundred((offlinePrice + promo) / (1 - 0.20 * (1 + ppnPct / 100)));
      setText("cmp-gf", formatRp(gf));
      setText("cmp-gr", formatRp(gr));
      setText("cmp-sf", formatRp(sf));

      latestSummary = [
        "Ringkasan Markup Ojol HitungDagang",
        "Harga offline: " + formatRp(offlinePrice) + " (laba " + formatRp(offlineProfit) + ")",
        "Komisi efektif: " + formatPct(effRate * 100) + " + biaya tetap " + formatRp(fixedFee),
        "Subsidi promo merchant: " + formatRp(promo),
        "Saran harga ojol: " + formatRp(recPrice),
        "Dana bersih diterima: " + formatRp(netReceived) + " (laba " + formatRp(netProfit) + ")",
        "Perbandingan -> GoFood: " + formatRp(gf) + " | GrabFood: " + formatRp(gr) + " | ShopeeFood: " + formatRp(sf)
      ].join("\n");
    }

    root.querySelectorAll("input").forEach(function (el) {
      el.addEventListener("input", compute);
    });
    bindCopy("btn-copy-ojol", "copy-feedback-ojol", function () { return latestSummary; });
    compute();
  }

  // ---------------------------------------------------------------------------
  // 5. BEP & PAYBACK CALCULATOR
  // ---------------------------------------------------------------------------
  function initBepCalc() {
    var root = document.getElementById("calc-bep");
    if (!root) return;
    var unitLabel = root.getAttribute("data-unit") || "unit";
    var latestSummary = "";

    function compute() {
      var invest = Math.max(0, numVal("inp-bep-invest", 0));
      var fixedMonthly = Math.max(0, numVal("inp-bep-fixed", 0));
      var price = Math.max(0, numVal("inp-bep-price", 0));
      var varCost = Math.max(0, numVal("inp-bep-var", 0));
      var dailySales = Math.max(0, numVal("inp-bep-daily", 0));

      var contrib = price - varCost;
      var contribPct = price > 0 ? (contrib / price) * 100 : 0;
      var bepUnit = contrib > 0 ? Math.ceil(fixedMonthly / contrib) : 0;
      var bepDaily = bepUnit > 0 ? Math.ceil(bepUnit / 30) : 0;
      var bepRev = bepUnit * price;

      var estMonthlyUnits = dailySales * 30;
      var estMonthlyRev = estMonthlyUnits * price;
      var estMonthlyProfit = (estMonthlyUnits * contrib) - fixedMonthly;
      var paybackMonths = estMonthlyProfit > 0 ? invest / estMonthlyProfit : 0;

      setText("res-bep-unit", contrib > 0 ? bepUnit.toLocaleString("id-ID") + " " + unitLabel : "Tidak tercapai");
      setText("res-bep-daily", contrib > 0 ? bepDaily.toLocaleString("id-ID") + " " + unitLabel + "/hari" : "-");
      setText("res-bep-contrib", formatRp(contrib) + " (" + formatPct(contribPct) + ")");
      setText("res-bep-rev", formatRp(bepRev));
      setText("res-bep-est-rev", formatRp(estMonthlyRev));
      setText("res-bep-profit", formatRp(estMonthlyProfit));
      setText("res-bep-payback", estMonthlyProfit > 0 ? paybackMonths.toFixed(1).replace(".", ",") + " bulan" : "Belum balik modal");

      var heroEl = document.getElementById("res-bep-unit");
      var pillEl = document.getElementById("res-bep-pill");
      if (heroEl) {
        heroEl.classList.remove("is-danger", "is-warn");
        if (contrib <= 0 || estMonthlyProfit < 0) heroEl.classList.add("is-danger");
        else if (paybackMonths > 18) heroEl.classList.add("is-warn");
      }
      if (pillEl) {
        pillEl.className = "status-pill";
        if (contrib <= 0) {
          pillEl.textContent = "Harga di bawah biaya variabel";
          pillEl.classList.add("status-danger");
        } else if (estMonthlyProfit < 0) {
          pillEl.textContent = "Masih di bawah titik impas";
          pillEl.classList.add("status-danger");
        } else if (paybackMonths > 18) {
          pillEl.textContent = "Perlu optimasi (" + paybackMonths.toFixed(1).replace(".", ",") + " bln)";
          pillEl.classList.add("status-warn");
        } else {
          pillEl.textContent = "Layak (" + paybackMonths.toFixed(1).replace(".", ",") + " bln balik modal)";
          pillEl.classList.add("status-safe");
        }
      }

      latestSummary = [
        "Ringkasan BEP HitungDagang",
        "Investasi awal: " + formatRp(invest),
        "Biaya tetap/bulan: " + formatRp(fixedMonthly),
        "Margin kontribusi/" + unitLabel + ": " + formatRp(contrib) + " (" + formatPct(contribPct) + ")",
        "BEP operasional: " + bepUnit.toLocaleString("id-ID") + " " + unitLabel + "/bulan (" + bepDaily + "/hari)",
        "BEP omzet/bulan: " + formatRp(bepRev),
        "Estimasi laba bersih/bulan: " + formatRp(estMonthlyProfit),
        "Estimasi balik modal: " + (estMonthlyProfit > 0 ? paybackMonths.toFixed(1).replace(".", ",") + " bulan" : "Belum balik modal")
      ].join("\n");
    }

    root.querySelectorAll("input").forEach(function (el) {
      el.addEventListener("input", compute);
    });
    bindCopy("btn-copy-bep", "copy-feedback-bep", function () { return latestSummary; });
    compute();
  }

  // ---------------------------------------------------------------------------
  // 6. ROAS & AD PROFIT CALCULATOR
  // ---------------------------------------------------------------------------
  function initRoasCalc() {
    var root = document.getElementById("calc-roas");
    if (!root) return;
    var latestSummary = "";

    function compute() {
      var price = Math.max(0, numVal("inp-roas-price", 0));
      var cost = Math.max(0, numVal("inp-roas-cost", 0));
      var feePct = Math.max(0, Math.min(80, numVal("inp-roas-fee", 0)));
      var adSpend = Math.max(0, numVal("inp-roas-ad", 0));
      var orders = Math.max(0, numVal("inp-roas-orders", 0));

      var platformFee = price * (feePct / 100);
      var preAdProfit = price - cost - platformFee;
      var preAdMargin = price > 0 ? (preAdProfit / price) * 100 : 0;
      var beRoas = preAdProfit > 0 ? price / preAdProfit : 0;
      var actualRoas = adSpend > 0 ? price / adSpend : 0;
      var cpaMax = Math.max(0, preAdProfit);
      var netPerOrder = preAdProfit - adSpend;
      var monthlyProfit = netPerOrder * orders;
      var monthlyAd = adSpend * orders;

      setText("res-roas-be", preAdProfit > 0 ? beRoas.toFixed(2).replace(".", ",") + "x" : "N/A");
      setText("res-roas-actual", adSpend > 0 ? actualRoas.toFixed(2).replace(".", ",") + "x" : "-");
      setText("res-roas-fee", "-" + formatRp(platformFee));
      setText("res-roas-pread", formatRp(preAdProfit) + " (" + formatPct(preAdMargin) + ")");
      setText("res-roas-cpamax", formatRp(cpaMax));
      setText("res-roas-net", formatRp(netPerOrder));
      setText("res-roas-monthly-ad", formatRp(monthlyAd));
      setText("res-roas-monthly-profit", formatRp(monthlyProfit));

      var heroEl = document.getElementById("res-roas-be");
      var pillEl = document.getElementById("res-roas-pill");
      if (heroEl) {
        heroEl.classList.remove("is-danger", "is-warn");
        if (preAdProfit <= 0 || netPerOrder < 0) heroEl.classList.add("is-danger");
        else if (netPerOrder < price * 0.1) heroEl.classList.add("is-warn");
      }
      if (pillEl) {
        pillEl.className = "status-pill";
        if (preAdProfit <= 0) {
          pillEl.textContent = "Rugi bahkan sebelum iklan";
          pillEl.classList.add("status-danger");
        } else if (netPerOrder < 0) {
          pillEl.textContent = "Boncos iklan (" + formatRp(netPerOrder) + "/order)";
          pillEl.classList.add("status-danger");
        } else if (netPerOrder < price * 0.1) {
          pillEl.textContent = "Profit tipis setelah iklan";
          pillEl.classList.add("status-warn");
        } else {
          pillEl.textContent = "Iklan profit (" + formatRp(netPerOrder) + "/order)";
          pillEl.classList.add("status-safe");
        }
      }

      latestSummary = [
        "Ringkasan ROAS HitungDagang",
        "Harga jual: " + formatRp(price) + " | Modal: " + formatRp(cost),
        "Potongan platform (" + formatPct(feePct) + "): " + formatRp(platformFee),
        "Laba sebelum iklan: " + formatRp(preAdProfit) + " (" + formatPct(preAdMargin) + ")",
        "Break-Even ROAS (minimal impas): " + (preAdProfit > 0 ? beRoas.toFixed(2).replace(".", ",") + "x" : "N/A"),
        "CPA Max (batas iklan/order): " + formatRp(cpaMax),
        "ROAS aktual: " + (adSpend > 0 ? actualRoas.toFixed(2).replace(".", ",") + "x" : "-"),
        "Laba bersih/order stlh iklan: " + formatRp(netPerOrder),
        "Estimasi laba bulanan (" + orders + " order): " + formatRp(monthlyProfit)
      ].join("\n");
    }

    root.querySelectorAll("input").forEach(function (el) {
      el.addEventListener("input", compute);
    });
    bindCopy("btn-copy-roas", "copy-feedback-roas", function () { return latestSummary; });
    compute();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initSearch();
    initMarketplaceCalc();
    initHppCalc();
    initOjolCalc();
    initBepCalc();
    initRoasCalc();
  });
})();
