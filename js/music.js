// 背景音樂：預設關閉，玩家按右下角「音樂」才開始。
// 音樂由瀏覽器即時合成（Web Audio），不使用任何外部音檔，所以沒有版權問題。
// 如果之後想改用自己找的授權音檔，在 js/config.js 填 MUSIC_FILE（例如 "audio/bgm.mp3"）。
(function () {
  "use strict";
  var C = window.APP_CONFIG || {};
  var KEY = "one-message-music";
  var button = document.getElementById("music");
  if (!button) return;

  var Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) { button.hidden = true; return; }

  // 兩種氛圍：故事中偏低沉，收尾時偏溫和。每個和弦約 10 秒，前後交疊淡入淡出。
  var MOODS = {
    story: { level: 0.09, cutoff: 650, dur: 11, chords: [[57, 60, 64, 71], [53, 57, 60, 64], [50, 57, 60, 65], [52, 55, 59, 62]] },
    calm: { level: 0.08, cutoff: 1200, dur: 10, chords: [[48, 55, 64, 71], [53, 60, 64, 69], [45, 52, 60, 67], [43, 50, 59, 64]] }
  };

  var on = false;
  var mood = "calm";
  var ctx = null, master = null, filter = null, fileEl = null;
  var timer = null, idx = 0;

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function build() {
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0;
    var comp = ctx.createDynamicsCompressor();
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.4;
    filter.frequency.value = MOODS[mood === "silent" ? "calm" : mood].cutoff;
    // 讓音色緩慢地起伏
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    filter.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);
    if (C.MUSIC_FILE) {
      fileEl = new Audio(C.MUSIC_FILE);
      fileEl.loop = true;
      ctx.createMediaElementSource(fileEl).connect(master);
    }
    // iPhone 靜音鍵開著時，網頁聲音預設會被關掉；這行讓它像影片一樣可以播放（Safari 16.4 以上）
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* 不支援也沒關係 */ }
  }

  function chord(notes, start, dur) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(1, start + 4);
    g.gain.setValueAtTime(1, start + dur);
    g.gain.linearRampToValueAtTime(0, start + dur + 5);
    g.connect(filter);
    notes.forEach(function (m) {
      [["sine", 1], ["triangle", 1.003]].forEach(function (v) {
        var o = ctx.createOscillator();
        var vg = ctx.createGain();
        o.type = v[0];
        o.frequency.value = hz(m) * v[1];
        vg.gain.value = v[0] === "sine" ? 0.22 : 0.12;
        o.connect(vg);
        vg.connect(g);
        o.start(start);
        o.stop(start + dur + 5.5);
      });
    });
  }

  function loop() {
    clearTimeout(timer);
    if (!on || mood === "silent" || fileEl) return;
    var M = MOODS[mood];
    chord(M.chords[idx % M.chords.length], ctx.currentTime + 0.05, M.dur);
    idx += 1;
    timer = setTimeout(loop, (M.dur + 1) * 1000);
  }

  function level() {
    if (!on || mood === "silent") return 0;
    return MOODS[mood].level * (fileEl ? 4 : 1);
  }

  function apply() {
    if (!ctx) return;
    var t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(level(), t + 2.5);
    if (mood !== "silent") filter.frequency.setTargetAtTime(MOODS[mood].cutoff, t, 2);
    if (fileEl) {
      if (on && mood !== "silent") fileEl.play().catch(function () {});
      else setTimeout(function () { if (!on || mood === "silent") fileEl.pause(); }, 2600);
    }
  }

  function label() {
    button.textContent = on ? "♪ 音樂：開" : "♪ 音樂：關";
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.setAttribute("aria-label", on ? "關閉背景音樂" : "開啟背景音樂");
  }

  function turnOn() {
    if (!ctx) build();
    on = true;
    ctx.resume();
    apply();
    loop();
  }
  function turnOff() {
    on = false;
    clearTimeout(timer);
    apply();
  }

  button.addEventListener("click", function () {
    if (on) turnOff(); else turnOn();
    try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) { /* 無法記住也沒關係 */ }
    label();
  });

  // 切到別的分頁或鎖螢幕時暫停
  document.addEventListener("visibilitychange", function () {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (on) ctx.resume();
  });

  // 上次有開音樂的話：瀏覽器規定要等使用者點一下才能出聲，所以在第一次點擊時開始
  var remembered = false;
  try { remembered = localStorage.getItem(KEY) === "1"; } catch (e) { /* 忽略 */ }
  if (remembered) {
    document.addEventListener("pointerdown", function first(e) {
      document.removeEventListener("pointerdown", first, true);
      if (e.target === button) return;
      turnOn();
      label();
    }, true);
  }

  window.Music = {
    setMood: function (m) {
      if (m === mood) return;
      var wasSilent = mood === "silent";
      mood = m;
      if (!ctx) return;
      apply();
      if (wasSilent && on) loop();
    }
  };
  label();
})();
