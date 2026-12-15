/**
 * 「一則訊息」互動活動：資料端（Google Apps Script）
 *
 * 用法：在 Google 試算表中開啟「擴充功能 → Apps Script」，把這個檔案的內容貼進 Code.gs，
 * 再部署為「網頁應用程式」（執行身分：我；存取權：任何人）。詳細步驟見 README.md。
 *
 * 這支程式只做兩件事：
 *   doPost：收下一位玩家走完故事後的匿名資料，驗證後寫成試算表的一列。
 *   doGet ：回傳全班彙總（各選項人數與 B 評分），不回傳任何一列原始資料的 id 或日期。
 */

var SHEET_NAME = 'responses';
var MIN_N = 5;          // 少於這個人數時，不回傳比例與評分
var MAX_ROWS = 2000;    // 防止被灌入大量資料
var HEADERS = ['id', 'date', 'test', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'ratings'];
var CHOICE_KEYS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
var CHOICE_VALUES = ['A', 'B', 'C'];

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** 只接受預先定義好的欄位與值；其他內容一律丟棄。 */
function validate_(body) {
  if (!body || typeof body !== 'object') return null;
  var id = String(body.id || '');
  if (!/^[a-z0-9]{8,24}$/.test(id)) return null;

  var row = [id, Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd'), body.test === true];
  for (var i = 0; i < CHOICE_KEYS.length; i++) {
    var v = body[CHOICE_KEYS[i]];
    if (CHOICE_VALUES.indexOf(v) === -1) return null;
    row.push(v);
  }

  var ratings = '';
  if (Array.isArray(body.ratings) && body.ratings.length === 9) {
    var ok = body.ratings.every(function (x) { return x === Math.round(x) && x >= 1 && x <= 9; });
    // 以空格分隔存成文字，避免試算表把它當成數字或日期
    if (ok) ratings = body.ratings.join(' ');
  }
  row.push(ratings);
  return row;
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var row = validate_(body);
    if (!row) return json_({ ok: false });

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sh = getSheet_();
      var last = sh.getLastRow();
      if (last >= MAX_ROWS) return json_({ ok: false });
      var ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return r[0]; }) : [];
      if (ids.indexOf(row[0]) === -1) sh.appendRow(row);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false });
  }
}

function doGet(e) {
  var includeTest = !!(e && e.parameter && e.parameter.test === '1');
  var sh = getSheet_();
  var last = sh.getLastRow();
  var rows = last > 1 ? sh.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];
  var use = rows.filter(function (r) {
    var isTest = r[2] === true || String(r[2]).toUpperCase() === 'TRUE';
    return includeTest || !isTest;
  });

  var out = { ok: true, n: use.length, min: MIN_N };
  if (use.length < MIN_N) return json_(out);

  var counts = {};
  CHOICE_KEYS.forEach(function (k) { counts[k] = { A: 0, B: 0, C: 0 }; });
  var ratings = [];
  use.forEach(function (r) {
    CHOICE_KEYS.forEach(function (k, i) {
      var v = r[3 + i];
      if (counts[k][v] !== undefined) counts[k][v]++;
    });
    var s = String(r[9] || '').trim();
    if (s) {
      var a = s.split(/\s+/).map(Number);
      if (a.length === 9 && a.every(function (x) { return x >= 1 && x <= 9; })) ratings.push(a);
    }
  });

  // 打亂順序，讓評分無法對回試算表中的某一列
  for (var i = ratings.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = ratings[i]; ratings[i] = ratings[j]; ratings[j] = t;
  }
  out.counts = counts;
  out.ratings = ratings;
  return json_(out);
}
