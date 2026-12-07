# B612 單字星球：專案總覽

這個專案的基本說明：是什麼、在哪裡、怎麼改、和作者怎麼合作、哪些設計不要隨便改。
每次開新對話都會先讀這份（見根目錄 `CLAUDE.md`）。遊戲規則細節在 `docs/RULES.md`，待辦在 `docs/ROADMAP.md`。

**這份要一直保持最新**：有新的設計決定、流程改變、檔案結構改變時，順手更新這裡。

> 這個 repo 是公開的，所以這份文件裡沒有密碼、私密金鑰、邀請碼或作者的 Email。存檔（commit）用的 Email 也是 GitHub 的代替地址（`…@users.noreply.github.com`），不是作者的 Gmail。

---

## 1. 這是什麼

- 作者「嘎哩補幾」為了 **2027/1/9 的多益考試** 做的單字遊戲，小王子主題、像素風、手機優先。
- 每天清三座火山：兩座活火山學新字（一天一個單元），一座死火山複習；間隔重複；學熟的字變成星星。
- 只考**發音和意思**，不考拼字。
- 現在作者自己在用，準備分享給**朋友和同學**（不公開上架、不收費），註冊要邀請碼。

## 2. 在哪裡

| 東西 | 位置 |
|---|---|
| 專案資料夾（唯一一份） | `~/galibuji-workshop/001-b612` |
| 網站 | https://wupeihan1111.github.io/b612/ （GitHub Pages） |
| GitHub repo | `wupeihan1111/b612`（公開） |
| 推送方式 | 作者用 **GitHub Desktop**（裡面顯示為「b612」，指向上面那個資料夾）按 Push origin |
| 雲端資料庫 | Supabase 專案（網址和公開金鑰在 `config.js`） |

## 3. 檔案結構

| 檔案 | 內容 |
|---|---|
| `index.html` | 單頁網站的殼 |
| `js/app.js` | 全部程式（約 2000 行，原生 JS，沒有框架、沒有打包工具） |
| `css/style.css` | 樣式 |
| `data/words.js` | Day 1、Day 2（作者的手寫筆記）＋電影單字 d0 |
| `data/days03-10.js` | 主題單字 d3～d10（Claude 自己整理的，不是書上的） |
| `data/book.js` | Hackers 書的 Day 3 起（b3～b10） |
| `data/families.js` | 詞性家族題的資料 |
| `audio/` | 背景音樂：`my-song.m4a`（〈小王子〉，作者作曲）、`b612-waltz*.m4a`（八音盒） |
| `sw.js` | Service worker（離線快取） |
| `version.json` | 線上版本號，App 用它判斷要不要跳「有新版本」 |
| `supabase/*.sql` | 資料庫設定（作者在 Supabase SQL Editor 執行；`seedpacks.sql` 是 12/7 新增的短碼設定） |
| `tests/rules.html` | 自動測試，96 項 |
| `tools/seedcode.py` | 把種子單字（JSON）轉成「種子碼」 |
| `private/` | 作者個人的種子原始檔和種子碼，**不上傳 GitHub**（在 `.gitignore` 裡） |
| `docs/RULES.md` | 規則說明（以這份為準） |
| `docs/ROADMAP.md` | 之後要做的事 |

### 單字資料格式
每個單元：`{id:"b3", title:"Day 3 · 一般工作（1）", words:[ ... ]}`
每個字：`[英文, 詞性, 中文, 英文例句, 例句翻譯, 記憶小技巧或 null, 記憶句或 null]`
記憶句：`{src:"片名", zh:"中文片名", q:"短台詞（可省略）", note:"為什麼跟這個字有關"}`

### 新增 Hackers 單元的流程（Day 11 起）
1. 作者拍書的照片給你。
2. 單字、詞性、中文照書；**例句、例句翻譯、記憶法一律自己寫，不能照抄書上的例句**。
3. 加到 `data/book.js`，id 用 `b11`、`b12`⋯，title 用「Day 11 · 主題」。
4. 適合的字可以在 `data/families.js` 加詞性家族（目標字必須出現在它自己的例句裡）。
5. 會自動排進「多益 Hackers」單字庫（玫瑰座），不用改程式。

