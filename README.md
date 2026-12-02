# 阿根廷 2027 · 行程网页

1 月 29 日到 2 月 10 日，12 天 11 晚。布宜诺斯艾利斯 → 巴塔哥尼亚 → 乌斯怀亚 → 伊瓜苏。

纯静态站点，没有后端、没有账号、没有构建步骤。把整个文件夹丢到 GitHub Pages 就能用。

## 文件结构

```
index.html                 页面骨架
assets/style.css           样式（配色、字体、版式 token 都在顶部 :root）
assets/data.js             所有文案：行程、城市介绍、航班、贴士、分类
assets/spots.js            景点库：32 处景点的介绍、西文名和地图查询串
assets/app.js              逻辑：路线图、天气、账本、待办、收藏
images/*.webp              5 张照片（已裁切压缩，合计约 600 KB）
icons/*.png                主屏幕图标
sw.js                      离线缓存
manifest.webmanifest       PWA 配置
tools/build_single.py      打包单文件离线版
tools/icon.html            图标源文件（改完重新截图即可）
dist/argentina-2027-offline.html   单文件离线版（已生成）
```

## 部署到 GitHub Pages

1. 新建仓库，比如 `argentina-2027`，公开（Pages 免费版需要公开仓库）。
2. 把本目录下**除 `tools/` 和 `dist/` 以外**的所有文件提交上去（`tools/` 和 `dist/` 提交了也无妨，只是用不到）。
3. 仓库 Settings → Pages → Source 选 `Deploy from a branch`，Branch 选 `main` / 根目录，保存。
4. 等一两分钟，访问 `https://<你的用户名>.github.io/argentina-2027/`。

命令行版本：

```bash
cd <本目录>
git init
git add .
git commit -m "阿根廷 2027 行程"
git branch -M main
git remote add origin git@github.com:<用户名>/argentina-2027.git
git push -u origin main
```

想改文案就直接改 `assets/data.js`，推上去即可，不用重新构建。

## 改了内容之后

改完 `assets/data.js` 或样式，**记得把 `sw.js` 顶部的 `VERSION` 加一**（比如 `arg-2027-v2` → `v3`），
否则手机打开的还是缓存里的旧页面。然后重新提交推送即可，GitHub Pages 一两分钟内生效。

```bash
git add -A
git commit -m "更新行程"
git push
```

## 两种用法

**在线版（推荐）**：GitHub Pages 的地址。第一次打开会把整站缓存到手机，之后断网也能打开；可以「添加到主屏幕」，像 App 一样全屏使用；记账数据存在这个地址下的浏览器本地。

**单文件版（备用）**：`dist/argentina-2027-offline.html` 一个文件包含全部图片和代码，发微信、存文件、AirDrop 都能直接打开，完全离线。注意：以文件方式打开时，部分浏览器不允许保存数据，记账请用在线版。

重新生成单文件版：

```bash
python3 tools/build_single.py
```

## 记账怎么算的

- 每笔支出记录：日期、类别、金额、币种、汇率、**谁付的钱**、**这笔算谁的**、支付账户。默认「只算付钱的那个人」，一起花再改成两人平摊。
- 现金：先记「换汇」（换出多少人民币/美元、换入多少比索），系统按链式加权算出每单位比索的真实人民币成本。之后现金花销会自动带出这个成本汇率，并实时显示「换入 − 已花 = 应剩」，数完现金填进去就能对账。
- 信用卡：默认当日市场汇率（currency-api，主源失败自动切 open.er-api），每笔都能手改。
- 统计：两人合计、各自承担、分类横向柱状图，以及「谁该给谁多少钱」的结算差额。
- 数据只存在浏览器本地，可以导出 JSON 备份、换机后导入。

## 数据来源

- 天气：Open-Meteo（免费、无需 key），断网显示上次缓存。
- 汇率：currency-api（jsDelivr）→ open.er-api.com 兜底。
- 照片：Wikimedia Commons，CC 授权，页脚有逐张署名与链接。
- 地图：国界数据为 Natural Earth 简化后按等距圆柱投影绘制，经度按 cos(纬度) 校正，城市点按真实经纬度定位。

## 改内容的小抄

| 想改什么 | 改哪里 |
| --- | --- |
| 主标题、日期、天数 | `assets/data.js` 顶部 `TRIP` |
| 每日行程的时段与景点 | `assets/data.js` 的 `DAYS`（`s` 里是景点 id） |
| 景点介绍、导航地名 | `assets/spots.js` |
| 每日安排 | `DAYS` 数组，`d: 0` 是 1/29 |
| 城市介绍 | `CITIES`，`sections` 里 `p` 是段落、`list` 是条目 |
| 航班 | `FLIGHTS_INTL` / `FLIGHTS_DOM`，`at` 字段用于首页「下一段」倒计时 |
| 贴士 | `DEFAULT_TIPS`（首次打开时写入本地，之后以本地为准） |
| 记账分类 | `CATS` |
| 配色 | `assets/style.css` 顶部 `:root` |
