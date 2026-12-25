# sand-sort 接手紀錄

## 目標與使用情境
- 顯示名稱：無印磨砂色層歸位 / Sand Sort（目前標記 `v001 · Beta`）。
- 定位：把市面廣告氾濫的倒水／分層益智做成低彩度莫蘭迪磨砂玻璃管靜物版，專為通勤放空與零壓力單手碎片時間設計。
- 主要裝置：全裝置支援，手機單手直握優先（`390×844` 雙排平衡擺放、觸控目標 ≥ 44px），桌面（`1280×800`）單排靜物陳列。

## 施工前查核與適用條件
- 2026-12-25：開工前已讀取 `webapp-kit/AGENTS.md`、`docs/TASTE.md`、`design.md`、`publishing.md`、`languages.md`、`legal.md` 與 `docs/KNOWLEDGE.md`。
- 分享歸類（R053）：本產品屬「成果／互動／帶參數型」（每日種子／自由種子可分享關卡與完成步數），故分享按鈕置於主頁頂列及過關完成列。
- 署名與意見箱（R042 / Feedback Loop）：頂部純文字 `v001 · Beta by TaiOne`（`version.js` 維持 `v001`）；「？」底部保留意見箱連結與「查看 TaiOne 的其他應用程式 ↗」，並納入 `offline.html` 白名單。
- 無聲音訊禁令（R020）：僅提供使用者手動開啟之 Web Audio 輕微短音（預設關閉），絕無背景無聲防休眠音訊。

## 檔案分工、資料保存、版本與快取機制
- `engine.js`：純前端決定性種子生成器（Mulberry32）、6/7/8 管驗證保證可解、標準態最短路徑 BFS 求解／提示／死局偵測、分享 Hash 解析。
- `app.js`：SVG 磨砂玻璃管與木塞渲染、非阻塞拋物線傾倒動畫、無限悔棋（含重來可逆）、`localStorage`（`sand-sort.state`，`schemaVersion: 1`，全程 `try/catch`）。
- `locales.js`：完整 18 語系翻譯（含色盲無障礙讀音與 R034 分段粗體說明）。
- `sw.js`：瀏覽器自動查版與主畫面安裝版手動更新快取完全隔離。

## 單檔離線版產生與驗收、授權和素材來源
- `offline.html` 由 `node tools/offline.mjs` 產生，內嵌 `style.css`、`version.js`、`locales.js`、`engine.js`、`app.js` 與 MIT `LICENSE`，保留 `#feedback` 連結。
- `icons/app-180.png`、`192.png`、`512.png` 由 `tools/icons.mjs` 原創繪製。

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`peterkuo/sand-sort`（公開，分支 `main`，Pages 根目錄）
- 正式網址：`https://peterkuo.github.io/sand-sort/`
- 狀態：建置與驗證中（將於發布完成後回填 commit SHA、Pages 與佇列狀態）。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node tools/preview.mjs
```

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：21/21 通過（含 18 語系完整度、離線白名單與單檔封存隔離、GoatCounter 隱私隔離、6/7/8 管決定性種子＋最短路徑 BFS 提示嚴格收斂不震盪）。
- `node tools/stability-lint.mjs sand-sort`（於 `webapp-kit`）：PASS，0 error / 0 warn。
- `node tools/knowledge-check.mjs sand-sort`（於 `webapp-kit`）：PASS，0 error / 0 warn / 0 promote candidate。
- `node tools/stability-smoke.mjs sand-sort`（於 `webapp-kit`）：PASS，5/5 關卡通過。
- 無頭 Edge CDP 實機渲染 E2E（桌面 `1280×800`＋手機 `390×844`）：提示→傾倒→重整還原 `localStorage`→悔棋→重來→悔棋救回→提示連續點至全部歸位顯示木塞與完成條→`6/7/8` 管切換→全按鈕觸控區 ≥ 44px→`de` 最長字與 `ar` RTL 無溢位→`file://offline.html` 可互動→0 `console.error` / `pageerror` / 失敗請求；已人工目視檢視桌面初始、過關木塞態與手機雙排截圖。
- 實機待測（轉正式版前必補）：iPhone Safari 加入主畫面、單手大拇指長時間舒適度、iOS 主畫面版手動更新、Android Chrome 安裝與音效表現、5 角色黑盒假人驗貨（Persona QA）。

## 已知限制與下一步
- 目前為 `v001 · Beta` 試作首版。待 GitHub Pages 部署完成並同步公開目錄佇列後，後續可依使用者回饋微調傾倒音效質感與轉正驗貨。
- 因本機 GitHub CLI token 未含 `workflow` scope（僅 `gist`, `read:org`, `repo`），首版已移除 `.github/workflows/verify.yml` 以利正常推送；自動化驗證改以本機 `node --test tools/verify.mjs` 與 `webapp-kit` 煙霧測試執行。日後如需啟用 GitHub Actions，可在授權 `workflow` scope 後補回。
