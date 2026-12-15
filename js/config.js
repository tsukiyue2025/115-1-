// 活動設定：部署後通常只需要改這個檔案。
window.APP_CONFIG = {
  // Apps Script 網頁應用程式的網址（以 /exec 結尾）。留空時，全班統計不啟用，其他功能照常運作。
  ENDPOINT: "https://script.google.com/macros/s/AKfycbwrbq3LXZKo36lpg5CtSB5FzuKBoeVu6DGRqjbe3yfJtvXCM--mbtVa3h-RUiT5jsTBqQ/exec",

  // B 評分（玩家對故事中「你」的三題評分）是否一起匿名記錄，用於結尾的全班疊圖。
  RECORD_RATINGS: true,

  // 結尾是否顯示「給旁觀者的話」。
  SHOW_BYSTANDER: true,

  // 全班統計至少要幾人完成才顯示（Apps Script 端也有相同的門檻）。
  MIN_N: 5,

  // 正念練習的素材（擇一；都留空時只顯示文字與呼吸動畫）。
  // MINDFULNESS_AUDIO：放在 repo 裡的音檔路徑，例如 "audio/practice.mp3"。
  // MINDFULNESS_YOUTUBE_ID：YouTube 影片 ID（網址 v= 後面那段），以嵌入播放器播放。
  MINDFULNESS_AUDIO: "",
  MINDFULNESS_YOUTUBE_ID: ""
};