### 轉換站（12/7，第 ①② 步）
- 入口：**設定 → 🌱 種子** 區的「🧰 轉換站」按鈕，只有作者帳號看得到（資料庫 `is_seed_admin()` 判斷）。網址加 `#station` 也能打開，但不是作者只會看到「轉換站只給作者使用」。
- 「上傳並產生短碼」：填名稱（朋友會看到）、給誰（只有作者看得到）、可以領幾次（空白＝不限）→ 得到像 `ROSE-7K2Q` 的短碼。也可以「放進我的種子袋」或「產生長種子碼」（不上傳）。
- 朋友：設定 → 🌱 種子 輸入短碼（大小寫、有沒有連字號都可以）→ 先看到「這包有 N 個字」和前幾個字 → 按「放進種子袋」。要登入帳號才能用短碼；長種子碼不用登入。
- 「複製提示詞」給朋友貼到自己的 AI → 把 AI 的回答貼回來按「檢查」→ 精簡清單：沒問題的字收成一行（點一下展開修改），有問題的字自動展開（✗ 要修正、⚠ 看一下、・資訊）→「產生種子碼」或「放進我的種子袋」。
- 兩種放進來的方式：**貼上**（字不多）或**匯入檔案**（.csv .txt .json，字很多時請 AI 直接給 .csv）。讀得懂：一行一字用 `|` 分開、Markdown 表格、從網頁複製的表格（tab）、.csv（例句裡的逗號和引號不會被切斷）、JSON。程式在 `js/app.js` 的 `SEED_PROMPT`、`parseWordTable`、`checkSeedRow`。

### 新增種子（作者手抄的生字）的流程
1. 作者拍手抄的照片給你。
2. 先比對單字庫：拼法一樣就是同一個字；寫法不同但其實同一個字（`applies`→`apply`、`tents`→`tent`），改成跟單字庫一樣或原形。
3. 中文照作者寫的；詞性、例句、例句翻譯、記憶法自己補。存成 `private/seeds/日期.json`（格式：`[英文, 詞性, 中文, 例句, 例句翻譯, 記憶法或 null]`）。
4. 跑 `python3 tools/seedcode.py private/seeds/日期.json > private/seeds/日期.code.txt`，請作者在網站「設定 → 🌱 種子」貼上（電腦或手機都可以，跟著帳號同步）。已經在火山學過的字，程式會自動略過，不用手動刪。
5. **種子不能放進 `data/` 或任何會上傳的檔案**：種子是個人的，網站是公開的。

## 4. 雲端（Supabase）

| 表／函式 | 用途 |
|---|---|
| `progress` | 每人一列：`user_id`、`state`（整份進度 JSON）、`updated_at`，RLS 只能讀寫自己的 |
| `snapshots` | 進度時光機：每天第一次同步前的進度，保留 7 天 |
| `app_secrets` | 放邀請碼（沒有任何讀取權限，只有資料庫自己看得到）。**換邀請碼**：作者自己在 Supabase SQL Editor 執行 `update public.app_secrets set v = '新的邀請碼' where k = 'invite_code';`。**真的邀請碼不要寫進任何檔案**（repo 是公開的），也不用告訴 Claude |
| `check_invite`（trigger） | 註冊時檢查邀請碼，不對就擋下 |
| `delete_my_account()` | 讓使用者刪除自己的帳號 |
| `seed_admins` | 誰可以建立種子包（目前只有作者）。作者自己在 SQL Editor 用 Email 加入，Email 不寫進檔案 |
| `seed_packs`、`seed_pack_claims` | 種子包（短碼、名稱、給誰、單字、可領幾次、已領幾次、停用）和誰領過；網站不能直接讀，只能透過下面的函式 |
| `is_seed_admin()`、`create_seed_pack()`、`peek_seed_pack()`、`claim_seed_pack()`、`list_seed_packs()`、`set_seed_pack_disabled()` | 短碼的所有動作。設定檔在 `supabase/seedpacks.sql` |

- 登入是 Email＋密碼，「Confirm email」是關的。
- 忘記密碼信會連回網站（Supabase 的 Site URL / Redirect URLs 已設成網站網址）。
- `config.js` 裡的是**公開金鑰**，放在網站上沒關係。
- **service_role / secret 金鑰永遠不要跟作者要、不要放進網站或對話裡。**
- 免費方案 7 天沒人用會暫停（資料還在，到後台按一下就恢復）。

## 5. 每次改東西的流程（很重要）

1. **規則相關的改動**：先改 `docs/RULES.md`，作者同意後才改程式，並在 `tests/rules.html` 加測試。
2. 改程式。每次上線要一起改三個地方：`js/app.js` 的 `APP_VERSION`、`version.json`、`sw.js` 的 `CACHE`（數字加一）。
3. 檢查語法（Mac 上沒有 node，可用）：
   `osascript -l JavaScript -e "ObjC.import('Foundation'); new Function(\$.NSString.stringWithContentsOfFileEncodingError('$PWD/js/app.js',4,null).js); 'ok'"`
4. 本機預覽：用 `.claude/launch.json` 的 `b612-site`（`python3 -m http.server 8613`），在內建瀏覽器打開 `http://localhost:8613/`（手機尺寸、示範資料、音樂關掉）。舊檔案被快取時，先 `fetch(檔案, {cache:"reload"})` 再重新整理。
5. 打開 `http://localhost:8613/tests/rules.html`，**全部通過**才往下。
6. **給作者在預覽裡看，作者說 OK 才請他 push。** 自己測過不算數。（作者明確要求過兩次）
7. 在專案資料夾 commit（這個資料夾的存檔 Email 已設成 GitHub 代替地址 `182489650+wupeihan1111@users.noreply.github.com`，不要改回 Gmail）。推送：終端機沒有 GitHub 登入，要用 **GitHub Desktop 的 Push origin**。作者說「上線」時，Claude 可以用電腦操作（computer use）幫他在 GitHub Desktop 按；說「收工」時不推送，只提醒作者。
   - GitHub Desktop 找不到 b612（資料夾搬家或改名後會發生）：跑 `open -a "GitHub Desktop" ~/galibuji-workshop/001-b612` → 按 Add Repository，再把清單裡舊的那筆 Remove。
