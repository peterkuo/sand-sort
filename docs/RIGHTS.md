# sand-sort 素材與授權

起始架構、共用工具與基礎多語文案來自本機 `webapp-kit`（MIT 授權），保留原聲明。產品核心邏輯（`engine.js`、`app.js`、`style.css`）、原創 SVG 圖示與莫蘭迪色層玻璃管主畫面圖示（`tools/icons.mjs`）皆為本專案原創，使用系統字型，零外部 CDN、零第三方字型與音訊素材。TaiOne 僅作個人筆名，沿用既有商標查核紀錄不重複查核。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| `engine.js`、`app.js`、`index.html`、`style.css`、`locales.js` | TaiOne · MIT License | 可修改與再散布，須保留著作權聲明 | `LICENSE`、`offline.html`（2026-12-25） |
| `icons/app-180.png`、`192.png`、`512.png`（由 `tools/icons.mjs` 生成） | TaiOne · MIT License | 原創點陣 PNG，無第三方素材 | `tools/icons.mjs`（2026-12-25） |
| 傾倒音效（Web Audio API 即時合成） | 無外部音檔，純瀏覽器 API | 預設關閉，無無聲防休眠循環 | `app.js`（2026-12-25） |

## 歷史版本

每次封存核對原版 LICENSE、第三方素材與再散布條件，保留原始署名及完整授權。封存自乾淨的單檔，為隔離偏好、限制連線與下載加入必要程式，未新增外部服務。歷史檔不載入統計，排除重大風險版時也要撤下檔案。

## 瀏覽統計（2026-12-25）

正式站以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計連線瀏覽。未散布第三方統計程式。固定路徑 `/sand-sort/` 和標題 `sand-sort`，排除網址參數、種子碼、片段與操作。服務會處理 IP 與瀏覽器資訊以辨識工作階段，見[隱私說明](https://www.goatcounter.com/help/privacy)與[使用條款](https://www.goatcounter.com/help/terms)。本機預覽、離線與下載檔不啟用。
