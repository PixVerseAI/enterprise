# PixVerse 视频

在 DeepSeek Harness 对话中用 PixVerse 生成视频，在右侧栏查看任务、播放成片和浏览示例。

## 3 步快速指引

1. **接入账号。** 点击左栏的 PixVerse，在首页点「去配置」。若已取消固定，可从「更多」找回。粘贴 PixVerse Platform 的生产 OpenAPI Key，点击「保存」。校验后查看当前来源和生效区域，右侧栏顶部会显示站点和积分。
2. **发送生成指令并确认费用。** 在对话中输入「用 PixVerse 生成一段 5 秒的沙漠日落航拍视频」。在 DSH 的「确认费用」卡片中查看预计积分，点击「确认提交」。
3. **查看进度和成片。** 在右侧栏打开「任务」，点短卡进入详情。生成中即可查看已记录的输入素材和视频参数。对话查询到成片后，可在回执或任务详情中播放，使用播放器下方的「复制链接」「在浏览器中打开」或「下载」。

普通查询与支持的 PTC 嵌套查询共用成片回执。需要分享时点「复制链接」，原始地址及查询参数将一并复制。若旧消息仅有蓝色链接，且内置浏览器顶部报错，可先在「任务」中查看或用右上角的「在系统浏览器中打开」。不用重新生成。

## 一键填入创作卡

打开首页的「用此模板」，或在「示例」详情点「一键填入」。当前会话会直接切换到创作卡。点素材可查看或选择本地文件，首尾帧可交换。点下方的分辨率和时长修改数值，点音频切换开关。更多选项根据任务类型显示。点右上角关闭，原输入框保留已编辑的正文。

本地图片上限 20 MiB，音视频上限 80 MiB，插件临时缓存总量 240 MiB。文件仅在本机内存中暂存，最多保留一小时，重启或预览失效后请重选。发送后才向 PixVerse 导入。已有 DSH 原生附件、引用或待确认问题时，优先使用原生编辑器。原生附件不会自动替换配方素材。

发送后，当前消息中的 PV1 标识、参数和有序素材引用用于准备请求。请勿手改标识。示例详情展示的是原例，生成以创作卡为准。创作卡报价失败时停止提交。发送后可在原消息旁点「重新编辑」，在底部打开副本。同一生成模式可用相同素材和提示词生成 1 至 4 条，分别设置分辨率、时长和音频。增加数量时复制最后一条的设置，减少时从末尾移除，减到一条保留第一条的设置。主栏显示「分项」时，表示各条任务设置不同。从主栏改值会统一修改整批任务的对应字段。切换到不兼容的画幅时，需重新选择后才能发送。标准模板支持文字和一至两张图，需填写适用模板 ID。工作流模板和跨模式批量仍通过原工具使用。主体替换保留原视频与对应选区。

Multi-reference video accepts up to 7 images on V6. V7 supports up to 30 images, 5 videos and 5 audio clips. Choose files, paste, or drop them on the card. Click a name to insert a reference. Drag to reorder, or use Alt and the arrow keys. The menu supports replacing and renaming each input. Names start with a letter and support up to 24 ASCII letters, digits and underscores. Selecting multiple files in image-to-video offers a mode switch that keeps your prompt and inputs.

图片数字人台词上限 200 字。视频口播默认 200 字，已识别的自定义音色上限 1000 字。口播支持当前账号可用音色或上传配音，切换到上传配音后不使用台词、音色与语速。

## 暂存与重新编辑

从输入框「＋」选择 PixVerse 可带入当前文字。已发送消息保持只读。点「重新编辑」后，在底部改动副本。「重新发送」会追加一条新请求，需重新确认费用。

同一会话只有一张可编辑的创作卡。切换前可继续编辑、放弃修改或暂存并切换。暂存不会发送，在右侧首页「草稿」中可以恢复或删除。恢复后取消不会删除上次暂存的版本。会话接受消息或队列保存成功后才移除对应的暂存版本。草稿只在当前设备、当前宿主的同一会话和连接下可见。清除宿主本地存储会丢失草稿。暂存记录素材引用，不能延长本地上传文件的有效期。

在支持队列更新的 DSH 版本中，用「编辑队列」打开尚未开始的请求。「保存修改」只更新原位置。如果原项已经离开队列或发生变化，可另存为草稿。队列仍由 DSH 调度，暂存不会暂停已排队的请求。

费用确认时，选择取消后点击宿主的「提交」只会提交本次选择，不会生成或扣除本次费用。此前已经完成的步骤不受影响。

## Credit approval and budgets