8. 推完可以用 `curl https://wupeihan1111.github.io/b612/version.json` 確認上線。

### 需要看作者的真實進度時
不要猜（曾經猜錯過）。做法：把預覽的 localStorage 清空 → 請作者**自己**在預覽登入（密碼他打） → 只讀取、比對時光機快照 → 改任何東西前先問 → 結束後只做本機登出（`signOut({scope:"local"})`），換回示範資料。
**注意**：預覽裡如果有示範資料就登入，示範資料會合併進作者帳號，所以一定要先清空。

## 6. 和作者合作的方式

- 用**繁體中文**，說明要**簡單**，少用技術名詞，用表格和例子。
- 不要讓作者做重複、沒用的測試；不確定手機行為時，老實說，只請他做一次能定案的確認。
- 作者重視「先說清楚再做」：大改動先講你理解的規則、等他確認。
- 保留原本的小王子像素圖（作者喜歡）。
- **畫面設計先畫示意圖**（可以操作的小樣），最好一次給幾款讓作者選；作者看過、選好再寫進程式。
- 動畫要**慢、平順、夢幻**，不要彈跳、用力、咚咚的感覺（例如櫃子玻璃門）。
- **比例要對**：東西不能比小王子大（花、澆水壺都改過）；像素圖不要硬縮放，要畫那個尺寸專用的版本。
- 介面上的小圖示用**像素風**（例如喇叭），不要用 emoji 當圖示。
- 版面要平均，不要下面空一大塊；也不要擠。
- 新功能要**貼近小王子原著的故事**（種子像玫瑰一樣被風吹來、小王子畫畫、玻璃罩），不要另外創一顆星球來放東西。
- 文字內容：例句、故事對話自己寫；小王子原著的句子自己翻譯、不照抄；**不能放歌詞**；電影台詞只能是很短的一句。
- 不要幫忙下載 YouTube 的音樂。
- 作者的 Android 和 iPhone 都會用；iPhone 主要用 Safari（主畫面圖示其實是開 Safari，manifest `display: browser`，因為 iPhone 的獨立 App 模式放不出聲音）。

## 7. 重要的設計決定（不要隨便改）

- **一天一個單元**，兩座活火山平分；單元剩不到 15 個字就跟下一個單元合併；漏掉的日子不補。（詳見 RULES.md）
- **有帳號時，一定要先從雲端拿到最新進度才能進入星球**；連不上就停在標題畫面（星球會轉）。這是為了解決同一帳號多份裝置（Safari、主畫面、別支手機）各自排出不同火山的問題。
- **登入既有帳號一律以雲端為準**，試玩資料不帶進去；註冊新帳號才帶試玩進度。
- 背景音樂用 Web Audio、`audioSession = "ambient"`：手機靜音就安靜、不會出現 iPhone 的播放器。曲目開關和音量跟著帳號，發音聲音跟著手機。
- 故事：B612 → 每 150 字飛到下一顆星球（國王、愛慕虛榮的人、酒鬼、商人、點燈人、地理學家、地球），**狐狸只在地球才出現**。
- 單字庫一次學一套：多益 Hackers（玫瑰座）、多益主題單字（狐狸座）、電影單字（帽子座，帽子是原著那頂「吞了大象的蟒蛇」，咖啡色、沒有蛇頭）。重複的字只學一次。
- 星座只顯示學過或正在學的單字庫，不做「收集完整」的壓力。
- **種子**（作者手抄的生字）存在帳號裡（`S.seeds`），用種子碼加入；跟火山分開：B612 上一塊木牌進入花園（30 格、每天最多種 10 顆、到期口渴＝複習），開花收進植物圖鑑。只開花、不變星星、不算旅程和夕陽。每個字全站只出現一次，哪邊先學到歸哪邊。（詳見 RULES.md 第八節）
- **紀念品收進玻璃展示櫃**（12/2）：B612 上只放一個小櫃子，不再把紀念物散在地上；回家時有「放上架子」動畫；櫃子畫面的門慢慢開關，點紀念物有回憶和學習數字。（詳見 RULES.md 第五節）
- 配色：深藍底、金色重點；作者不喜歡紫色的框。

## 8. 存檔點（git tag）

`checkpoint-1129`、`checkpoint-1129b`、`checkpoint-1130-media`。作者說「回到某一版」時用這些；之後有新的存檔點就加在這裡。

目前上線的版本看 `version.json`；作者的學習進度不要猜，照第 5 節「需要看作者的真實進度時」的做法查。
