// 手機介面引擎：狀態列、各種 app 畫面、底部選項、調暗的旁白與心聲層。
// 劇情內容不在這裡，在 js/scenes.js。
(function () {
  "use strict";

  var SPEED = window.__SPEED || 1;          // 測試用：縮短等待時間
  var stage = document.getElementById("stage");
  var screen = document.getElementById("ph-screen");
  var dock = document.getElementById("ph-dock");
  var veil = document.getElementById("ph-veil");
  veil.setAttribute("aria-live", "polite");
  var toastEl = document.getElementById("ph-toast");
  var bannerEl = document.getElementById("ph-banner");
  var sheet = document.getElementById("ph-sheet");
  var stTime = document.querySelector(".ph-time");
  var stFeed = document.querySelector(".ph-feed");
  var stBadge = document.querySelector(".ph-badge");
  var stDnd = document.querySelector(".ph-dnd");
  var stBatt = document.querySelector(".ph-batt");
  var stBattFill = document.querySelector(".ph-batt-fill");

  var token = 0;
  var viewStop = null;

  /* ---------- 基本工具 ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function blur(w) {
    var b = el("span", "blur");
    if (w) b.style.width = w;
    return b;
  }
  function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function guard(p) {
    var t = token;
    return new Promise(function (res, rej) {
      p.then(function (v) { if (t === token) res(v); }, function (e) { if (t === token) rej(e); });
    });
  }
  function sleep(ms) {
    var t = token;
    return new Promise(function (res) {
      setTimeout(function () { if (t === token) res(); }, ms * SPEED);
    });
  }
  // 正在等玩家點一下的元素；電腦上也可以按空白鍵、Enter 或 → 代替
  var waiting = null;
  function tap(target) {
    return guard(new Promise(function (res) {
      function h(e) {
        if (e.target.closest && e.target.closest("button, input, a")) return;
        target.removeEventListener("click", h);
        if (waiting === target) waiting = null;
        res();
      }
      waiting = target;
      target.addEventListener("click", h);
    }));
  }
  document.addEventListener("keydown", function (e) {
    if (!waiting || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key !== " " && e.key !== "Enter" && e.key !== "ArrowRight") return;
    if (e.target.closest && e.target.closest("input, textarea, button, a, select")) return;
    e.preventDefault();
    waiting.click();
  });
  /* ---------- 點一下才繼續 ----------
   * 畫面上出現新的文字（訊息、通知、紀錄…）後先記下 pending；
   * 下一段內容出現或畫面切換之前，一律等玩家點一下（gate）。
   * 玩家按下選項按鈕也算「讀完了」。 */
  var phoneEl = document.getElementById("phone");
  var tapHint = el("p", "ph-tap", "輕觸繼續");
  tapHint.setAttribute("aria-hidden", "true");
  phoneEl.appendChild(tapHint);
  var pending = false;
  var MIN_READ = 450;                       // 內容出現後至少停留多久才接受點擊（避免連點跳過）
  function mark() { pending = true; }
  function hideTransient() {
    bannerEl.classList.remove("on");
    bannerEl.hidden = true;
    toastEl.hidden = true;
  }
  async function gate() {
    if (!pending) return;
    pending = false;
    await sleep(MIN_READ);
    tapHint.classList.add("on");
    await guard(new Promise(function (res) {
      function h(e) {
        if (e.target.closest && e.target.closest("button, input, a, #ph-sheet, #ph-dock")) return;
        phoneEl.removeEventListener("click", h);
        if (waiting === phoneEl) waiting = null;
        res();
      }
      waiting = phoneEl;
      phoneEl.addEventListener("click", h);
    }));
    tapHint.classList.remove("on");
    hideTransient();
  }

  function view(cls) {
    if (viewStop) { viewStop(); viewStop = null; }
    screen.innerHTML = "";
    var v = el("div", "view " + cls);
    screen.appendChild(v);
    return v;
  }
  function head(v, title, sub, back) {
    var h = el("div", "hd");
    if (back !== false) h.appendChild(el("span", "hd-back", "‹"));
    var t = el("div", "hd-t");
    t.appendChild(el("b", null, title));
    if (sub) t.appendChild(el("small", null, sub));
    h.appendChild(t);
    v.appendChild(h);
    return h;
  }
  function avatar(label) {
    var a = el("span", "av");
    a.textContent = label ? label.charAt(0) : "";
    if (!label) a.classList.add("av-blank");
    return a;
  }

  /* ---------- 狀態列 ---------- */
  var status = { battery: 64 };
  function setStatus(o) {
    if (o.time) stTime.textContent = o.time;
    if (o.battery != null) status.battery = o.battery;
    if (o.dnd != null) stDnd.hidden = !o.dnd;
    drawBattery();
  }
  function drawBattery() {
    var b = Math.max(1, Math.min(100, status.battery));
    stBatt.textContent = b + "%";
    stBattFill.style.width = b + "%";
    stBattFill.classList.toggle("low", b <= 20);
  }

  /* ---------- 「動態」：那篇貼文 ---------- */
  var COMMENTS = [];
  var feed = { phase: 0, count: 43, unseen: 0, removed: false, platform: "動態", extra: false, pinned: null };
  function feedSet(o) {
    for (var k in o) feed[k] = o[k];
    stFeed.hidden = !(feed.phase >= 1 && feed.phase <= 3);
    drawBadge();
  }
  function feedBump(n) {
    if (feed.phase === 1 || feed.phase === 3) {
      feed.count += n;
      feed.unseen += n;
      drawBadge();
    }
  }
  function drawBadge() {
    stBadge.textContent = feed.unseen > 99 ? "99+" : String(feed.unseen);
    stBadge.hidden = feed.unseen <= 0;
  }
  setInterval(function () { if (!stage.hidden) feedBump(rand(0, 2)); }, 9000);

  function postTitle(extra) {
    var t = el("p", "pt-title");
    t.appendChild(document.createTextNode("外流｜"));
    t.appendChild(blur("3.6em"));
    t.appendChild(document.createTextNode("的私密影片"));
    if (extra) {
      t.appendChild(document.createTextNode("（"));
      t.appendChild(blur("5em"));
      t.appendChild(document.createTextNode("）"));
    }
    return t;
  }
  function commentNode(text) {
    var c = el("div", "cm");
    c.appendChild(avatar(""));
    var b = el("div", "cm-b");
    b.appendChild(el("span", "cm-who", "匿名使用者"));
    b.appendChild(el("p", null, text));
    c.appendChild(b);
    return c;
  }
  // 在 box 裡畫出那篇貼文；回傳停止即時留言的函式
  function renderPost(box, o) {
    o = o || {};
    var card = el("div", "post");
    var au = el("div", "pt-au");
    au.appendChild(avatar(""));
    var who = el("div");
    who.appendChild(el("b", null, "匿名帳號"));
    who.appendChild(el("small", null, feed.phase === 3 ? "上傳於 3 小時前" : "2 小時前"));
    au.appendChild(who);
    card.appendChild(au);
    if (feed.removed && feed.phase === 2) {
      card.appendChild(el("p", "pt-removed", "此內容已移除"));
      box.appendChild(card);
      return function () {};
    }
    card.appendChild(postTitle(feed.extra));
    var cover = el("div", "cover");
    cover.appendChild(el("b", null, "敏感內容"));
    cover.appendChild(el("small", null, "此內容可能令人不適"));
    card.appendChild(cover);
    var stats = el("div", "pt-stats");
    var cnt = el("span", null, "留言 " + feed.count);
    stats.appendChild(cnt);
    stats.appendChild(el("span", null, "分享 " + Math.round(feed.count * 0.6)));
    card.appendChild(stats);
    box.appendChild(card);
    var list = el("div", "cm-list");
    box.appendChild(list);
    var pool = COMMENTS.slice();
    var first = o.pinned || feed.pinned;
    var shown = first ? [first] : [];
    while (shown.length < 3) shown.push(pool.splice(rand(0, pool.length - 1), 1)[0]);
    shown.forEach(function (t) { list.appendChild(commentNode(t)); });
    var live = o.live !== false && (feed.phase === 1 || feed.phase === 3);
    if (!live) return function () {};
    var t = token;
    var id = setInterval(function () {
      if (t !== token) return clearInterval(id);
      feed.count += 1;
      cnt.textContent = "留言 " + feed.count;
      var c = commentNode(COMMENTS[rand(0, COMMENTS.length - 1)]);
      c.classList.add("new");
      list.insertBefore(c, list.firstChild);
      if (list.children.length > 6) list.lastChild.remove();
    }, 2600 * SPEED);
    return function () { clearInterval(id); };
  }
  function openSheet() {
    feed.unseen = 0;
    drawBadge();
    status.battery -= 1;
    drawBattery();
    sheet.innerHTML = "";
    var bar = el("div", "sh-bar");
    bar.appendChild(el("b", null, feed.phase === 3 ? "影音" : "動態"));
    var close = el("button", "sh-close", "關閉");
    close.type = "button";
    bar.appendChild(close);
    sheet.appendChild(bar);
    var body = el("div", "sh-body");
    sheet.appendChild(body);
    var stop = renderPost(body, {});
    sheet.hidden = false;
    close.focus();
    return new Promise(function (res) {
      close.onclick = function () { stop(); sheet.hidden = true; res(); };
    });
  }
  stFeed.addEventListener("click", function () { openSheet(); });

  /* ---------- 通知 ---------- */
  var APPICON = { "訊息": "訊", "動態": "動", "影音": "影", "照片": "照", "螢幕使用時間": "時", "電話": "話", "銀行": "轉", "通知": "通" };
  function notifNode(n) {
    var c = el("div", "nt");
    var top = el("div", "nt-top");
    top.appendChild(el("span", "nt-ic", APPICON[n.app] || "・"));
    top.appendChild(el("span", "nt-app", n.app));
    top.appendChild(el("span", "nt-when", n.when || "現在"));
    c.appendChild(top);
    if (n.title) c.appendChild(el("b", "nt-title", n.title));
    if (n.body) c.appendChild(el("p", "nt-body", n.body));
    return c;
  }
  // 通知橫幅：出現後一直留著，玩家點一下才收起並往下走
  async function banner(n) {
    await gate();
    bannerEl.innerHTML = "";
    bannerEl.appendChild(notifNode(n));
    bannerEl.hidden = false;
    await sleep(30);
    bannerEl.classList.add("on");
    await sleep(400);
    mark();
  }
  // 小提示（例如「已儲存截圖」）：緊接在動作後出現，留到下一次點擊
  async function toast(text) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    await sleep(300);
    mark();
  }

  /* ---------- 鎖定畫面 ---------- */
  async function lock(o) {
    await gate();
    var v = view("v-lock");
    if (o.dnd) v.appendChild(el("p", "lk-dnd", "☾ 勿擾模式"));
    v.appendChild(el("p", "lk-date", o.date));
    v.appendChild(el("p", "lk-time", o.time));
    var list = el("div", "lk-list");
    v.appendChild(list);
    var hint = el("p", "lk-hint", o.hint || "輕觸通知以開啟");
    v.appendChild(hint);
    await sleep(o.first || 700);
    for (var i = 0; i < o.notifs.length; i++) {
      var n = notifNode(o.notifs[i]);
      n.classList.add("in");
      list.appendChild(n);
      await sleep(o.stagger || 650);
    }
    if (o.wait === false) { mark(); return; }
    hint.classList.add("on");
    await tap(v);
    pending = false;
  }
  async function off() { await gate(); view("v-off"); }

  /* ---------- 聊天 ---------- */
  function msgNode(kind, text) {
    var m = el("div", "m " + kind);
    m.appendChild(el("span", "b", text));
    return m;
  }
  async function chat(name, o) {
    o = o || {};
    await gate();
    var v = view("v-chat");
    var h = head(v, name, o.sub);
    h.insertBefore(avatar(o.blank ? "" : name), h.children[1]);
    var body = el("div", "c-body");
    body.setAttribute("role", "log");
    body.setAttribute("aria-live", "polite");
    v.appendChild(body);
    if (o.request) body.appendChild(el("p", "c-req", "這個帳號不在你的聯絡人中。"));
    var bar = el("div", "c-input");
    var field = el("div", "c-field", "輸入訊息…");
    var send = el("button", "c-send", "傳送");
    send.type = "button";
    send.disabled = true;
    bar.appendChild(field);
    bar.appendChild(send);
    v.appendChild(bar);
    function add(node) { body.appendChild(node); body.scrollTop = body.scrollHeight; return node; }
    function typingNode() {
      var t = el("div", "m in typing");
      var b = el("span", "b");
      b.appendChild(el("i")); b.appendChild(el("i")); b.appendChild(el("i"));
      t.appendChild(b);
      return t;
    }
    async function typeInto(text) {
      field.classList.add("on");
      for (var i = 1; i <= text.length; i++) {
        field.textContent = text.slice(0, i);
        await sleep(45);
      }
      send.disabled = false;
      await sleep(350);
    }
    function resetField() {
      field.textContent = "輸入訊息…";
      field.classList.remove("on");
      send.disabled = true;
    }
    return {
      body: body,
      // x.now：重新打開聊天室時，舊訊息直接顯示，不用再點
      in: async function (text, x) {
        x = x || {};
        if (!x.now) await gate();
        if (x.typing !== 0) {
          var ty = add(typingNode());
          await sleep(x.typing || 1200);
          ty.remove();
        }
        add(msgNode("in", text));
        await sleep(x.after || 300);
        mark();
      },
      out: async function (text) {
        await gate();
        await typeInto(text);
        resetField();
        var m = add(msgNode("out", text));
        await sleep(600);
        m.appendChild(el("small", "rcpt", "已讀"));
        await sleep(300);
        mark();
      },
      pause: async function (ms) {
        await gate();
        var ty = add(typingNode());
        await sleep(ms);
        ty.remove();
        await sleep(ms / 2);
      },
      card: function (onOpen) {
        var c = el("div", "m in card");
        var b = el("button", "lk-card");
        b.type = "button";
        b.appendChild(el("span", "lk-thumb"));
        b.appendChild(postTitle(false));
        b.appendChild(el("small", null, "動態"));
        if (onOpen) b.addEventListener("click", onOpen);
        c.appendChild(b);
        add(c);
        mark();
      },
      image: async function (label) {
        await gate();
        var c = el("div", "m in");
        var im = el("div", "img-list");
        for (var i = 0; i < 6; i++) {
          var r = el("div", "img-row");
          r.appendChild(avatar(""));
          r.appendChild(blur(rand(4, 7) + "em"));
          im.appendChild(r);
        }
        im.appendChild(el("small", null, label));
        c.appendChild(im);
        add(c);
        await sleep(300);
        mark();
      },
      sys: function (text, cls) { add(el("p", "c-sys " + (cls || ""), text)); mark(); },
      typeAndDelete: async function (text) {
        await gate();
        await typeInto(text);
        await sleep(900);
        for (var i = text.length - 1; i >= 0; i--) {
          field.textContent = text.slice(0, i) || "";
          await sleep(35);
        }
        resetField();
        await sleep(500);
        mark();
      },
      free: function (placeholder) {
        pending = false;                      // 輸入本身就是互動，不用再點
        // 讓體驗者自己輸入一句話；內容只顯示在畫面上，不送出、不記錄
        var skip = el("button", "c-skip", "不回了");
        skip.type = "button";
        bar.insertBefore(skip, field);
        var input = el("input", "c-real");
        input.type = "text";
        input.maxLength = 60;
        input.placeholder = placeholder;
        input.setAttribute("aria-label", placeholder);
        bar.replaceChild(input, field);
        send.disabled = true;
        input.addEventListener("input", function () { send.disabled = !input.value.trim(); });
        setTimeout(function () { try { input.focus(); } catch (e) { /* 部分裝置不允許 */ } }, 50);
        return guard(new Promise(function (res) {
          function done() {
            send.removeEventListener("click", go);
            input.blur();
            skip.remove();
            bar.replaceChild(field, input);
            resetField();
          }
          skip.onclick = function () { done(); res(null); };
          function go() {
            var text = input.value.trim();
            if (!text) return;
            done();
            var m = add(msgNode("out failed", text));
            m.appendChild(el("span", "fail", "!"));
            res(text);
          }
          send.addEventListener("click", go);
          input.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
        }));
      }
    };
  }

  /* ---------- 聊天清單 ---------- */
  async function list(rows) {
    await gate();
    var v = view("v-list");
    head(v, "訊息", null, false);
    var box = el("div", "ls");
    rows.forEach(function (r) {
      var row = el("div", "ls-row");
      row.appendChild(avatar(r.name));
      var mid = el("div", "ls-mid");
      mid.appendChild(el("b", null, r.name));
      mid.appendChild(el("small", null, r.last));
      row.appendChild(mid);
      var right = el("div", "ls-r");
      right.appendChild(el("small", null, r.when || ""));
      if (r.unread) right.appendChild(el("span", "ls-badge", r.unread));
      row.appendChild(right);
      box.appendChild(row);
    });
    v.appendChild(box);
    mark();
  }

  /* ---------- 「動態」app 頁面 ---------- */
  async function post(o) {
    o = o || {};
    await gate();
    var v = view("v-post");
    head(v, feed.phase === 3 ? "影音" : "動態");
    var body = el("div", "pt-body");
    v.appendChild(body);
    viewStop = renderPost(body, o);
    await sleep(800);
    mark();
  }

  /* ---------- 轉帳 ---------- */
  async function transfer(amount) {
    await gate();
    var v = view("v-form");
    head(v, "轉帳");
    var f = el("div", "fm");
    f.appendChild(el("label", null, "收款帳號"));
    var acc = el("div", "fm-field");
    acc.appendChild(blur("9em"));
    f.appendChild(acc);
    f.appendChild(el("label", null, "金額"));
    f.appendChild(el("div", "fm-field fm-amount", "NT$ " + amount));
    var go = el("button", "fm-submit", "確認轉帳");
    go.type = "button";
    f.appendChild(go);
    v.appendChild(f);
    await guard(new Promise(function (res) { go.onclick = res; }));
    f.innerHTML = "";
    f.appendChild(el("p", "fm-done", "✓"));
    f.appendChild(el("p", "fm-done-t", "轉帳成功"));
    f.appendChild(el("p", "fm-note", "NT$ " + amount));
    await sleep(600);
    mark();
  }

  /* ---------- 線上申訴表（示意） ---------- */
  async function form(o) {
    await gate();
    var v = view("v-form");
    var url = el("div", "url", "線上申訴（示意畫面）");
    v.appendChild(url);
    var f = el("div", "fm");
    f.appendChild(el("h4", null, "性影像申訴表"));
    f.appendChild(el("label", null, "影片網址"));
    var link = el("div", "fm-field");
    f.appendChild(link);
    var findBtn = null;
    if (o.hasLink) {
      link.textContent = "https://dongtai.example/p/48213";
    } else {
      link.classList.add("empty");
      link.textContent = "尚未填寫";
      findBtn = el("button", "fm-small", "回去找連結");
      findBtn.type = "button";
      f.appendChild(findBtn);
    }
    f.appendChild(el("label", null, "影片中的人是否為你本人？"));
    var radios = el("div", "fm-radio");
    var picked = null;
    ["是", "否", "不確定"].forEach(function (t) {
      var b = el("button", "fm-opt", t);
      b.type = "button";
      b.onclick = function () {
        picked = t;
        Array.prototype.forEach.call(radios.children, function (x) { x.classList.toggle("on", x === b); });
        check();
      };
      radios.appendChild(b);
    });
    f.appendChild(radios);
    f.appendChild(el("label", null, "上傳截圖"));
    var shotsField = el("div", "fm-field", "已選擇 " + (o.shots || 0) + " 張");
    f.appendChild(shotsField);
    var go = el("button", "fm-submit", "送出");
    go.type = "button";
    go.disabled = true;
    f.appendChild(go);
    v.appendChild(f);
    var hasLink = !!o.hasLink;
    function check() { go.disabled = !(hasLink && picked); }
    if (findBtn) {
      findBtn.onclick = async function () {
        findBtn.disabled = true;
        await openSheet();
        link.classList.remove("empty");
        link.textContent = "https://dongtai.example/p/48213";
        findBtn.remove();
        if (!o.shots) shotsField.textContent = "已選擇 4 張";
        hasLink = true;
        if (o.onFind) o.onFind();
        check();
      };
    }
    await guard(new Promise(function (res) { go.onclick = res; }));
    f.innerHTML = "";
    f.appendChild(el("p", "fm-done", "✓"));
    f.appendChild(el("p", "fm-done-t", "已收到你的申訴。"));
    f.appendChild(el("p", "fm-note", "專人將於 24 小時內與你聯繫。"));
    await sleep(600);
    mark();
    return picked;
  }

  /* ---------- 發文 ---------- */
  async function compose(text) {
    await gate();
    var v = view("v-post");
    head(v, "新貼文");
    var box = el("div", "cp");
    var draft = el("p", "cp-draft", text);
    box.appendChild(draft);
    var meta = el("small", "cp-meta", "草稿・" + text.length + " 字");
    box.appendChild(meta);
    v.appendChild(box);
    var list = el("div", "cm-list");
    v.appendChild(list);
    return {
      publish: async function (comments) {
        meta.textContent = "已發布・剛剛";
        box.classList.add("done");
        await sleep(500);
        mark();
        for (var i = 0; i < comments.length; i++) {
          await gate();
          await sleep(500);
          list.appendChild(commentNode(comments[i]));
          mark();
        }
      },
      erase: async function () {
        for (var i = text.length - 1; i >= 0; i--) {
          draft.textContent = text.slice(0, i);
          await sleep(28);
        }
        meta.textContent = "草稿已刪除";
        await sleep(500);
        mark();
      }
    };
  }

  /* ---------- 地圖 ---------- */
  async function map() {
    await gate();
    var v = view("v-map");
    head(v, "地圖");
    var m = el("div", "mp");
    var dest = el("p", "mp-dest");
    dest.appendChild(document.createTextNode("目的地："));
    dest.appendChild(blur("5em"));
    m.appendChild(dest);
    var a = el("div", "mp-route");
    a.appendChild(el("b", null, "32 分鐘"));
    a.appendChild(el("small", null, "最快・捷運"));
    var b = el("div", "mp-route on");
    b.appendChild(el("b", null, "52 分鐘"));
    b.appendChild(el("small", null, "步行與公車・人潮較少"));
    m.appendChild(a);
    m.appendChild(b);
    v.appendChild(m);
    await sleep(600);
    mark();
  }

  /* ---------- 通知紀錄（時間跳躍） ---------- */
  async function history(title) {
    await gate();
    var v = view("v-hist");
    head(v, title, null, false);
    var box = el("div", "hs");
    v.appendChild(box);
    function add(node) { box.appendChild(node); v.scrollTop = v.scrollHeight; box.scrollTop = box.scrollHeight; }
    return {
      // 日期和它下面的第一則一起出現
      date: async function (d) { await gate(); add(el("p", "hs-date", d)); await sleep(250); },
      item: async function (n) { await gate(); var x = notifNode(n); x.classList.add("in"); add(x); await sleep(400); mark(); },
      note: async function (text) { await gate(); var x = el("p", "hs-note", text); add(x); await sleep(400); mark(); }
    };
  }

  /* ---------- 調暗的旁白與心聲 ---------- */
  function veilOpen(cls) {
    veil.innerHTML = "";
    veil.className = "ph-veil " + (cls || "");
    var box = el("div", "vl-box");
    veil.appendChild(box);
    var hint = el("p", "vl-hint", "輕觸繼續");
    veil.appendChild(hint);
    veil.hidden = false;
    requestAnimationFrame(function () { veil.classList.add("on"); });
    return { box: box, hint: hint };
  }
  function veilClose() {
    veil.classList.remove("on");
    veil.hidden = true;
    veil.innerHTML = "";
  }
  async function waitHint(hint, delay) {
    await sleep(delay || 900);
    hint.classList.add("on");
    await tap(veil);
    hint.classList.remove("on");
  }
  // 旁白：一句一句出現，每一句都等玩家點一下
  async function narr(lines, o) {
    o = o || {};
    await gate();
    var V = veilOpen("narr");
    if (o.time) V.box.appendChild(el("p", "vl-time", o.time));
    if (o.date) V.box.appendChild(el("p", "vl-date", o.date));
    for (var i = 0; i < lines.length; i++) {
      var p = el("p", "vl-line", lines[i]);
      V.box.appendChild(p);
      await sleep(250);
      p.classList.add("on");
      await waitHint(V.hint, 600);
    }
    veilClose();
  }
  async function thought(text) {
    await gate();
    var V = veilOpen("thought");
    var p = el("p", "vl-thought", text);
    V.box.appendChild(p);
    await sleep(200);
    p.classList.add("on");
    await waitHint(V.hint, 1300);
    veilClose();
  }
  // 面對面的對話（例如派出所）：手機調暗，對話一行一行出現，玩家點選回答
  async function dialogue(place, steps) {
    await gate();
    var V = veilOpen("dlg");
    V.box.appendChild(el("p", "dl-place", place));
    var log = el("div", "dl-log");
    V.box.appendChild(log);
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if (s.choices) {
        var row = el("div", "dl-choices");
        V.box.appendChild(row);
        var picked = await guard(new Promise(function (res) {
          s.choices.forEach(function (c) {
            var b = el("button", "dl-opt", c);
            b.type = "button";
            b.onclick = function () { res(c); };
            row.appendChild(b);
          });
        }));
        row.remove();
        var me = el("p", "dl-line me");
        me.appendChild(el("span", null, "你"));
        me.appendChild(document.createTextNode(picked));
        log.appendChild(me);
        await sleep(500);
      } else {
        var line = el("p", "dl-line" + (s.narr ? " nr" : ""));
        if (s.who) line.appendChild(el("span", null, s.who));
        line.appendChild(document.createTextNode(s.text));
        log.appendChild(line);
        await sleep(300);
        line.classList.add("on");
        await waitHint(V.hint, 900);
      }
    }
    veilClose();
  }

  /* ---------- 底部選項 ---------- */
  function choose(prompt, options) {
    pending = false;
    dock.innerHTML = "";
    if (prompt) dock.appendChild(el("p", "d-prompt", prompt));
    return guard(new Promise(function (res) {
      options.forEach(function (o) {
        var b = el("button", "d-opt", o.label);
        b.type = "button";
        b.onclick = function () { dock.hidden = true; dock.classList.remove("up"); hideTransient(); res(o.v); };
        dock.appendChild(b);
      });
      dock.hidden = false;
      fitDock();
      requestAnimationFrame(function () { dock.classList.add("up"); });
    }));
  }
  // 選項面板蓋住畫面下方時，讓畫面內容可以捲到面板上方，聊天自動捲到最新一則
  function fitDock() {
    var h = dock.offsetHeight;
    screen.querySelectorAll(".c-body, .ls, .pt-body, .fm, .hs").forEach(function (b) {
      b.style.paddingBottom = Math.max(170, h + 24) + "px";
      if (b.classList.contains("c-body")) b.scrollTop = b.scrollHeight;
    });
  }
  function cont(label) { return choose("", [{ v: true, label: label || "繼續" }]); }

  /* ---------- 開啟／關閉 ---------- */
  function start() {
    token++;
    if (viewStop) { viewStop(); viewStop = null; }
    dock.hidden = true;
    veilClose();
    sheet.hidden = true;
    bannerEl.hidden = true;
    toastEl.hidden = true;
    pending = false;
    waiting = null;
    tapHint.classList.remove("on");
    stage.hidden = false;
    document.body.classList.add("phone-mode");
    view("v-off");
  }
  function stop() {
    token++;
    if (viewStop) { viewStop(); viewStop = null; }
    stage.hidden = true;
    sheet.hidden = true;
    pending = false;
    waiting = null;
    tapHint.classList.remove("on");
    document.body.classList.remove("phone-mode");
  }

  window.Phone = {
    start: start, stop: stop, sleep: sleep, rand: rand,
    setStatus: setStatus, status: status,
    feed: feed, feedSet: feedSet, feedBump: feedBump, setComments: function (c) { COMMENTS = c; },
    lock: lock, off: off, banner: banner, toast: toast,
    chat: chat, list: list, post: post, transfer: transfer, form: form,
    compose: compose, map: map, history: history,
    narr: narr, thought: thought, dialogue: dialogue,
    choose: choose, cont: cont, peek: openSheet, gate: gate
  };
})();
