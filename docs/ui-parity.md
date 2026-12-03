# 漂泊世界任务界面对照

参考源码仓库 Sample Release 的 `default.mcaddon`（SHA-256 `7d570c04dd61d4a46b81564723a6987f58428918e0f03d6750e035412ade2d97`）。任务书界面位于 `rp0/ui/chest_screen.json`，原包注册的是容器标题 `vatonage_ages.quest_book`，对应 `chest.quest_book_ui`。下表中的行号为原包文件行号。未指定的颜色、透明度、层级和偏移继承基类或游戏默认值。

| 生成控件 | 原包控件 | 原包贴图、颜色与层级 | 原包尺寸、偏移与锚点 | 生成器处理与差异 |
|---|---|---|---|---|
| `tzgq_background` | `book_viewport/3@common.common_panel`（5046） | `main_view_background`，九宫格 `[7,23,8,8]`，基准 17×33，中心透明 | 右中→右中，75%×100%，无偏移 | 使用原 PNG。生成外壳覆盖整页，顶左对齐，偏移 [0,0]，层 0，按导出几何定尺寸 |
| `tzgq_title` | `book_viewport/0`（4778 起） | `$title_text_color`，层 201，容器槽 58 | 顶中→顶中，100%×25，无偏移 | 保留 ActionForm 正文绑定，顶左锚点，偏移 [86,4]，页宽×18，深灰 [0.137,0.137,0.137]，层 1 |
| `tzgq_sidebar_surface` | `chapter_selector/1@common.common_panel`（4759） | `chapter_view_background`，九宫格 `[8,23,0,8]`，基准 11×33 | 左中→左中，宽 25%+8，高 100% | 原 PNG 保持默认不透明度，独立裁剪；宽 84，偏移 [0,0]，保留原章按钮槽坐标 |
| `tzgq_campaign`、章按钮 | `chest.chapters_content`（1163）；滚动区（4764） | 组标题与条目由容器槽取数据；悬停和选中用 `quests_button_hover`，均为 alpha 0.2，顶左锚点、偏移 [0,0]，100%×20 容器 | 滚动区宽 100%-14，高 100%-40，偏移 [0,23]，顶中锚点 | 保留 campaign 和章按钮顺序，附加文字和图标内边距，使用章图标及原高亮贴图和透明度，导出给高亮贴图补 4 单位九宫格 |
| `tzgq_canvas` / 原 `tzgq_canvas_tiles` | `book_viewport`（4777 起） | 原包界面没有引用 `quests_background`；绘制任务节点时可透出游戏背景 | 右中锚点；任务节点由容器槽定位 | 画布改为透明裁剪区，底图随外壳；仍允许在网页上查看参考图。保留原页面矩形 [86,23,w,h] |
| `tzgq_detail_background` | `chest.quest_details_background`（1160，5742，6065） | `quests_panel_bg`，九宫格 `[8,23,8,8]`，基准 18×33，灰色不透明中心 | 由详情面板定位 | 原图保留给详情；不再用作任务画布边框底色 |
| 关闭按钮 | `book_viewport/1`（4840 起） | `close_panel`，层 401；5×5，无九宫格 | 点击区 10×10，右上→右上，偏移 [-8,8] | 保留既有 16×16 按钮槽，绘制原生 5×5 图标 |
| 节点、连线 | `chest.open_quest_book_button` 和 `book_viewport/4`（5052 起） | 由 `container_items` 提供节点底框、图标和连线素材 | 原包排布由槽位驱动 | 保留 34×34 节点、20×20 图标及已有边 PNG 和槽序，裁剪至页面矩形 |
| 页脚按钮 | 原包关闭及全部领取按钮（4840、4907 起） | 原包全部领取是 `uncollected` 图标，层 401 | 顶左→顶左，偏移 [14,30]，16×16 | 保留 ActionForm 页脚操作，使用九宫格按钮底和居中文字 |
| `tzgq_quest_book` | `raft:quest_book` | 原包 `rp0/textures/item_texture.json:83` 指向 `textures/items/book_written`；原包未附带该 PNG，使用游戏内置贴图 | 物品图标映射 | 使用原包同一内置贴图路径，保留样包物品 ID |

## 蓝色叠层根因

原 PNG `quests_background.png` 为单色 16×16，每像素 RGBA 都是 (57,74,123,255)。原包已注册的任务书 UI 不引用这张图。生成器误将它映射到 `tzgq_canvas_tiles`，填满画布，`alpha: 0.84` 导致灰色详情边框透出成较浅蓝边。没有自定义 tint，且蓝色层本来就在任务节点下面。修复落在导出生成器，网页读取同一结果。

安全区使用画布外框 `main_view_background` 的九宫格 `[7,23,8,8]`，直接读取同源 `start_shell.json`。这四个值按页面坐标内缩，不影响原有画布坐标与按钮槽。

## 游戏内透明表单

原包的 `server_form.long_form` 只对箱子和熔炉 ActionForm 做标题匹配。任务书自身走 `chest_screen` 容器路由，按钮回传 `button.container_auto_place`。样包必须走独立的 ActionForm 路由，原包的 `container_items` 槽和标题不能直接套用。原包 `bp0/scripts/__bundle.js` 的 entitySpawn 回调还会给任务书实体设置 `vatonage_ages.quest_book` 名称，补齐了容器标题来源。两份资源包同时启用时都替换 `server_form.long_form`，需要实机确认资源包叠放顺序，以及独立启用样包时标题绑定和按钮回调的结果。截图无法判定当前生效的是哪份 UI 定义。当前保留样包 ActionForm 协议。

样包保留原版的普通 ActionForm 标题尺寸设定。新增诊断入口：潜行时使用样包任务书，或潜行时执行 `/tzgq:open`，本次会话只走列表，也不会覆盖上次保存的图形模式。若列表可显示而图形页透明，继续缩小范围到标题路由和节点集合工厂；若连 campaign 选择都透明，优先检查有效的 `server_form.long_form` 和内容日志。
