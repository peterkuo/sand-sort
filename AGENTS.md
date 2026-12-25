# sand-sort 專案規則

此為獨立的 GitHub Pages Web App「無印磨砂色層歸位 / Sand Sort」。先讀全域指示指定的共用庫，或相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先按固定順序讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（先讀第一層願景／憲法／真人原話與第二層技術真相）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- 版號用小寫 `v` 加三位整數（`version.js` 維持 `const RELEASE = 'v001';`）；目前為試作期，頁首版號旁顯示低調純文字 `· Beta`，與 `by TaiOne` 同列不可點擊。
- 分享鍵依 R053 歸類為「成果／互動／帶參數型」，置於主頁頂列與完成條（不含任何私人資料）。
- 核心設計紅線：嚴格限制 6–8 管（4–6 色＋2 空管）、零廣告零彈窗、零外部 CDN、預設靜音、單手點兩下傾倒、無限悔棋（連「重來」亦可悔棋救回）。
- 預覽與發布指令：
  - `node tools/icons.mjs`（更新圖示才跑，已定案勿無故覆蓋）
  - `node tools/prepare-preview.mjs`
  - `node --test tools/verify.mjs`
  - `node tools/smoke.mjs`
  - `node tools/preview.mjs`
  - 發布：`node tools/publish-app.mjs sand-sort --publish --queue`（於 `webapp-kit` 執行）