The following per-request approval steps apply by default. With an active [session or daily budget](../README.md#run-a-sequence-on-a-budget), the plugin checks the remaining credits before each submission. Only single-task quote transport failures are eligible for the optional override. Voice cloning requires separate approval with automation off.

单条生成、批量生成、模板生成和支持复刻的示例使用费用预估（`preflight`），先免费查询预计积分。确认卡显示本次任务的参数和预估费用，批量任务还会列出单项费用与合计。用户点击「确认提交」后，插件会再次核对报价。报价变化时会展示新报价并要求再次确认，最终扣费以平台返回为准。

余额或权益不可用、报价失败、确认超时、账号或地域变化、用户取消时，流程会在提交前停止。费用预估暂不可用的功能会显示相应提示。提交成功后可在「任务」中查看进度。

## 右侧栏

- **任务**显示本机记录的当前区域任务。可叠加类型、状态和任务 ID 或提示词搜索。「音频与数字人」和「一键成片」有独立类型。点短卡查看成片和完整提示词，返回时恢复筛选、滚动位置和焦点。「刷新全部」在所有查询和状态回读成功后显示绿勾。
- **示例**包含 V6、已核实可用 V6 重做的 V6 Max 案例，以及未标注模型的案例。点封面可查看成片、原始素材、参数和完整提示词，返回列表时恢复原滚动位置。
- **设置**显示当前 Key 来源和生效区域。生效区域旁可打开对应的 Platform 站点。「清除本地 Key」有本地文件时才可点击。操作后会重新读取实际生效来源。

首页可从文字、图片或编辑开始，也能预览花店模板。从首页、模板、示例或任务切换创作内容时，请先处理正在编辑的卡片。发送前可以继续编辑。首页仅展示能核实账号和区域的最近任务。旧记录缺少账号信息时仍可在原区域「任务」中查看。不同站点、账号、任务类型的同号记录分别保存。批量生成遇到重复回执时会停止后续提交，请先核对已受理的 ID 和结果未知的条目，避免整批重发。

不支持左栏入口的旧版宿主保留输入框附近的快捷入口和 API Key 状态。右侧栏暂不可用时，可从该入口打开输入框上方的独立回退 Dock，Dock 随可用宽度缩放，上限为 760px。回退 Dock 保留状态筛选并复用「刷新全部」反馈。右侧栏小于 240px 时，可拖宽分隔线或使用全屏查看。播放失败时，在媒体区域点「重新加载视频」或用播放器下方的操作打开原片。重载只重新请求原媒体地址，保留任务和完成状态。

点「一键填入」可把示例填入草稿。发送后，按当前设置先报价。文生、图生和Multi-reference video可使用 V7 或 V6，首尾帧使用 V6。编辑、口播和 MV 在确认框内显示预计积分，用户确认后才提交。见[示例复刻说明](RECREATE.zh-CN.md)。

## 工具与当前可用范围

| 工具 | 用途 | 当前状态 |
|---|---|---|
| `pixverse_generate_video` | 文生视频、图生视频、首尾帧、Multi-reference video | 报价并确认后提交 |
| `pixverse_generate_batch` | 批量生成视频，一次确认整组费用 | 报价并确认后提交 |
| `pixverse_template` | 查找模板、用标准或工作流模板生成、查询工作流结果 | 生成需先报价并确认 |
| `pixverse_quote` | 查询一条或多条生成或模板任务的预计积分 | 免费查询 |
| `pixverse_recreate_example` | 从用户已发送的引用复刻有配方的官方示例 | 导入官方素材，确认后提交生成 |
| `pixverse_budget` | Read status or request a session or daily spending limit | Requires native approval for changes |
| `pixverse_balance` | 查询当前账户余额 | 免费查询 |
| `pixverse_get_video` | 查询一次任务状态及成片链接 | 免费查询 |
| `pixverse_upload_asset` | 上传本地图片、视频或音频素材 | 可用 |
| `pixverse_voice` | 查询系统和自定义音色、克隆音色或删除自定义音色 | 创建音色单独计费 |
| `pixverse_avatar` | 图片数字人，使用一张角色图片生成口播视频 | 按实际参数报价并确认 |
| `pixverse_lipsync` | 口型同步，让现有视频的人物对齐指定音频的口型 | 按实际参数报价并确认 |
| `pixverse_edit_video` | 视频续写、扩幅、清晰度提升、动作模仿、音效生成、角色替换 | 按实际参数报价并确认 |
| `pixverse_agent` | 音乐视频（MV） | 按实际参数报价并确认 |
| `pixverse_mask` | 获取角色替换需要的关键帧与可选遮罩 | 按实际选人请求报价并单独确认 |

图片数字人使用已上传的图片 ID。口型同步使用已有的生成视频 ID 或已上传的视频素材 ID。两种场景都可以使用已上传的音频，也可以选择 TTS 音色并提供台词。用 `pixverse_voice` 的 `list` 操作可查询可用音色。

## 账号与素材范围

产物归属 API Key 对应的 PixVerse Platform 账号。国内和海外区域的 Key、素材和任务 ID 分别使用。插件可查看本机记录的 OpenAPI 任务。产物能否在 PixVerse 主站看到，取决于主站账号是否与该 API 账号打通，可在主站资产中核实。

## 配置与排查

插件通过 HTTPS 访问 `app-api.pixverse.ai`（海外）或 `app-api.pixverseai.cn`（国内）。它随 DSH 运行，无需另装 CLI、Python 或 uv。模型、时长和画幅组合由服务端校验。

Key 读取优先级依次为插件配置 `apiKey`、环境变量 `PIXVERSE_OPENAPI_KEY`、面板保存的 Key、`envFile`。面板保存的 Key 默认位于 `~/.dsh/pixverse/key`，权限为 `0600`。任务记录默认在 `~/.dsh/pixverse/tasks.json`。

面板通过 DSH 当前连接访问本实例的 Host，无需配置端口。旧版 `panelPort` 已停用。可用 `enablePanel: false` 关闭面板接口。完整配置见包内 `README.md`。
