# 衣序 · 本地开发示例

解压后可直接双击 `outputs/定姿试衣间/竖屏试衣间.html`，预览八套衣服，分别换穿到两具固定人台上。

## 在本地启动可写衣库

安装 Node.js 24（本次使用 24.22.1）。在含 package.json 的目录执行：

```sh
npm install
npm run build
npm start
```

在同一台电脑的浏览器打开 http://127.0.0.1:4186/?look=02 。首次安装依赖需要联网。构建会从包内样本创建项目自己的 SQLite 衣库，并生成网页与服务入口。关闭运行服务的终端即可停止。运行 `npm test` 检查搭配推荐、图层渲染和观察记录。

## 从哪读代码

八套样本以 16 条观察记录、原拼图的 SHA-256 指纹及渲染素材随仓库发布。两张真人参考照片保存在本地。公开版可直接从观察记录构建试衣间，照片接口的测试使用第 02 件外套的透明母版。若将原拼图放回 `work/wardrobe-v2/reference/eight-looks.png`，构建会再次核对其文件指纹。

- `work/wardrobe-v2/http.cjs` 与 `store.cjs`：照片上传、来源指纹、属性、图层缓存和 SQLite 写入。
- `work/wardrobe-v2/render/photo-master.cjs`：第 02 件独立透明母版根据预设人台坐标自动对齐。`render/masters/look02-cape.png` 是本次使用的独立母版。生成要求保存在 `reference/02-coordinate-prompt.json`。
- `work/wardrobe-v2/render/index.cjs`、`profiles.cjs` 和 `surface.cjs`：模板版型和面料渲染。
- `work/fixed-fitting/ui.html` 与 `work/wardrobe-v2/poses/m03.cjs`：上下装叠加、遮挡、换人台和保存搭配。
- `fashion-studio/public/recommender.mjs` 与 `mobile-ranking.mjs`：从单件衣服推荐搭配、按用户偏好排序。相邻 test 目录有可执行用例；两个推荐模块独立于试衣间运行。

第 02 件外套使用以原衣参考图生成的高清母版，另外 15 个试穿项走参数模板。运行此包会复用第 02 件已生成的母版。高清图像模型的一键生成尚未接入网页；可选的本地 Ollama 只负责观察照片，手动确认属性可直接使用。
