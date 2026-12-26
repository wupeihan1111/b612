# LINE 單字信箱：申請與接線

給作者照著做。**三把鑰匙只貼進 Supabase，不要貼在對話裡、不要存進這個資料夾**（這個 repo 是公開的）。

## 1. LINE 官方帳號

1. 到 [LINE 官方帳號管理後台](https://manager.line.biz/) 建一個帳號，名稱例如「B612 單字信箱」，方案用免費的「輕用量」。
2. 後台「設定 → Messaging API（訊息串接）」按啟用。
3. 後台「回應設定」：**Webhook（把訊息轉給機器人）打開**，**自動回應訊息關掉**，不然會回兩次。
4. 到 [LINE Developers（開發者後台）](https://developers.line.biz/console/) 打開同一個帳號的頻道，會用到兩把鑰匙：

| 鑰匙 | 在哪裡 |
|---|---|
| Channel secret（頻道密鑰） | Basic settings（基本設定）分頁 |
| Channel access token（頻道通行證，long-lived 長期） | Messaging API 分頁最下面，按 Issue（產生） |

## 2. Gemini 金鑰

到 [Google AI Studio](https://aistudio.google.com/apikey) 登入，按「建立 API 金鑰」。不要綁信用卡，就會停在免費額度。

## 3. 貼進 Supabase

1. **SQL Editor**：貼上 `supabase/linebox.sql` 整段，按 Run。
2. **Edge Functions → Secrets（保密設定）**：新增三筆，名稱要一模一樣。

| 名稱 | 貼什麼 |
|---|---|
| `LINE_CHANNEL_SECRET` | 頻道密鑰 |
| `LINE_CHANNEL_ACCESS_TOKEN` | 頻道通行證 |
| `GEMINI_API_KEY` | Gemini 金鑰 |

## 4. 放上機器人（Claude 可以幫忙）

在專案資料夾先執行 `supabase login`（作者自己在瀏覽器登入），再執行：

```bash
supabase functions deploy line-bot --project-ref svererwmkbllxpyyfodq --use-api
```

機器人的網址是 `https://svererwmkbllxpyyfodq.supabase.co/functions/v1/line-bot`，貼到 LINE 開發者後台 Messaging API 分頁的 **Webhook URL**，按 Verify（驗證）看到成功，再把 Use webhook 打開。

## 5. 下面的選單

不用在 LINE 後台設定，也不用傳任何指令，**機器人自己裝**：有人傳訊息時，它會檢查大家看到的選單是不是最新的，不是就換掉。離開聊天室再進來就會看到，最多等一分鐘。

要換圖時：

1. 改 `tools/line_menu.html`，用 Chrome 無畫面模式（headless）截圖成 2500×843 的 PNG，存成**新檔名**（例如 `icons/line-menu-2.png`）。機器人靠檔名分辨新舊，同檔名不會換。
2. 把機器人程式裡的 `MENU_PIC` 改成新檔名。
3. 先推上線，再部署機器人。

## 6. 連結帳號

1. 把官方帳號的 ID（`@` 開頭，公開的，可以直接告訴 Claude）填進 `config.js` 的 `B612_LINE_ID`，上線。
2. B612「設定 → 種子 → 連結 LINE 記單字」→「加入 LINE 並連結」→ 在 LINE 按傳送。這個按鈕要第 3 步的 SQL 執行過才會出現。
