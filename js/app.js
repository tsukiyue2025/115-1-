(function () {
  "use strict";

  var C = window.APP_CONFIG || {};
  var S = window.STORY;
  var main = document.getElementById("main");
  var chapterEl = document.getElementById("chapter");
  var peekBtn = document.getElementById("peek");
  var peekDot = peekBtn.querySelector(".dot");
  var exitBtn = document.getElementById("exit");
  var sheet = document.getElementById("sheet");
  var sheetTitle = document.getElementById("sheet-title");
  var sheetBody = document.getElementById("sheet-body");

  var params = new URLSearchParams(location.search);
  var TEST = params.get("test") === "1";
  var SUBMIT_KEY = "one-message-submitted-v1";
  var MIN_N = C.MIN_N || 5;

  var state = {
    step: 0,
    c: {},
    flags: {},
    ratings: [null, null, null],
    checkins: [null, null, null],
    submitPromise: null
  };
  var peek = { phase: 0, count: 43, opened: 0 };
  var cleanup = null;

  /* ---------- 小工具 ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(text, cls, onClick) {
    var b = el("button", "btn " + (cls || ""), text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function newScreen() {
    if (cleanup) { cleanup(); cleanup = null; }
    main.innerHTML = "";
    var s = el("section", "screen");
    main.appendChild(s);
    window.scrollTo(0, 0);
    return s;
  }
  function setChapter(key) {
    chapterEl.textContent = key ? (S.chapters[key] || "") : S.title;
  }
  function actions(parent) {
    var a = el("div", "actions");
    parent.appendChild(a);
    return a;
  }
  function renderBlocks(parent, blocks) {
    (blocks || []).forEach(function (b) {
      if (typeof b === "string") {
        if (b) parent.appendChild(el("p", null, b));
        return;
      }
      if (b.msg) {
        var m = el("div", "msg" + (b.me ? " me" : ""));
        if (b.from && !b.me) m.appendChild(el("span", "from", b.from));
        m.appendChild(el("span", "bubble", b.msg));
        parent.appendChild(m);
      } else if (b.link) {
        var card = el("div", "linkcard");
        card.appendChild(el("div", "thumb"));
        var lt = el("div", "lt");
        lt.appendChild(document.createTextNode("外流｜"));
        lt.appendChild(el("span", "blur"));
        lt.appendChild(document.createTextNode("的私密影片"));
        card.appendChild(lt);
        parent.appendChild(card);
      } else if (b.note) {
        parent.appendChild(el("p", "note", b.note));
      }
    });
  }
  function next() {
    state.step += 1;
    // 新的留言在換畫面時悄悄增加
    if (peek.phase === 1 || peek.phase === 3) {
      peek.count += rand(1, 4);
      peekDot.hidden = false;
    }
    render();
  }
  function render() { FLOW[state.step](); }

  /* ---------- 「看一下」 ---------- */
  function updatePeek() {
    peekBtn.hidden = !(peek.phase >= 1 && peek.phase <= 3);
  }
  function openPeek() {
    peek.opened += 1;
    peekDot.hidden = true;
    sheetBody.innerHTML = "";
    if (peek.phase === 2 && state.c.c4 === "B") {
      sheetTitle.textContent = "原本的貼文";
      sheetBody.appendChild(el("p", "count", "此內容已移除"));
      sheetBody.appendChild(el("p", "note", "可是你還是忍不住點開來看。"));
    } else {
      if (peek.phase === 1 || peek.phase === 3) peek.count += rand(0, 5);
      sheetTitle.textContent = peek.phase === 3 ? "另一個影音平台" : "原本的貼文";
      var t = el("p", "lt");
      t.appendChild(document.createTextNode("外流｜"));
      t.appendChild(el("span", "blur"));
      t.appendChild(document.createTextNode("的私密影片"));
      sheetBody.appendChild(t);
      sheetBody.appendChild(el("p", "count", "留言 " + peek.count + " 則"));
      var pool = S.peekComments.slice();
      for (var i = 0; i < 2; i++) {
        var c = pool.splice(rand(0, pool.length - 1), 1)[0];
        var row = el("div", "comment");
        row.appendChild(el("span", null, rand(1, 59) + " 分鐘前"));
        row.appendChild(document.createTextNode(c));
        sheetBody.appendChild(row);
      }
    }
    sheet.hidden = false;
    document.getElementById("sheet-close").focus();
  }
  function closePeek() { sheet.hidden = true; peekBtn.focus(); }
  peekBtn.addEventListener("click", openPeek);
  document.getElementById("sheet-close").addEventListener("click", closePeek);
  sheet.addEventListener("click", function (e) { if (e.target === sheet) closePeek(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) closePeek(); });

  /* ---------- 求助資源 ---------- */
  function resourcesBlock(parent) {
    var list = el("div", "res");
    S.resources.forEach(function (r) {
      var d = el("div");
      var name = el("b");
      if (r.url) {
        var a = el("a", null, r.name);
        a.href = r.url; a.target = "_blank"; a.rel = "noopener";
        name.appendChild(a);
      } else {
        name.textContent = r.name;
      }
      d.appendChild(name);
      d.appendChild(el("span", null, r.detail));
      list.appendChild(d);
    });
    parent.appendChild(list);
  }

  /* ---------- 離開 ---------- */
  exitBtn.addEventListener("click", function () {
    sheet.hidden = true;
    var s = newScreen();
    setChapter(null);
    s.appendChild(el("h2", null, "你離開了活動"));
    s.appendChild(el("p", null, state.submitPromise
      ? "謝謝你參加。你已經完成故事的部分，可以隨時回來看結尾。"
      : "謝謝你照顧自己。你在故事裡的選擇不會被送出。"));
    s.appendChild(el("h2", null, S.final.resourcesTitle));
    resourcesBlock(s);
    var a = actions(s);
    a.appendChild(btn("回到活動", "ghost", function () { render(); }));
  });

  /* ---------- 量尺 ---------- */
  function scale(parent, min, max, low, high, onInput) {
    var wrap = el("div", "scale untouched");
    var input = el("input");
    input.type = "range"; input.min = min; input.max = max; input.step = 1;
    input.value = Math.round((min + max) / 2);
    input.setAttribute("aria-label", low + " 到 " + high);
    var touched = false;
    function mark() {
      if (!touched) { touched = true; wrap.classList.remove("untouched"); }
      onInput(Number(input.value));
    }
    input.addEventListener("input", mark);
    input.addEventListener("change", mark);
    input.addEventListener("pointerdown", function () { setTimeout(mark, 0); });
    var labels = el("div", "scale-labels");
    labels.appendChild(el("span", null, low));
    labels.appendChild(el("span", null, high));
    wrap.appendChild(input);
    wrap.appendChild(labels);
    parent.appendChild(wrap);
    return { isTouched: function () { return touched; }, value: function () { return Number(input.value); } };
  }

  /* ---------- 各畫面 ---------- */
  function intro() {
    var s = newScreen();
    setChapter(null);
    s.appendChild(el("p", "kicker", "內容警示｜約 10 分鐘"));
    s.appendChild(el("h1", null, S.title));
    S.intro.forEach(function (t, i) { s.appendChild(el("p", i === 0 ? "lead" : null, t)); });
    if (TEST) s.appendChild(el("p", "note", "測試模式：這次的資料會標記為測試，不計入全班統計。"));
    var a = actions(s);
    a.appendChild(btn("我了解，開始", "", next));
    a.appendChild(btn("我想先離開", "ghost", function () { exitBtn.click(); }));
  }

  function checkin(i) {
    return function () {
      var s = newScreen();
      setChapter(i === 0 ? null : "end");
      if (i === 0) s.appendChild(el("p", "lead", S.checkin.firstLead));
      s.appendChild(el("h2", null, S.checkin.prompt));
      s.appendChild(el("p", "note", S.checkin.anchor));
      var val = el("div", "ckval", "—");
      s.appendChild(val);
      var go;
      var sc = scale(s, 0, 10, S.checkin.low, S.checkin.high, function (v) {
        val.textContent = v;
        go.disabled = false;
      });
      var a = actions(s);
      go = btn("繼續", "", function () { done(sc.value()); });
      go.disabled = true;
      a.appendChild(go);
      a.appendChild(btn("略過", "ghost", function () { done(null); }));

      function done(v) {
        state.checkins[i] = v;
        a.remove();
        var r = el("div", "result");
        s.appendChild(r);
        var ra = el("div", "actions");
        if (i === 0) {
          if (v != null && v >= 7) {
            r.appendChild(el("p", null, S.checkin.highFirst));
            ra.appendChild(btn("我想繼續", "", next));
            ra.appendChild(btn("晚一點再來", "ghost", later));
          } else {
            r.appendChild(el("p", null, S.checkin.firstOk));
            ra.appendChild(btn("開始", "", next));
          }
        } else if (i === 1) {
          r.appendChild(el("p", null, S.checkin.afterSecond));
          ra.appendChild(btn("開始練習", "", next));
          ra.appendChild(btn("略過練習", "ghost", function () { state.flags.skippedPractice = true; state.step += 1; next(); }));
        } else {
          var sc3 = el("div", "scores");
          ["開始前", "故事結束", "練習後"].forEach(function (lab, k) {
            var d = el("div");
            d.appendChild(el("b", null, state.checkins[k] == null ? "—" : String(state.checkins[k])));
            d.appendChild(el("span", null, lab));
            sc3.appendChild(d);
          });
          r.appendChild(sc3);
          r.appendChild(el("p", "note", "這三個數字只有你看得到，不會被記錄。"));
          state.flags.highEnd = v != null && v >= 7;
          r.appendChild(el("p", null, state.flags.highEnd ? S.checkin.thirdHigh : S.checkin.thirdLow));
          ra.appendChild(btn("看結尾", "", next));
        }
        r.appendChild(ra);
      }
    };
  }

  function later() {
    var s = newScreen();
    setChapter(null);
    s.appendChild(el("p", null, S.checkin.later));
    resourcesBlock(s);
    actions(s).appendChild(btn("我還是想現在開始", "ghost", next));
  }

  function prelude() {
    var s = newScreen();
    setChapter(null);
    S.prelude.forEach(function (t) { s.appendChild(el("p", "lead", t)); });
    actions(s).appendChild(btn("繼續", "", next));
  }

  function scene(key, chapter, onEnter, extra) {
    return function () {
      var s = newScreen();
      setChapter(chapter);
      if (onEnter) onEnter();
      updatePeek();
      renderBlocks(s, S.scenes[key](state));
      if (extra && extra(s)) return;
      actions(s).appendChild(btn("繼續", "", next));
    };
  }

  function dilemma(key) {
    return function () {
      var d = S.dilemmas[key];
      var s = newScreen();
      setChapter(d.chapter);
      updatePeek();
      s.appendChild(el("h2", null, d.prompt));
      var opts = el("div", "options");
      d.options.forEach(function (o) {
        var b = el("button", "opt", o.label);
        b.type = "button";
        b.addEventListener("click", function () { choose(o); });
        opts.appendChild(b);
      });
      s.appendChild(opts);

      function choose(o) {
        state.c[d.key] = o.v;
        opts.remove();
        var ch = el("p", "chosen", "你的選擇：");
        ch.appendChild(el("b", null, o.label));
        s.appendChild(ch);
        var r = el("div", "result");
        s.appendChild(r);
        renderBlocks(r, typeof o.result === "function" ? o.result(state) : o.result);
        if (key === "d1") {
          peek.phase = 1;
          updatePeek();
          renderBlocks(r, d.after);
        }
        actions(r).appendChild(btn("繼續", "", next));
      }
    };
  }

  function rating(i) {
    return function () {
      var s = newScreen();
      setChapter(["ch1", "ch2", "ch3"][i]);
      updatePeek();
      s.appendChild(el("p", "kicker", "停一下"));
      s.appendChild(el("h2", null, S.rating.prompt));
      var go;
      var scales = S.rating.items.map(function (it) {
        return scale(s, 1, 9, it.low, it.high, function () {
          go.disabled = !scales.every(function (x) { return x.isTouched(); });
        });
      });
      var a = actions(s);
      go = btn("繼續", "", function () {
        state.ratings[i] = scales.map(function (x) { return x.value(); });
        finish();
      });
      go.disabled = true;
      a.appendChild(go);
      a.appendChild(btn("略過", "ghost", function () { state.ratings[i] = null; finish(); }));
      function finish() {
        if (i === 2) submit();
        next();
      }
    };
  }

  function lateReport(s) {
    if (state.c.c4 !== "C") return false;
    var L = S.lateReport;
    s.appendChild(el("h2", null, L.prompt));
    var a = actions(s);
    a.appendChild(btn(L.yes, "", function () {
      state.flags.lateReport = true;
      a.remove();
      var r = el("div", "result");
      s.appendChild(r);
      renderBlocks(r, L.result);
      actions(r).appendChild(btn("繼續", "", next));
    }));
    a.appendChild(btn(L.no, "ghost", next));
    return true;
  }

  function ending() {
    var s = newScreen();
    setChapter("ch3");
    updatePeek();
    var supported = state.c.c2 === "A" || state.c.c2 === "B" || state.c.c4 === "A" || state.c.c4 === "B" || state.flags.lateReport;
    if (supported) {
      renderBlocks(s, S.ending.supported);
      actions(s).appendChild(btn("繼續", "", next));
    } else {
      renderBlocks(s, S.ending.alone);
      var a = actions(s);
      a.appendChild(btn(S.ending.reachOut, "", function () {
        a.remove();
        var r = el("div", "result");
        s.appendChild(r);
        renderBlocks(r, S.ending.reachOutResult);
        actions(r).appendChild(btn("繼續", "", next));
      }));
    }
  }

  function transition() {
    peek.phase = 4;
    peekDot.hidden = true;
    var s = newScreen();
    setChapter("end");
    updatePeek();
    S.transition.forEach(function (t) { s.appendChild(el("p", "lead", t)); });
    actions(s).appendChild(btn("繼續", "", next));
  }

  function practice() {
    var s = newScreen();
    setChapter("end");
    var wrap = el("div", "practice");
    s.appendChild(wrap);
    wrap.appendChild(el("p", "note", "以下是邀請，不是指令。任何時候都可以停下來。"));

    if (C.MINDFULNESS_YOUTUBE_ID) {
      var emb = el("div", "embed");
      var f = el("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(C.MINDFULNESS_YOUTUBE_ID) + "?rel=0";
      f.title = "正念練習";
      f.allow = "encrypted-media; picture-in-picture";
      f.allowFullscreen = true;
      emb.appendChild(f);
      wrap.appendChild(emb);
    } else if (C.MINDFULNESS_AUDIO) {
      var au = el("audio");
      au.controls = true;
      au.src = C.MINDFULNESS_AUDIO;
      wrap.appendChild(au);
    }

    var circle = el("div", "breath");
    circle.setAttribute("aria-hidden", "true");
    wrap.appendChild(circle);
    var text = el("p", "practice-text");
    wrap.appendChild(text);
    var bar = el("div", "progress");
    var fill = el("i");
    bar.appendChild(fill);
    wrap.appendChild(bar);

    var segs = S.practice;
    var total = segs.reduce(function (a, x) { return a + x.t; }, 0);
    var t = 0, idx = -1, paused = false;
    function segAt(sec) {
      var acc = 0;
      for (var k = 0; k < segs.length; k++) { acc += segs[k].t; if (sec < acc) return k; }
      return segs.length - 1;
    }
    function tick() {
      if (paused) return;
      var k = segAt(t);
      if (k !== idx) { idx = k; text.textContent = segs[k].text; }
      fill.style.width = Math.min(100, (t / total) * 100) + "%";
      if (t >= total) { stop(); showDone(); return; }
      t += 1;
    }
    var timer = setInterval(tick, 1000);
    tick();
    function stop() { clearInterval(timer); timer = null; }
    cleanup = stop;

    var a = actions(wrap);
    var pauseBtn = btn("暫停", "ghost", function () {
      paused = !paused;
      pauseBtn.textContent = paused ? "繼續" : "暫停";
    });
    var animBtn = btn("關閉動畫", "ghost", function () {
      circle.classList.toggle("off");
      animBtn.textContent = circle.classList.contains("off") ? "開啟動畫" : "關閉動畫";
    });
    a.appendChild(pauseBtn);
    a.appendChild(animBtn);
    a.appendChild(btn("停止練習", "ghost", function () { stop(); next(); }));

    function showDone() {
      a.innerHTML = "";
      a.appendChild(btn("完成", "", next));
    }
  }

  /* ---------- 資料送出與讀取 ---------- */
  function newId() {
    var chars = "abcdefghijklmnopqrstuvwxyz0123456789", out = "";
    var arr = new Uint8Array(14);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (var i = 0; i < arr.length; i++) arr[i] = rand(0, 255);
    }
    arr.forEach(function (b) { out += chars[b % chars.length]; });
    return out;
  }
  function alreadySubmitted() {
    try { return !TEST && localStorage.getItem(SUBMIT_KEY) === "1"; } catch (e) { return false; }
  }
  function submit() {
    if (!C.ENDPOINT || state.submitPromise) return;
    if (alreadySubmitted()) { state.submitPromise = Promise.resolve(); return; }
    var payload = { id: newId(), test: TEST };
    ["c1", "c2", "c3", "c4", "c5", "c6"].forEach(function (k) { payload[k] = state.c[k]; });
    if (C.RECORD_RATINGS && state.ratings.every(function (r) { return r; })) {
      payload.ratings = [].concat(state.ratings[0], state.ratings[1], state.ratings[2]);
    }
    state.submitPromise = fetch(C.ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function () {
      try { if (!TEST) localStorage.setItem(SUBMIT_KEY, "1"); } catch (e) { /* 無法記錄也沒關係 */ }
    }).catch(function () { /* 送出失敗：不影響體驗 */ });
  }
  function fetchStats() {
    if (!C.ENDPOINT) return Promise.reject(new Error("no endpoint"));
    var wait = state.submitPromise || Promise.resolve();
    return wait.then(function () {
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
      return fetch(C.ENDPOINT + (TEST ? "?test=1" : ""), ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) { clearTimeout(timer); return r.json(); });
    });
  }

  /* ---------- 結尾頁 ---------- */
  function finalPage() {
    var s = newScreen();
    setChapter("end");
    updatePeek();

    var traj = el("div", "block");
    var stats = el("div", "block");
    var res = el("div", "block");

    // 1. 你的軌跡
    traj.appendChild(el("h2", null, S.final.trajectoryTitle));
    traj.appendChild(el("p", "note", S.final.trajectoryNote));
    var mult = el("div", "multiples");
    traj.appendChild(mult);
    var toggleWrap = el("label", "toggle");
    var toggle = el("input");
    toggle.type = "checkbox";
    toggleWrap.appendChild(toggle);
    toggleWrap.appendChild(document.createTextNode(S.final.classToggle));
    toggleWrap.hidden = true;
    traj.appendChild(toggleWrap);
    var classRatings = [];
    function draw() { drawMultiples(mult, state.ratings, toggle.checked ? classRatings : []); }
    toggle.addEventListener("change", draw);
    var ro = window.ResizeObserver ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(mult); else draw();
    cleanup = function () { if (ro) ro.disconnect(); };

    // 2. 全班的選擇
    stats.appendChild(el("h2", null, S.final.statsTitle));
    var statsBody = el("div");
    stats.appendChild(statsBody);
    statsBody.appendChild(el("p", "note", C.ENDPOINT ? "讀取中…" : "全班統計尚未啟用。"));

    // 3. 求助資源
    res.appendChild(el("h2", null, S.final.resourcesTitle));
    resourcesBlock(res);
    if (C.SHOW_BYSTANDER) {
      var by = el("div", "block");
      by.appendChild(el("h2", null, S.final.bystanderTitle));
      by.appendChild(el("p", null, S.final.bystander));
      res.appendChild(by);
    }

    if (state.flags.highEnd) { s.appendChild(res); s.appendChild(traj); s.appendChild(stats); }
    else { s.appendChild(traj); s.appendChild(stats); s.appendChild(res); }

    s.appendChild(el("p", "foot", S.final.footer));

    if (C.ENDPOINT) {
      fetchStats().then(function (data) {
        statsBody.innerHTML = "";
        if (!data || !data.ok) throw new Error("bad");
        if (!data.counts || data.n < MIN_N) {
          statsBody.appendChild(el("p", "note", "目前完成人數 " + (data.n || 0) + " 人，滿 " + MIN_N + " 人後顯示比例。"));
          return;
        }
        statsBody.appendChild(el("p", "note", "目前完成人數 " + data.n + " 人。" + S.final.statsNote));
        renderStats(statsBody, data.counts);
        if (C.RECORD_RATINGS && Array.isArray(data.ratings) && data.ratings.length) {
          classRatings = data.ratings;
          toggleWrap.hidden = false;
        }
      }).catch(function () {
        statsBody.innerHTML = "";
        statsBody.appendChild(el("p", "note", "全班統計暫時無法載入。"));
      });
    }
  }

  function renderStats(parent, counts) {
    var marks = ["①", "②", "③", "④", "⑤", "⑥"];
    ["d1", "d2", "d3", "d4", "d5", "d6"].forEach(function (dk, i) {
      var d = S.dilemmas[dk];
      var cnt = counts[d.key] || { A: 0, B: 0, C: 0 };
      var total = (cnt.A || 0) + (cnt.B || 0) + (cnt.C || 0);
      var q = el("div", "q");
      q.appendChild(el("h3", null, marks[i] + " " + d.prompt));
      var stack = el("div", "stack");
      var legend = el("div", "legend");
      d.options.forEach(function (o, k) {
        var pct = total ? (cnt[o.v] || 0) / total * 100 : 0;
        var seg = el("i");
        seg.style.width = pct + "%";
        seg.style.background = "var(--s" + (k + 1) + ")";
        stack.appendChild(seg);
        var row = el("div");
        var sw = el("span", "sw");
        sw.style.background = "var(--s" + (k + 1) + ")";
        row.appendChild(sw);
        row.appendChild(el("span", null, o.label));
        if (state.c[d.key] === o.v) row.appendChild(el("span", "you", "你"));
        row.appendChild(el("span", "pct", Math.round(pct) + "%"));
        legend.appendChild(row);
      });
      q.appendChild(stack);
      q.appendChild(legend);
      parent.appendChild(q);
    });
  }

  var NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function drawMultiples(box, own, others) {
    box.innerHTML = "";
    var colors = ["var(--dp)", "var(--da)", "var(--dd)"];
    var xl = ["第一章後", "第二章後", "第三章後"];
    S.rating.items.forEach(function (it, dim) {
      var wrap = el("div", "mult");
      wrap.appendChild(el("h3", null, it.name));
      box.appendChild(wrap);
      var svg = svgEl("svg", { role: "img", "aria-label": it.name + "的評分變化" });
      wrap.appendChild(svg);
      var W = Math.max(260, wrap.clientWidth || 300), H = 150;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var L = 112, R = 24, T = 12, B = 28;
      function x(i) { return L + (W - L - R) * (i / 2); }
      function y(v) { return T + (H - T - B) * (1 - (v - 1) / 8); }
      // 格線與標籤
      [1, 5, 9].forEach(function (v) {
        svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1 }));
      });
      var hi = svgEl("text", { x: L - 12, y: y(9) + 5, "text-anchor": "end", "font-size": 12, fill: "var(--muted)" });
      hi.textContent = it.high;
      var lo = svgEl("text", { x: L - 12, y: y(1) + 5, "text-anchor": "end", "font-size": 12, fill: "var(--muted)" });
      lo.textContent = it.low;
      svg.appendChild(hi); svg.appendChild(lo);
      xl.forEach(function (t, i) {
        var tx = svgEl("text", { x: x(i), y: H - 6, "text-anchor": i === 0 ? "start" : i === 2 ? "end" : "middle", "font-size": 12, fill: "var(--muted)" });
        tx.textContent = t;
        svg.appendChild(tx);
      });
      // 全班的線
      (others || []).forEach(function (arr) {
        var pts = [0, 1, 2].map(function (t) { return [x(t), y(arr[t * 3 + dim])]; });
        svg.appendChild(svgEl("polyline", {
          points: pts.map(function (p) { return p.join(","); }).join(" "),
          fill: "none", stroke: "var(--muted)", "stroke-width": 1.2, "stroke-opacity": 0.35
        }));
      });
      // 你的線
      var mine = [0, 1, 2].map(function (t) { return own[t] ? [x(t), y(own[t][dim])] : null; });
      for (var t = 0; t < 2; t++) {
        if (mine[t] && mine[t + 1]) {
          svg.appendChild(svgEl("line", { x1: mine[t][0], y1: mine[t][1], x2: mine[t + 1][0], y2: mine[t + 1][1], stroke: colors[dim], "stroke-width": 3, "stroke-linecap": "round" }));
        }
      }
      mine.forEach(function (p) {
        if (p) svg.appendChild(svgEl("circle", { cx: p[0], cy: p[1], r: 5, fill: colors[dim] }));
      });
      if (!mine.some(Boolean)) {
        var none = svgEl("text", { x: (L + W - R) / 2, y: H / 2, "text-anchor": "middle", "font-size": 13, fill: "var(--muted)" });
        none.textContent = "這一題你都略過了";
        svg.appendChild(none);
      }
    });
  }

  /* ---------- 流程 ---------- */
  var FLOW = [
    intro, checkin(0), prelude,
    scene("s11", "ch1"), dilemma("d1"),
    scene("s12", "ch1"), dilemma("d2"),
    rating(0),
    scene("s21", "ch2"), dilemma("d3"),
    scene("s22", "ch2"), dilemma("d4"),
    rating(1),
    scene("s31", "ch3", function () { peek.phase = 2; peekDot.hidden = true; }),
    scene("s32", "ch3", function () { peek.phase = 3; peek.count = rand(9, 15); peekDot.hidden = false; }, lateReport),
    dilemma("d5"),
    scene("s33", "ch3"), dilemma("d6"),
    ending, rating(2),
    transition, checkin(1), practice, checkin(2), finalPage
  ];

  render();
})();
