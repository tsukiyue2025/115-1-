// 三章的劇情（手機畫面）。對應劇本大綱 v2。
// s.c.c1 ~ s.c.c6：六個兩難的選擇（"A" / "B" / "C"）。
// s.flags：evidence（有截圖）、exposure（曝光程度）、lateReport（第三章補報案）。
(function () {
  "use strict";
  var P = window.Phone;

  var NAMES = { loose: "不太熟的朋友", friend: "信任的朋友", family: "家人", unknown: "未知帳號", group: "好友群組" };
  var TELL = "有人在傳一支影片，說裡面是我。但那不是我。";

  P.setComments([
    "有人認識嗎", "標題那個名字是本人？", "我好像知道是誰", "有人有連結嗎",
    "看起來真的很像", "真的假的", "會不會是 AI 做的？", "不要亂猜啦", "已經傳到別的群組了",
    "求完整版", "樓上不要這樣", "感覺是真的"
  ]);

  function support(s) {
    return s.c.c2 === "A" || s.c.c2 === "B" || s.c.c4 === "A" || s.c.c4 === "B" || !!s.flags.lateReport;
  }

  async function screenshot(s) {
    await P.peek();
    s.flags.evidence = true;
    await P.toast("已儲存截圖");
  }

  /* ================= 第一章　週二深夜 ================= */
  async function ch1(s) {
    s.flags.evidence = false;
    s.flags.exposure = 0;
    P.feedSet({ phase: 0, count: 43, unseen: 0, removed: false, extra: false, pinned: null });
    P.setStatus({ time: "23:12", battery: 64, dnd: false });
    await P.off();
    await P.narr(["你剛關燈，準備睡了。"], { time: "23:12", date: "星期二" });

    await P.lock({
      time: "23:12", date: "12月8日 星期二",
      notifs: [{ app: "訊息", title: NAMES.loose, body: "欸……這是你嗎？" }]
    });

    var ct = await P.chat(NAMES.loose, { sub: "上線中" });
    await ct.in("欸……這是你嗎？", { typing: 0 });
    // 點連結卡片等同選「點開連結」
    ct.card(function () {
      var dock = document.getElementById("ph-dock");
      var first = dock.querySelector(".d-opt");
      if (!dock.hidden && first) first.click();
    });
    await ct.in("有人說影片裡的是你，已經在好幾個群組傳了。", { typing: 1500 });
    await P.narr(["標題寫著你的名字。", "那是一段性愛影片，而有人說，影片裡的人是你。", "你很確定，你從來沒有拍過這樣的影片。"]);

    // 兩難 ①
    var pick = P.choose("要不要點開？", [
      { v: "A", label: "點開連結" },
      { v: "B", label: "把手機蓋上" },
      { v: "C", label: "問對方：「裡面是什麼？」" }
    ]);
    var c1 = await pick;
    s.c.c1 = c1;
    if (c1 === "A") {
      P.feedSet({ phase: 1, pinned: "看身形就知道了" });
      await P.post();
      await P.narr(["畫面裡的人從頭到尾沒有露臉，只看得到身體和一個陌生的房間。", "你看不出那是誰，只知道那不是你。"]);
      s.flags.evidence = true;
      await P.toast("已儲存截圖");
      P.setStatus({ battery: 58 });
    } else if (c1 === "B") {
      await P.off();
      await P.narr(["房間又暗了。", "那個連結還停在聊天室最上面。"]);
      P.feedSet({ phase: 1 });
      ct = await P.chat(NAMES.loose, { sub: "上線中" });
      await ct.in("欸……這是你嗎？", { typing: 0, after: 0, now: true });
      ct.card();
      await ct.in("有人說影片裡的是你，已經在好幾個群組傳了。", { typing: 0, after: 300, now: true });
    } else {
      await ct.out("裡面是什麼？");
      await ct.in("我只看了一下……就是兩個人在房間裡的那種影片。沒露臉啦，但標題寫你的名字，底下很多人在猜。", { typing: 2200 });
      await P.narr(["你突然意識到，對方剛剛把它看完了。"]);
      P.feedSet({ phase: 1 });
    }
    P.feedBump(6);
    await P.banner({ app: "動態", title: "那篇貼文", body: "有 6 則新留言" });
    await P.narr(["畫面上方多了一個「動態」。", "你隨時可以點開那篇貼文。"]);

    P.setStatus({ time: "01:04", battery: c1 === "A" ? 41 : 52 });
    await P.off();
    await P.narr(["你還醒著。"], { time: "01:04" });
    await P.thought("現在有多少人在看？");

    // 兩難 ②
    await P.list([
      c1 === "C"
        ? { name: NAMES.loose, last: "我只看了一下……就是兩個人在房間裡的那種影片。", when: "23:15" }
        : { name: NAMES.loose, last: "有人說影片裡的是你……", when: "23:13" },
      { name: NAMES.group, last: "週末要不要聚餐？", when: "22:40", unread: "12" },
      { name: NAMES.friend, last: "明天見～", when: "21:05" },
      { name: NAMES.family, last: "記得吃飯", when: "18:22" }
    ]);
    var c2 = await P.choose("要不要告訴身邊的人？", [
      { v: "A", label: "傳訊息給信任的朋友" },
      { v: "B", label: "傳訊息給家人" },
      { v: "C", label: "不傳給任何人" }
    ]);
    s.c.c2 = c2;
    if (c2 === "A") {
      var f = await P.chat(NAMES.friend, { sub: "上線中" });
      await f.out(TELL);
      await f.in("我相信你。", { typing: 1500 });
      await f.out("謝謝你。");
      await f.pause(2600);
      await f.in("你確定你以前沒有傳過照片給別人嗎？", { typing: 1800 });
    } else if (c2 === "B") {
      var fm = await P.chat(NAMES.family, { sub: "上線中" });
      await fm.out(TELL);
      await fm.in("影片裡的人真的不是你？", { typing: 1600 });
      await fm.out("真的不是我。");
      await fm.in("那怎麼會有人說是你？你最近是不是交了什麼奇怪的朋友？", { typing: 2000 });
      await fm.out("我不知道是誰做的，我也很怕。");
      await fm.pause(2400);
      await fm.in("好，我們相信你。", { typing: 1400 });
      await fm.in("我們陪你處理。", { typing: 1000 });
    } else {
      var fr = await P.chat(NAMES.friend, { sub: "上線中" });
      await fr.typeAndDelete(TELL);
      await P.narr(["你不知道要跟誰說，只能把這件事埋藏在心中。", "同時也懷抱著害怕的心情，擔心身邊的人若看到這樣的影片，會怎麼看待自己。"]);
    }
    await P.cont("繼續");
    await P.off();
  }

  /* ================= 兩天後＋第二章　找人幫忙 ================= */
  async function ch2(s) {
    var c = s.c;
    P.setStatus({ time: "08:30", battery: 88 });
    P.feedSet({ count: 214, unseen: 37 });

    var n = [{ app: "動態", title: "你被標記在 3 則貼文", body: "外流｜……", when: "昨天" }];
    if (c.c1 === "A") {
      n.push({ app: "螢幕使用時間", title: "每週報告", body: "你昨天在「動態」使用了 6 小時。", when: "昨天" });
      n.push({ app: "照片", title: "最近項目", body: "新增 23 張截圖", when: "昨天" });
    }
    if (c.c1 === "C") n.push({ app: "訊息", title: NAMES.loose, body: "欸你還好嗎？我沒有再傳給別人喔。", when: "昨天" });
    if (c.c2 === "A") n.push({ app: "訊息", title: NAMES.friend, body: "要不要我陪你去報案？", when: "07:58" });
    if (c.c2 === "B") n.push({ app: "訊息", title: NAMES.family, body: "這兩天先不要出門好不好？", when: "07:40" });
    if (c.c2 === "C") n.push({ app: "訊息", title: NAMES.group, body: "週末聚餐投票：星期六／星期日", when: "08:02" });
    await P.lock({ time: "08:30", date: "12月10日 星期四", notifs: n, stagger: 550, hint: "兩天後。輕觸繼續" });

    var lines = [];
    if (c.c1 === "B") lines.push("你還是不知道影片裡到底拍了什麼，只能從留言去猜。");
    if (c.c1 === "C") lines.push("你不知道該不該相信。");
    if (c.c1 === "A" && c.c2 === "C") lines.push("那些截圖，你一個人看了很多次。");
    if (c.c2 === "C") lines.push("群組照常在聊天。沒有人問你怎麼了。", "你吃不太下東西。");
    lines.push("這兩天，你加起來睡不到八個小時。");
    await P.narr(lines, { date: "兩天後" });
    if (c.c1 === "B" && c.c2 === "C") await P.thought("他們是不是都看過了？");

    // 勒索
    await P.banner({ app: "訊息", title: "訊息請求", body: "你有 1 則來自陌生帳號的訊息" });
    var u = await P.chat(NAMES.unknown, { blank: true, request: true });
    await u.in("影片我還有更多。三天內轉三萬到這個帳戶，我就全部刪掉。", { typing: 1600 });
    await u.image("你的追蹤名單");
    await u.in("不然，你追蹤名單上的每個人都會收到。", { typing: 1400 });
    await P.narr(["你知道那不是你。", "但你也知道，別人不一定會相信。"]);
    await P.thought("如果大家都相信是我怎麼辦？");

    // 兩難 ③
    var said = null;
    var c3 = await P.choose("怎麼回應？", [
      { v: "A", label: "轉帳給對方" },
      { v: "B", label: "封鎖這個帳號" },
      { v: "C", label: "回覆：「那根本不是我」" }
    ]);
    c.c3 = c3;
    if (c3 === "A") {
      await P.transfer("30,000");
      u = await P.chat(NAMES.unknown, { blank: true });
      await u.in("OK", { typing: 1200 });
      P.setStatus({ battery: 81 });
    } else if (c3 === "B") {
      await P.choose("封鎖「未知帳號」？對方將無法再傳訊息給你。", [{ v: 1, label: "封鎖" }]);
      u.sys("你已封鎖此帳號。");
      s.flags.exposure += 1;
    } else {
      await u.out("那根本不是我。");
      await u.in("是不是你不重要，重要的是別人會不會相信。", { typing: 900 });
      u.sys("自己輸入一句話回覆對方（這句話不會被記錄）", "hint");
      said = await u.free("輸入一句話…");
      if (said !== null) {
        u.sys("訊息無法傳送", "err");
        await P.toast("訊息無法傳送");
      } else {
        u.sys("你沒有再回。");
      }
      s.flags.exposure += 1;
    }

    P.setStatus({ time: "14:20", battery: c3 === "A" ? 74 : 70 });
    await P.off();
    await P.narr(["下午，你決定試著找人幫忙。"], { time: "14:20" });
    var FRIEND_PM = "我下午有空，要陪你去的話跟我說。";
    if (c.c2 === "A") await P.banner({ app: "訊息", title: NAMES.friend, body: FRIEND_PM });

    // 兩難 ④
    var unknownLast = c3 === "A" ? "OK"
      : c3 === "B" ? "已封鎖"
      : said !== null ? "你：" + said
      : "是不是你不重要，重要的是別人會不會相信。";
    var rows = [];
    if (c.c2 === "A") rows.push({ name: NAMES.friend, last: FRIEND_PM, when: "14:18" });
    rows.push({ name: NAMES.unknown, last: unknownLast, when: "08:41" });
    if (c.c2 === "B") rows.push({ name: NAMES.family, last: "這兩天先不要出門好不好？", when: "07:40" });
    if (c.c2 !== "A") rows.push({ name: NAMES.friend, last: "明天見～", when: "週二" });
    if (c.c2 !== "B") rows.push({ name: NAMES.family, last: "記得吃飯", when: "週二" });
    await P.list(rows);
    var c4 = await P.choose("第一步要去哪裡？", [
      { v: "A", label: "去派出所報案" },
      { v: "B", label: "上網向衛福部性影像處理中心申訴" },
      { v: "C", label: "先不處理，開啟勿擾模式" }
    ]);
    c.c4 = c4;
    if (c4 === "A") {
      await police(s, false);
    } else if (c4 === "B") {
      await P.form({
        hasLink: s.flags.evidence,
        shots: s.flags.evidence ? 23 : 0,
        onFind: function () { s.flags.evidence = true; }
      });
    } else {
      P.setStatus({ dnd: true });
      await P.lock({ time: "14:26", date: "12月10日 星期四", dnd: true, notifs: [], wait: false, first: 200 });
      await P.narr(["你告訴自己，也許過幾天就沒事了。"]);
    }
    await P.cont("繼續");
    await P.off();
  }

  async function police(s, short) {
    var steps = [];
    if (s.c.c2 === "A" && !short) steps.push({ narr: true, text: "那位朋友坐在你旁邊。" });
    if (s.c.c2 === "B" && !short) steps.push({ narr: true, text: "家人坐在你旁邊。" });
    steps.push({ who: "員警", text: "影片裡又沒有臉，你確定那不是你？" });
    steps.push({ choices: ["我確定。", "……我確定。"] });
    if (!short) {
      steps.push({ who: "員警", text: "你以前有沒有拍過類似的東西？或是傳過照片給別人？" });
      steps.push({ choices: ["沒有。", "這跟這件事有關係嗎？"] });
    }
    steps.push({ who: "員警", text: "這種的，我們要再看看能用哪一條法律。" });
    steps.push({ who: "員警", text: "你先把所有連結和截圖整理好給我們。" });
    await P.dialogue("派出所", steps);
    if (!s.flags.evidence) {
      await P.narr(["你手上沒有任何截圖。", "你只好當場點開那個連結，一張一張截下來。"]);
      await screenshot(s);
    }
    await P.thought("我是不是說錯什麼了？");
  }

  /* ================= 三週後＋第三章　又出現了 ================= */
  async function ch3(s) {
    var c = s.c;
    P.setStatus({ time: "22:10", battery: 47, dnd: false });
    var h = await P.history("這三週");
    if (c.c4 === "A" && c.c2 === "B") {
      await h.date("12月10日");
      await h.note("去派出所那天，家人陪你一起去。回程的路上，你們都沒說話。");
    }
    // ④B：性影像處理中心以「影像中的人是申訴人本人」為前提；被宣稱是你、但影片裡不是你，可能不在受理範圍
    if (c.c4 === "B") {
      await h.date("12月11日");
      await h.item({ app: "電話", title: "性影像處理中心", body: "「我們要先確認影片裡的人是你本人，才能請平台下架。這支影片……可能不在我們能處理的範圍。」", when: "通話 8 分鐘" });
      await h.note("對方說了好幾次「很抱歉」，建議你去報案，也可以自己向平台檢舉。");
      if (c.c2 === "B") await h.note("電話打來時，家人坐在你旁邊。");
    }
    if (c.c3 === "A") {
      await h.date("12月12日");
      await h.item({ app: "訊息", title: "訊息請求", body: "還有另一個版本，再兩萬。", when: "另一個陌生帳號" });
    } else {
      await h.date("12月13日");
      await h.item({ app: "訊息", title: "兩個認識的人", body: "「你還好嗎？」" });
      await h.note("你不知道他們收到了什麼。");
    }
    if (c.c4 === "A") {
      await h.date("12月17日");
      await h.item({ app: "電話", title: "派出所", body: "「還在調查，國外的帳號比較難追。」", when: "通話 2 分鐘" });
      await h.note("之後就沒有消息。");
    }
    if (c.c4 === "B") {
      await h.date("12月14日");
      await h.item({ app: "動態", title: "檢舉已送出", body: "你檢舉了一則貼文：散布不實的性相關內容。我們會盡快審查。" });
      await h.date("12月16日");
      await h.item({ app: "動態", title: "檢舉結果", body: "經審查，這則內容未違反社群守則。" });
      await h.note("你又檢舉了一次。這次沒有收到回覆。");
    }
    if (c.c4 === "C") await h.note("沒有人去處理那支影片。你偶爾還是會點開「動態」看留言。");
    if (c.c3 === "A" && c.c4 === "C") {
      await h.date("12月19日");
      await h.item({ app: "訊息", title: "訊息請求", body: "這次五萬。" });
      await h.note("你沒有回。");
    }
    if (c.c2 === "A") await h.note("你從另一個人口中聽到，那位朋友曾跟別人提起你「最近遇到一些麻煩」。");
    await P.cont("繼續");

    P.feedSet({ phase: 2, unseen: 0, removed: false });
    await P.off();
    var calm = ["三週過去了。", "留言慢慢變少，你開始能睡完一整晚。"];
    if (c.c4 === "B") calm.push("那篇貼文還在，只是很少有人再去看。");
    await P.narr(calm);

    // 影片又出現了（所有人）
    P.setStatus({ time: "07:48", battery: 92 });
    await P.lock({
      time: "07:48", date: "12月28日 星期一",
      notifs: [{ app: "影音", title: "有人標記了你", body: "外流｜……（重新上傳）" }]
    });
    P.feedSet({ phase: 3, count: 12, unseen: 0, removed: false, extra: true, pinned: "這次標題寫得更清楚了" });
    s.flags.exposure += 1;
    await P.post();
    if (c.c3 === "A") await P.narr(["你付過錢，影片還是出現了。"]);
    await P.thought("又開始了。");

    // 沒有報案的人（④B 被建議去報案、④C 先不處理）在這裡多一次機會
    if (c.c4 === "B" || c.c4 === "C") {
      var late = await P.choose("要不要現在去報案？", [
        { v: true, label: "現在去報案" },
        { v: false, label: "先不要" }
      ]);
      if (late) {
        s.flags.lateReport = true;
        await police(s, true);
      }
    }

    // 兩難 ⑤
    P.setStatus({ time: "12:15", battery: 71 });
    await P.banner({ app: "訊息", title: "一個很久沒聯絡的人", body: "那個是你嗎？" });
    var draft = "最近網路上有一支影片，說影片裡的人是我。那不是我。請不要再轉傳。";
    var cp = await P.compose(draft);
    var c5 = await P.choose("要不要公開說「那不是我」？", [
      { v: "A", label: "發布聲明" },
      { v: "B", label: "刪掉草稿，不回應" },
      { v: "C", label: "只私下回覆問起的人" }
    ]);
    c.c5 = c5;
    if (c5 === "A") {
      s.flags.exposure += 1;
      await cp.publish(["加油，我相信你", "沒事幹嘛特別出來說？"]);
    } else if (c5 === "B") {
      await cp.erase();
      await P.narr(["你什麼都沒說。"]);
    } else {
      var d = await P.chat("一個很久沒聯絡的人", {});
      await d.in("那個是你嗎？", { typing: 0 });
      await d.out("不是我。有人拿一支影片冒用我的名字。");
      await d.in("好，我知道了", { typing: 1600 });
      await P.list([
        { name: "一個很久沒聯絡的人", last: "好，我知道了", when: "12:31" },
        { name: "以前的同事", last: "你：不是我。有人拿一支影片冒用…", when: "12:29" },
        { name: "朋友的朋友", last: "你：不是我。有人拿一支影片冒用…", when: "12:27" }
      ]);
      await P.narr(["你回了三個人。", "一個回「好，我知道了」，一個已讀，一個到現在還沒讀。"]);
    }

    // 兩難 ⑥
    P.setStatus({ time: "07:30", battery: 95 });
    await P.off();
    await P.narr(["隔天早上。"], { time: "07:30" });
    if (c.c2 === "B") await P.banner({ app: "訊息", title: NAMES.family, body: "這陣子你要不要先待在家？" });
    if (s.flags.exposure >= 2) await P.thought("路上的人會不會認出我？");
    await P.lock({ time: "07:31", date: "12月29日 星期二", notifs: [], wait: false, first: 100 });
    var c6 = await P.choose("要不要照常出門？", [
      { v: "A", label: "照常出門" },
      { v: "B", label: "先待在家裡" },
      { v: "C", label: "出門，但換一條人少的路" }
    ]);
    c.c6 = c6;
    if (c6 === "A") {
      await P.narr(["捷運上有人低頭看手機。"]);
    } else if (c6 === "B") {
      await P.off();
      await P.narr(["你把窗簾拉上。"]);
    } else {
      await P.map();
      await P.narr(["這條路要多走二十分鐘。"]);
    }

    // 結局：一週後
    P.setStatus({ time: "21:40", battery: 33 });
    var e = await P.history("一週後");
    await e.date("1月4日 星期一");
    if (c5 === "A") await e.note("你的聲明被截圖轉貼。有些人因此第一次去找那支影片。");
    if (c5 === "B") await e.note("沒有人聽到你的說法。你經過一群人時，聽見有人小聲提到那支影片。");
    if (c5 === "C") await e.note("每說明一次，就要再講一次那件事。");
    if (c.c2 === "A" && c5 === "A") await e.note("那位朋友在留言區替你說話，結果自己也被罵。");
    if (c6 === "A") await e.note("那幾天你都很難專心，一直在想誰看過。");
    if (c6 === "B") await e.note("待在家裡比較安全，可是你一直在重新整理那個網頁。一個禮拜後你發現，自己已經很久沒有跟任何人說話。");
    if (c6 === "C") await e.note("沒有人認出你，但你一直在想，會不會有人認出你。");
    await P.cont("繼續");

    await P.off();
    if (support(s)) {
      await P.narr(["影片還在網路上的某個角落，你不知道它會不會再出現。", "但你知道可以找誰，也有人知道你正在經歷什麼。"]);
    } else {
      await P.narr(["到現在，還沒有人真正知道你經歷了什麼。"]);
      await P.list([
        { name: NAMES.friend, last: "明天見～", when: "12月8日" },
        { name: NAMES.family, last: "記得吃飯", when: "12月8日" }
      ]);
      await P.choose("", [{ v: 1, label: "傳訊息給一個人" }]);
      var t = await P.chat(NAMES.friend, { sub: "上線中" });
      await t.out("我最近遇到一件事，可以跟你說嗎？");
      await t.in("好，我在。", { typing: 1800 });
      await P.cont("繼續");
    }
    await P.off();
    P.feedSet({ phase: 4 });
  }

  window.SCENES = { ch1: ch1, ch2: ch2, ch3: ch3 };
})();
