window.__ModuleLoader__.load({
  id: '@pixverse-ai/dsh-pixverse',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React
    let createPortal
    try {
      createPortal = require('react-dom').createPortal
    } catch {
      // Older hosts can still use the browser dialog and standard image links.
    }

    const BRIDGE = '/api'
    const CLIENT_VERSION = '1.1.9'

    function report(message) {
      try {
        void fetch(`${BRIDGE}/pixverse/log`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ message }),
        }).catch(() => {})
      } catch {
        // Diagnostics never block the UI.
      }
    }
    const NS = 'pixverse'
    const KIND = 'pixverse'
    const TAB_ID = '@pixverse-ai/dsh-pixverse/panel'
    // The ZIP's tab type can outlive its plugin until Desktop restarts.
    // Supply its view without registering a second tab type or launcher.
    const TAB_KEYS = [TAB_ID, '@local/dsh-pixverse/panel', KIND]
    const TERMINAL = new Set(['completed', 'failed', 'timeout', 'moderation_failed'])

    let sidebarReady = false

    const zh = {
      taskHistoryLegacy: "旧版任务",
      taskHistoryTemplate: "模板任务",
      taskHistoryVideoReference: "视频参考",
      taskHistoryMultiFrame: "智能多帧",
      taskHistoryUpscale: "超清视频",
      taskHistorySwap: "主体替换",
      taskHistoryRestyle: "视频重绘",
      taskHistoryLipSync: "对口型",
      taskHistoryMusicVideo: "音乐 MV",
      taskHistoryCopyTaskId: "复制任务 ID",
      taskHistoryCopyVideoId: "复制视频 ID",
      taskHistoryOpen: "查看任务详情",
      taskDetailOriginalInputs: "原始输入素材",
      taskDetailOriginalGallery: "原始素材",
      taskDetailNoInputs: "无需输入素材",
      taskDetailInputsMissing: "该任务未记录输入素材",
      taskDetailOriginalUnavailable: "原图地址不可用",
      taskDetailParameters: "视频参数",
      taskDetailParametersMissing: "该任务未记录视频参数",
      taskDetailResolution: "分辨率",
      taskDetailDuration: "时长",
      taskDetailAspect: "画幅",
      taskDetailAudio: "生成音频",
      taskDetailAudioOn: "开启",
      taskDetailAudioOff: "关闭",
      taskDetailPending: "任务尚未生成成片。",
      taskDetailGenerateAgain: "重新生成",
      taskDetailRetry: "重试生成",
      taskDetailUsePrompt: "使用提示词",
      taskDetailImageLabel: "图片",
      taskDetailMediaUnavailable: "原始素材地址不可用",
      taskDetailDraftFailed: "未能填入对话",
      recreateUseExample: "使用 PixVerse 示例",
      recreateInputRoles: "输入素材与顺序",
      recreateOpenOriginal: "打开原图",
      recreateViewOriginal: "查看原图",
      recreateViewOriginalVideo: "查看原视频",
      recreateListenOriginal: "打开原音频",
      recreateSourceVideo: "原视频",
      recreateSourceImage: "参考图",
      recreateTargetImage: "目标图",
      recreateMotionVideo: "动作参考视频",
      recreateCharacterImage: "人物参考图",
      recreateMusicAudio: "原音乐",
      recreatePresenterImage: "播报人物图",
      recreateReplacementImage: "替换人物参考图",
      recreateHistoricalMask: "历史遮罩参考",
      recreateExampleSettings: "沿用示例参数",
      recreateQualityFromOutput: "按原成片分辨率",
      recreateVoice: "音色",
      recreateMusicStyle: "音乐视频风格",
      recreateV6FromMax: "原片使用 V6 Max，复刻默认使用 V7（可切回 V6）。",
      recreateSwapApprovals: "定位原视频人物和生成视频分两步计费。",
      recreateAudioOn: "含音频",
      recreateAudioOff: "无音频",
      recreateAction: "一键填入",
      recreateFilled: "已填入",
      recreateRefocus: "回到对话草稿",
      recreateRetry: "重新引用",
      recreateReplaceConfirm: "输入框里已有草稿，再点一次会替换它。",
      recreateReplaceAction: "确认替换",
      recreateCancel: "取消",
      recreateNotWritten: "示例未能填入",
      recreateReplaceTitle: "将替换当前草稿",
      recreateSessionChanged: "当前对话已切换。请在目标对话重新引用。",
      recreateComposerUnavailable: "当前对话的输入框暂不可用。",
      recreateDraftLocked: "输入框正在提交。稍后可重新引用。",
      recreateWriteRejected: "宿主未接受本次写入，请重新引用。",
      recreateUnavailable: "暂不可复刻",
      recreateQuoteUnavailable: "暂时无法确认这项操作需要多少积分，确认前不会开始生成。",
      recreateMissingSources: "缺少可用的原始素材，暂时无法复刻。",
      recreateInvalidRecipe: "当前示例的复刻信息不完整。",
      recreateSourceSubjectRequired: "人物替换前要先选中原视频里的人。当前无法确认选人需要多少积分，暂时不能开始。",
      sharedKeyMissing: "API Key 未配置",
      sharedKeyMissingShort: "未设 Key",
      sharedKeyConfigured: "API Key 已配置",
      sharedKeyConfiguredShort: "Key 已配置",
      sharedKeyUnreadable: "状态暂不可读",
      sharedKeyUnreadableShort: "未确认",
      sharedKeyOpenSettings: "打开设置",
      title: "PixVerse",
      empty: "在对话中使用 PixVerse 生成或编辑视频后，任务会显示在这里。",
      emptyTitle: "当前区域还没有任务",
      offline: "检查 DSH Host 中的 PixVerse 插件是否在运行，然后重试。",
      bridgeOffline: "面板服务未连接",
      cachedTasks: "正在显示上次读取的本地任务。连接恢复后将自动更新。",
      noMatchingTasks: "没有匹配的任务",
      noMatchingTasksHint: "切换筛选条件查看当前区域的其他任务。",
      tasksLoading: "正在读取任务",
      readingRegion: "读取区域中",
      retry: "重试",
      refresh: "刷新",
      refreshAll: "刷新全部",
      refreshed: "已刷新",
      refreshing: "刷新中…",
      refreshFailed: "刷新失败",
      taskReadbackFailed: "状态未同步",
      batchReadbackFailed: "查询结束，列表未同步",
      credits: "积分",
      accountEnding: "账号尾号",
      accountUnavailable: "暂时无法读取余额",
      keyMissing: "未设置 API Key",
      keyInvalid: "API Key 无效或已过期",
      saveKey: "保存",
      open: "打开",
      openSidebar: "打开右侧栏",
      sidebarUnavailable: "右侧栏尚未就绪，可从 Dock 查看",
      openVideo: "打开视频",
      receiptTitle: "PixVerse 成片",
      receiptVideoId: "视频 ID",
      receiptTaskId: "任务 ID",
      receiptCopy: "复制链接",
      receiptCopyLink: "复制视频链接",
      receiptOpen: "在浏览器中打开",
      receiptDownload: "下载",
      receiptDownloadStarted: "已开始下载",
      receiptDownloadSaved: "下载完成",
      receiptDownloadError: "下载失败，请重试",
      receiptDownloadUnavailable: "此宿主未提供下载",
      taskVideo: "任务成片",
      playVideo: "播放视频",
      videoFailed: "视频暂时无法播放",
      reloadVideo: "重新加载视频",
      narrowSidebar: "栏位较窄，请拖宽分隔线或使用全屏查看",
      videoLoading: "正在加载视频…",
      videoUnavailable: "暂无可播放视频",
      collapse: "收起",
      expand: "展开",
      filterAll: "全部",
      filterActive: "进行中",
      filterDone: "已完成",
      filterFailed: "失败",
      taskFilters: "任务筛选",
      taskTypes: "任务类型",
      taskStatuses: "任务状态",
      taskTypeAll: "全部类型",
      taskTypeGeneration: "视频生成",
      taskTypeTemplate: "特效与模板",
      taskTypeEditing: "视频编辑",
      taskTypeAudio: "音频与数字人",
      taskTypeProduction: "一键成片",
      taskTypeOther: "其他",
      taskStatusAll: "全部状态",
      taskSearch: "搜索任务 ID 或提示词",
      noMatchingTaskSearchHint: "修改搜索词或筛选条件查看当前区域的其他任务。",
      dockCategories: "Dock 分类",
      viewHome: "首页", homeBack: "返回首页",
      homeStart: "你想做什么？",
      homeText: "写一句话生成视频",
      homeImage: "让图片动起来",
      homeEdit: "编辑已有视频",
      homeHintText: "从文字描述开始",
      homeHintImage: "用一张图作为首帧",
      homeHintEdit: "延长视频或调整画幅",
      homeDraftText: "请用 PixVerse V6 根据以下描述生成视频：",
      homeDraftImage: "请用 PixVerse V6 以我附上的图片作为首帧生成视频。画面变化：",
      homeDraftEdit: "请用 PixVerse 编辑我附上的视频。编辑要求：",
      homeMissing: "未配置 API Key",
      homeIntro: "可预览模板，配置后即可生成。",
      homeReconnect: "可查看历史，配置后可继续生成。",
      homeConfigure: "去配置", homeConnectTemplate: "配置 API Key 后复刻",
      homeRecent: "最近任务",
      homeTasks: "全部任务",
      homeRecommended: "推荐模板",
      homeExamples: "全部示例",
      homeDescription: "让同一家花店从白天过渡到夜晚。",
      homeUse: "用此模板",
      homeTag: "视频生成与编辑",
      homeNew: "新建会话",
      homePick: "选择一个会话", homePickIntro: "选择后将回到该会话，PixVerse 首页会在右侧打开。",
      homeNewTitle: "在新会话中打开 PixVerse", homeChat: "当前会话",
      homeNewIntro: "打开一个空白会话，右侧会显示 PixVerse 首页。",
      homeContinue: "进入会话",
      viewTasks: "任务",
      viewShowcase: "示例",
      viewSettings: "设置",
      labelInput: "输入素材",
      labelParams: "生成参数",
      paramModel: "模型",
      paramQuality: "分辨率",
      paramDuration: "时长",
      textOnly: "纯文本生成，无输入素材",
      copyPrompt: "复制提示词",
      copied: "已复制",
      copyFailed: "复制失败",
      showMore: "查看全文",
      showLess: "收起",
      promptLabel: "提示词",
      exampleChip: "示例",
      regionGlobal: "海外",
      regionCn: "国内",
      taskSubmitted: "已提交",
      taskGenerating: "生成中",
      taskCompleted: "已完成",
      taskFailed: "失败",
      taskTimeout: "超时",
      taskModeration: "审核失败",
      taskUnknown: "状态未知",
      taskProgress: "进度",
      taskTemplate: "模板",
      taskAgent: "Agent",
      taskTransition: "转场",
      taskEdit: "编辑",
      taskGenerate: "生成",
      taskNoVideo: "暂无可播放成片，可以刷新任务获取最新结果。",
      taskHistoryBack: "返回任务",
      taskHistoryNavigation: "任务详情导航",
      taskDetailFailed: "任务失败",
      taskNoFailureReason: "这条历史记录未提供失败原因。",
      panelCreditBalance: "积分",
      modeText: "文生视频",
      modeImage: "图生视频",
      modeFirstLast: "首尾帧",
      modeFusion: "多参考视频",
      modeExpand: "视频扩幅",
      modeExtend: "视频续写",
      modeUpscale: "清晰度提升",
      modeMimic: "动作模仿",
      modeSwap: "角色替换",
      modeSound: "音效生成",
      modeLipSync: "口型同步／视频数字人",
      modeAvatar: "图片数字人",
      keyHeading: "API Key",
      keySource: "当前来源",
      keyPlaceholder: "粘贴 PixVerse OpenAPI Key",
      keyConfigured: "已配置",
      keyReading: "读取中",
      keyUnavailable: "连接异常",
      keySourceConfig: "插件配置",
      keySourceEnv: "进程环境变量",
      keySourceFile: "本地保存",
      keySourceEnvFile: "环境文件",
      keyMasked: "API Key 已遮盖",
      keyEnter: "配置 API Key",
      keyUpdate: "更新 API Key",
      keyClearLocal: "清除本地 Key",
      keyAdvanced: "高级设置",
      keyChangeRegion: "手动切换区域",
      keyRegionHelp: "切换后按实际生效区域刷新余额和任务。",
      keySwitchingRegion: "正在切换并读取生效区域…",
      keySaveHelp: "请使用 PixVerse 生产 API Key，保存后自动校验区域。",
      keyOverrideHelp: "当前由更高优先级的来源提供 Key。面板只保存或清除本地 Key。",
      keyBadFormat: "请输入 8–400 个可打印字符，去掉空格。",
      keyChangeUnconfirmed: "操作结果未确认。已重新读取当前生效配置。",
      keyReadbackFailed: "暂时无法读取当前生效配置。",
      keyClearFailed: "本地 Key 文件仍存在，清除未完成。",
      keyClearedFallback: "已清除本地 Key。请查看「当前来源」。",
      keyCleared: "已清除本地 Key。",
      keySavedFallback: "Key 已保存到本地，仍使用「当前来源」所示的 Key。",
      keySavedVerified: "已保存并通过校验。请查看「当前生效区域」。",
      keySavedRejected: "已保存到本地，两个区域均未通过 Key 校验。",
      keySavedUnverified: "已保存到本地，暂时无法完成区域校验。",
      keyCheckingRegion: "正在保存并识别 API Key 所属区域…",
      keySaving: "保存中…",
      keyClearing: "清除中…",
      keyReadAgain: "重新读取",
      regionLabel: "当前生效区域",
      regionSwitched: "已切换区域。",
      regionEffectiveDiffers: "所选区域未生效。请查看「当前生效区域」。",
      showcaseLanguage: "zh-CN",
      showcaseTextVideo: "文生视频",
      showcaseImageVideo: "图生视频",
      showcaseFrames: "首尾帧",
      showcaseFusion: "多参考视频",
      showcaseFirstFrame: "首帧",
      showcaseLastFrame: "尾帧",
      showcasePerson: "Person",
      showcaseItem: "Item",
      showcasePlace: "Place",
      showcaseSeconds: "秒",
      showcaseMediaUnavailable: "素材不可用",
      showcaseClose: "关闭",
      showcaseMaterial: "素材",
      showcaseAll: "查看全部",
      showcaseAllMaterials: "全部参考素材",
      showcaseReferenceMaterials: "参考素材",
      showcaseMaterialsShort: "素材",
      showcaseOutput: "生成结果",
      showcaseOpenVideo: "打开视频",
      showcaseLoading: "正在读取示例",
      showcaseUnavailable: "示例暂时无法加载",
      showcaseNoCases: "暂无示例",
      showcasePlay: "播放示例",
      showcasePrompt: "提示词",
      showcaseBack: "返回示例",
      showcaseCategories: "示例分类",
      showcaseSceneAgent: "场景 Agent",
      showcaseNoOutput: "暂时无法播放成片",
      showcaseNoInput: "暂无可展示的输入素材",
      showcaseNoInputRequired: "无需输入素材",
      showcaseExpandInput: "展开素材",
      showcaseParamQuality: "生成分辨率",
      showcaseParamDuration: "生成时长",
      showcaseExtendVideo: "视频延长",
      showcaseMimic: "角色模仿",
      showcaseSwap: "角色替换",
      showcaseDigitalVideo: "视频数字人",
    }
    const en = {
      taskHistoryLegacy: "Legacy task",
      taskHistoryTemplate: "Template task",
      taskHistoryVideoReference: "Video reference",
      taskHistoryMultiFrame: "Multi-frame transition",
      taskHistoryUpscale: "Video upscale",
      taskHistorySwap: "Subject replacement",
      taskHistoryRestyle: "Video restyle",
      taskHistoryLipSync: "Lip sync",
      taskHistoryMusicVideo: "Music video",
      taskHistoryCopyTaskId: "Copy task ID",
      taskHistoryCopyVideoId: "Copy video ID",
      taskHistoryOpen: "View task details",
      taskDetailOriginalInputs: "Original inputs",
      taskDetailOriginalGallery: "Original materials",
      taskDetailNoInputs: "No input media required",
      taskDetailInputsMissing: "Input media was not recorded for this task",
      taskDetailOriginalUnavailable: "Original image link unavailable",
      taskDetailParameters: "Video settings",
      taskDetailParametersMissing: "Video settings were not recorded for this task",
      taskDetailResolution: "Resolution",
      taskDetailDuration: "Duration",
      taskDetailAspect: "Aspect ratio",
      taskDetailAudio: "Generated audio",
      taskDetailAudioOn: "On",
      taskDetailAudioOff: "Off",
      taskDetailPending: "The task has no result yet.",
      taskDetailGenerateAgain: "Generate again",
      taskDetailRetry: "Retry generation",
      taskDetailUsePrompt: "Use prompt",
      taskDetailImageLabel: "Image",
      taskDetailMediaUnavailable: "Original media link unavailable",
      taskDetailDraftFailed: "Could not add to the conversation",
      recreateUseExample: "Use PixVerse example",
      recreateInputRoles: "Input order and roles",
      recreateOpenOriginal: "Open original image",
      recreateViewOriginal: "View original",
      recreateViewOriginalVideo: "View original video",
      recreateListenOriginal: "Open original audio",
      recreateSourceVideo: "Source video",
      recreateSourceImage: "Reference image",
      recreateTargetImage: "Target image",
      recreateMotionVideo: "Motion reference video",
      recreateCharacterImage: "Character reference image",
      recreateMusicAudio: "Original music",
      recreatePresenterImage: "Presenter image",
      recreateReplacementImage: "Replacement reference image",
      recreateHistoricalMask: "Archived mask reference",
      recreateExampleSettings: "Use example settings",
      recreateQualityFromOutput: "from original output",
      recreateVoice: "Voice",
      recreateMusicStyle: "Music video style",
      recreateV6FromMax: "Original made with V6 Max. Recreates with V7 by default (V6 available).",
      recreateSwapApprovals: "Subject selection and generation are charged separately.",
      recreateAudioOn: "Audio on",
      recreateAudioOff: "Audio off",
      recreateAction: "Use in chat",
      recreateFilled: "Added to chat",
      recreateRefocus: "Return to chat draft",
      recreateRetry: "Try again",
      recreateReplaceConfirm: "The composer already has a draft. Press again to replace it.",
      recreateReplaceAction: "Replace draft",
      recreateCancel: "Cancel",
      recreateNotWritten: "Example could not be added",
      recreateReplaceTitle: "Replace the current draft?",
      recreateSessionChanged: "The chat changed. Open the target chat and try again.",
      recreateComposerUnavailable: "The composer for this chat is unavailable.",
      recreateDraftLocked: "The composer is submitting. Try again when it returns.",
      recreateWriteRejected: "The host rejected the draft edit. Try again.",
      recreateUnavailable: "Recreate unavailable",
      recreateQuoteUnavailable: "The credit cost for this operation is currently unavailable. Generation can start once the cost is confirmed.",
      recreateMissingSources: "Required original materials are unavailable.",
      recreateInvalidRecipe: "The recipe for this example is incomplete.",
      recreateSourceSubjectRequired: "Subject replacement starts by selecting the person in the original video. The platform cannot currently quote that step, so recreation is unavailable.",
      sharedKeyMissing: "API Key not set",
      sharedKeyMissingShort: "No Key",
      sharedKeyConfigured: "API Key configured",
      sharedKeyConfiguredShort: "Key set",
      sharedKeyUnreadable: "Status unavailable",
      sharedKeyUnreadableShort: "Unknown",
      sharedKeyOpenSettings: "Open settings",
      title: "PixVerse",
      empty: "Videos generated or edited in the conversation appear here.",
      emptyTitle: "No tasks in this region",
      offline: "Check that the PixVerse plug-in is running in DSH Host and try again.",
      bridgeOffline: "Panel disconnected",
      cachedTasks: "Showing the last loaded local tasks. They will update when the connection returns.",
      noMatchingTasks: "No matching tasks",
      noMatchingTasksHint: "Change the filter to see other tasks in this region.",
      tasksLoading: "Loading tasks",
      readingRegion: "Loading region",
      retry: "Retry",
      refresh: "Refresh",
      refreshAll: "Refresh all",
      refreshed: "Refreshed",
      refreshing: "Refreshing…",
      refreshFailed: "refresh failed",
      taskReadbackFailed: "Status not updated",
      batchReadbackFailed: "Queries finished, list not updated",
      credits: "credits",
      accountEnding: "Account ending in",
      accountUnavailable: "Balance unavailable",
      keyMissing: "API key not set",
      keyInvalid: "API key invalid or expired",
      saveKey: "Save",
      open: "Open",
      openSidebar: "Open sidebar",
      sidebarUnavailable: "Sidebar unavailable. Open PixVerse in the Dock.",
      openVideo: "Open video",
      receiptTitle: "PixVerse video",
      receiptVideoId: "Video ID",
      receiptTaskId: "Task ID",
      receiptCopy: "Copy link",
      receiptCopyLink: "Copy video link",
      receiptOpen: "Open in browser",
      receiptDownload: "Download",
      receiptDownloadStarted: "Download started",
      receiptDownloadSaved: "Download complete",
      receiptDownloadError: "Download failed. Try again.",
      receiptDownloadUnavailable: "Downloads are unavailable in this host.",
      taskVideo: "Task video",
      playVideo: "Play video",
      videoFailed: "Video could not play",
      reloadVideo: "Reload video",
      narrowSidebar: "This pane is narrow. Widen it with the divider or use full screen.",
      videoLoading: "Loading video…",
      videoUnavailable: "Video unavailable",
      collapse: "Collapse",
      expand: "Expand",
      filterAll: "All",
      filterActive: "In progress",
      filterDone: "Completed",
      filterFailed: "Failed",
      taskFilters: "Task filters",
      taskTypes: "Task type",
      taskStatuses: "Task status",
      taskTypeAll: "All types",
      taskTypeGeneration: "Video generation",
      taskTypeTemplate: "Effects & templates",
      taskTypeEditing: "Video editing",
      taskTypeAudio: "Audio & avatars",
      taskTypeProduction: "One-click production",
      taskTypeOther: "Other",
      taskStatusAll: "All statuses",
      taskSearch: "Search task ID or prompt",
      noMatchingTaskSearchHint: "Change the search or filters to see other tasks in this region.",
      dockCategories: "Dock categories",
      viewHome: "Home", homeBack: "Back to Home",
      homeStart: "What would you like to do?",
      homeText: "Text to video",
      homeImage: "Animate an image",
      homeEdit: "Edit a video",
      homeHintText: "Start with a description",
      homeHintImage: "Use an image as the first frame",
      homeHintEdit: "Extend or resize a video",
      homeDraftText: "Generate a video with PixVerse V6 from this description: ",
      homeDraftImage: "Use my attached image as the first frame in PixVerse V6. Motion: ",
      homeDraftEdit: "Edit my attached video with PixVerse. Changes: ",
      homeMissing: "API Key required",
      homeIntro: "Preview templates now. Connect to generate.",
      homeReconnect: "View history now. Connect to generate again.",
      homeConfigure: "Set up", homeConnectTemplate: "Set up API Key to recreate",
      homeRecent: "Recent task",
      homeTasks: "All tasks",
      homeRecommended: "Featured template",
      homeExamples: "All examples",
      homeDescription: "Watch the flower shop change from day to night.",
      homeUse: "Use template",
      homeTag: "Video creation and editing",
      homeNew: "New chat",
      homePick: "Choose a chat to open PixVerse.",
      homeNewIntro: "Start a chat to use PixVerse.",
      homeContinue: "Resume chat",
      viewTasks: "Tasks",
      viewShowcase: "Examples",
      viewSettings: "Settings",
      labelInput: "Input media",
      labelParams: "Parameters",
      paramModel: "Model",
      paramQuality: "Resolution",
      paramDuration: "Duration",
      textOnly: "Text only, no input media",
      copyPrompt: "Copy prompt",
      copied: "Copied",
      copyFailed: "Copy failed",
      showMore: "Read full prompt",
      showLess: "Collapse",
      promptLabel: "Prompt",
      exampleChip: "Example",
      regionGlobal: "Global",
      regionCn: "China",
      taskSubmitted: "Submitted",
      taskGenerating: "Generating",
      taskCompleted: "Completed",
      taskFailed: "Failed",
      taskTimeout: "Timed out",
      taskModeration: "Moderation failed",
      taskUnknown: "Unknown status",
      taskProgress: "Progress",
      taskTemplate: "Template",
      taskAgent: "Agent",
      taskTransition: "Transition",
      taskEdit: "Edit",
      taskGenerate: "Generation",
      taskNoVideo: "No playable video yet. Refresh the task to check for updates.",
      taskHistoryBack: "Back to tasks",
      taskHistoryNavigation: "Task detail navigation",
      taskDetailFailed: "Task failed",
      taskNoFailureReason: "This history entry has no failure reason.",
      panelCreditBalance: "Credits",
      modeText: "Text to video",
      modeImage: "Image to video",
      modeFirstLast: "First and last frame",
      modeFusion: "Multi-reference video",
      modeExpand: "Video expand",
      modeExtend: "Video extend",
      modeUpscale: "Upscale",
      modeMimic: "Motion mimic",
      modeSwap: "Swap",
      modeSound: "Sound effects",
      modeLipSync: "Lip sync / video avatar",
      modeAvatar: "Image avatar",
      keyHeading: "API key",
      keySource: "Current source",
      keyPlaceholder: "Paste a PixVerse OpenAPI key",
      keyConfigured: "Configured",
      keyReading: "Loading",
      keyUnavailable: "Disconnected",
      keySourceConfig: "Plugin configuration",
      keySourceEnv: "Process environment",
      keySourceFile: "Saved locally",
      keySourceEnvFile: "Environment file",
      keyMasked: "API key is masked",
      keyEnter: "Configure API key",
      keyUpdate: "Update API key",
      keyClearLocal: "Clear local key",
      keyAdvanced: "Advanced settings",
      keyChangeRegion: "Switch region manually",
      keyRegionHelp: "After switching, the balance and tasks refresh for the active region.",
      keySwitchingRegion: "Switching and checking the active region…",
      keySaveHelp: "Use a PixVerse production API key. Saving checks the region automatically.",
      keyOverrideHelp: "A higher-priority source provides the active key. This panel saves or clears the local key.",
      keyBadFormat: "Enter 8–400 printable characters without spaces.",
      keyChangeUnconfirmed: "The action could not be confirmed. The current settings have been reloaded.",
      keyReadbackFailed: "The current settings could not be read.",
      keyClearFailed: "The local key file still exists. Clearing did not complete.",
      keyClearedFallback: "The local key was cleared. Check “Current source”.",
      keyCleared: "The local key was cleared.",
      keySavedFallback: "The key was saved locally. The active key still comes from “Current source”.",
      keySavedVerified: "Saved and verified. Check “Active region”.",
      keySavedRejected: "Saved locally. Both regions rejected the key.",
      keySavedUnverified: "Saved locally. The region could not be verified.",
      keyCheckingRegion: "Saving and identifying the API key region…",
      keySaving: "Saving…",
      keyClearing: "Clearing…",
      keyReadAgain: "Reload",
      regionLabel: "Active region",
      regionSwitched: "Region switched.",
      regionEffectiveDiffers: "The selected region did not take effect. Check “Active region”.",
      showcaseLanguage: "en-US",
      showcaseTextVideo: "Text to video",
      showcaseImageVideo: "Image to video",
      showcaseFrames: "First and last frame",
      showcaseFusion: "Multi-reference video",
      showcaseFirstFrame: "First frame",
      showcaseLastFrame: "Last frame",
      showcasePerson: "Person",
      showcaseItem: "Item",
      showcasePlace: "Place",
      showcaseSeconds: "s",
      showcaseMediaUnavailable: "Media unavailable",
      showcaseClose: "Close",
      showcaseMaterial: "Media",
      showcaseAll: "View all",
      showcaseAllMaterials: "All reference media",
      showcaseReferenceMaterials: "Reference media",
      showcaseMaterialsShort: "Media",
      showcaseOutput: "Result",
      showcaseOpenVideo: "Open video",
      showcaseLoading: "Loading examples",
      showcaseUnavailable: "Examples are temporarily unavailable",
      showcaseNoCases: "No examples yet",
      showcasePlay: "Play example",
      showcasePrompt: "Prompt",
      showcaseBack: "Back to examples",
      showcaseCategories: "Example categories",
      showcaseSceneAgent: "Scene Agent",
      showcaseNoOutput: "No result video available",
      showcaseNoInput: "No input media available",
      showcaseNoInputRequired: "No input media required",
      showcaseExpandInput: "Show inputs",
      showcaseParamQuality: "Generation resolution",
      showcaseParamDuration: "Generation duration",
      showcaseExtendVideo: "Video extension",
      showcaseMimic: "Character mimic",
      showcaseSwap: "Character swap",
      showcaseDigitalVideo: "Video avatar",
    }

    // Embedded locally because DSH loads the client as a single module.
    const ICON_ASSETS = {
      download: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTQiIGhlaWdodD0iMTQiIHZpZXdCb3g9IjAgMCAxNCAxNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTYuNzUgMC43NVY4Ljc1TTEwLjc1IDQuNzVMNi43NSA4Ljc1TDIuNzUgNC43NU0wLjc1IDkuNzVWMTIuNzVIMTIuNzVWOS43NSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjNjE2NjZCIi8+Cjwvc3ZnPgo=',
      historySearch: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE1IiBoZWlnaHQ9IjE1IiB2aWV3Qm94PSIwIDAgMTUgMTUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHNlYXJjaCI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik0xMi41IDEyLjVMMTAuMjU5NiAxMC4yNTk2TTEwLjI1OTYgMTAuMjU5NkMxMS4wODIxIDkuNDM3IDExLjU5MDkgOC4zMDA2MyAxMS41OTA5IDcuMDQ1NDRDMTEuNTkwOSA0LjUzNTA3IDkuNTU1ODEgMi41IDcuMDQ1NDQgMi41QzQuNTM1MDcgMi41IDIuNSA0LjUzNTA3IDIuNSA3LjA0NTQ0QzIuNSA5LjU1NTgxIDQuNTM1MDcgMTEuNTkwOSA3LjA0NTQ0IDExLjU5MDlDOC4zMDA2MyAxMS41OTA5IDkuNDM3IDExLjA4MjEgMTAuMjU5NiAxMC4yNTk2WiIgc3Ryb2tlLXdpZHRoPSIwLjkzNzUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjNjE2NjZCIi8+CjwvZz4KPC9zdmc+Cg==',
      historyRefresh: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE1IiBoZWlnaHQ9IjE1IiB2aWV3Qm94PSIwIDAgMTUgMTUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHJlZnJlc2giPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMi41IDcuNUMyLjUgMTAuMjYxNCA0LjczODU3IDEyLjUgNy41IDEyLjVDMTAuMjYxNCAxMi41IDEyLjUgMTAuMjYxNCAxMi41IDcuNUMxMi41IDQuNzM4NTcgMTAuMjYxNCAyLjUgNy41IDIuNUM2LjExOTI5IDIuNSA0Ljg2OTI5IDMuMDU5NjQgMy45NjQ0NyAzLjk2NDQ3TDMuMzMzMzMgNC43MjIyM00zLjMzMzMzIDIuNVY0LjcyMjIzSDUuNTU1NTYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjNjE2NjZCIi8+CjwvZz4KPC9zdmc+Cg==',
      check: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEzIiBoZWlnaHQ9IjEzIiB2aWV3Qm94PSIwIDAgMTMgMTMiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gY2hlY2siPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMS42MjUgNS44NUw0Ljg4NjA4IDkuMzI4NDhDNS4xMDAwOCA5LjU1NjczIDUuNDYyNDQgOS41NTY3MyA1LjY3NjQgOS4zMjg0OEwxMS4zNzUgMy4yNSIgc3Ryb2tlLXdpZHRoPSIwLjk3NSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2U9IiMxOTc4NDkiLz4KPC9nPgo8L3N2Zz4K',
      chevronDown: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gY2hldnJvbkRvd24iPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMTIuNjY2NyA2TDggMTBMMy4zMzMzMyA2IiBzdHJva2Utd2lkdGg9IjEuMzMzMzMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjNjE2NjZCIi8+CjwvZz4KPC9zdmc+Cg==',
      chevronRight: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gY2hldnJvblJpZ2h0Ij4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTYgMy4zMzMzM0wxMCA4TDYgMTIuNjY2NyIgc3Ryb2tlLXdpZHRoPSIxLjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjMEYxMTE1Ii8+CjwvZz4KPC9zdmc+Cg==',
      clock: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEzIiBoZWlnaHQ9IjEzIiB2aWV3Qm94PSIwIDAgMTMgMTMiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gY2xvY2siPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNNi41IDExLjM3NUM5LjE5MjM4IDExLjM3NSAxMS4zNzUgOS4xOTIzOCAxMS4zNzUgNi41QzExLjM3NSAzLjgwNzYxIDkuMTkyMzggMS42MjUgNi41IDEuNjI1QzMuODA3NjEgMS42MjUgMS42MjUgMy44MDc2MSAxLjYyNSA2LjVDMS42MjUgOS4xOTIzOCAzLjgwNzYxIDExLjM3NSA2LjUgMTEuMzc1WiIgc3Ryb2tlLXdpZHRoPSIwLjgxMjUiIHN0cm9rZT0iIzMxNUJBRiIvPgo8cGF0aCBpZD0iVmVjdG9yXzIiIGQ9Ik02LjUgMy41MDE4N1Y2Ljg3Mzc1TDguOTM3NSA4LjE5IiBzdHJva2Utd2lkdGg9IjAuODEyNSIgc3Ryb2tlPSIjMzE1QkFGIi8+CjwvZz4KPC9zdmc+Cg==',
      close: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gY2xvc2UiPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMy4zMzMzMyAzLjMzMzMzTDEyLjY2NjcgMTIuNjY2N00xMi42NjY3IDMuMzMzMzNMMy4zMzMzMyAxMi42NjY3IiBzdHJva2Utd2lkdGg9IjEuMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2U9IiM2MTY2NkIiLz4KPC9nPgo8L3N2Zz4K',
      copy: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gY29weSI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik0xMS42NjY3IDZIMTJDMTIuNzM2NCA2IDEzLjMzMzMgNi41OTY5NSAxMy4zMzMzIDcuMzMzMzNWMTJDMTMuMzMzMyAxMi43MzY0IDEyLjczNjQgMTMuMzMzMyAxMiAxMy4zMzMzSDcuMzMzMzNDNi41OTY5NSAxMy4zMzMzIDYgMTIuNzM2NCA2IDEyVjExLjY2NjdNNCAxMEg4LjY2NjY3QzkuNDAzMDcgMTAgMTAgOS40MDMwNyAxMCA4LjY2NjY3VjRDMTAgMy4yNjM2MiA5LjQwMzA3IDIuNjY2NjcgOC42NjY2NyAyLjY2NjY3SDRDMy4yNjM2MiAyLjY2NjY3IDIuNjY2NjcgMy4yNjM2MiAyLjY2NjY3IDRWOC42NjY2N0MyLjY2NjY3IDkuNDAzMDcgMy4yNjM2MiAxMCA0IDEwWiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiM2MTY2NkIiLz4KPC9nPgo8L3N2Zz4K',
      external: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gZXh0ZXJuYWwiPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNNCAxMkwxMiA0TTEyIDEwVjRINiIgc3Ryb2tlLXdpZHRoPSIxLjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjMEYxMTE1Ii8+CjwvZz4KPC9zdmc+Cg==',
      key: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8ga2V5Ij4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTUuMjE4NjQgMTEuMjI4NUM1LjAzMDg0IDExLjA0MjggNC43MjgwMyAxMS4wNDQ1IDQuNTQyMjggMTEuMjMyM0M0LjM1NjU0IDExLjQyIDQuMzU4MjEgMTEuNzIyOSA0LjU0NiAxMS45MDg2TDUuMjE4NjQgMTEuMjI4NVpNOC4zNzM1NyA3LjYyNjQ0TDguNzExNzIgNy4yODgyN0M4LjQwMDQyIDYuOTc2OTkgOC40MDA0MiA2LjQ3MjI5IDguNzExNzIgNi4xNjFMOC4zNzM1NyA1LjgyMjgyTDguMDM1MzQgNS40ODQ2NEM3LjM1MDU0IDYuMTY5NDcgNy4zNTA1NCA3LjI3OTgxIDguMDM1MzQgNy45NjQ2Nkw4LjM3MzU3IDcuNjI2NDRaTTEwLjE3NzIgNy42MjY0NEw5LjgzOTAzIDcuMjg4MjdDOS41Mjc3MiA3LjU5OTU4IDkuMDIzMDMgNy41OTk1OCA4LjcxMTcyIDcuMjg4MjdMOC4zNzM1NyA3LjYyNjQ0TDguMDM1MzQgNy45NjQ2NkM4LjcyMDIxIDguNjQ5NDYgOS44MzA1NCA4LjY0OTQ2IDEwLjUxNTMgNy45NjQ2NkwxMC4xNzcyIDcuNjI2NDRaTTEwLjE3NzIgNS44MjI4Mkw5LjgzOTAzIDYuMTYxQzEwLjE1MDMgNi40NzIyOSAxMC4xNTAzIDYuOTc2OTkgOS44MzkwMyA3LjI4ODI3TDEwLjE3NzIgNy42MjY0NEwxMC41MTUzIDcuOTY0NjZDMTEuMjAwMiA3LjI3OTgxIDExLjIwMDIgNi4xNjk0NyAxMC41MTUzIDUuNDg0NjRMMTAuMTc3MiA1LjgyMjgyWk0xMC4xNzcyIDUuODIyODJMMTAuNTE1MyA1LjQ4NDY0QzkuODMwNTQgNC43OTk4MSA4LjcyMDIxIDQuNzk5ODEgOC4wMzUzNCA1LjQ4NDY0TDguMzczNTcgNS44MjI4Mkw4LjcxMTcyIDYuMTYxQzkuMDIzMDMgNS44NDk3MSA5LjUyNzcyIDUuODQ5NzEgOS44MzkwMyA2LjE2MUwxMC4xNzcyIDUuODIyODJaTTEyLjQ0OTIgMy41NTA4NUwxMi4xMTEgMy44ODkwMkMxMy42NDQyIDUuNDIyMjEgMTMuNjQ0MiA3LjkwODA0IDEyLjExMSA5LjQ0MTE4TDEyLjQ0OTIgOS43Nzk0MUwxMi43ODczIDEwLjExNzZDMTQuNjk0MSA4LjIxMDg1IDE0LjY5NDEgNS4xMTkzOSAxMi43ODczIDMuMjEyNjZMMTIuNDQ5MiAzLjU1MDg1Wk0xMi40NDkyIDMuNTUwODVMMTIuNzg3MyAzLjIxMjY2QzEwLjg4MDYgMS4zMDU5MyA3Ljc4OTE1IDEuMzA1OTMgNS44ODI0MyAzLjIxMjY2TDYuMjIwNjIgMy41NTA4NUw2LjU1ODggMy44ODkwMkM4LjA5MTk3IDIuMzU1ODMgMTAuNTc3OCAyLjM1NTgzIDEyLjExMSAzLjg4OTAyTDEyLjQ0OTIgMy41NTA4NVpNNC45MDQ0MyA4LjQyNjIzTDQuNTY2MjUgOC4wODhMMi4xOTkxMiAxMC40NTUyTDIuNTM3MyAxMC43OTMzTDIuODc1NDggMTEuMTMxNUw1LjI0MjYxIDguNzY0MzhMNC45MDQ0MyA4LjQyNjIzWk01LjIwNjY3IDEzLjQ2MjdMNS41NDQ4NiAxMy44MDA5TDYuMzM1ODMgMTMuMDA5OUw1Ljk5NzY2IDEyLjY3MTdMNS42NTk0NyAxMi4zMzM2TDQuODY4NDkgMTMuMTI0NUw1LjIwNjY3IDEzLjQ2MjdaTTUuOTk3NjYgMTIuNjcxN0w2LjMzNTgzIDEzLjAwOTlMNy45MTIxNCAxMS40MzM2TDcuNTczOTggMTEuMDk1NEw3LjIzNTgzIDEwLjc1NzJMNS42NTk0NyAxMi4zMzM2TDUuOTk3NjYgMTIuNjcxN1pNMi4yNjY2NSAxMS41NjQ5TDEuNzkxMzEgMTEuNjE3N0wxLjkzOTMgMTIuOTQ5NkwyLjQxNDYzIDEyLjg5NjhMMi44ODk5NyAxMi44NDRMMi43NDE5OCAxMS41MTIxTDIuMjY2NjUgMTEuNTY0OVpNMy4xMDMyNiAxMy41ODU0TDMuMDUwNDMgMTQuMDYwN0w0LjM4MjMgMTQuMjA4N0w0LjQzNTExIDEzLjczMzRMNC40ODc5MiAxMy4yNThMMy4xNTYwNyAxMy4xMTAxTDMuMTAzMjYgMTMuNTg1NFpNMi41OTUwNyAxMy4yNzIxTDIuMjU2ODggMTMuNjEwNEwyLjM4OTY2IDEzLjc0MzFMMi43Mjc4NCAxMy40MDQ5TDMuMDY2MDIgMTMuMDY2OEwyLjkzMzI1IDEyLjkzNEwyLjU5NTA3IDEzLjI3MjFaTTMuMTAzMjYgMTMuNTg1NEwzLjE1NjA3IDEzLjExMDFDMy4xMjIwMSAxMy4xMDYyIDMuMDkwMjUgMTMuMDkxIDMuMDY2MDIgMTMuMDY2OEwyLjcyNzg0IDEzLjQwNDlMMi4zODk2NiAxMy43NDMxQzIuNTY3NDggMTMuOTIwOSAyLjgwMDUxIDE0LjAzMjkgMy4wNTA0MyAxNC4wNjA3TDMuMTAzMjYgMTMuNTg1NFpNMi40MTQ2MyAxMi44OTY4TDEuOTM5MyAxMi45NDk2QzEuOTY3MDcgMTMuMTk5NSAyLjA3OTA3IDEzLjQzMjYgMi4yNTY4OCAxMy42MTA0TDIuNTk1MDcgMTMuMjcyMUwyLjkzMzI1IDEyLjkzNEMyLjkwOTAyIDEyLjkwOTggMi44OTM3NSAxMi44NzgxIDIuODg5OTcgMTIuODQ0TDIuNDE0NjMgMTIuODk2OFpNNS4yMDY2NyAxMy40NjI3TDQuODY4NDkgMTMuMTI0NUM0Ljc2ODUgMTMuMjI0NSA0LjYyODQ3IDEzLjI3MzYgNC40ODc5MiAxMy4yNThMNC40MzUxMSAxMy43MzM0TDQuMzgyMyAxNC4yMDg3QzQuODExNjQgMTQuMjU2NCA1LjIzOTM5IDE0LjEwNjQgNS41NDQ4NiAxMy44MDA5TDUuMjA2NjcgMTMuNDYyN1pNMi41MzczIDEwLjc5MzNMMi4xOTkxMiAxMC40NTUyQzEuODkzNjYgMTAuNzYwNiAxLjc0MzYxIDExLjE4ODQgMS43OTEzMSAxMS42MTc3TDIuMjY2NjUgMTEuNTY0OUwyLjc0MTk4IDExLjUxMjFDMi43MjYzNyAxMS4zNzE1IDIuNzc1NDkgMTEuMjMxNSAyLjg3NTQ4IDExLjEzMTVMMi41MzczIDEwLjc5MzNaTTUuMDY5NDIgNy43NjQ4TDUuNTMyNjUgNy42NDU4NEM1LjE5ODM4IDYuMzQ0MTMgNS41NDExOCA0LjkwNjY0IDYuNTU4OCAzLjg4OTAyTDYuMjIwNjIgMy41NTA4NUw1Ljg4MjQzIDMuMjEyNjZDNC42MTU5NiA0LjQ3OTE0IDQuMTkxMjkgNi4yNjgwNiA0LjYwNjE5IDcuODgzNzZMNS4wNjk0MiA3Ljc2NDhaTTEyLjQ0OTIgOS43Nzk0MUwxMi4xMTEgOS40NDExOEMxMS4wOTM0IDEwLjQ1ODkgOS42NTU4NiAxMC44MDE2IDguMzU0MTYgMTAuNDY3M0w4LjIzNTIgMTAuOTMwNkw4LjExNjI0IDExLjM5MzhDOS43MzE5NyAxMS44MDg3IDExLjUyMDggMTEuMzg0MSAxMi43ODczIDEwLjExNzZMMTIuNDQ5MiA5Ljc3OTQxWk03LjU3Mzk4IDExLjA5NTRMNy45MTIxNCAxMS40MzM2QzcuOTQ3NzYgMTEuMzk4IDguMDIwNjYgMTEuMzY5MyA4LjExNjI0IDExLjM5MzhMOC4yMzUyIDEwLjkzMDZMOC4zNTQxNiAxMC40NjczQzcuOTc5MjcgMTAuMzcxMSA3LjU0MzcyIDEwLjQ0OTMgNy4yMzU4MyAxMC43NTcyTDcuNTczOTggMTEuMDk1NFpNNC45MDQ0MyA4LjQyNjIzTDUuMjQyNjEgOC43NjQzOEM1LjU1MDM5IDguNDU2NjMgNS42Mjg5OSA4LjAyMDk0IDUuNTMyNjUgNy42NDU4NEw1LjA2OTQyIDcuNzY0OEw0LjYwNjE5IDcuODgzNzZDNC42MzA2OCA3Ljk3OTEzIDQuNjAxOTcgOC4wNTIzMSA0LjU2NjI1IDguMDg4TDQuOTA0NDMgOC40MjYyM1pNNS45OTc2NiAxMi42NzE3TDYuMzMzOTcgMTIuMzMxN0w1LjIxODY0IDExLjIyODVMNC44ODIzMiAxMS41Njg2TDQuNTQ2IDExLjkwODZMNS42NjEzNCAxMy4wMTE4TDUuOTk3NjYgMTIuNjcxN1oiIGZpbGw9IiM2MTY2NkIiLz4KPC9nPgo8L3N2Zz4K',
      panel: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gcGFuZWwiPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMTMuNSAxLjVIMi41QzEuOTQ3NzIgMS41IDEuNSAxLjk0NzcyIDEuNSAyLjVWMTMuNUMxLjUgMTQuMDUyMyAxLjk0NzcyIDE0LjUgMi41IDE0LjVIMTMuNUMxNC4wNTIzIDE0LjUgMTQuNSAxNC4wNTIzIDE0LjUgMTMuNVYyLjVDMTQuNSAxLjk0NzcyIDE0LjA1MjMgMS41IDEzLjUgMS41WiIgc3Ryb2tlPSIjNjE2NjZCIi8+CjxwYXRoIGlkPSJWZWN0b3JfMiIgZD0iTTUuNSAxLjVWMTQuNSIgc3Ryb2tlPSIjNjE2NjZCIi8+CjwvZz4KPC9zdmc+Cg==',
      play: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjIyIiBoZWlnaHQ9IjIyIiB2aWV3Qm94PSIwIDAgMjIgMjIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gcGxheSI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik0xNy4wMTIxIDkuNDgyNjRDMTguMDg0NyAxMC4yMDk5IDE4LjA4NDcgMTEuNzkwMSAxNy4wMTIxIDEyLjUxNzRMOC41OTM0IDE4LjIyNTlDNy4zNzYwNyAxOS4wNTE0IDUuNzMxMTcgMTguMTc5MyA1LjczMTE3IDE2LjcwODRWNS4yOTE1MUM1LjczMTE3IDMuODIwNzEgNy4zNzYwNyAyLjk0ODY4IDguNTkzNCAzLjc3NDEyTDE3LjAxMjEgOS40ODI2NFoiIGZpbGw9IndoaXRlIi8+CjwvZz4KPC9zdmc+Cg==',
      refresh: 'data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uIC8gcmVmcmVzaCI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik0yLjY2NjY3IDhDMi42NjY2NyAxMC45NDU1IDUuMDU0NDggMTMuMzMzMyA4IDEzLjMzMzNDMTAuOTQ1NSAxMy4zMzMzIDEzLjMzMzMgMTAuOTQ1NSAxMy4zMzMzIDhDMTMuMzMzMyA1LjA1NDQ4IDEwLjk0NTUgMi42NjY2NyA4IDIuNjY2NjdDNi41MjcyNCAyLjY2NjY3IDUuMTkzOTEgMy4yNjM2MiA0LjIyODc3IDQuMjI4NzdMMy41NTU1NSA1LjAzNzA0TTMuNTU1NTUgMi42NjY2N1Y1LjAzNzA0SDUuOTI1OTMiIHN0cm9rZS13aWR0aD0iMS4wNjY2NyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiM2MTY2NkIiLz4KPC9nPgo8L3N2Zz4K',
    }
    const CLIENT_CSS = `
.pv-root dialog.pv-pref-dialog {
  --bg:light-dark(#edf0f4,#151517);--paper:light-dark(#fff,#222223);--ink:light-dark(#111419,#f3f4f6);--sub:light-dark(#57616f,#c5c9d1);--muted:light-dark(#626c7c,#abaeba);--line:light-dark(#dde2ea,#3e3f43);--soft:light-dark(#f2f4f7,#2d2d30);--choice:light-dark(#fff,#414247);--brand:light-dark(#2e59d7,#99bbff);--primary:light-dark(#315edb,#94b6ff);--on:light-dark(#fff,#102346);--gold:light-dark(#a86304,#ffd07a);--coin:light-dark(#efad3b,#fac05a);
  --shade:0 16px 54px #10182826;font:14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:var(--ink);font-variant-numeric:tabular-nums;text-align:left;box-sizing:border-box;white-space:normal;margin:auto}
.pv-root dialog.pv-pref-dialog *{box-sizing:border-box}
.pv-root dialog.pv-pref-dialog button,.pv-root dialog.pv-pref-dialog input{font:inherit;color:inherit}
.pv-root dialog.pv-pref-dialog button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;border:1px solid transparent;border-radius:8px;padding:0 15px;background:none;cursor:pointer;white-space:nowrap;font-weight:500;transition:background .14s,transform .12s,filter .14s}
.pv-root dialog.pv-pref-dialog button:enabled:active{transform:translateY(1px)}
.pv-root dialog.pv-pref-dialog button:hover{background:var(--soft)}
.pv-root dialog.pv-pref-dialog button:focus-visible,.pv-root dialog.pv-pref-dialog input:focus-visible+span{outline:2px solid var(--brand);outline-offset:2px}
.pv-root dialog.pv-pref-dialog button:disabled{color:var(--muted);opacity:.58;cursor:default;background:none}
.pv-root dialog.pv-pref-dialog svg{flex:none;display:block}
.pv-root dialog.pv-pref-dialog h1,.pv-root dialog.pv-pref-dialog h2,.pv-root dialog.pv-pref-dialog p{margin:0}
.pv-root dialog.pv-pref-dialog [hidden]{display:none!important}
.pv-root dialog.pv-pref-dialog{background:none;padding:0;border:none;width:min(520px,100vw - 32px);max-width:none;max-height:calc(100dvh - 24px);overflow:visible;font:inherit}
.pv-root dialog.pv-pref-dialog::backdrop{background:rgb(9 9 16 / 40%)}
.pv-root dialog.pv-pref-dialog article{width:100%;background:var(--paper);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shade);display:flex;flex-direction:column;max-height:calc(100dvh - 24px);--pad:24px;overflow:hidden}
.pv-root dialog.pv-pref-dialog header,.pv-root dialog.pv-pref-dialog footer,.pv-root dialog.pv-pref-dialog .line,.pv-root dialog.pv-pref-dialog .options,.pv-root dialog.pv-pref-dialog .tip,.pv-root dialog.pv-pref-dialog .label,.pv-root dialog.pv-pref-dialog .sum{display:flex;align-items:center}
.pv-root dialog.pv-pref-dialog header{gap:10px;padding:19px var(--pad) 14px}
.pv-root dialog.pv-pref-dialog header>svg{color:var(--brand)}
.pv-root dialog.pv-pref-dialog h1{font-size:18px;line-height:26px;font-weight:600;letter-spacing:-.25px}
.pv-root dialog.pv-pref-dialog header span{margin-left:auto;color:var(--muted);font-size:12px}
.pv-root dialog.pv-pref-dialog .pref-close{width:32px;min-height:32px;margin-right:-7px;color:var(--sub);padding:0}
.pv-root dialog.pv-pref-dialog main{padding:2px var(--pad) 18px;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.pv-root dialog.pv-pref-dialog h2{font-size:16px;line-height:23px;font-weight:600}
.pv-root dialog.pv-pref-dialog .intro{color:var(--sub);margin-bottom:18px;font-size:13px}
.pv-root dialog.pv-pref-dialog .pref-choices{display:grid;gap:14px}
.pv-root dialog.pv-pref-dialog .line{gap:16px;display:grid;grid-template-columns:78px 1fr}
.pv-root dialog.pv-pref-dialog .label{font-weight:500;gap:8px;white-space:nowrap}
.pv-root dialog.pv-pref-dialog .options{border:0;margin:0;min-width:0;padding:3px;gap:2px;background:var(--soft);border-radius:10px}
.pv-root dialog.pv-pref-dialog label{position:relative;flex:1;min-width:0;cursor:pointer}
.pv-root dialog.pv-pref-dialog input[type=radio]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;margin:0}
.pv-root dialog.pv-pref-dialog label span{min-height:36px;display:flex;align-items:center;justify-content:center;gap:5px;font-size:13px;line-height:18px;border-radius:7px;color:var(--sub);transition:background .15s,color .15s;white-space:nowrap}
.pv-root dialog.pv-pref-dialog label:hover span{color:var(--ink);background:color-mix(in srgb,var(--choice) 52%,transparent)}
.pv-root dialog.pv-pref-dialog input:checked+span{font-weight:600;color:var(--ink);background:var(--choice);box-shadow:0 1px 4px #1018281c,0 0 0 1px #10182805}
.pv-root dialog.pv-pref-dialog input:checked+span svg{color:var(--brand)}
.pv-root dialog.pv-pref-dialog .summary{margin-top:20px;padding:14px 16px;background:var(--soft);border-radius:12px}
.pv-root dialog.pv-pref-dialog .sum{gap:6px;justify-content:space-between;flex-wrap:wrap}
.pv-root dialog.pv-pref-dialog .sum>span{font-size:13px;color:var(--sub)}
.pv-root dialog.pv-pref-dialog .sum b{font-weight:600;letter-spacing:.1px;font-size:14px}
.pv-root dialog.pv-pref-dialog .sum b i{font-weight:400;color:var(--muted);margin:0 7px;font-style:normal}
.pv-root dialog.pv-pref-dialog .tip{gap:7px;font-size:12px;line-height:19px;color:var(--sub);margin-top:13px;align-items:flex-start}
.pv-root dialog.pv-pref-dialog .tip svg{margin-top:2px}
.pv-root dialog.pv-pref-dialog footer{margin:0 var(--pad);gap:10px;padding:17px 0 20px;border-top:1px solid var(--line)}
.pv-root dialog.pv-pref-dialog .pref-reset{margin-right:auto;padding:0 4px;color:var(--sub);font-size:13px}
.pv-root dialog.pv-pref-dialog .pref-cancel{border-color:var(--line);color:var(--sub);min-width:80px}
.pv-root dialog.pv-pref-dialog .primary{background:var(--primary);color:var(--on);font-weight:600}
.pv-root dialog.pv-pref-dialog .primary:hover{background:var(--primary);filter:brightness(1.06)}
@media(max-width:500px){
.pv-root dialog.pv-pref-dialog article{--pad:16px}
.pv-root dialog.pv-pref-dialog header{padding-block:13px 10px;gap:7px}
.pv-root dialog.pv-pref-dialog .line{display:block}
.pv-root dialog.pv-pref-dialog .options{margin-top:6px}
.pv-root dialog.pv-pref-dialog .pref-choices{gap:12px}
.pv-root dialog.pv-pref-dialog h2{font-size:15px}
.pv-root dialog.pv-pref-dialog .summary{padding:12px;margin-top:16px}
.pv-root dialog.pv-pref-dialog .sum b{font-size:13px}
.pv-root dialog.pv-pref-dialog .sum b i{margin-inline:4px}
.pv-root dialog.pv-pref-dialog footer{gap:6px;padding-block:12px}
.pv-root dialog.pv-pref-dialog footer button{padding:0 10px;font-size:13px}
.pv-root dialog.pv-pref-dialog .pref-cancel{min-width:54px}
.pv-root dialog.pv-pref-dialog label span{font-size:12px;gap:3px}
.pv-root dialog.pv-pref-dialog main{padding-bottom:14px}
.pv-root dialog.pv-pref-dialog .tip{margin-top:10px}
}
@media(max-width:365px){
.pv-root dialog.pv-pref-dialog .options label:first-child span svg,.pv-root dialog.pv-pref-dialog .pref-reset svg{display:none}
.pv-root dialog.pv-pref-dialog .pref-reset{padding:0;font-size:12px}
.pv-root dialog.pv-pref-dialog .summary{padding:10px}
.pv-root dialog.pv-pref-dialog header span{font-size:11px}
.pv-root dialog.pv-pref-dialog .tip{line-height:18px}
.pv-root dialog.pv-pref-dialog .summary{margin-top:14px}
.pv-root dialog.pv-pref-dialog .pref-choices{gap:10px}
}
@media(max-height:520px){
.pv-root dialog.pv-pref-dialog header{padding-block:6px}
.pv-root dialog.pv-pref-dialog footer{padding-block:8px}
}
.pv-pref-dialog [role=alert] {color:var(--pv-danger)}
.pv-pref-dialog svg {flex:none}

@font-face {
  font-family: "PixVerse UI";
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url(data:font/woff2;base64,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) format("woff2");
}
.pv-root {
  --pv-logo-light: url(data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAyNSIgaGVpZ2h0PSIxMDI0IiB2aWV3Qm94PSIwIDAgMTAyNSAxMDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNNDg4LjEzMyA5ODYuNjk4TDI0NS4wMTkgODcyLjI5MVYyNDYuMjM0QzI0NS4wMTkgMjE2LjUwOCAyNTguMDI0IDE4My41MTUgMjc5LjA0MyAxNjIuNDk2TDMzNS4yNTggMTA2LjI4MUw1ODEuMDA5IDkwNS45NjZDNTk4LjI5MiA5NjEuODA0IDU0MS4wMjEgMTAxMS41OSA0ODguMTMzIDk4Ni42OThaIiBmaWxsPSJ1cmwoI3BhaW50MF9saW5lYXJfOTZfMjgyNikiLz4KPHBhdGggZD0iTTgyNy4wMTYgMzYyLjE4M0w1NDkuNzI5IDU3LjE2NzJDNTA2LjY4MyA5LjgxNTkyIDQzMi43OTQgOC4wNTc1OCAzODcuNTQ0IDUzLjMwNzdMMjc5LjA0NCAxNjIuNDk3QzI1OC4zMzQgMTg2LjE2NiAyNDYuNDk5IDIxMS4wNTIgMjQ2LjQ5OSAyNDAuNzc3Vjg2Ni44MzRMODAxLjc0OSA1MzMuNjg1Qzg2Mi4zOTcgNDk3LjI5NSA4NzQuNTkzIDQxNC41MTcgODI3LjAxNiAzNjIuMTgzWiIgZmlsbD0idXJsKCNwYWludDFfbGluZWFyXzk2XzI4MjYpIi8+CjxkZWZzPgo8bGluZWFyR3JhZGllbnQgaWQ9InBhaW50MF9saW5lYXJfOTZfMjgyNiIgeDE9Ii0xOTYuNTMzIiB5MT0iMjQ0LjY0MSIgeDI9IjU3Ni44MjEiIHkyPSI5ODQuMzcxIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+CjxzdG9wIHN0b3AtY29sb3I9IiNGRTlFNTgiLz4KPHN0b3Agb2Zmc2V0PSIwLjM5NjA5OSIgc3RvcC1jb2xvcj0iI0U0NzBFQyIvPgo8c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM0NDJGQkEiLz4KPC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDFfbGluZWFyXzk2XzI4MjYiIHgxPSI2ODguMDU1IiB5MT0iMjM5LjE4NCIgeDI9Ii04NS4yOTk0IiB5Mj0iOTc4LjkxNSIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgo8c3RvcCBzdG9wLWNvbG9yPSIjRkZBMDUyIi8+CjxzdG9wIG9mZnNldD0iMC4zOTYwOTkiIHN0b3AtY29sb3I9IiNFMzZDRkEiIHN0b3Atb3BhY2l0eT0iMC44Ii8+CjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzQ0MkZCQSIgc3RvcC1vcGFjaXR5PSIwLjciLz4KPC9saW5lYXJHcmFkaWVudD4KPC9kZWZzPgo8L3N2Zz4K);
  --pv-logo-dark: url(data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAyNCIgaGVpZ2h0PSIxMDI0IiB2aWV3Qm94PSIwIDAgMTAyNCAxMDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8ZyBjbGlwLXBhdGg9InVybCgjY2xpcDBfMTA2M18yNDQxKSI+CjxyZWN0IHdpZHRoPSIxMDI0IiBoZWlnaHQ9IjEwMjQiIGZpbGw9IiMwQjAyMTUiLz4KPGcgb3BhY2l0eT0iMC4yIiBmaWx0ZXI9InVybCgjZmlsdGVyMF9mXzEwNjNfMjQ0MSkiPgo8ZWxsaXBzZSBjeD0iNTEyLjAwMSIgY3k9Ijk3MC4wOTIiIHJ4PSI3NzkuNDAxIiByeT0iNjQwLjUwOSIgZmlsbD0idXJsKCNwYWludDBfcmFkaWFsXzEwNjNfMjQ0MSkiLz4KPC9nPgo8ZyBvcGFjaXR5PSIwLjMiIGZpbHRlcj0idXJsKCNmaWx0ZXIxX2ZfMTA2M18yNDQxKSI+CjxlbGxpcHNlIGN4PSI1MTIuMDAzIiBjeT0iOTUzLjM0NCIgcng9IjYxOC45NyIgcnk9IjMyMi45NTIiIGZpbGw9IiM0MjBDODAiLz4KPC9nPgo8ZyBvcGFjaXR5PSIwLjciIGZpbHRlcj0idXJsKCNmaWx0ZXIyX2ZfMTA2M18yNDQxKSI+CjxlbGxpcHNlIGN4PSI1MTEuOTk4IiBjeT0iMTE5Ni4yMyIgcng9IjM3NC42NjQiIHJ5PSIyODIuNDY5IiBmaWxsPSIjNTExQzlDIiBmaWxsLW9wYWNpdHk9IjAuNyIvPgo8L2c+CjxwYXRoIGQ9Ik00OTMuNzM0IDg4Mi4zODRMMzA2LjA2NyA3OTQuMDdWMzEwLjc5OEMzMDYuMDY3IDI4Ny44NTIgMzE2LjEwNiAyNjIuMzg0IDMzMi4zMzEgMjQ2LjE1OUwzNzUuNzI1IDIwMi43NjVMNTY1LjQyNyA4MjAuMDY1QzU3OC43NjkgODYzLjE2OCA1MzQuNTYgOTAxLjU5NiA0OTMuNzM0IDg4Mi4zODRaIiBmaWxsPSJ1cmwoI3BhaW50MV9saW5lYXJfMTA2M18yNDQxKSIvPgo8cGF0aCBkPSJNNzU1LjMyNSA0MDAuMzA0TDU0MS4yNzggMTY0Ljg1M0M1MDguMDQ5IDEyOC4zMDEgNDUxLjAxMyAxMjYuOTQ0IDQxNi4wODMgMTYxLjg3NEwzMzIuMzI5IDI0Ni4xNkMzMTYuMzQxIDI2NC40MzIgMzA3LjIwNiAyODMuNjQxIDMwNy4yMDYgMzA2LjU4N1Y3ODkuODU5TDczNS44MiA1MzIuNjkxQzc4Mi42MzYgNTA0LjYwMSA3OTIuMDUgNDQwLjcwMyA3NTUuMzI1IDQwMC4zMDRaIiBmaWxsPSJ1cmwoI3BhaW50Ml9saW5lYXJfMTA2M18yNDQxKSIvPgo8L2c+CjxkZWZzPgo8ZmlsdGVyIGlkPSJmaWx0ZXIwX2ZfMTA2M18yNDQxIiB4PSItNzc5LjQiIHk9Ii0xODIuNDE3IiB3aWR0aD0iMjU4Mi44IiBoZWlnaHQ9IjIzMDUuMDIiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIj4KPGZlRmxvb2QgZmxvb2Qtb3BhY2l0eT0iMCIgcmVzdWx0PSJCYWNrZ3JvdW5kSW1hZ2VGaXgiLz4KPGZlQmxlbmQgbW9kZT0ibm9ybWFsIiBpbj0iU291cmNlR3JhcGhpYyIgaW4yPSJCYWNrZ3JvdW5kSW1hZ2VGaXgiIHJlc3VsdD0ic2hhcGUiLz4KPGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iMjU2IiByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfMTA2M18yNDQxIi8+CjwvZmlsdGVyPgo8ZmlsdGVyIGlkPSJmaWx0ZXIxX2ZfMTA2M18yNDQxIiB4PSItNTMzLjYzMyIgeT0iMjAzLjcyNSIgd2lkdGg9IjIwOTEuMjciIGhlaWdodD0iMTQ5OS4yNCIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiPgo8ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCIvPgo8ZmVCbGVuZCBtb2RlPSJub3JtYWwiIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSIvPgo8ZmVHYXVzc2lhbkJsdXIgc3RkRGV2aWF0aW9uPSIyMTMuMzMzIiByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfMTA2M18yNDQxIi8+CjwvZmlsdGVyPgo8ZmlsdGVyIGlkPSJmaWx0ZXIyX2ZfMTA2M18yNDQxIiB4PSItODIuNjY2IiB5PSI2OTMuNzYzIiB3aWR0aD0iMTE4OS4zMyIgaGVpZ2h0PSIxMDA0Ljk0IiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiI+CjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ii8+CjxmZUJsZW5kIG1vZGU9Im5vcm1hbCIgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIi8+CjxmZUdhdXNzaWFuQmx1ciBzdGREZXZpYXRpb249IjExMCIgcmVzdWx0PSJlZmZlY3QxX2ZvcmVncm91bmRCbHVyXzEwNjNfMjQ0MSIvPgo8L2ZpbHRlcj4KPHJhZGlhbEdyYWRpZW50IGlkPSJwYWludDBfcmFkaWFsXzEwNjNfMjQ0MSIgY3g9IjAiIGN5PSIwIiByPSIxIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgZ3JhZGllbnRUcmFuc2Zvcm09InRyYW5zbGF0ZSg1MTIuMDAxIDk3MC4wOTIpIHJvdGF0ZSg5MCkgc2NhbGUoNjQwLjUwOSA3NzkuNDAxKSI+CjxzdG9wIHN0b3AtY29sb3I9IiM0NDE3QTUiLz4KPHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMzIwRDVBIi8+CjwvcmFkaWFsR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0icGFpbnQxX2xpbmVhcl8xMDYzXzI0NDEiIHgxPSItMzQuNzgwMyIgeTE9IjMwOS41NjgiIHgyPSI1NjIuMTk1IiB5Mj0iODgwLjU4OCIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgo8c3RvcCBzdG9wLWNvbG9yPSIjRkU5RTU4Ii8+CjxzdG9wIG9mZnNldD0iMC4zOTYwOTkiIHN0b3AtY29sb3I9IiNFNDcwRUMiLz4KPHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjNDQyRkJBIi8+CjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0icGFpbnQyX2xpbmVhcl8xMDYzXzI0NDEiIHgxPSI2NDguMDU2IiB5MT0iMzA1LjM1OCIgeDI9IjUxLjA4MDgiIHkyPSI4NzYuMzc4IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+CjxzdG9wIHN0b3AtY29sb3I9IiNGRkEwNTIiLz4KPHN0b3Agb2Zmc2V0PSIwLjM5NjA5OSIgc3RvcC1jb2xvcj0iI0UzNkNGQSIgc3RvcC1vcGFjaXR5PSIwLjgiLz4KPHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjNDQyRkJBIiBzdG9wLW9wYWNpdHk9IjAuNyIvPgo8L2xpbmVhckdyYWRpZW50Pgo8Y2xpcFBhdGggaWQ9ImNsaXAwXzEwNjNfMjQ0MSI+CjxyZWN0IHdpZHRoPSIxMDI0IiBoZWlnaHQ9IjEwMjQiIGZpbGw9IndoaXRlIi8+CjwvY2xpcFBhdGg+CjwvZGVmcz4KPC9zdmc+Cg==);
}
.pv-root {
  color-scheme: light;
  --pv-text: light-dark(#0f1115, #f2f3f5);
  --pv-muted: light-dark(#555d66, #c4c8cf);
  --pv-subtle: light-dark(#676f79, #a9aeb7);
  --pv-base: light-dark(#f6f7f8, #161617);
  --pv-surface: light-dark(#fff, #222223);
  --pv-head: light-dark(#fff, #171718);
  --pv-soft: light-dark(#f3f4f6, #2c2c2e);
  --pv-hover: light-dark(#e8ebef, #363638);
  --pv-line: light-dark(#dce1e9, #3d3d40);
  --pv-divider: light-dark(#e5e8ee, #28282a);
  --pv-brand: light-dark(#2859c7, #82b0ff);
  --pv-focus: light-dark(#4176e6, #7eabff);
  --pv-success: light-dark(#137342, #59d48a);
  --pv-warning: light-dark(#81500e, #f5be74);
  --pv-danger: light-dark(#ad3030, #ff8c88);
  --pv-success-bg: light-dark(#e6f3eb, #213c2c);
  --pv-warning-bg: light-dark(#fbf2e1, #3c3022);
  --pv-danger-bg: light-dark(#faeaea, #3d292b);
  --pv-info-bg: light-dark(#eaf0fd, #263342);
  --pv-logo-image: var(--pv-logo-light);
  color: var(--pv-text);
  font-family: "PixVerse UI", "Plus Jakarta Sans", "Noto Sans SC", system-ui, sans-serif;
  font-size: 14px;
  line-height: 19px;
  box-sizing: border-box;
  min-width: 0;
}
:is([data-theme="light"], .theme-light, :root.light) .pv-root { color-scheme: light; }
:is(body[data-ds-dark-theme], [data-theme="dark"], .theme-dark, :root.dark) .pv-root { color-scheme: dark; --pv-logo-image: var(--pv-logo-dark); }
.pv-root *, .pv-root *::before, .pv-root *::after { box-sizing: border-box; }
.pv-root :where(button, input, select) { font: inherit; }
.pv-root :where(button, a, [role="button"]) { -webkit-tap-highlight-color: transparent; }
.pv-root :where(button, a, input, select, [tabindex]):focus-visible {
  outline: 1px solid var(--pv-focus);
  outline-offset: 2px;
}
.pv-root [hidden] { display: none !important; }
.pv-logo { flex: none; display: inline-block; background: var(--pv-logo-image) center / contain no-repeat; }
.pv-icon { display: inline-block; flex: none; background: currentColor; mask: center / contain no-repeat; }
.pv-root svg { flex: none; }
.pv-button, .pv-choice {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--pv-line);
  border-radius: 8px;
  padding: 0 11px;
  min-height: 32px;
  font: 500 12px/17px "PixVerse UI", "Plus Jakarta Sans", "Noto Sans SC", system-ui, sans-serif;
  text-align: center;
  text-decoration: none;
  color: var(--pv-text);
  background: var(--pv-surface);
  cursor: pointer;
  flex: none;
}
.pv-button:hover, .pv-choice:hover { background: var(--pv-hover); color: var(--pv-text); }
.pv-button:disabled, .pv-choice:disabled { cursor: default; opacity: .52; }
.pv-button:disabled:hover, .pv-choice:disabled:hover { background: var(--pv-surface); }
.pv-button--md { min-height: 40px; padding-inline: 15px; font-size: 14px; line-height: 19px; }
.pv-button--primary { background: var(--pv-text); color: var(--pv-head); border-color: transparent; }
.pv-button--primary:hover, .pv-button--primary:disabled:hover { background: var(--pv-muted); color: var(--pv-head); }
.pv-button--ghost, .pv-button--link, .pv-choice { background: transparent; border-color: transparent; color: var(--pv-muted); }
.pv-button--ghost:disabled:hover, .pv-button--link:disabled:hover { background: transparent; }
.pv-button--link { color: var(--pv-brand); }
.pv-button--danger { color: var(--pv-danger); }
.pv-button--icon { width: 32px; padding-inline: 0; }
.pv-actions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; min-width: 0; }
.pv-switch {
  display: flex; align-items: center; flex-wrap: nowrap; gap: 6px;
  min-inline-size: 0; max-inline-size: 100%;
  overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; scrollbar-width: none;
}
.pv-switch > .pv-choice { flex: none; white-space: nowrap; }
.pv-switch--filter .pv-choice { min-height: 30px; min-inline-size: 38px; padding-inline: 5px; }
.pv-switch--filter .pv-choice:focus-visible { outline-offset: -2px; }
.pv-switch--tab { gap: 4px; }
.pv-switch--tab .pv-choice {
  position: relative; min-width: 52px; padding-inline: 8px; min-height: 40px;
  border: 0; border-radius: 0; font-size: 14px; line-height: 19px;
}
.pv-choice:is([aria-pressed="true"], [aria-selected="true"]) { color: var(--pv-text); font-weight: 600; }
.pv-choice[aria-pressed="true"] { background: var(--pv-hover); }
.pv-choice[aria-selected="true"]::after {
  content: ""; position: absolute; height: 2px; inset: auto 8px 0;
  border-radius: 2px 2px 0 0; background: var(--pv-focus);
}
.pv-switch--tab .pv-choice:focus-visible { outline-offset: -3px; }
.pv-badge {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  border-radius: 9999px; padding: 3px 8px; min-width: 0;
  font-size: 12px; line-height: 17px; font-weight: 500;
  color: var(--pv-tone, var(--pv-muted)); background: var(--pv-tone-bg, var(--pv-soft));
}
.pv-tone--info { --pv-tone: var(--pv-brand); --pv-tone-bg: var(--pv-info-bg); }
.pv-tone--success { --pv-tone: var(--pv-success); --pv-tone-bg: var(--pv-success-bg); }
.pv-tone--warning { --pv-tone: var(--pv-warning); --pv-tone-bg: var(--pv-warning-bg); }
.pv-tone--danger { --pv-tone: var(--pv-danger); --pv-tone-bg: var(--pv-danger-bg); }
.pv-card { border: 1px solid var(--pv-line); border-radius: 16px; background: var(--pv-surface); padding: 12px; min-width: 0; }
.pv-feedback {
  display: grid; gap: 6px; padding: 12px; border-radius: 12px;
  background: var(--pv-tone-bg, var(--pv-surface)); color: var(--pv-tone, var(--pv-muted));
  font-size: 12px; line-height: 17px; overflow-wrap: anywhere;
}
.pv-feedback strong { font-weight: 600; color: var(--pv-text); }
.pv-feedback:not([class*="pv-tone--info"]):not([class*="pv-tone--success"]):not([class*="pv-tone--warning"]):not([class*="pv-tone--danger"]) { border: 1px solid var(--pv-line); }
.pv-field { display: grid; gap: 6px; min-width: 0; }
.pv-field > label { font-size: 12px; line-height: 17px; font-weight: 500; }
.pv-muted { color: var(--pv-muted); }
.pv-subtle { color: var(--pv-subtle); font-size: 12px; line-height: 17px; }
.pv-prompt { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12px; line-height: 17px; }
.pv-prompt--clamped { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
.pv-prompt-block { display: grid; gap: 4px; min-width: 0; }
.pv-video {
  width: 100%; max-height: 320px; aspect-ratio: 16 / 9; min-height: 0; overflow: hidden;
  isolation: isolate; position: relative; display: grid; place-items: center; border-radius: 12px;
  background: #121212; color: white;
}
.pv-video > video { display: block; width: 100%; height: 100%; min-height: 0; object-fit: contain; }
.pv-video > .pv-video-play {
  position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
  padding: 0; min-height: 48px; width: 48px; border-radius: 50%;
  color: white; background: rgb(0 0 0 / .58);
}
.pv-video > .pv-video-play:hover { color: white; background: rgb(0 0 0 / .84); }
.pv-video-buffering { position: absolute; background: rgb(0 0 0 / .7); padding: 6px 10px; border-radius: 8px; pointer-events: none; }
.pv-video--unavailable { align-content: center; gap: 6px; background: var(--pv-soft); color: var(--pv-muted); text-align: center; padding: 12px; }
.pv-video--failed {
  align-content: safe center; overflow: auto; padding: 4px;
  text-align: center; overflow-wrap: anywhere;
}
.pv-video-error-poster {
  position: absolute; inset: 0; z-index: -1; width: 100%; height: 100%;
  object-fit: contain; opacity: .24; pointer-events: none;
}
.pv-video-error-body { display: grid; justify-items: center; gap: 4px; min-width: 0; }
.pv-video-error-message { display: grid; justify-items: center; gap: 4px; font-weight: 500; }
.pv-video--failed .pv-video-reload {
  color: white; min-height: 24px; max-width: 100%; padding-inline: 6px;
}
.pv-video--failed .pv-video-reload:hover {
  color: white; background: rgb(255 255 255 / .14);
}
.pv-panel {
  inline-size: 100%; block-size: 100%; min-height: 0; display: flex; flex-direction: column;
  background: var(--pv-base); container: pv-task-surface / inline-size;
}
.pv-panel__header { flex: none; background: var(--pv-head); border-bottom: 1px solid var(--pv-divider); }
.pv-axis { width: min(100%, 992px); padding-inline: 16px; margin-inline: auto; }
.pv-panel__identity {
  display: flex; align-items: center; flex-wrap: wrap;
  gap: 10px; padding: 9px 0 10px; min-height: 66px;
}
.pv-panel__identity > .pv-logo { align-self: flex-start; margin-top: 3px; border-radius: 7px; }
.pv-panel__name { min-width: 0; flex: 1; }
.pv-panel__name h2 { margin: 0; font-size: 20px; line-height: 30px; font-weight: 600; }
.pv-panel__subtitle { font-size: 11px; line-height: 16px; color: var(--pv-subtle); }
.pv-panel__credits {
  display: inline-flex; gap: 4px; align-items: center; justify-content: center; flex: none;
  padding-inline: 8px; min-width: 89px; min-height: 26px;
  font-size: 12px; line-height: 17px; border-radius: 8px;
  background: light-dark(#fff5df, #30261b);
  color: var(--pv-subtle);
}
.pv-panel__credits strong {
  color: light-dark(#80520d, #f2cb72);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.pv-panel__scroll { flex: 1 1 auto; min-height: 0; overflow: auto; }
.pv-allowance {
  container-type:inline-size;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;
  margin-bottom:12px;padding:15px;border:1px solid var(--pv-line);border-radius:16px;
  background:var(--pv-surface);color:var(--pv-text);font-size:13px;line-height:20px;
  font-variant-numeric:tabular-nums;overflow-wrap:anywhere;
}
.pv-allowance :is(p,small,.pv-budget-line,.pv-budget-note) {font-size:12px;line-height:18px;color:var(--pv-muted);margin:0}
.pv-allowance :is(.pv-budget-title,.pv-budget-line,.pv-budget-field,.actions,.pv-toggle-row,summary,.pv-budget-note,.pv-limit-row),.pv-allowance.strip {display:flex;align-items:center;gap:8px}
.pv-allowance :is(.pv-budget-line,.pv-toggle-row,summary,.pv-limit-row) {justify-content:space-between}
.pv-allowance .pv-budget-title strong {font-size:15px;line-height:22px;font-weight:600}
.pv-allowance .pv-budget-title small {margin-left:auto;color:var(--pv-subtle);flex:none}
.pv-allowance .pv-budget-title svg {color:var(--pv-brand)}
.pv-allowance.strip {margin:4px 12px;padding:4px 8px;justify-content:space-between;font-size:12px;flex-wrap:wrap;background:var(--pv-soft);border:0;border-radius:8px}
.pv-allowance button {background:none;color:var(--pv-muted);padding:6px 12px;font:inherit;cursor:pointer;border:0;border-radius:8px;min-height:32px}
.pv-allowance button:enabled:hover {background:var(--pv-hover);color:var(--pv-text)}
.pv-allowance.strip button {min-height:24px;padding:2px 4px;color:var(--pv-brand)}
.pv-allowance .actions {justify-content:flex-end;padding-top:12px;border-top:1px solid var(--pv-divider);flex-wrap:wrap}
.pv-allowance .actions button {font-weight:500}
.pv-allowance .actions button.main {min-width:96px;background:light-dark(#315edb,#92b6ff);color:light-dark(white,#112243)}
.pv-allowance.risk .actions button.main {background:light-dark(#b52a30,#ffaca7);color:light-dark(white,#3e0d0e)}
.pv-allowance .actions button.main:enabled:hover {filter:brightness(1.08)}
.pv-allowance button:disabled {opacity:.48;cursor:default}
.pv-budget-modes {display:flex;gap:2px;padding:3px;background:var(--pv-soft);border-radius:10px}
.pv-allowance .pv-budget-modes button {flex:1;padding:5px 2px;font-size:12px;line-height:18px;min-height:28px;min-width:0;overflow-wrap:anywhere;border-radius:7px}
.pv-allowance .pv-budget-modes button[aria-pressed=true] {font-weight:600;color:var(--pv-text);background:light-dark(white,#46474c);box-shadow:0 1px 3px #1018281c}
.pv-allowance .pv-limit-row {flex-wrap:wrap}
.pv-allowance .pv-budget-field {padding:0 10px;min-height:40px;min-width:0;max-width:100%;flex:1 1 130px;border:1px solid var(--pv-line);border-radius:8px;color:var(--pv-muted);font-size:12px}
.pv-allowance .pv-budget-field input {width:0;min-width:0;flex:1;text-align:right;appearance:textfield;border:none;background:none;box-shadow:none;font-family:inherit;font-size:18px;font-weight:600;line-height:24px;padding:0;color:var(--pv-text);font-variant-numeric:tabular-nums}
.pv-allowance .pv-budget-field input::-webkit-inner-spin-button {appearance:none}
.pv-allowance .pv-budget-field:focus-within {border-color:var(--pv-focus);box-shadow:0 0 0 2px var(--pv-info-bg)}
.pv-allowance .pv-budget-field:has(:invalid) {border-color:var(--pv-danger)}
.pv-allowance .pv-toggle-row,.pv-allowance summary {cursor:pointer;min-height:28px}
.pv-allowance .pv-toggle-row input {appearance:none;flex:none;width:30px;height:18px;cursor:pointer;background:light-dark(#acb4c1,#62666d);border-radius:12px;border:0;margin:0;padding:2px}
.pv-allowance .pv-toggle-row input:before {content:'';display:block;width:14px;height:14px;border-radius:50%;background:white;box-shadow:0 1px 3px #10182824}
.pv-allowance .pv-toggle-row input:checked {background:#3564e9}
.pv-allowance .pv-toggle-row input:checked:before {transform:translateX(12px)}
.pv-allowance summary {list-style:none;color:var(--pv-muted);font-size:12px}
.pv-allowance summary::-webkit-details-marker {display:none}
.pv-allowance details[open] summary svg {transform:rotate(180deg)}
.pv-allowance details {margin-top:-4px}
.pv-allowance .pv-budget-note {align-items:flex-start;padding:10px 12px;background:var(--pv-soft);border-radius:8px}
.pv-allowance .pv-budget-note svg {margin-top:1px}
.pv-allowance .pv-budget-note.caution {color:var(--pv-warning);background:var(--pv-warning-bg)}
.pv-allowance [role=alert],.pv-allowance.risk .pv-budget-title :is(svg,strong) {color:var(--pv-danger)}
.pv-allowance.risk .pv-budget-note {background:var(--pv-danger-bg);color:var(--pv-danger)}
.pv-balance-row,.pv-budget-total {display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;color:var(--pv-muted);font-size:12px}
.pv-budget-total strong {font-size:26px;line-height:32px;letter-spacing:-.6px;color:var(--pv-text);font-weight:600}
.pv-allowance .pv-budget-summary {display:grid;gap:6px;padding-top:12px;border-top:1px solid var(--pv-divider)}
.pv-budget-line b {font-weight:500;color:var(--pv-text);text-align:end}
.pv-allowance .pv-meter {height:5px;background:var(--pv-hover);border-radius:6px;overflow:hidden;margin:3px 0}
.pv-allowance .pv-meter div {height:100%;background:var(--pv-brand);border-radius:inherit}
.pv-allowance .pv-budget-state {display:inline-flex;gap:5px;align-items:center;margin-left:auto;color:var(--pv-success);font-size:12px}
.pv-budget-state:before {content:'';width:6px;height:6px;background:currentColor;border-radius:50%}
.pv-allowance .pv-budget-state.paused {color:var(--pv-warning)}
.pv-allowance :is(button,input,summary):focus-visible {outline:2px solid var(--pv-focus);outline-offset:2px}
.pv-allowance .pv-budget-field input:focus-visible {outline:0}
@container (max-width:235px){
  .pv-allowance .actions button {padding-inline:8px}
  .pv-allowance .actions button.main {min-width:0}
  .pv-allowance .pv-budget-title {flex-wrap:wrap;gap:5px}
}
.pv-mode-guide .pv-guide-list {display:grid}
.pv-mode-guide .pv-guide-row {display:flex;width:100%;min-width:0;min-height:80px;align-items:center;gap:16px;justify-content:flex-start;text-align:left;padding:12px 0;white-space:normal;color:var(--fg);line-height:1.5}
.pv-mode-guide div.pv-guide-row+.pv-guide-row {border-top:1px solid var(--line)}
.pv-mode-guide button.pv-guide-row {padding:12px;border-radius:12px;border:1px solid var(--line);margin:4px 0}
.pv-mode-guide button.pv-guide-row:hover {background:var(--soft);border-color:color-mix(in srgb,var(--link) 52%,var(--line))}
.pv-mode-guide button.pv-guide-row>svg {color:var(--hint)}
.pv-mode-guide button.pv-guide-row:hover>svg {transform:translateX(2px);color:var(--link)}
.pv-guide-description {flex:1;display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}
.pv-guide-description b {font-size:14px;font-weight:600;line-height:20px}
.pv-guide-description small {font-size:11px;font-weight:500;margin-left:7px;color:var(--hint)}
.pv-guide-description span {font-size:12px;line-height:18px;color:var(--hint)}
.pv-mini-flow {display:flex;width:88px;height:52px;align-items:center;justify-content:center;color:var(--link);flex:none;gap:3px}
.pv-mini-frame {display:grid;place-items:center;overflow:hidden;border-radius:7px;width:100%;height:100%;background:var(--faint)}
.pv-mini-frame img,.pv-mini-frame svg.pv-scene {width:100%;height:100%;object-fit:cover}
.pv-mini-flow.flow-04 .pv-mini-frame {width:56px;height:39px;align-self:flex-start}
.pv-mini-flow.flow-04 .pv-mini-frame+span {align-self:flex-end;margin-left:-23px;box-shadow:0 0 0 2px var(--paper)}
.pv-mini-flow.flow-03 .pv-mini-frame {width:calc(50% - 2px)}
.pv-mini-flow.flow-01 {background:var(--faint);border-radius:8px}
.pv-mode-guide footer {margin-top:0}
.pv-mode-guide footer button[data-keep] {padding:6px 18px;min-height:32px;border:1px solid var(--line);background:transparent}
.pv-mode-guide footer button[data-keep]:hover {background:var(--soft)}
.pv-v18 .pv-fusion .pv-ref-heading {font-size:13px;font-weight:600;color:var(--fg);gap:8px;margin-bottom:8px}
.pv-fusion .pv-ref-heading small {font-size:12px;font-weight:400;color:var(--hint);font-variant-numeric:tabular-nums}
.pv-fusion .pv-ref-heading small:last-child {margin-left:auto}
.pv-v18 .pv-fusion .pv-ref-add {flex:none;color:var(--link);border-color:color-mix(in srgb,var(--link) 38%,var(--line));background:color-mix(in srgb,var(--link) 5%,transparent);font-size:12px}
.pv-v18 .pv-fusion .pv-ref-add:hover:enabled {background:var(--faint);border-color:var(--link)}
.pv-v18 .pv-fusion :is(.pv-ref-preview,.pv-ref-add) {border-radius:8px}
.pv-v18 .pv-fusion .pv-ref-preview:has(.pv-ref-audio) {background:var(--faint)}
.pv-v18 .pv-ref-audio {display:flex;align-items:center;gap:2px;color:var(--link)}
.pv-v18 .pv-ref-audio i {width:2px;border-radius:2px;background:currentColor}
.pv-v18 .pv-ref[data-drop] .pv-ref-preview {outline:2px solid var(--link);outline-offset:-2px}
.pv-v18 .pv-ref-preview:focus-visible {outline:2px solid var(--link)}
.pv-v18 .pv-mode-info {color:var(--hint);padding:4px}
.pv-v18 .pv-fusion .pv-ref-tip {display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:18px;min-height:22px}
.pv-v18 .pv-fusion .pv-ref-tip .pv-blue {padding-inline:4px;font-weight:500}
.pv-v18 .pv-fusion .pv-ref-line {height:28px;font-size:12px}
.pv-v18 .pv-fusion .pv-ref-line button:last-child {width:24px;height:24px;border-radius:6px}
.pv-v18 .pv-fusion .pv-ref-line button:last-child:is(:hover,[aria-expanded=true]) {background:var(--soft);color:var(--fg)}
.pv-v18 .pv-fusion .pv-ref-remove {width:20px;height:20px}
@container creation (min-width:480px){.pv-creation.pv-v18 .pv-fusion {--tw:88px;--th:68px}}
@container creation (max-width:479px){.pv-v18 .pv-fusion {--tw:68px;--th:58px}}
@container creation (max-width:300px){.pv-creation.pv-v18 .pv-fusion {--tw:62px;--th:54px}.pv-v18 .pv-fusion .pv-ref-add {font-size:11px}}
@media(max-width:420px){
 .pv-mode-guide .pv-mini-flow {width:68px;height:42px}
 .pv-mode-guide .pv-guide-row {gap:9px}
 .pv-mode-guide button.pv-guide-row {padding:10px 8px}
}
@media(hover:hover){
 .pv-v18 .pv-ref:not(:hover,:focus-within) .pv-ref-remove {opacity:0}
 .pv-v18 .pv-ref:hover .pv-ref-preview {cursor:grab}
}
@media(prefers-reduced-motion:no-preference){
 .pv-v18 .pv-ref-remove,.pv-mode-guide .pv-guide-row,.pv-mode-guide .pv-guide-row>svg,.pv-allowance button:not(.main),.pv-allowance .pv-toggle-row input,.pv-allowance .pv-toggle-row input:before {transition:opacity .14s,background .14s,transform .14s,border-color .14s}
 .pv-allowance button.main {transition:transform .14s,filter .14s}
 .pv-allowance button:enabled:active,.pv-mode-guide button:enabled:active {transform:translateY(1px)}
 .pv-mode-guide[open] {animation:pv-reveal-choice .16s ease-out}
}
@keyframes pv-reveal-choice {from{opacity:.3;transform:translateY(5px)}to{opacity:1;transform:none}}
.pv-panel__content { padding-block: 12px 16px; }
.pv-panel__slot-title { display: inline-flex; gap: 6px; align-items: center; font-size: 12px; }
.pv-panel__narrow {
  display: none; flex: 1; min-height: 0; overflow: auto; padding: 12px;
  place-content: safe center; justify-items: center; gap: 8px;
  color: var(--pv-muted); text-align: center; overflow-wrap: anywhere;
}
@container pv-task-surface (width < 240px) {
  .pv-panel__header, .pv-panel__scroll { display: none; }
  .pv-panel__narrow { display: grid; }
  /* An open top-layer dialog must survive a resize of its source pane. */
  .pv-panel__scroll:has(.pv-showcase-dialog[open]) {
    display: block; flex: none; height: 0; overflow: hidden; visibility: hidden;
  }
  .pv-showcase-dialog[open] { visibility: visible; }
}
@container pv-task-surface (width < 160px) {
  .pv-panel__narrow { padding: 8px; }
  .pv-panel__narrow-label {
    position: absolute; width: 1px; height: 1px; overflow: hidden;
    clip-path: inset(50%); white-space: nowrap;
  }
}
.pv-task-history-filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  margin-bottom: 12px;
}
.pv-task-status-filters .pv-choice { min-inline-size: 52px; padding-inline: 6px; }
.pv-task-status-filters .pv-choice:last-child { min-inline-size: 46px; }
.pv-task-search-row { display: flex; align-items: center; gap: 10px; min-inline-size: 0; }
.pv-task-search-field {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: 8px;
  block-size: 34px;
  min-inline-size: 0;
  padding-inline: 8px;
  border: 1px solid var(--pv-line);
  border-radius: 8px;
  background: var(--pv-surface);
  color: var(--pv-subtle);
  cursor: text;
}
.pv-task-search-field:focus-within { border-color: var(--pv-focus); }
.pv-task-search-field .pv-task-search-input {
  flex: 1;
  inline-size: 100%;
  min-inline-size: 0;
  border: 0;
  outline: none;
  padding: 0;
  background: transparent;
  color: var(--pv-text);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
}
.pv-task-search-input::placeholder { color: var(--pv-subtle); opacity: 1; }
.pv-task-history-refresh { min-inline-size: 94px; }
.pv-task-history-refresh[aria-disabled='true'] { cursor: default; opacity: .52; }
.pv-task-history-refresh[data-refresh-status='success'] {
  color: var(--pv-success);
  background: var(--pv-success-bg);
}
.pv-task-history-refresh-label { position: relative; white-space: nowrap; }
.pv-task-history-refresh-sizer { visibility: hidden; }
.pv-task-history-refresh-text {
  position: absolute;
  inset: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
@container pv-task-surface (width < 400px) {
  .pv-task-history-refresh { inline-size: 34px; min-inline-size: 34px; padding-inline: 0; }
  .pv-task-history-refresh-label { display: none; }
}
.pv-panel__content--tasks { padding-block-start: 0; }
.pv-task-history-pane .pv-task-history-filters {
  position: sticky;
  z-index: 2;
  top: 0;
  padding-block: 12px;
  margin-block-end: 0;
  background: var(--pv-base);
}
.pv-task-details {
  --pv-task-detail-tint: light-dark(#f6f7f9, #2c2c2e);
  min-width: 0;
}
.pv-task-detail-nav {
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  align-items: center;
  min-height: 48px;
  background: var(--pv-base);
}
.pv-task-detail-nav .pv-task-back { min-width: 104px; justify-content: flex-start; }
.pv-task-detail-body {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding-block: 4px 20px;
}
.pv-task-detail-body > header { margin-block-end: 9px; }
.pv-task-detail-result,
.pv-task-detail-prompt {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding: 5px 11px 11px;
  border: 1px solid var(--pv-line);
  border-radius: 16px;
  background: var(--pv-surface);
}
.pv-task-detail-result > .pv-example-output-stage {
  max-width: 568px;
  margin-inline: auto;
}
.pv-video-receipt {
  display: grid;
  gap: 10px;
  inline-size: 100%;
  max-inline-size: 680px;
  margin-block: 12px 0;
  padding: 12px 15px 16px;
  border: 1px solid var(--pv-line);
  border-radius: 16px;
  background: var(--pv-surface);
}
.pv-receipt-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-inline-size: 0;
}
.pv-receipt-heading h3 {
  flex: 1 1 5em;
  min-inline-size: 0;
  margin: 0;
  font-size: 16px;
  line-height: 23px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pv-video-receipt p { margin: 0; font-size: 12px; line-height: 17px; }
.pv-receipt-heading .pv-receipt-parameters {
  margin-inline-start: auto;
  text-align: end;
  overflow-wrap: anywhere;
}
.pv-video-receipt > .pv-example-output-stage { width: 100%; max-height: none; }
.pv-result-actions { container: pv-result-actions / inline-size; min-inline-size: 0; }
.pv-task-detail-result > .pv-result-actions { width: min(100%, 568px); margin-inline: auto; }
.pv-result-actions-row { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.pv-video-receipt .pv-receipt-id {
  margin-inline-end: auto;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: text;
}
.pv-result-actions-row .pv-button { min-height: 32px; white-space: nowrap; min-inline-size: 68px; }
.pv-result-actions-row .pv-result-action-copy { min-inline-size: 112px; }
.pv-result-action-copy[data-copy-state="copied"] { color: var(--pv-success); }
.pv-result-action-copy[data-copy-state="copyFailed"] { color: var(--pv-danger); }
.pv-result-actions-row .pv-result-action-open { min-inline-size: 120px; }
.pv-result-action-status { margin: 4px 0 0; text-align: end; font-size: 12px; }
@container pv-result-actions (width < 384px) {
  .pv-result-actions-row .pv-button { padding-inline: 6px; min-inline-size: 0; }
  .pv-result-actions-row .pv-result-action-copy { inline-size: 32px; padding-inline: 0; }
  .pv-result-action-copy .pv-result-action-name { display: none; }
}
@container pv-result-actions (width < 280px) {
  .pv-result-actions-row .pv-button { inline-size: 32px; min-inline-size: 32px; padding-inline: 0; }
  .pv-result-action-name { display: none; }
}
@container pv-result-actions (width < 506px) {
  .pv-video-receipt .pv-result-actions-row .pv-button {
    flex: none;
    inline-size: 32px;
    min-inline-size: 32px;
    padding-inline: 0;
  }
  .pv-video-receipt .pv-result-action-name { display: none; }
}
@container pv-result-actions (width < 180px) {
  .pv-result-actions-row { gap: 4px; }
}
.pv-task-detail-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.pv-task-detail-title h3 { margin: 0; font-size: 20px; line-height: 30px; font-weight: 600; overflow-wrap: anywhere; }
.pv-task-detail-title .pv-badge { flex: none; }
.pv-task-detail-meta {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  min-height: 32px; gap: 0 8px; margin-block-start: 6px;
}
.pv-task-detail-identifiers, .pv-task-detail-refresh {
  display: flex; align-items: center; flex-wrap: wrap; gap: 4px 7px;
  min-width: 0; min-height: 32px;
}
.pv-task-detail-refresh { margin-inline-start: auto; }
.pv-task-detail-id { min-width: 0; overflow-wrap: anywhere; color: var(--pv-text); }
.pv-task-detail-meta .pv-task-detail-copy { width: 28px; min-height: 28px; }
.pv-task-detail-offline { margin: 6px 0 0; }
.pv-task-detail-body h4 { margin: 0; font-size: 14px; line-height: 19px; font-weight: 500; }
.pv-task-details .pv-example-section-title { margin-bottom: 0; }
.pv-task-detail-result-actions { display: flex; align-items: center; gap: 8px; margin-inline-start: auto; }
.pv-task-detail-replay {
  min-height: 32px; min-width: 76px; padding-inline: 8px;
  border-color: transparent; border-radius: 8px; white-space: nowrap;
  color: var(--pv-text); background: var(--pv-task-detail-tint);
}
.pv-task-detail-replay:not(:disabled):hover { background: var(--pv-hover); }
.pv-task-detail-replay:disabled:hover { background: var(--pv-task-detail-tint); }
.pv-task-detail-replay--prompt { min-width: 96px; }
.pv-task-detail-inputs { display: grid; gap: 8px; min-width: 0; padding: 11px; border: 1px solid var(--pv-line); border-radius: 16px; background: var(--pv-surface); }
.pv-task-detail-inputs > p { margin: 0; font-size: 12px; line-height: 17px; color: var(--pv-muted); }
.pv-task-detail-input-image :is(video,audio) { width: 100%; height: 100%; object-fit: contain; }
.pv-parameter-card { display: grid; gap: 8px; padding: 11px; }
.pv-parameter-card > h4 { margin: 0; }
.pv-task-detail-unrecorded {
  margin: 0; padding: 6px 10px; border-radius: 8px;
  background: var(--pv-soft); color: var(--pv-muted); font-size: 12px; line-height: 17px;
}
.pv-task-detail-inputs--gallery {
  container: pv-task-input-gallery / inline-size;
}
.pv-task-detail-input-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
  gap: 4px;
}
.pv-task-detail-input-heading .pv-task-detail-input-view-all {
  flex: none;
  min-height: 28px;
  padding-inline: 6px;
  color: var(--pv-brand);
}
.pv-task-detail-input-list {
  --pv-task-input-columns: 1;
  --pv-task-input-gap: 8px;
  --pv-task-input-max-width: calc(196px * var(--pv-task-input-columns)
    + (var(--pv-task-input-columns) - 1) * var(--pv-task-input-gap));
  --pv-task-input-width: min(196px, calc((100cqi
    - (var(--pv-task-input-columns) - 1) * var(--pv-task-input-gap)) / var(--pv-task-input-columns)));
  --pv-task-input-row: calc(var(--pv-task-input-width) * 5 / 8 + 25px);
  display: grid;
  grid-template-columns: repeat(var(--pv-task-input-columns), minmax(0, 1fr));
  grid-auto-rows: var(--pv-task-input-row);
  align-content: start;
  gap: var(--pv-task-input-gap);
  max-inline-size: var(--pv-task-input-max-width);
  max-block-size: calc(2 * var(--pv-task-input-row) + var(--pv-task-input-gap));
  margin: 0;
  padding: 0;
  overflow: hidden auto;
  scrollbar-width: thin;
  list-style: none;
}
.pv-task-detail-input-list:focus-visible { outline-offset: -2px; }
@container pv-task-input-gallery (min-width: 248px) {
  .pv-task-detail-input-list { --pv-task-input-columns: 2; }
  .pv-task-detail-input-view-all--narrow { display: none; }
}
@container pv-task-input-gallery (min-width: 376px) {
  .pv-task-detail-input-list { --pv-task-input-columns: 3; }
}
@container pv-task-input-gallery (min-width: 504px) {
  .pv-task-detail-input-list { --pv-task-input-columns: 4; }
  .pv-task-detail-input-list[data-input-count="3"] { --pv-task-input-columns: 3; }
}
@container pv-task-input-gallery (min-width: 632px) {
  .pv-task-detail-input-list { --pv-task-input-columns: 5; }
}
.pv-task-detail-input-tile { min-width: 0; }
.pv-task-detail-input-link {
  display: grid;
  grid-template-rows: minmax(0, 1fr) 25px;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  border-radius: 8px;
  color: var(--pv-text);
  background: var(--pv-soft);
  text-decoration: none;
}

.pv-task-detail-input-link:focus-visible { outline-offset: -2px; }
.pv-task-detail-input-image { display: block; position: relative; min-height: 0; overflow: hidden; }
.pv-task-detail-input-image img { display: block; width: 100%; height: 100%; object-fit: contain; }
.pv-task-detail-input-placeholder {
  display: grid; place-content: center; height: 100%; padding: 6px;
  color: var(--pv-muted); font-size: 11px; line-height: 16px; text-align: center;
}
.pv-task-detail-input-label {
  min-width: 0;
  padding: 4px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  line-height: 17px;
}
.pv-task-detail-input-modal-grid { margin: 0; list-style: none; }
.pv-task-detail-input-modal-grid .pv-task-detail-input-image { aspect-ratio: 16 / 10; }
.pv-task-detail-parameters dl {
  display: flex; flex-wrap: wrap; gap: 6px 12px;
  margin: 0; padding: 5px 10px; border-radius: 8px; background: var(--pv-soft);
}
.pv-task-detail-parameters dl > div { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.pv-task-detail-parameters dt { color: var(--pv-muted); font-size: 10px; line-height: 14px; }
.pv-task-detail-parameters dd { margin: 2px 0 0; color: var(--pv-text); font-size: 11px; line-height: 16px; }
.pv-task-detail-prompt .pv-example-prompt-text {
  min-height: 40px;
  padding-block: 11px;
  color: var(--pv-text);
  background: var(--pv-task-detail-tint);
}
.pv-task-detail-failure {
  min-height: 75px;
  align-content: center;
  gap: 6px;
  color: var(--pv-danger);
}
.pv-task-detail-failure-title { display: flex; align-items: center; gap: 8px; font-size: 14px; line-height: 19px; }
.pv-task-detail-failure-reason { margin-inline-start: 24px; }
.pv-task-history-layout {
  min-width: 0;
  container: pv-task-history-layout / inline-size;
}

.pv-task-history-grid {
  --pv-task-history-columns: 1;
  --pv-task-history-gradient: var(--pv-example-cover, linear-gradient(136.4148deg,
    light-dark(#e7eefa, #202d42) 11.679%,
    light-dark(#eef0f9, #25283b) 51.825%,
    light-dark(#f4eaf5, #35283d) 84.672%));
  display: grid;
  grid-template-columns: repeat(var(--pv-task-history-columns), minmax(0, 1fr));
  gap: 10px 12px;
  min-width: 0;
}

@container pv-task-history-layout (min-width: 608px) {
  .pv-task-history-grid {
    --pv-task-history-columns: 2;
  }
}

.pv-task-history-card {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  height: 76px;
  padding: 6px 8px;
  border-radius: 12px;
}

@media (hover: hover) {
  .pv-task-history-card:has(.pv-task-history-open:hover) .pv-task-history-title,
  .pv-example-summary:hover .pv-example-heading strong,
  a.pv-task-detail-input-link:hover .pv-task-detail-input-label { text-decoration: underline; }
}

.pv-task-history-open {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: 11px;
  background: transparent;
}

.pv-task-history-open:hover {
  background: transparent;
}

.pv-task-history-open:focus-visible {
  outline-offset: -3px;
}

.pv-task-history-cover {
  display: block;
  width: 82px;
  height: 54px;
  overflow: hidden;
  border-radius: 8px;
  background: var(--pv-task-history-gradient);
}

.pv-task-history-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pv-task-history-cover img[data-ready="false"] {
  visibility: hidden;
}

.pv-task-history-cover .pv-example-missing-media-mark {
  width: 15px;
  height: 15px;
  mask: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE1IiBoZWlnaHQ9IjE1IiB2aWV3Qm94PSIwIDAgMTUgMTUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHZpZGVvIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTEuODc1IDcuMzQzNzVDMS44NzUgNS40OTQ1NCAxLjg3NSA0LjU2OTk0IDIuMzg1NzIgMy45NDc2MUMyLjQ3OTIyIDMuODMzNjkgMi41ODM2OSAzLjcyOTIzIDIuNjk3NjEgMy42MzU3M0MzLjMxOTk0IDMuMTI1IDQuMjQ0NTQgMy4xMjUgNi4wOTM3NSAzLjEyNUM3Ljk0Mjk0IDMuMTI1IDguODY3NTYgMy4xMjUgOS40ODk4NyAzLjYzNTczQzkuNjAzODEgMy43MjkyMyA5LjcwODI1IDMuODMzNjkgOS44MDE3NSAzLjk0NzYxQzEwLjMxMjUgNC41Njk5NCAxMC4zMTI1IDUuNDk0NTQgMTAuMzEyNSA3LjM0Mzc1VjcuOTA2MjVDMTAuMzEyNSA5Ljc1NTQ0IDEwLjMxMjUgMTAuNjgwMSA5LjgwMTc1IDExLjMwMjRDOS43MDgyNSAxMS40MTYzIDkuNjAzODEgMTEuNTIwNyA5LjQ4OTg3IDExLjYxNDJDOC44Njc1NiAxMi4xMjUgNy45NDI5NCAxMi4xMjUgNi4wOTM3NSAxMi4xMjVDNC4yNDQ1NCAxMi4xMjUgMy4zMTk5NCAxMi4xMjUgMi42OTc2MSAxMS42MTQyQzIuNTgzNjkgMTEuNTIwNyAyLjQ3OTIyIDExLjQxNjMgMi4zODU3MiAxMS4zMDI0QzEuODc1IDEwLjY4MDEgMS44NzUgOS43NTU0NCAxLjg3NSA3LjkwNjI1VjcuMzQzNzVaIiBzdHJva2Utd2lkdGg9IjAuOTM3NSIgc3Ryb2tlPSIjNkY3NDdCIi8+CjxwYXRoIGlkPSJWZWN0b3JfMiIgZD0iTTEwLjMxMjUgNi4yMTg5NUwxMC42ODI4IDYuMDMzNzlDMTEuNzc3NCA1LjQ4NjUxIDEyLjMyNDcgNS4yMTI4NiAxMi43MjQ4IDUuNDYwMThDMTMuMTI1IDUuNzA3NDkgMTMuMTI1IDYuMzE5MzggMTMuMTI1IDcuNTQzMTNWNy43MDcyNUMxMy4xMjUgOC45MzEgMTMuMTI1IDkuNTQyODggMTIuNzI0OCA5Ljc5MDI1QzEyLjMyNDcgMTAuMDM3NiAxMS43Nzc0IDkuNzYzODggMTAuNjgyOCA5LjIxNjYzTDEwLjMxMjUgOS4wMzE0NFY2LjIxODk1WiIgc3Ryb2tlLXdpZHRoPSIwLjkzNzUiIHN0cm9rZT0iIzZGNzQ3QiIvPgo8L2c+Cjwvc3ZnPgo=) center / contain no-repeat;
}

.pv-task-history-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 19px 24px 16px;
  min-width: 0;
}

.pv-task-history-heading {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.pv-task-history-title,
.pv-task-history-id,
.pv-task-history-date,
.pv-task-history-state {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pv-task-history-title {
  margin: 0;
  font-size: 14px;
  line-height: 19px;
  font-weight: 500;
}

.pv-task-history-state {
  max-width: 100px;
  color: var(--pv-muted);
  font-size: 11px;
  line-height: 16px;
}

.pv-task-history-state::before {
  content: "";
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-inline-end: 4px;
  vertical-align: 1px;
  border-radius: 50%;
  background: var(--pv-tone, var(--pv-muted));
}

.pv-task-history-id-row {
  display: flex;
  align-items: center;
  min-width: 0;
  padding-inline-end: 18px;
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 17px;
}

.pv-task-history-copy {
  position: relative;
  z-index: 2;
  flex: none;
  width: 24px;
  height: 24px;
  min-height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: var(--pv-muted);
}

.pv-task-history-copy[data-copy-state="copyFailed"] {
  color: var(--pv-danger);
}

.pv-task-history-copy-icon,
.pv-task-history-arrow {
  display: block;
  flex: none;
  width: 14px;
  height: 14px;
  background: currentColor;
  mask: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNvcHkiPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMTAuMjA4MyA1LjI1SDEwLjVDMTEuMTQ0MyA1LjI1IDExLjY2NjcgNS43NzIzMyAxMS42NjY3IDYuNDE2NjdWMTAuNUMxMS42NjY3IDExLjE0NDMgMTEuMTQ0MyAxMS42NjY3IDEwLjUgMTEuNjY2N0g2LjQxNjY3QzUuNzcyMzMgMTEuNjY2NyA1LjI1IDExLjE0NDMgNS4yNSAxMC41VjEwLjIwODNNMy41IDguNzVINy41ODMzM0M4LjIyNzY4IDguNzUgOC43NSA4LjIyNzY4IDguNzUgNy41ODMzM1YzLjVDOC43NSAyLjg1NTY3IDguMjI3NjggMi4zMzMzMyA3LjU4MzMzIDIuMzMzMzNIMy41QzIuODU1NjcgMi4zMzMzMyAyLjMzMzMzIDIuODU1NjcgMi4zMzMzMyAzLjVWNy41ODMzM0MyLjMzMzMzIDguMjI3NjggMi44NTU2NyA4Ljc1IDMuNSA4Ljc1WiIgc3Ryb2tlLXdpZHRoPSIwLjg3NSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiM2MTY2NkIiLz4KPC9nPgo8L3N2Zz4K) center / contain no-repeat;
}

.pv-task-history-arrow {
  position: absolute;
  inset-inline-end: 8px;
  inset-block-start: calc(50% - 6.5px);
  width: 13px;
  height: 13px;
  color: var(--pv-subtle);
  mask-image: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEzIiBoZWlnaHQ9IjEzIiB2aWV3Qm94PSIwIDAgMTMgMTMiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNoZXZyb25SaWdodCI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik00Ljg3NSAyLjcwODMzTDguMTI1IDYuNUw0Ljg3NSAxMC4yOTE3IiBzdHJva2Utd2lkdGg9IjAuOTc1IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzZGNzQ3QiIvPgo8L2c+Cjwvc3ZnPgo=);
}

.pv-task-history-date {
  color: var(--pv-subtle);
  font-size: 11px;
  line-height: 16px;
}

.pv-task-history-card--loading .pv-task-history-content {
  align-items: center;
}
.pv-task-refresh-status { flex: none; color: var(--pv-tone, var(--pv-muted)); }
.pv-icon-button-feedback {
  position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden;
  clip-path: inset(50%); white-space: nowrap;
}
.pv-task-feedback { margin-bottom: 12px; }
.pv-skeleton { display: block; height: 12px; border-radius: 6px; background: var(--pv-hover); pointer-events: none; }
.pv-skeleton:first-child { width: min(150px, 60%); height: 17px; }
.pv-skeleton:nth-child(2) { width: min(125px, 45%); }
.pv-skeleton:last-child { width: 94%; }
.pv-entry { display: inline-flex; align-items: center; gap: 6px; }
.pv-entry__hit {
  appearance: none; display: inline-flex; align-items: center; padding: 0;
  min-height: 32px; border: 0; border-radius: 12px; background: transparent;
  color: var(--pv-text); cursor: pointer; flex: none;
}
.pv-entry__visual {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 26px;
  padding: 0 11px; border: 1px solid light-dark(var(--dsw-alias-border-l3, #c4c6cc), #82858c);
  border-radius: 12px; background: light-dark(var(--dsw-specific-selector, #f1f2f5), #44454a);
  font-size: 12px; line-height: 17px; font-weight: 500;
}
@media (hover: hover) {
  .pv-entry__hit:hover .pv-entry__visual { background: var(--dsw-alias-interactive-bg-hover, var(--pv-hover)); }
}
.pv-entry__hit:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--pv-brand));
  outline-offset: 1px;
}
.pv-entry__notice { font-size: 12px; line-height: 17px; color: var(--pv-danger); overflow-wrap: anywhere; }
.pv-dock {
  flex: 1 1 100%; width: 100%; max-width: 760px; margin-inline: auto; margin-top: 10px;
  container: pv-task-surface / inline-size; background: var(--pv-surface); padding: 0; border-radius: 14px;
  box-shadow: 0 4px 12px light-dark(rgb(0 0 0 / 10%), rgb(0 0 0 / 24%));
}
.pv-dock__summary {
  appearance: none; cursor: pointer; display: flex; align-items: center; gap: 8px; width: 100%;
  min-height: 48px; border: 0; border-radius: 13px; background: transparent;
  color: var(--pv-text); text-align: start; padding: 7px 12px; font-size: 12px; line-height: 17px;
}
/* Disclosure feedback comes from the indicator, content, and keyboard focus. */
.pv-root .pv-disclosure,
.pv-root .pv-disclosure:is(:hover, :active, :focus) {
  background: transparent;
  -webkit-tap-highlight-color: transparent;
}
.pv-root .pv-disclosure:focus-visible {
  outline: 1px solid var(--pv-focus);
  outline-offset: -2px;
}
.pv-dock__title, .pv-dock__open { flex: none; display: inline-flex; align-items: center; gap: 6px; }
.pv-dock__latest { min-width: 0; flex: 1; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.pv-dock__open { margin-inline-start: auto; color: var(--pv-muted); }
.pv-dock__expanded { border-top: 1px solid var(--pv-divider); padding: 10px 12px 12px; background: var(--pv-base); border-radius: 0 0 13px 13px; }
.pv-dock__scroll { max-height: min(360px, 42dvh); overflow-y: auto; padding: 2px; margin: -2px; }
.pv-task-toolbar {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center;
  gap: 6px; margin-bottom: 12px;
}
.pv-dock__actions { justify-content: flex-end; }
@container (max-width: 500px) {
  .pv-task-toolbar { grid-template-columns: minmax(0, 1fr); }
}
@container (max-width: 500px) { .pv-dock__id, .pv-dock__credits { display: none; } }
@container (max-width: 360px) { .pv-dock__latest { display: none; } }
@container (max-width: 285px) {
  .pv-dock__summary { gap: 5px; padding-inline: 8px; flex-wrap: wrap; }
  .pv-dock__open { gap: 4px; }
}
@container (max-width: 300px) {
  .pv-axis { padding-inline: 12px; }
  .pv-panel__identity { gap: 4px; }
  .pv-panel__identity > .pv-logo { width: 32px !important; height: 32px !important; }
}
/* Ambient composer status is one native flex item, just like Activity and Usage. */
.pv-shared-status {
  display: flex;
  flex: 0 1 144px;
  justify-content: center;
  align-items: center;
  inline-size: 144px;
  min-inline-size: 28px;
  max-inline-size: 144px;
  block-size: 24px;
  container: pv-shared-status / inline-size;
  --pv-shared-surface: light-dark(#fff, #232324);
  --pv-shared-border: light-dark(#e2e5ec, #ffffff1f);
  --pv-shared-muted: light-dark(#61666b, #cfd3d6);
  --pv-shared-warning: light-dark(#865211, #f3a950);
  --pv-shared-logo: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIzMDsmIzE4MTsmIzEzMzsmIzIzMjsmIzEzNzsmIzE3ODsgJiMxOTQ7JiMxODM7IExPR08gJiMyMzM7JiMxMjg7JiMxNDM7JiMyMzA7JiMxNTI7JiMxNDI7JiMyMjk7JiMxODY7JiMxNDk7Ij4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTYuNjY3MTggMTMuNDgzOEwzLjM0NjYgMTEuOTIxMVYzLjM3MDEzQzMuMzQ2NiAyLjk2NDExIDMuNTI0MjMgMi41MTM0OCAzLjgxMTMxIDIuMjI2MzlMNC41NzkxMyAxLjQ1ODU3TDcuOTM1NzMgMTIuMzgxMUM4LjE3MTc5IDEzLjE0MzggNy4zODk1NSAxMy44MjM4IDYuNjY3MTggMTMuNDgzOFoiIGZpbGw9InVybCgjcGFpbnQwX2xpbmVhcl8wXzI1KSIvPgo8cGF0aCBpZD0iVmVjdG9yXzIiIGQ9Ik0xMS4yOTU4IDQuOTUzNTVMNy41MDg0OSAwLjc4NzQ4M0M2LjkyMDU0IDAuMTQwNzM0IDUuOTExMzMgMC4xMTY3MTggNS4yOTMyOCAwLjczNDc2OEwzLjgxMTMzIDIuMjI2MTNDMy41Mjg0NiAyLjU0OTQyIDMuMzY2ODEgMi44ODkzMiAzLjM2NjgxIDMuMjk1MzJWMTEuODQ2M0wxMC45NTA3IDcuMjk2MDJDMTEuNzc5MSA2Ljc5ODk4IDExLjk0NTcgNS42NjgzNiAxMS4yOTU4IDQuOTUzNTVaIiBmaWxsPSJ1cmwoI3BhaW50MV9saW5lYXJfMF8yNSkiLz4KPC9nPgo8ZGVmcz4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDBfbGluZWFyXzBfMjUiIHgxPSItMi42ODQzNiIgeTE9IjMuMzQ4MzciIHgyPSI3Ljg3ODUzIiB5Mj0iMTMuNDUyIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+CjxzdG9wIHN0b3AtY29sb3I9IiNGRTlFNTgiLz4KPHN0b3Agb2Zmc2V0PSIwLjM5NjA5OSIgc3RvcC1jb2xvcj0iI0U0NzBFQyIvPgo8c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM0NDJGQkEiLz4KPC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDFfbGluZWFyXzBfMjUiIHgxPSI5LjM5NzgyIiB5MT0iMy4yNzM1NyIgeDI9Ii0xLjE2NTA3IiB5Mj0iMTMuMzc3MiIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgo8c3RvcCBzdG9wLWNvbG9yPSIjRkZBMDUyIi8+CjxzdG9wIG9mZnNldD0iMC4zOTYwOTkiIHN0b3AtY29sb3I9IiNFMzZDRkEiIHN0b3Atb3BhY2l0eT0iMC44Ii8+CjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzQ0MkZCQSIgc3RvcC1vcGFjaXR5PSIwLjciLz4KPC9saW5lYXJHcmFkaWVudD4KPC9kZWZzPgo8L3N2Zz4K);
  --pv-shared-logo-compact: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIzMDsmIzE4MTsmIzEzMzsmIzIzMjsmIzEzNzsmIzE3ODsgJiMxOTQ7JiMxODM7IExPR08gJiMyMzM7JiMxMjg7JiMxNDM7JiMyMzA7JiMxNTI7JiMxNDI7JiMyMjk7JiMxODY7JiMxNDk7Ij4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTYuNjY3MTggMTMuNDgzOEwzLjM0NjYgMTEuOTIxMVYzLjM3MDEzQzMuMzQ2NiAyLjk2NDExIDMuNTI0MjMgMi41MTM0OCAzLjgxMTMyIDIuMjI2MzlMNC41NzkxMyAxLjQ1ODU3TDcuOTM1NzMgMTIuMzgxMUM4LjE3MTc5IDEzLjE0MzggNy4zODk1NiAxMy44MjM4IDYuNjY3MTggMTMuNDgzOFoiIGZpbGw9InVybCgjcGFpbnQwX2xpbmVhcl8wXzI4KSIvPgo8cGF0aCBpZD0iVmVjdG9yXzIiIGQ9Ik0xMS4yOTU4IDQuOTUzNTVMNy41MDg1IDAuNzg3NDgzQzYuOTIwNTUgMC4xNDA3MzQgNS45MTEzMyAwLjExNjcxOCA1LjI5MzI5IDAuNzM0NzY4TDMuODExMzMgMi4yMjYxM0MzLjUyODQ3IDIuNTQ5NDIgMy4zNjY4MiAyLjg4OTMyIDMuMzY2ODIgMy4yOTUzMlYxMS44NDYzTDEwLjk1MDcgNy4yOTYwMkMxMS43NzkxIDYuNzk4OTggMTEuOTQ1NyA1LjY2ODM2IDExLjI5NTggNC45NTM1NVoiIGZpbGw9InVybCgjcGFpbnQxX2xpbmVhcl8wXzI4KSIvPgo8L2c+CjxkZWZzPgo8bGluZWFyR3JhZGllbnQgaWQ9InBhaW50MF9saW5lYXJfMF8yOCIgeDE9Ii0yLjY4NDM1IiB5MT0iMy4zNDgzNyIgeDI9IjcuODc4NTMiIHkyPSIxMy40NTIiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iI0ZFOUU1OCIvPgo8c3RvcCBvZmZzZXQ9IjAuMzk2MDk5IiBzdG9wLWNvbG9yPSIjRTQ3MEVDIi8+CjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzQ0MkZCQSIvPgo8L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InBhaW50MV9saW5lYXJfMF8yOCIgeDE9IjkuMzk3ODMiIHkxPSIzLjI3MzU3IiB4Mj0iLTEuMTY1MDYiIHkyPSIxMy4zNzcyIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+CjxzdG9wIHN0b3AtY29sb3I9IiNGRkEwNTIiLz4KPHN0b3Agb2Zmc2V0PSIwLjM5NjA5OSIgc3RvcC1jb2xvcj0iI0UzNkNGQSIgc3RvcC1vcGFjaXR5PSIwLjgiLz4KPHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjNDQyRkJBIiBzdG9wLW9wYWNpdHk9IjAuNyIvPgo8L2xpbmVhckdyYWRpZW50Pgo8L2RlZnM+Cjwvc3ZnPgo=);
  --pv-shared-arrow: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEyIiBoZWlnaHQ9IjEyIiB2aWV3Qm94PSIwIDAgMTIgMTIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNoZXZyb25SaWdodCI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik00LjUgMi41TDcuNSA2TDQuNSA5LjUiIHN0cm9rZS13aWR0aD0iMC45IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzZGNzQ3QiIvPgo8L2c+Cjwvc3ZnPgo=);
  --pv-shared-icon-missing: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHdhcm5pbmciPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNNyA1LjI1MDA0VjcuNTgzMzlNNyA5LjkxNjcySDcuMDA1ODNNMTAuNDU3IDEyLjI1MDFIMy41NDMwOUMyLjIxMjAzIDEyLjI1MDEgMS4zNjgyNCAxMC44MjMgMi4wMDk3MSA5LjY1NjY4TDUuOTc3NzcgMi40NDIwMUM2LjQyMTA0IDEuNjM2MTEgNy41NzkwMiAxLjYzNjExIDguMDIyMjkgMi40NDIwMUwxMS45OTA0IDkuNjU2NjhDMTIuNjMxOCAxMC44MjMgMTEuNzg4IDEyLjI1MDEgMTAuNDU3IDEyLjI1MDFaIiBzdHJva2Utd2lkdGg9IjAuODc1IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iIzg2NTIxMSIvPgo8L2c+Cjwvc3ZnPgo=);
  --pv-shared-icon-configured: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNoZWNrIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTEuNzUgNi4zTDUuMjYxOTQgMTAuMDQ2QzUuNDkyNCAxMC4yOTE5IDUuODgyNjIgMTAuMjkxOSA2LjExMzA0IDEwLjA0NkwxMi4yNSAzLjUiIHN0cm9rZS13aWR0aD0iMS4wNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2U9IiMwRjExMTUiLz4KPC9nPgo8L3N2Zz4K);
  --pv-shared-icon-unreadable: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNsb2NrIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTcgMTIuMjVDOS44OTk0OSAxMi4yNSAxMi4yNSA5Ljg5OTQ5IDEyLjI1IDdDMTIuMjUgNC4xMDA1IDkuODk5NDkgMS43NSA3IDEuNzVDNC4xMDA1IDEuNzUgMS43NSA0LjEwMDUgMS43NSA3QzEuNzUgOS44OTk0OSA0LjEwMDUgMTIuMjUgNyAxMi4yNVoiIHN0cm9rZS13aWR0aD0iMC44NzUiIHN0cm9rZT0iIzYxNjY2QiIvPgo8cGF0aCBpZD0iVmVjdG9yXzIiIGQ9Ik03IDMuNzcxMjVWNy40MDI1TDkuNjI1IDguODIiIHN0cm9rZS13aWR0aD0iMC44NzUiIHN0cm9rZT0iIzYxNjY2QiIvPgo8L2c+Cjwvc3ZnPgo=);
}

:is(body[data-ds-dark-theme], [data-theme="dark"], .theme-dark, :root.dark) .pv-shared-status {
  --pv-shared-logo: var(--pv-logo-dark);
  --pv-shared-arrow: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEyIiBoZWlnaHQ9IjEyIiB2aWV3Qm94PSIwIDAgMTIgMTIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNoZXZyb25SaWdodCI+CjxwYXRoIGlkPSJWZWN0b3IiIGQ9Ik00LjUgMi41TDcuNSA2TDQuNSA5LjUiIHN0cm9rZS13aWR0aD0iMC45IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iI0FEQjJCOCIvPgo8L2c+Cjwvc3ZnPgo=);
  --pv-shared-icon-missing: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHdhcm5pbmciPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNNyA1LjI1MDA0VjcuNTgzMzlNNyA5LjkxNjcySDcuMDA1ODNNMTAuNDU3IDEyLjI1MDFIMy41NDMwOUMyLjIxMjAzIDEyLjI1MDEgMS4zNjgyNCAxMC44MjMgMi4wMDk3MSA5LjY1NjY4TDUuOTc3NzcgMi40NDIwMUM2LjQyMTA0IDEuNjM2MTEgNy41NzkwMiAxLjYzNjExIDguMDIyMjkgMi40NDIwMUwxMS45OTA0IDkuNjU2NjhDMTIuNjMxOCAxMC44MjMgMTEuNzg4IDEyLjI1MDEgMTAuNDU3IDEyLjI1MDFaIiBzdHJva2Utd2lkdGg9IjAuODc1IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iI0YzQTk1MCIvPgo8L2c+Cjwvc3ZnPgo=);
  --pv-shared-icon-configured: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNoZWNrIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTEuNzUgNi4zTDUuMjYxOTQgMTAuMDQ2QzUuNDkyNCAxMC4yOTE5IDUuODgyNjIgMTAuMjkxOSA2LjExMzA0IDEwLjA0NkwxMi4yNSAzLjUiIHN0cm9rZS13aWR0aD0iMS4wNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2U9IiNGOUZBRkIiLz4KPC9nPgo8L3N2Zz4K);
  --pv-shared-icon-unreadable: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0IiBoZWlnaHQ9IjE0IiB2aWV3Qm94PSIwIDAgMTQgMTQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IGNsb2NrIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTcgMTIuMjVDOS44OTk0OSAxMi4yNSAxMi4yNSA5Ljg5OTQ5IDEyLjI1IDdDMTIuMjUgNC4xMDA1IDkuODk5NDkgMS43NSA3IDEuNzVDNC4xMDA1IDEuNzUgMS43NSA0LjEwMDUgMS43NSA3QzEuNzUgOS44OTk0OSA0LjEwMDUgMTIuMjUgNyAxMi4yNVoiIHN0cm9rZS13aWR0aD0iMC44NzUiIHN0cm9rZT0iI0NGRDNENiIvPgo8cGF0aCBpZD0iVmVjdG9yXzIiIGQ9Ik03IDMuNzcxMjVWNy40MDI1TDkuNjI1IDguODIiIHN0cm9rZS13aWR0aD0iMC44NzUiIHN0cm9rZT0iI0NGRDNENiIvPgo8L2c+Cjwvc3ZnPgo=);
  --pv-shared-logo-compact: var(--pv-shared-logo);
}

.pv-shared-status .pv-shared-status__button {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  gap: 0;
  inline-size: 100%;
  block-size: 24px;
  min-block-size: 24px;
  padding: 0 7px 0 5px;
  border-color: var(--pv-shared-border);
  border-radius: 6px;
  background: var(--pv-shared-surface);
  color: var(--pv-text);
  font: 400 12px/17px "PixVerse UI", "Plus Jakarta Sans", "Noto Sans SC", system-ui, sans-serif;
  text-align: start;
  white-space: nowrap;
}

.pv-shared-status[data-key-state="configured"] {
  font: inherit;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
}
.pv-shared-status[data-key-state="configured"] .pv-shared-status__button {
  font: inherit;
  font-variant-numeric: tabular-nums;
  padding-block: 1px;
  border: 0;
  box-shadow: none;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, var(--pv-muted));
  border-radius: var(--dsw-radius-sm, 8px);
}
.pv-shared-status[data-key-state="configured"] .pv-shared-status__button:hover {
  background: var(--dsw-alias-interactive-bg-hover, var(--pv-hover));
}
.pv-shared-status[data-key-state="configured"] .pv-shared-status__button:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--pv-brand));
}

.pv-shared-status .pv-shared-status__button:hover {
  background: var(--pv-hover);
}

.pv-shared-status .pv-shared-status__button:focus-visible {
  outline-offset: -2px;
}

.pv-shared-status[data-key-state="missing"] .pv-shared-status__button {
  color: var(--pv-shared-warning);
  font-weight: 500;
}

.pv-shared-status[data-key-state="unreadable"] .pv-shared-status__button {
  color: var(--pv-shared-muted);
}

.pv-shared-status__logo, .pv-shared-status__tail, .pv-shared-status__state-icon {
  flex: none;
  display: block;
  background-repeat: no-repeat;
  background-position: center;
}

.pv-shared-status__logo, .pv-shared-status__state-icon {
  inline-size: 14px;
  block-size: 14px;
}

.pv-shared-status__logo {
  margin-inline-end: 5px;
  background-image: var(--pv-shared-logo);
  background-size: contain;
  border-radius: 3.316px;
}

.pv-shared-status__tail {
  inline-size: 12px;
  block-size: 12px;
  margin-inline-start: 2px;
  background-image: var(--pv-shared-arrow);
}

.pv-shared-status__label {
  flex: 1;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pv-shared-status__label--compact, .pv-shared-status__state-icon {
  display: none;
}

.pv-shared-status[data-key-state="missing"] .pv-shared-status__state-icon {
  background-image: var(--pv-shared-icon-missing);
}

.pv-shared-status[data-key-state="configured"] .pv-shared-status__state-icon {
  background-image: var(--pv-shared-icon-configured);
}

.pv-shared-status[data-key-state="unreadable"] .pv-shared-status__state-icon {
  background-image: var(--pv-shared-icon-unreadable);
}

@container pv-shared-status (width < 144px) {
  .pv-shared-status .pv-shared-status__button {
    padding-inline-end: 5px;
  }

  .pv-shared-status__logo {
    background-image: var(--pv-shared-logo-compact);
  }

  .pv-shared-status__label--full, .pv-shared-status__tail {
    display: none;
  }

  .pv-shared-status__label--compact {
    display: block;
  }
}

@container pv-shared-status (width < 96px) {
  .pv-shared-status .pv-shared-status__button {
    justify-content: center;
    inline-size: 28px;
    padding: 0;
  }

  .pv-shared-status__logo, .pv-shared-status__label--compact {
    display: none;
  }

  .pv-shared-status__state-icon {
    display: block;
  }
}

.pv-account-warning { padding-inline: 0; }
.pv-panel__credit-loading { width: 89px; height: 26px; border-radius: 6px; background: var(--pv-hover); }
.pv-settings {
  min-width: 0;
  container: pv-settings / inline-size;
}

.pv-settings-card {
  display: grid;
  gap: 16px;
  padding: 16px;
}

.pv-settings-heading,
.pv-settings-heading h2,
.pv-settings-source-value {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pv-settings-heading {
  justify-content: space-between;
  flex-wrap: wrap;
}

.pv-settings-heading h2,
.pv-settings-advanced h3 {
  margin: 0;
  font-size: 14px;
  line-height: 19px;
  font-weight: 600;
}

.pv-settings-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: "source source" "region region" "credential credential" "actions actions";
  row-gap: 16px;
}

.pv-settings-summary {
  display: grid;
  align-content: center;
  min-width: 0;
  min-height: 52px;
  gap: 2px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--pv-soft);
  font-size: 14px;
  line-height: 19px;
}

.pv-settings-region-value { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; }
.pv-settings-region-value a { color: var(--pv-brand); overflow-wrap: anywhere; }

.pv-settings-source {
  grid-area: source;
}

.pv-settings-source-value {
  justify-content: space-between;
  flex-wrap: wrap;
  overflow-wrap: anywhere;
}

.pv-settings-mask,
.pv-settings-label,
.pv-settings-help {
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 17px;
}

.pv-settings-region {
  grid-area: region;
  border-radius: 8px;
}

.pv-settings .pv-settings-toggle {
  grid-area: toggle;
  justify-content: flex-start;
  align-self: stretch;
  height: auto;
  min-width: 0;
  padding-inline: 10px;
  border-radius: 0 8px 8px 0;
  background: transparent;
  color: var(--pv-muted);
  white-space: normal;
}

.pv-settings .pv-settings-toggle:hover {
  color: var(--pv-text);
}

.pv-settings-toggle :is(.pv-icon, svg) {
  flex: none;
  transform: rotate(-90deg);
}

.pv-settings-toggle[aria-expanded="true"] :is(.pv-icon, svg) {
  transform: none;
}

.pv-settings-field {
  grid-area: credential;
  min-width: 0;
}

.pv-settings-input {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding-inline: 12px;
  border: 1px solid var(--pv-line);
  border-radius: 12px;
  background: var(--pv-base);
  color: var(--pv-muted);
}

.pv-settings-input:focus-within {
  border-color: var(--pv-focus);
  outline: 1px solid var(--pv-focus);
}

.pv-settings-input--invalid {
  border-color: var(--pv-danger);
}

.pv-settings-help--invalid {
  color: var(--pv-danger);
}

.pv-settings-input input {
  flex: 1;
  align-self: stretch;
  min-width: 0;
  width: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  outline: none;
  color: var(--pv-text);
  font: inherit;
}

.pv-settings-input input::placeholder {
  color: var(--pv-muted);
}

.pv-settings-input input:disabled {
  cursor: not-allowed;
}

.pv-settings-help {
  margin: 0;
}

.pv-settings-actions {
  grid-area: actions;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.pv-settings-advanced {
  grid-column: 1 / -1;
  min-width: 0;
}

.pv-settings-advanced:not([hidden]) {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--pv-line);
  border-radius: 12px;
  background: var(--pv-base);
}

.pv-settings-region-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
  width: 100%;
  max-width: 360px;
  border-radius: 8px;
  padding: 2px;
  background: var(--pv-soft);
}

.pv-settings-region-options button {
  min-width: 0;
  white-space: normal;
}

.pv-settings-region-options button[aria-pressed="true"] {
  background: var(--pv-surface);
  color: var(--pv-text);
  opacity: 1;
  cursor: default;
}

.pv-settings-divider { display: none; }

@container pv-settings (min-width: 600px) {
  .pv-settings-card {
    gap: 18px;
    padding-inline: 15px;
  }

  .pv-settings-heading { min-height: 36px; }
  .pv-settings-heading h2 { font-size: 16px; line-height: 23px; }

  .pv-settings-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas: "source region" "credential credential" "divider divider" "actions actions";
    gap: 18px 16px;
  }

  .pv-settings-summary {
    min-height: auto;
    gap: 6px;
    padding: 0;
    background: transparent;
  }

  .pv-settings-label { color: var(--pv-text); font-weight: 500; }

  .pv-settings-source-value,
  .pv-settings-region-value {
    display: flex;
    align-items: center;
    min-height: 40px;
    min-width: 0;
    padding-inline: 12px;
    border-radius: 8px;
    background: var(--pv-soft);
    font-weight: 500;
  }

  .pv-settings-mask {
    font-size: 14px;
    line-height: 19px;
    font-weight: 400;
  }

  .pv-settings-input { background: var(--pv-surface); }

  .pv-settings-divider {
    display: block;
    grid-area: divider;
    height: 1px;
    background: var(--pv-divider);
  }

  .pv-settings .pv-settings-toggle {
    justify-self: start;
    align-self: center;
    min-height: 32px;
    padding-inline: 12px;
    border-radius: 8px;
    background: transparent;
  }

  .pv-settings-actions { gap: 8px; }
  .pv-settings-actions .pv-button { border-radius: 10px; }
  .pv-settings-actions .pv-button--danger { min-width: 119px; }
  .pv-settings-actions .pv-button--primary { min-width: 60px; }

  .pv-settings-region-options {
    gap: 4px;
    border-radius: 10px;
  }

  .pv-settings-region-options .pv-button {
    min-height: 36px;
    font-size: 14px;
    line-height: 19px;
  }
}
.pv-home, .pv-showcase, .pv-task-details {
  --pv-example-video-small-mark: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE4IiBoZWlnaHQ9IjE4IiB2aWV3Qm94PSIwIDAgMTggMTgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHZpZGVvIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTIuMjUgOC44MTI1QzIuMjUgNi41OTM0NSAyLjI1IDUuNDgzOTMgMi44NjI4NyA0LjczNzE0QzIuOTc1MDcgNC42MDA0MyAzLjEwMDQzIDQuNDc1MDcgMy4yMzcxNCA0LjM2Mjg3QzMuOTgzOTMgMy43NSA1LjA5MzQ1IDMuNzUgNy4zMTI1IDMuNzVDOS41MzE1MiAzLjc1IDEwLjY0MTEgMy43NSAxMS4zODc4IDQuMzYyODdDMTEuNTI0NiA0LjQ3NTA3IDExLjY0OTkgNC42MDA0MyAxMS43NjIxIDQuNzM3MTRDMTIuMzc1IDUuNDgzOTMgMTIuMzc1IDYuNTkzNDUgMTIuMzc1IDguODEyNVY5LjQ4NzVDMTIuMzc1IDExLjcwNjUgMTIuMzc1IDEyLjgxNjEgMTEuNzYyMSAxMy41NjI4QzExLjY0OTkgMTMuNjk5NiAxMS41MjQ2IDEzLjgyNDkgMTEuMzg3OCAxMy45MzcxQzEwLjY0MTEgMTQuNTUgOS41MzE1MiAxNC41NSA3LjMxMjUgMTQuNTVDNS4wOTM0NSAxNC41NSAzLjk4MzkzIDE0LjU1IDMuMjM3MTQgMTMuOTM3MUMzLjEwMDQzIDEzLjgyNDkgMi45NzUwNyAxMy42OTk2IDIuODYyODcgMTMuNTYyOEMyLjI1IDEyLjgxNjEgMi4yNSAxMS43MDY1IDIuMjUgOS40ODc1VjguODEyNVoiIHN0cm9rZS13aWR0aD0iMS4xMjUiIHN0cm9rZT0iIzZGNzQ3QiIvPgo8cGF0aCBpZD0iVmVjdG9yXzIiIGQ9Ik0xMi4zNzUgNy40NjI3NEwxMi44MTk0IDcuMjQwNTVDMTQuMTMyOSA2LjU4MzgxIDE0Ljc4OTYgNi4yNTU0NCAxNS4yNjk4IDYuNTUyMjJDMTUuNzUgNi44NDg5OSAxNS43NSA3LjU4MzI1IDE1Ljc1IDkuMDUxNzVWOS4yNDg3QzE1Ljc1IDEwLjcxNzIgMTUuNzUgMTEuNDUxNSAxNS4yNjk4IDExLjc0ODNDMTQuNzg5NiAxMi4wNDUxIDE0LjEzMjkgMTEuNzE2NyAxMi44MTk0IDExLjA2TDEyLjM3NSAxMC44Mzc3VjcuNDYyNzRaIiBzdHJva2Utd2lkdGg9IjEuMTI1IiBzdHJva2U9IiM2Rjc0N0IiLz4KPC9nPgo8L3N2Zz4K);
  --pv-example-video-mark: url(data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjI0IiBoZWlnaHQ9IjI0IiB2aWV3Qm94PSIwIDAgMjQgMjQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIyOTsmIzE1NTsmIzE5MDsmIzIzMDsmIzE2MDsmIzEzNTsgJiMxOTQ7JiMxODM7IHZpZGVvIj4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTMgMTEuNzVDMyA4Ljc5MTI3IDMgNy4zMTE5IDMuODE3MTYgNi4zMTYxOEMzLjk2Njc2IDYuMTMzOSA0LjEzMzkgNS45NjY3NiA0LjMxNjE4IDUuODE3MTZDNS4zMTE5IDUgNi43OTEyNyA1IDkuNzUgNUMxMi43MDg3IDUgMTQuMTg4MSA1IDE1LjE4MzggNS44MTcxNkMxNS4zNjYxIDUuOTY2NzYgMTUuNTMzMiA2LjEzMzkgMTUuNjgyOCA2LjMxNjE4QzE2LjUgNy4zMTE5IDE2LjUgOC43OTEyNyAxNi41IDExLjc1VjEyLjY1QzE2LjUgMTUuNjA4NyAxNi41IDE3LjA4ODEgMTUuNjgyOCAxOC4wODM4QzE1LjUzMzIgMTguMjY2MSAxNS4zNjYxIDE4LjQzMzIgMTUuMTgzOCAxOC41ODI4QzE0LjE4ODEgMTkuNCAxMi43MDg3IDE5LjQgOS43NSAxOS40QzYuNzkxMjcgMTkuNCA1LjMxMTkgMTkuNCA0LjMxNjE4IDE4LjU4MjhDNC4xMzM5IDE4LjQzMzIgMy45NjY3NiAxOC4yNjYxIDMuODE3MTYgMTguMDgzOEMzIDE3LjA4ODEgMyAxNS42MDg3IDMgMTIuNjVWMTEuNzVaIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlPSIjNkY3NDdCIi8+CjxwYXRoIGlkPSJWZWN0b3JfMiIgZD0iTTE2LjUgOS45NTAzMkwxNy4wOTI1IDkuNjU0MDZDMTguODQzOCA4Ljc3ODQxIDE5LjcxOTUgOC4zNDA1OCAyMC4zNTk3IDguNzM2MjlDMjEgOS4xMzE5OSAyMSAxMC4xMTEgMjEgMTIuMDY5VjEyLjMzMTZDMjEgMTQuMjg5NiAyMSAxNS4yNjg2IDIwLjM1OTcgMTUuNjY0NEMxOS43MTk1IDE2LjA2MDEgMTguODQzOCAxNS42MjIyIDE3LjA5MjUgMTQuNzQ2NkwxNi41IDE0LjQ1MDNWOS45NTAzMloiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2U9IiM2Rjc0N0IiLz4KPC9nPgo8L3N2Zz4K);
  --pv-example-cover: linear-gradient(136.4148deg,
    light-dark(#e7eefa, #202d42) 11.679%,
    light-dark(#eef0f9, #25283b) 51.825%,
    light-dark(#f4eaf5, #35283d) 84.672%);
}

.pv-showcase {
  container: pv-example-panel / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  min-width: 0;
}

.pv-showcase-category-dock {
  position: sticky;
  z-index: 2;
  inset-block-start: 0;
  padding-block: 12px;
  margin-block: -12px;
  background: var(--pv-base);
}

.pv-example-gallery-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px 12px;
}

.pv-example-card,
.pv-example-dock-card {
  padding: 0;
  min-width: 0;
}

.pv-example-card {
  border-radius: 12px;
}

.pv-example-card .pv-example-summary {
  background: transparent;
  width: 100%;
  min-height: 74px;
  height: 74px;
  justify-content: flex-start;
  gap: 12px;
  padding: 8px;
  text-align: start;
  border: 0;
  border-radius: 11px;
  color: var(--pv-text);
}

.pv-example-card .pv-example-summary > .pv-icon {
  color: var(--pv-muted);
}

.pv-example-heading {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.pv-example-heading strong,
.pv-example-heading .pv-muted {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pv-example-heading strong {
  font-size: 14px;
  line-height: 19px;
  font-weight: 600;
}

.pv-example-heading .pv-muted {
  font-weight: 400;
}

.pv-example-row-thumb {
  position: relative;
  flex: none;
  width: 82px;
  height: 54px;
  overflow: hidden;
  border-radius: 8px;
  background: var(--pv-example-cover);
}

.pv-example-row-thumb img,
.pv-example-result-play img,
.pv-example-dock-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

:is(.pv-showcase, .pv-task-details) img[data-ready="false"] {
  visibility: hidden;
}

.pv-example-play-mark {
  position: absolute;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
  display: grid;
  width: 30px;
  aspect-ratio: 1;
  place-items: center;
  border-radius: 50%;
  color: white;
  background: rgb(0 0 0 / 56%);
  pointer-events: none;
}

.pv-example-row-thumb .pv-example-play-mark {
  width: 22px;
}

.pv-example-missing-media-mark {
  display: block;
  flex: none;
  width: 24px;
  height: 24px;
  background: currentColor;
  mask: var(--pv-example-video-mark) center / contain no-repeat;
}

.pv-example-row-thumb .pv-example-missing-media-mark {
  width: 18px;
  height: 18px;
  mask-image: var(--pv-example-video-small-mark);
}

.pv-example-detail {
  display: grid;
  min-width: 0;
  gap: 16px;
}

.pv-example-back-row {
  position: sticky;
  z-index: 2;
  inset-block-start: 0;
  min-height: 32px;
  background: var(--pv-base);
}

.pv-example-back {
  justify-content: flex-start;
  min-width: 104px;
  min-height: 32px;
  gap: 4px;
  padding-inline: 6px 8px;
  color: var(--pv-text);
}

.pv-example-back .pv-icon {
  transform: scaleX(-1);
  color: var(--pv-muted);
}

.pv-example-title-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}
.pv-recreate-button { min-inline-size: 112px; min-block-size: 34px; }
.pv-recreate-feedback { margin-top: 12px; }
.pv-recreate-unavailable-reason { margin: 8px 0 0; }
.pv-recreate-feedback > .pv-actions { justify-content: flex-end; }
@container pv-task-surface (width >= 640px) {
  .pv-recreate-button { min-inline-size: 124px; }
}
.pv-example-detail-header h3 {
  margin: 0;
  font-size: 20px;
  line-height: 28px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.pv-example-detail-header p {
  margin: 6px 0 0;
}

.pv-example-detail h4 {
  margin: 0;
  font-size: 14px;
  line-height: 19px;
  font-weight: 600;
}

.pv-example-stages {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: "result" "inputs";
  gap: 18px 16px;
  min-width: 0;
  align-items: start;
}

.pv-example-stage-section {
  min-width: 0;
}

.pv-example-output {
  grid-area: result;
}

.pv-example-input {
  grid-area: inputs;
  border: 1px solid var(--pv-line);
  border-radius: 12px;
  background: var(--pv-surface);
}

.pv-example-no-input {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
}

.pv-example-no-input p {
  margin: 0;
}

.pv-example-input .pv-example-disclosure {
  display: flex;
  justify-content: flex-start;
  width: 100%;
  min-height: 48px;
  padding: 0 10px 0 11px;
  gap: 8px;
  border: 0;
  border-radius: 11px;
  text-align: start;
  color: var(--pv-text);
  font-size: 14px;
  line-height: 19px;
  font-weight: 600;
}

.pv-example-disclosure span:first-child {
  min-width: 0;
  margin-inline-end: auto;
}

.pv-example-disclosure-hint {
  color: var(--pv-brand);
  flex: none;
  font-size: 12px;
  line-height: 17px;
  font-weight: 500;
}

.pv-example-disclosure[aria-expanded="true"] > .pv-icon {
  transform: rotate(180deg);
}

.pv-example-input-body {
  padding: 0 10px 10px;
}

.pv-example-input-stage,
.pv-example-output-stage {
  position: relative;
  width: 100%;
  min-width: 0;
  border-radius: 12px;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  max-height: 320px;
}

.pv-example-input-stage {
  display: grid;
  grid-template-columns: repeat(var(--pv-input-columns, 1), minmax(0, 1fr));
  gap: 6px;
}

.pv-example-input-stage[data-count='2'],
.pv-example-input-scroll {
  --pv-input-columns: 2;
}

.pv-example-input-stage[data-count='3']:not(.pv-example-input-scroll) {
  --pv-input-columns: 3;
}

.pv-example-input-stage[data-count='3']:not(.pv-example-input-scroll) {
  padding: 10px;
  background: var(--pv-soft);
}

.pv-example-input-labels {
  display: flex;
  gap: 6px;
  margin-top: 4px;
  text-align: center;
}

.pv-example-input-labels span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pv-example-input-scroll {
  grid-auto-rows: calc((100% - 6px) / 2);
  overflow-y: auto;
}

.pv-example-input-scroll:focus-visible,
.pv-material-grid:focus-visible {
  outline: 1px solid var(--pv-focus);
  outline-offset: -2px;
}

.pv-example-output-stage {
  background: var(--pv-example-cover);
}

.pv-example-output-stage--unavailable {
  height: 144px;
}

.pv-example-output-stage > *,
.pv-example-dock-media > *,
.pv-showcase-material-media > :not(.pv-showcase-material-number) {
  width: 100%;
  height: 100%;
}

.pv-example-output-stage video,
.pv-example-dock-media video,
.pv-showcase-material-media video {
  display: block;
  width: 100%;
  height: 100%;
  max-height: 100%;
  object-fit: contain;
}

.pv-example-result-play {
  position: absolute;
  inset: 0;
  display: block;
  border: 0;
  padding: 0;
  background: var(--pv-example-cover);
  cursor: pointer;
  color: inherit;
}

.pv-example-result-play:focus-visible {
  outline-offset: -3px;
}

.pv-example-result-play img {
  object-fit: contain;
}

.pv-example-result-play .pv-example-play-mark {
  width: 42px;
}

.pv-example-play-retry {
  position: absolute;
  inset: auto 8px 8px;
  color: var(--pv-text);
  background: var(--pv-danger-bg);
  padding: 4px 8px;
  border-radius: 8px;
}

.pv-example-native-player--covered {
  visibility: hidden;
}

.pv-example-native-player.pv-video--unavailable {
  background: var(--pv-example-cover);
}

.pv-example-section-title {
  display: flex;
  align-items: center;
  min-height: 28px;
  gap: 6px;
  margin-bottom: 4px;
}

.pv-example-section-title h4 {
  flex: none;
}

.pv-example-section-title .pv-example-action-small {
  margin-inline-start: auto;
}

.pv-example-action-small {
  width: 28px;
  min-height: 28px;
  padding: 0;
  border-radius: 6px;
}

.pv-example-copy-notice {
  margin-inline-start: auto;
  font-size: 12px;
  line-height: 17px;
  color: var(--pv-muted);
  text-align: end;
}

.pv-example-copy-notice + .pv-example-action-small {
  margin-inline-start: 0;
}

.pv-example-copy-notice--danger {
  color: var(--pv-danger);
}

.pv-example-output-meta {
  margin: 4px 0 0;
}

.pv-example-stage-caption {
  display: flex;
  align-items: center;
  margin-top: 4px;
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 17px;
}

.pv-example-gallery-action {
  justify-content: flex-end;
}

.pv-example-view-all {
  min-height: 28px;
  padding-inline: 6px;
}

.pv-example-detail--filled .pv-example-detail-header h3 {
  font-size: 18px;
  font-weight: 700;
}

.pv-example-filled-action {
  margin-top: 20px;
}

.pv-example-filled-action .pv-recreate-button {
  inline-size: 128px;
  min-height: 34px;
  border-color: transparent;
  background: var(--pv-soft);
  color: var(--pv-subtle);
}

.pv-example-filled-action .pv-recreate-button:hover {
  background: var(--pv-hover);
  color: var(--pv-text);
}

.pv-example-filled-materials {
  min-width: 0;
  margin-top: 20px;
  padding: 11px;
  border: 1px solid var(--pv-line);
  border-radius: 12px;
  background: var(--pv-surface);
}

.pv-example-filled-materials h4 {
  font-size: 16px;
  line-height: 23px;
}

.pv-example-filled-material-list {
  display: grid;
  gap: 10px;
  margin: 20px 0 0;
  padding: 0;
  list-style: none;
}

.pv-example-filled-material-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 41px;
  padding-inline: 8px;
  border-radius: 8px;
  background: var(--pv-soft);
  font-size: 12px;
  line-height: 17px;
}

.pv-example-filled-material-row--timed {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  row-gap: 0;
  padding-block: 3px 8px;
}

.pv-example-filled-material-row--timed .pv-example-filled-material-link {
  max-width: none;
}

.pv-example-filled-material-player {
  grid-column: 1 / -1;
  width: 100%;
  min-width: 0;
}

.pv-example-filled-material-player.pv-video {
  max-height: 180px;
  aspect-ratio: 16 / 9;
}

.pv-example-filled-material-thumb {
  display: block;
  flex: none;
  width: 40px;
  height: 33px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--pv-example-cover);
}

.pv-example-filled-material-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pv-example-filled-material-label {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.pv-example-filled-material-link {
  min-width: 0;
  max-width: 58%;
  padding-block: 7px;
  color: var(--pv-brand);
  font-weight: 500;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.pv-example-filled-material-link:hover {
  text-decoration: underline;
}

.pv-example-filled-material-empty {
  margin: 16px 0 0;
}

.pv-example-parameters dl {
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  border-radius: 8px;
  background: var(--pv-soft);
}

.pv-example-parameters dl > div {
  flex: 1 1 72px;
  padding: 8px 10px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.pv-example-parameters dt {
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 17px;
}

.pv-example-parameters dd {
  margin: 2px 0 0;
  font-size: 14px;
  line-height: 19px;
}

.pv-example-prompt-text {
  margin: 0;
  min-height: 68px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--pv-soft);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.pv-showcase-material {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 4px;
  min-width: 0;
  min-height: 0;
  margin: 0;
}

.pv-showcase-material-media {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 8px;
  background: var(--pv-soft);
}

.pv-showcase-material-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.pv-showcase-material-media audio {
  align-self: center;
  min-width: 0;
}

.pv-showcase-material figcaption {
  line-height: 17px;
  color: var(--pv-muted);
  overflow-wrap: anywhere;
}

.pv-showcase-material--stage {
  grid-template-rows: minmax(0, 1fr);
  gap: 0;
}

.pv-showcase-material--stage.pv-showcase-material--captioned {
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 2px;
  text-align: center;
}

.pv-showcase-material--captioned figcaption {
  color: var(--pv-text);
  font-size: 12px;
  line-height: 17px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:is(.pv-example-material-original, a.pv-example-filled-material-thumb):focus-visible {
  outline: 1px solid var(--pv-focus);
  outline-offset: -2px;
}

.pv-example-input-stage[data-count='1'] .pv-showcase-material-media {
  border-radius: 0;
}

.pv-showcase-material-number {
  position: absolute;
  inset: 6px auto auto 6px;
  display: grid;
  min-width: 24px;
  padding: 1px 4px;
  place-items: center;
  border-radius: 4px;
  font-size: 12px;
  line-height: 17px;
  color: white;
  background: rgb(0 0 0 / 64%);
  pointer-events: none;
}

.pv-showcase-media-placeholder {
  display: grid;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
  place-content: center;
  justify-items: center;
  gap: 4px;
  color: var(--pv-muted);
  text-align: center;
}

@container pv-example-panel (min-width: 608px) {
  .pv-example-gallery-grid,
  .pv-example-stages {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .pv-example-stages { grid-template-areas: "inputs result"; }

  .pv-example-input {
    border: 0;
    background: transparent;
  }

  .pv-example-input .pv-example-disclosure {
    min-height: 28px;
    margin-bottom: 4px;
    padding-inline: 0 2px;
    border-radius: 6px;
  }

  .pv-example-input-body { padding: 0; }

  .pv-example-output-stage--unavailable { height: auto; }
}

.pv-example-dock-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr));
  align-items: start;
  gap: 12px;
}

.pv-example-dock-card {
  width: 100%;
  max-width: 312px;
}

.pv-example-dock-media {
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 15px 15px 0 0;
  background: var(--pv-soft);
}

.pv-example-dock-play {
  position: relative;
  display: block;
  box-sizing: border-box;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.pv-example-dock-play:focus-visible {
  outline: 1px solid var(--pv-focus);
  outline-offset: -2px;
}

.pv-example-dock-play:hover .pv-example-play-mark {
  background: rgb(0 0 0 / 76%);
}

.pv-example-dock-caption {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  padding: 0 4px 0 8px;
}

.pv-example-dock-caption strong {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.pv-example-dock-caption .pv-example-dock-prompt {
  flex: none;
  padding-inline: 4px;
  white-space: nowrap;
  color: var(--pv-muted);
}

.pv-showcase-dialog {
  --pv-modal-margin-x: 16px;
  --pv-modal-margin-y: 16px;
  --pv-modal-header-height: 52px;
  --pv-modal-height-limit: 720px;
  position: fixed;
  inset: 0;
  container-type: inline-size;
  box-sizing: border-box;
  width: min(1200px, calc(100% - 2 * var(--pv-modal-margin-x)), max(560px, 85%));
  width: min(1200px, calc(100% - 2 * var(--pv-modal-margin-x)), max(560px, round(nearest, 85%, 1px)));
  max-width: none;
  max-height: min(var(--pv-modal-height-limit), calc(100dvh - 2 * var(--pv-modal-margin-y)));
  margin: auto;
  padding: 0;
  overflow: hidden;
  border: 0;
  outline: 1px solid var(--pv-line);
  outline-offset: -1px;
  border-radius: 16px;
  background: var(--pv-base, Canvas);
  color: var(--pv-text, CanvasText);
  font: inherit;
}

.pv-showcase-dialog[open] {
  display: flex;
  flex-direction: column;
}

.pv-showcase-dialog::backdrop {
  background: rgb(9 9 16 / 38%);
}

.pv-host-menu-dialog-layer {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgb(9 9 16 / 38%);
}

.pv-host-menu-dialog-layer > .pv-showcase-dialog { position: absolute; }

.pv-prompt-dialog {
  width: min(520px, calc(100% - 2 * var(--pv-modal-margin-x)));
}

.pv-showcase-dialog-head {
  box-sizing: content-box;
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-height: var(--pv-modal-header-height);
  padding: 0 12px 0 16px;
  border-bottom: 1px solid var(--pv-line);
  background: var(--pv-surface);
}

.pv-showcase-dialog-head h3 {
  min-width: 0;
  margin: 0;
  font-size: 16px;
  line-height: 23px;
  font-weight: 600;
}

.pv-material-dialog .pv-showcase-dialog-head h3 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pv-material-dialog-title--compact,
.pv-material-dialog-title--short { display: none; }

@container (width < 236px) {
  .pv-material-dialog .pv-showcase-dialog-head { padding-inline: 8px; }
  .pv-material-dialog .pv-showcase-dialog-head h3 { font-size: 14px; line-height: 20px; }
  .pv-material-dialog-title--full { display: none; }
  .pv-material-dialog-title--compact { display: inline; }
}

@container (width < 180px) {
  .pv-material-dialog-title--compact { display: none; }
  .pv-material-dialog-title--short { display: inline; }
}

.pv-showcase-dialog-head .pv-showcase-dialog-close {
  align-self: center;
  justify-content: center;
  flex: none;
  width: 32px;
  margin-inline-start: auto;
  padding: 0;
}

.pv-material-grid,
.pv-example-prompt-scroll {
  min-height: 0;
  padding: 16px;
  overflow: auto;
  overscroll-behavior: contain;
}

.pv-material-grid {
  --pv-material-columns: 1;
  display: grid;
  grid-template-columns: repeat(var(--pv-material-columns), minmax(0, 1fr));
  grid-auto-rows: max-content;
  align-content: start;
  gap: 10px;
}

.pv-material-grid .pv-showcase-material {
  grid-template-rows: auto auto;
}

.pv-material-grid .pv-showcase-material-media {
  aspect-ratio: 16 / 10;
}

.pv-material-grid figcaption {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  line-height: 16px;
}

@container (min-width: 236px) {
  .pv-material-grid { --pv-material-columns: 2; }
}

@container (min-width: 456px) {
  .pv-material-grid { --pv-material-columns: 3; }
}

@container (min-width: 704px) {
  .pv-material-grid { --pv-material-columns: 4; }
}

@container (min-width: 936px) {
  .pv-material-grid { --pv-material-columns: 5; }
}

@media (width < 592px) {
  .pv-showcase-dialog { --pv-modal-height-limit: 520px; }
}

@media (width < 240px) {
  .pv-showcase-dialog { --pv-modal-margin-x: 0px; }
}

@media (height < 200px) {
  .pv-showcase-dialog {
    --pv-modal-margin-y: 0px;
    --pv-modal-header-height: 44px;
  }
}
.pv-home { display:grid; gap:16px; padding-top:3px; font-size:12px; line-height:18px; color:var(--pv-muted); }
.pv-home > *, .pv-home section { min-width:0; }
.pv-home h2,.pv-home h3,.pv-home strong { margin:0; color:var(--pv-text); font-weight:600; }
.pv-home h2 { font-size:18px; line-height:26px; margin-bottom:10px; }
.pv-home h3 { font-size:15px; line-height:24px; }
.pv-home strong { font-size:14px; line-height:21px; }
.pv-home small { font-size:12px; line-height:18px; }
.pv-home button:not(.pv-button,.pv-example-result-play) { font:inherit; text-align:start; cursor:pointer; background:transparent; border:0; color:inherit; padding:0; }
.pv-home .pv-button--primary { min-height:32px; border-radius:8px; font-size:13px; }
.pv-home-key { display:grid; grid-template-columns:16px 1fr auto; gap:7px; padding:8px 12px; min-height:62px; align-items:center; color:light-dark(#925103,#ffcc85); background:light-dark(#fff6e6,#30261b); border-radius:12px; margin-bottom:-2px; }
.pv-home-key > :first-child { align-self:start; margin-top:4px; }
.pv-home-key strong { display:block; color:inherit; margin-bottom:3px; }
.pv-home-key button { min-width:66px; }
.pv-home-options { display:grid; gap:8px; }
.pv-home-options button:not(.pv-button),.pv-home-template,.pv-home-recent { display:grid; align-items:center; min-width:0; background:var(--pv-surface); border:1px solid var(--pv-line); border-radius:16px; padding:9px; }
.pv-home-options button:not(.pv-button) { position:relative; border-radius:12px; grid-template-columns:34px 1fr; column-gap:10px; min-height:52px; padding:5px 26px 5px 9px; }
.pv-home-options button > span { display:grid; place-items:center; border-radius:8px; background:var(--pv-base); width:34px; height:34px; grid-row:span 2; }
.pv-home-options button::after { content:''; width:6px; height:6px; border:solid var(--pv-muted); border-width:1px 1px 0 0; transform:rotate(45deg); position:absolute; right:18px; }
.pv-home-options button:not(.pv-button):hover { border-color:var(--pv-subtle); }
.pv-home-heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; }
.pv-home-heading button:not(.pv-button) { color:var(--pv-brand); }
.pv-home-template { gap:12px; }
.pv-home-template-info { display:grid; grid-template-columns:1fr auto; column-gap:6px; align-items:center; padding-inline:3px; min-height:40px; }
.pv-home-template-info .pv-button { min-width:91px; grid-area:1/2/3/3; }
.pv-home-template-info p,.pv-home-meta > div:last-child span { display:none; }
.pv-home .pv-example-output-stage,.pv-home-placeholder { width:100%; height:auto; border-radius:10px; aspect-ratio:288/159; overflow:hidden; background:var(--pv-example-cover); }
.pv-home .pv-example-result-play img { object-fit:cover; }
.pv-home--recent .pv-home-template .pv-example-output-stage { aspect-ratio:288/106; }
.pv-home-recent { gap:12px; grid-template-columns:40.28% minmax(0,1fr); position:relative; }
.pv-home-recent .pv-example-output-stage,.pv-home-placeholder { aspect-ratio:116/76; border-radius:8px; z-index:1; }
.pv-home-meta { display:flex; flex-direction:column; justify-content:space-around; align-self:stretch; }
.pv-home-meta > div,.pv-home-detail { display:flex; align-items:center; gap:4px; }
.pv-home-detail,.pv-home-meta > div:last-child { justify-content:space-between; }
.pv-home-detail::after { content:''; position:absolute; inset:0; border-radius:16px; }
.pv-home-detail strong { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pv-home-detail .pv-badge { border-radius:7px; padding:2px 8px; font-size:11px; flex:none; }
.pv-home-meta > div button { position:relative; z-index:1; }
.pv-home-meta > div { overflow-wrap:anywhere; }
.pv-home-meta > div:last-child { font-size:11px; }
@container pv-task-surface (min-width:580px) {
  .pv-home { gap:18px; }
  .pv-home-key { margin-bottom:-4px; }
  .pv-home-options { grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
  .pv-home-options button:not(.pv-button) { grid-template-columns:1fr; padding:9px 11px; min-height:102px; gap:3px; }
  .pv-home-options button::after { top:21px; }
  .pv-home-options button > span { grid-row:auto; height:32px; width:32px; margin-bottom:3px; }
  .pv-home-template { grid-template-columns:57.1918% minmax(0,1fr); padding:11px; gap:18px; }
  .pv-home--recent .pv-home-template { grid-template-columns:48.2877% minmax(0,1fr); }
  .pv-home-template-info { display:flex; padding:0; flex-direction:column; align-items:start; height:100%; padding-block:8px; }
  .pv-home-template-info strong { font-size:18px; line-height:24px; }
  .pv-home-template-info p,.pv-home-meta > div:last-child span { display:block; }
  .pv-home-template-info .pv-button { margin-top:auto; min-width:119px; min-height:36px; }
  .pv-home-recent { grid-template-columns:34.014% 1fr; gap:14px; }
  .pv-home-recent .pv-example-output-stage,.pv-home-placeholder { aspect-ratio:200/112; }
  .pv-home-template .pv-example-output-stage { aspect-ratio:334/184; }
  .pv-home--recent .pv-home-template .pv-example-output-stage { aspect-ratio:282/156; }
  .pv-home .pv-home-template .pv-button--primary { min-height:36px; }
}
.pv-panel__identity > .pv-logo,.pv-launch .pv-logo,.pv-sidebar-logo .pv-logo { background-image:var(--pv-logo-light); }
.pv-panel__identity > .pv-logo { background-size:26px; }
.pv-panel__identity .pv-panel__credits { align-self:start; margin-top:7px; }
.pv-panel__header .pv-switch--tab .pv-choice { min-width:40px; padding-inline:6px; font-weight:400; }
.pv-panel__header .pv-switch--tab .pv-choice[aria-selected=true] { font-weight:600; }
.pv-panel__header .pv-switch--tab .pv-choice::after { inset-inline:6px; }
.pv-panel__header .pv-switch--tab { gap:15px; }
.pv-launch {height:100%;flex:1;min-width:0;overflow:auto;container-type:inline-size;background:var(--pv-head)}
.pv-start {width:min(696px,100% - 32px);margin:clamp(22px,6vh,62px) auto 40px;line-height:1.5}
.pv-start :is(h1,h2,p){margin:0}
.pv-start h1{font-size:24px;letter-spacing:-.7px}
.pv-start h2{font-size:18px}
.pv-start p,.pv-start small,.pv-start footer{color:var(--pv-subtle);font-size:13px}
.pv-start a{color:inherit;text-decoration:none}
.pv-start a:hover{color:var(--pv-brand)}
.pv-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.pv-row>:first-child{margin-right:auto}
.pv-start header{display:flex;align-items:center;gap:14px;margin-bottom:30px}
.pv-start header>div{flex:1}
.pv-start header .pv-logo{background-size:44px}
.pv-start .pv-acct{padding:18px;border:1px solid var(--pv-line);border-radius:16px;background:var(--pv-surface)}
.pv-acct>.pv-row+.pv-row{margin-top:14px;padding-top:14px;border-top:1px solid var(--pv-divider)}
.pv-acct b{font-size:20px;color:light-dark(#a96300,#ffcb70);margin-left:12px}
.pv-start .pv-settings{margin-top:16px}
.pv-start .pv-version{margin:6px 0 34px}
.pv-start-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:15px 0 22px}
.pv-start-grid button{margin:0;padding:0;border:1px solid var(--pv-line);border-radius:16px;overflow:hidden;font:inherit;text-align:left;color:inherit;cursor:pointer;background:var(--pv-surface);transition:border-color .15s}
.pv-start-grid button:hover:not(:disabled){border-color:var(--pv-focus)}
.pv-start-grid button:focus-visible{outline:2px solid var(--pv-focus);outline-offset:2px}
.pv-start-grid button:disabled{cursor:default}
.pv-start-grid .pv-row{padding:12px 14px 4px}
.pv-start-grid strong{display:flex;align-items:center;gap:8px;font-size:14px}
.pv-start-grid small{display:block;margin:0 14px 14px}
.pv-start-grid em{color:var(--pv-brand);font-weight:500;font-size:12px;font-style:normal}
.pv-scene-img{display:flex;height:116px;background:linear-gradient(120deg,#667c9c,#caa586);position:relative}
.pv-scene-img img{object-fit:cover;min-width:0;width:100%;height:100%}
.pv-scene-img>img+img{border-left:2px solid white}
.pv-scene-img>span{flex:1}
.pv-scene-img i{position:absolute;display:flex;right:12px;bottom:10px;gap:3px}
.pv-scene-img i img{width:30px;height:36px;border:1px solid white;border-radius:6px}
.pv-start footer{display:flex;gap:24px}
@container(max-width:619px){.pv-start-grid{grid-template-columns:1fr}.pv-start header{gap:6px;flex-wrap:wrap}.pv-start header>div{min-width:145px}.pv-start .pv-acct{padding:12px}.pv-start .pv-acct .pv-row>div{flex-basis:100%}.pv-start .pv-version{margin-bottom:20px}}
.pv-panel__subtitle a { color:inherit; text-decoration:none; }
.pv-panel__subtitle a:hover { text-decoration:underline; }
.pv-home .pv-example-output-stage:has(video[controls]) { aspect-ratio:16/9; }
.pv-sidebar-logo { position:relative; isolation:isolate; }
.pv-sidebar-logo[data-open="true"]::before { content:''; position:absolute; inset:-5px; border-radius:7px; background:var(--pv-hover); z-index:-1; }
.pv-sidebar-logo[data-missing="true"]::after { content:''; position:absolute; right:-3px; top:-2px; width:6px; height:6px; border-radius:50%; background:var(--pv-warning); }
.pv-home .pv-template-link:not(.pv-button) { grid-column:1; min-width:0; }
.pv-home .pv-template-link:hover { text-decoration:underline; }
.pv-home-template-info p { margin:12px 0 8px; font-size:13px; line-height:21px; }
.pv-home-options button > span { background:light-dark(#f6f7f8,#2c2c2e); }
.pv-home-config { display:grid; gap:16px; padding:15px 13px; }
.pv-home-config h2,.pv-home-config p { margin:0; }
.pv-home-config h2 { font-size:18px; line-height:26px; }
.pv-home-config .pv-field { display:grid; gap:8px; }
.pv-home-config .pv-settings-input { height:40px; }
.pv-home-config p { font-size:12px; line-height:18px; }
.pv-home-config .pv-actions { justify-content:flex-start; gap:8px; }
.pv-home-config .pv-button--primary { min-width:96px; }

.pv-home-result { display:grid; min-width:0; gap:20px; padding-top:5px; }
.pv-home-result .pv-example-detail-header { width:min(100%,569px); margin-inline:auto; }
.pv-home-result .pv-example-detail-header h3 { font-size:20px; font-weight:650; }
.pv-home-result .pv-button--secondary { background:var(--pv-soft); color:var(--pv-muted); border-color:transparent; }
.pv-home-result .pv-example-output-stage { max-width:569px; margin-inline:auto; }
.pv-home-result .pv-recreate-button { width:100%; max-width:569px; margin-inline:auto; min-height:36px; }
.pv-home-result section { width:min(100%,569px); margin:20px auto 0; }
.pv-home-result h4 { margin:0 0 10px; font-size:14px; line-height:21px; }
.pv-speech-original { display:flex; align-items:center; gap:10px; text-decoration:none; color:var(--pv-text); border-radius:8px; padding:8px; background:var(--pv-soft); font-size:12px; }
.pv-speech-original .pv-card-thumb { width:60px; height:36px; }
.pv-speech-original > span:last-child { margin-left:auto; color:var(--pv-brand); }
.pv-home-frames { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
.pv-home-frames > * { min-width:0; display:grid; gap:8px; text-decoration:none; color:var(--pv-muted); font-size:12px; }
.pv-home-frame { position:relative; display:block; aspect-ratio:150/78; overflow:hidden; border-radius:8px; background:var(--pv-example-cover); }
.pv-home-frame img { display:block; width:100%; height:100%; object-fit:cover; }
.pv-home-frames a:focus-visible { outline:1px solid var(--pv-focus); outline-offset:2px; }

.pv-root.pv-creation {
  --paper:light-dark(#fff,#202022); --hint:light-dark(#666d78,#b0b5bd); --fg:light-dark(#111317,#f2f3f5);
  --line:light-dark(#e0e4eb,#3e4046); --soft:light-dark(#f3f5f7,#2e3034);
  --blue:light-dark(#4573ef,#88afff); --faint:light-dark(#ecf2ff,#283550);
  font:14px/1.55 "PingFang SC","Plus Jakarta Sans",-apple-system,system-ui,sans-serif;
  -webkit-font-smoothing:antialiased; color:var(--fg);background:var(--paper);
  box-sizing:border-box;width:calc(100% - 32px);max-width:712px;min-width:0;margin:8px auto;
  position:relative;border:1px solid var(--line);border-radius:19px;container:creation / inline-size;
  box-shadow:0 6px 26px #202d4610,0 1px 4px #29374d08;
}
:is(body[data-ds-dark-theme],[data-theme="dark"],.theme-dark,:root.dark) .pv-creation {box-shadow:0 5px 28px #0002}
.pv-creation:focus-within {border-color:color-mix(in srgb,var(--blue) 37%,var(--line))}
.pv-creation :is(button,input,textarea) {font:inherit;color:inherit;border:0;margin:0;padding:0;background:none}
.pv-creation button {display:inline-flex;align-items:center;justify-content:center;cursor:pointer;gap:5px;white-space:nowrap;flex-shrink:0;-webkit-tap-highlight-color:transparent}
.pv-creation :is(button,input,textarea,audio):focus-visible {outline:2px solid var(--blue);outline-offset:2px}
.pv-creation button:disabled {cursor:default;opacity:.4}
.pv-create-row,.pv-card-tools,.pv-card-assets {display:flex;align-items:center;min-width:0}
.pv-create-top {min-height:40px;margin:10px 12px 0 13px;gap:9px}
.pv-create-mark {width:20px;height:22px;object-fit:contain;flex:none}
.pv-glyph {display:inline-block;width:16px;height:16px;flex:none;vertical-align:middle;background:currentColor;mask:var(--glyph) center / contain no-repeat}
.pv-creation .pv-create-mode {font-weight:600;font-size:13px;gap:4px}
.pv-create-mode .pv-glyph {width:13px;color:var(--hint)}
.pv-create-pop .pv-mode-en {font-size:11px;margin-left:7px;color:var(--hint)}
.pv-create-pop .pv-label-wrap {display:inline-flex;align-items:baseline}
.pv-create-divider {width:1px;height:17px;margin:0 4px;background:var(--line);flex:none}
.pv-card-assets,.pv-card-tools {overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}
.pv-card-assets{gap:2px}
.pv-card-assets .pv-frame-short {display:none}
@container creation (max-width:525px) {
 .pv-card-assets .pv-frame-full {display:none}
 .pv-card-assets .pv-frame-short {display:inline}
}
@container creation (max-width:415px) {
 .pv-card-assets .pv-frame-short {display:none}
 .pv-create-top:has(.pv-frame-short) {gap:5px}
}
.pv-creation .pv-create-asset {padding:3px 7px 3px 3px;gap:6px;background:var(--soft);border-radius:8px;font-size:12px}
.pv-card-thumb {display:grid;place-items:center;width:39px;height:27px;border-radius:5px;overflow:hidden;background:linear-gradient(135deg,light-dark(#e5edfc,#25344c),light-dark(#f5e9f5,#402e42))}
.pv-card-thumb img {width:100%;height:100%;object-fit:cover;display:block;border-radius:5px}
.pv-card-thumb img:not([data-ready=true]) {visibility:hidden}
.pv-creation .pv-create-swap {display:grid;place-content:center;gap:0;width:24px;height:30px;line-height:0;color:var(--hint)}
.pv-create-swap .pv-glyph {width:14px;height:11px}
.pv-create-swap .pv-glyph+.pv-glyph {transform:rotate(180deg);margin-top:-4px}
.pv-creation .plain {height:28px;min-width:28px;padding:0 5px;border-radius:8px;color:var(--hint);font-size:12px}
.pv-creation .exit {width:27px;min-width:0;margin-left:auto;padding:0}
.pv-creation :is(.plain,.pv-create-asset):hover {background:var(--soft);color:var(--fg)}
.pv-creation .pv-create-swap:hover {color:var(--fg)}
.pv-create-body {margin:14px 16px 17px;min-height:47px}
.pv-creation textarea {display:block;resize:none;width:100%;line-height:1.65;field-sizing:content;overflow-wrap:anywhere;overflow-y:auto}
.pv-creation .pv-create-body textarea {min-height:47px;max-height:min(151px,max(47px,24vh));font-size:14px;outline:0}
.pv-creation :is(input,textarea)::placeholder {color:var(--hint);opacity:.82}
.pv-create-summary {display:flex;gap:10px;align-items:center;min-height:46px;font-size:13px;color:var(--hint)}
.pv-create-body:has(.pv-create-summary){margin:14px 16px 17px;min-height:46px}
.pv-audio-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:38%}
.pv-create-summary:has(.pv-audio-name){color:var(--fg)}
.pv-wave{flex:1;display:flex;gap:2px;align-items:center;height:22px;overflow:hidden}
.pv-wave:empty{border-top:1px solid var(--line);height:1px}
.pv-wave i{min-width:1px;flex:1;border-radius:2px;opacity:.68}
.pv-create-actions {gap:6px;margin:0 11px 11px 12px;min-height:34px}
.pv-card-tools {flex:0 1 auto;gap:6px;padding:2px 0 2px 2px}
.pv-create-actions:not(:has(.pv-total)) .send {margin-left:auto}
.pv-creation .pv-param {min-height:29px;background:var(--soft);border-radius:8px;font-size:12px;gap:4px;padding:0 9px;font-weight:500;max-width:100%}
.pv-param>span:not(.pv-glyph){overflow:hidden;text-overflow:ellipsis}
.pv-param .pv-glyph,.pv-field-val .pv-glyph {width:13px;opacity:.8}
.pv-param.audio .pv-glyph {width:15px;height:15px}
.pv-creation .pv-param:is(:hover,[aria-pressed=true],[aria-expanded=true]),.pv-creation .pv-more[aria-expanded=true] {color:var(--blue);background:var(--faint)}
.pv-creation .pv-more {padding:0 6px}
.pv-more .pv-glyph {width:17px;height:17px}
.pv-creation .send {width:33px;height:33px;border-radius:50%;background:light-dark(#4475f0,#89afff);color:light-dark(white,#132446)}
.send .pv-glyph {width:19px;height:19px}
.pv-creation .pv-card-tools button:focus-visible,.pv-creation .pv-card-assets button:focus-visible {outline-offset:-2px}
.pv-creation .pv-create-note {margin:0 16px 10px;font-size:12px;color:var(--hint);overflow-wrap:anywhere}
.pv-creation [role=alert] {color:light-dark(#a5452b,#ffb497)}
.pv-creation .pv-create-note.is-hint {color:var(--hint)}
.pv-create-pop .pv-pop-group {padding:10px 9px 4px}
.pv-create-pop .pv-pop-group:first-child {padding-top:6px}
.pv-create-pop.pv-mode-tiles {width:min(472px,calc(100vw - 16px));padding:6px 10px 10px}
.pv-mode-tiles .pv-pop-group {padding:10px 2px 5px}
.pv-mode-tiles .pv-pop-group:first-child {padding-top:6px}
.pv-mode-tiles .pv-tile-grid {display:grid;grid-template-columns:repeat(auto-fill,minmax(102px,1fr));gap:6px}
.pv-mode-tiles .pv-tile-grid button {display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;width:auto;min-width:0;min-height:62px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--soft);text-align:left;white-space:normal}
.pv-mode-tiles .pv-tile-grid button:hover {border-color:color-mix(in srgb,var(--blue) 45%,var(--line));background:var(--soft)}
.pv-mode-tiles .pv-tile-grid button[aria-pressed=true] {border-color:var(--blue);background:var(--faint)}
.pv-mode-tiles .pv-tile-icon {display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;margin-bottom:2px;border-radius:7px;background:var(--paper);color:var(--fg)}
.pv-mode-tiles button[aria-pressed=true] .pv-tile-icon {color:var(--blue)}
.pv-mode-tiles .pv-tile-name {font-size:13px;font-weight:500;line-height:18px;color:var(--fg)}
.pv-mode-tiles button[aria-pressed=true] .pv-tile-name {color:var(--blue)}
.pv-mode-tiles .pv-tile-desc {font-size:11px;line-height:15px;color:var(--hint);overflow-wrap:anywhere}
.pv-creation .pv-options {margin:0 13px 11px;display:flex;flex-direction:column;gap:10px;border-radius:10px;padding:12px;background:var(--soft);min-width:0;max-height:min(390px,max(90px,100dvh - 324px));overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;font-size:12px}
.pv-options>* {flex-shrink:0}
.pv-creation .pv-fc,.pv-creation .pv-half {display:flex;align-items:center;gap:9px;min-width:0}
.pv-fc>.pv-lab {color:var(--hint);width:62px;flex:none}
.pv-creation .pv-half {gap:22px}
.pv-half .pv-fc:first-child{flex:1}
.pv-half .pv-fc:nth-child(2) .pv-lab{width:auto}
.pv-creation :is(.pv-field-val,.pv-segments,.pv-fc input,.pv-fc textarea) {display:flex;align-items:center;gap:6px;min-width:0;min-height:31px;flex:1;padding:0 10px;background:var(--paper);border:1px solid var(--line);border-radius:8px;font-size:12px}
.pv-creation .pv-field-val {justify-content:space-between}
.pv-field-val .pv-glyph {width:14px;color:var(--hint)}
.pv-field-val span:first-child {white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-options .pv-fc .pv-segments {gap:1px;padding:2px;min-height:32px;background:transparent}
.pv-segments button {flex:1;min-height:26px;border-radius:6px;color:var(--hint);line-height:20px;font-size:12px}
.pv-segments button[aria-pressed=true] {background:var(--paper);box-shadow:0 1px 3px #0001;font-weight:550;color:var(--fg)}
.pv-creation .pv-toggle {border-radius:12px;width:32px;height:18px;padding:2px;background:var(--line);justify-content:flex-start;margin-left:auto}
.pv-toggle:before {content:'';width:14px;height:14px;background:white;border-radius:50%;box-shadow:0 1px 2px #0002}
.pv-toggle[aria-checked=true] {background:var(--blue);justify-content:flex-end}
.pv-creation .pv-fold {background:var(--paper);border:1px solid var(--line);border-radius:9px;margin-left:71px;display:flex;flex-direction:column;gap:5px;padding:5px;height:106px;overflow:auto;scrollbar-width:thin}
.pv-fold button {justify-content:space-between;min-height:28px;font-size:12px;padding:4px 9px;border-radius:6px}
.pv-fold button>span {min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-fold button:hover {background:var(--soft)}
.pv-creation .pv-fold [aria-pressed=true] {background:var(--faint);color:var(--blue)}
.pv-creation .pv-fc textarea {display:block;padding:6px 10px;max-height:100px}
.pv-creation .pv-create-pop {position:fixed;inset:auto;z-index:50;margin:0;padding:5px;border:1px solid var(--line);background:var(--paper);color:var(--fg);border-radius:12px;box-shadow:0 8px 30px #0002;max-height:min(350px,65vh);max-width:calc(100vw - 16px);overflow:auto;overscroll-behavior:contain}
.pv-creation .pv-model-pop {box-sizing:border-box;width:96px;padding:4px;border-radius:10px;box-shadow:0 4px 16px #0002}
.pv-creation .pv-model-pop button {min-width:0;min-height:32px;border-radius:6px;font-size:12px;padding:0 9px}
.pv-model-pop button:focus-visible {outline-offset:-2px}
@media(prefers-reduced-motion:no-preference){
  .pv-model-pop:popover-open {animation:pv-model-in 125ms ease-out}
  @keyframes pv-model-in {from{opacity:0;transform:translateY(4px)}}
}
.pv-create-pop strong {display:block;padding:6px 9px;color:var(--hint);font-weight:500;font-size:12px}
.pv-create-pop button {display:flex;min-width:132px;width:100%;justify-content:space-between;padding:0 10px;min-height:32px;border-radius:7px;font-size:13px}
.pv-create-pop button:hover {background:var(--soft)}
.pv-create-pop button[aria-pressed=true] {background:var(--faint);color:var(--blue)}
.pv-picker-grid {display:grid;gap:4px;grid-template-columns:repeat(var(--cols),minmax(40px,1fr))}
.pv-picker-grid button {min-width:40px;padding:0 5px;font-size:12px;border:1px solid var(--line);justify-content:center}
.pv-creation .pv-viewer {margin:auto;background:var(--paper);color:var(--fg);border:1px solid var(--line);border-radius:16px;width:min(540px,94vw);max-height:90vh;padding:16px}
.pv-viewer::backdrop {background:#09091070}
.pv-viewer :is(img,video,audio) {display:block;width:100%;max-height:58vh;object-fit:contain;border-radius:9px}
.pv-viewer footer {display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.pv-create-strip {display:flex;gap:5px;min-width:0;overflow:auto}
.pv-create-strip button {width:36px;height:30px;border-radius:6px;background:var(--paper)}
.pv-create-strip img {width:100%;height:100%;object-fit:cover;border-radius:6px}
.pv-create-strip button[aria-pressed=true]{outline:2px solid var(--blue);outline-offset:-2px}
.pv-options small,.pv-card-tools small {font-size:12px;line-height:20px;color:var(--hint)}
.pv-options small:empty{display:none}
@container creation (width <= 395px) {
  .pv-create-top {margin-left:10px;gap:5px;margin-right:8px}
  .pv-create-actions:has(.pv-create-model) .pv-card-tools .pv-param {padding-inline:5px;gap:2px}
  .pv-create-actions:has(.pv-ratio) .pv-audio-label {display:none}
  .pv-create-actions:has(.pv-create-model) .pv-more {min-width:25px;padding:0 3px}
  .pv-create-mark {width:17px}
  .pv-card-thumb {width:31px;height:24px}
  .pv-creation .pv-create-asset {gap:4px;padding-right:5px;font-size:11px}
  .pv-create-divider{margin-inline:1px}
  .pv-create-actions {gap:4px;margin-left:9px}
  .pv-card-tools{gap:4px}
  .pv-creation .pv-param{padding:0 7px}
  .pv-create-body {margin:11px 13px 14px}
  .pv-creation .exit {width:22px}
  .pv-creation .pv-create-swap {width:20px}
  .pv-creation .pv-half {gap:10px;flex-wrap:wrap}
  .pv-half .pv-fc:first-child {flex-basis:100%}
  .pv-half .pv-fc:nth-child(2){width:100%;justify-content:space-between}
  .pv-fc>.pv-lab{width:57px}
  .pv-creation .pv-fold{margin-left:66px}
  .pv-creation .pv-options {margin-inline:10px;padding:10px}
}
@container creation (width < 320px) {
  .pv-asset-name,.pv-param.audio .pv-audio-label {display:none}
  .pv-creation .pv-param{padding:0 6px}
  .pv-create-actions{margin-right:8px}
  .pv-creation .send{height:30px;width:30px}
  .pv-create-top{gap:4px}
}
@container creation (width < 275px){
  .pv-create-top .pv-create-mark,.pv-create-top .pv-create-divider{display:none}
  .pv-create-top .pv-create-mode{max-width:calc(100% - 76px)}
  .pv-create-top .pv-create-mode span:first-child{overflow:hidden;text-overflow:ellipsis}
  .pv-create-top{margin-inline:6px}
}
@container creation (width < 258px) {
  .pv-creation .pv-fc:has(>.pv-segments,>.pv-field-val){flex-direction:column;align-items:stretch;gap:4px}
  .pv-creation .pv-fc>.pv-lab{width:auto}
  .pv-creation .pv-fold{margin-left:0}
  .pv-creation .pv-segments button {white-space:normal;overflow-wrap:anywhere;font-size:11px;line-height:15px}
  .pv-creation .pv-fold button {padding-inline:4px}
  .pv-creation .pv-fc>.pv-segments,.pv-creation .pv-fc>.pv-field-val{flex:auto}
}
@media(max-height:540px){
  .pv-create-body{margin-block:6px}
  .pv-creation .pv-create-body textarea{max-height:64px}
  .pv-creation .pv-options{max-height:clamp(68px,calc(100dvh - 280px),195px)}
}
.pv-settings-seat{width:100%;flex:none}
.pv-settings-seat:not(:empty){height:100%;overflow:auto}
.pv-settings-seat:not(:empty) ~ :is(.pv-panel__header,.pv-panel__scroll){display:none}
.pv-creation.pv-compact-settings{width:100%;margin:0;border:none;border-radius:0;box-shadow:none;min-height:100%}
.pv-compact-settings header {display:flex;align-items:center;justify-content:space-between;font-weight:600;padding:10px}
.pv-compact-settings .pv-options {max-height:none}
.pv-card-thumb video {width:100%;height:100%;object-fit:cover}
.pv-creation .pv-full{margin:0 14px 13px;background:var(--soft);border-radius:11px;padding:12px;display:grid;gap:10px;max-height:min(365px,max(85px,100dvh - 426px));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;font-size:12px}
.pv-creation .pv-full .shared,.pv-creation .pv-full .ctrl,.pv-creation .pv-full .setting,.pv-creation .pv-full .qty,.pv-creation .pv-full .seconds,.pv-creation .pv-full .strip4,.pv-creation .pv-full .inlineChoice{display:flex;align-items:center;gap:9px;min-width:0}
.pv-creation .pv-full .ctrl{display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px}
.pv-creation .pv-full .lab{font-size:12px;line-height:18px;font-weight:400;color:var(--hint);white-space:nowrap}
.pv-creation .pv-full .qty{gap:2px;width:100%;max-width:208px;border-radius:8px;background:var(--paper);border:1px solid var(--line);padding:2px}
.pv-creation .pv-full .qty button{flex:1;min-height:26px;padding:0 4px;border-radius:6px;line-height:18px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--hint)}
.pv-creation .pv-full .qty [aria-pressed=true],.pv-creation .pv-full .inlineChoice [aria-pressed=true]{color:var(--blue);background:var(--faint);font-weight:600}
.pv-creation .pv-full .qty button:hover,.pv-creation .pv-full .inlineChoice button:hover{color:var(--blue)}
.pv-creation .pv-full .qty button:focus-visible{outline-offset:0}
.pv-creation .pv-full .pv-exclude{width:100%;display:block;min-height:32px;max-height:76px;margin:0;padding:5px 10px;font-size:12px;line-height:20px;border:1px solid var(--line);background:var(--paper);border-radius:8px}
.pv-creation .pv-full .pv-exclude:focus,.pv-creation .pv-full .seconds:focus-within{border-color:var(--blue)}
.pv-creation .pv-full .inlineChoice{gap:4px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.pv-creation .pv-full .inlineChoice button,.pv-creation .pv-full .qualityPick,.pv-creation .pv-full .audioPick{min-height:30px;font-size:12px;line-height:18px;border:1px solid var(--line);background:var(--paper);border-radius:7px;gap:4px;padding:0 8px;white-space:nowrap}
.pv-creation .pv-full .inlineChoice button{padding:0 2px}
.pv-creation .pv-full .inlineChoice [aria-pressed=true],.pv-creation .pv-full .qualityPick[aria-expanded=true]{color:var(--blue);border-color:color-mix(in srgb,var(--blue) 38%,transparent);background:var(--faint);font-weight:500}
.pv-creation .pv-full .qualityPick{min-width:78px;justify-content:space-between}
.pv-creation .pv-full .qualityPick .pv-glyph{width:13px;color:var(--hint)}
.pv-creation .pv-full .qualityPick[aria-expanded=true] .pv-glyph{transform:rotate(180deg)}
.pv-creation .pv-full .audioPick{width:65px}
.pv-creation .pv-full .audioPick .pv-glyph{width:15px}
.pv-creation .pv-full .audioPick[aria-pressed=true]{color:var(--blue)}
.pv-creation .pv-full .seconds{background:var(--paper);border-radius:8px;border:1px solid var(--line);height:31px;flex:none;gap:0;padding-right:7px;color:var(--hint);font-size:12px}
.pv-creation .pv-full .seconds input{padding:0;width:35px;font-size:13px;font-variant-numeric:tabular-nums;color:var(--fg);font-weight:500;outline:none;background:none;border:none;text-align:center}
.pv-creation .pv-full .slide{flex:1;display:block;height:30px;appearance:none;-webkit-appearance:none;margin:0;padding:0;min-width:28px;width:0;border:0;background:linear-gradient(to right,var(--blue) var(--fill),var(--track) var(--fill)) center/100% 4px no-repeat;--track:light-dark(#d6dce5,#51555e);cursor:pointer}
.pv-creation .pv-full .slide::-webkit-slider-thumb{appearance:none;width:14px;height:14px;border:2px solid var(--blue);background:var(--paper);border-radius:50%;box-shadow:0 1px 4px #212f4824}
.pv-creation .pv-full .slide::-moz-range-thumb{width:11px;height:11px;border:2px solid var(--blue);background:var(--paper);border-radius:50%}
.pv-creation .pv-full .slide:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px color-mix(in srgb,var(--blue) 25%,transparent)}
.pv-creation .pv-full .strip4{flex:1;gap:9px}
.pv-creation .pv-full .track{display:flex;flex:1;gap:9px;align-items:center;min-width:0}
.pv-creation .pv-full .edge{font-size:11px;color:var(--hint);font-variant-numeric:tabular-nums}
.pv-creation .pv-full .err{font-size:12px;color:light-dark(#a43b2c,#ffb49b);grid-column:1/-1}
.pv-creation .pv-full .seconds:has([aria-invalid=true]){border-color:#e37065}
.pv-creation .pv-full .items{display:grid;gap:8px}
.pv-creation .pv-full .items:not(.single){border-top:1px solid var(--line);padding-top:10px}
.pv-creation .pv-full .subchoices{grid-column:2/-1}
.pv-creation .pv-full .ctrl:has(.err:not(:empty)){row-gap:5px}
.pv-creation .pv-full .err:empty{display:none}
.pv-creation .pv-full .ctrl .lab{align-self:center}
.pv-creation .pv-full .pv-frames{grid-template-columns:repeat(4,minmax(0,1fr))}
.pv-creation .pv-full .neg{align-items:start}
.pv-creation .pv-full .neg .lab{padding-top:6px;align-self:start}
.pv-creation .pv-full .single .ctrl{gap:10px}
.pv-creation .pv-full .qty button{max-width:60px}
@container creation (min-width:620px){.pv-creation .pv-full .pv-frames{grid-template-columns:repeat(8,minmax(0,1fr))}}
@container creation (max-width:395px){
 .pv-creation .pv-full{margin-inline:11px;gap:9px;padding:10px}
 .pv-creation .pv-full .ctrl{grid-template-columns:60px minmax(0,1fr);gap:7px}
 .pv-creation .pv-full .qualityPick{min-width:61px;padding:0 5px;gap:2px}
 .pv-creation .pv-full .strip4{gap:6px}
 .pv-creation .pv-full .audioPick{width:31px}
 .pv-creation .pv-full .audioPick span{display:none}
 .pv-creation .pv-full .seconds input{width:28px}
 .pv-creation .pv-full .seconds{padding-right:5px}
 .pv-creation .pv-full .strip4 .edge{display:none}
 .pv-creation .pv-full .subchoices{grid-column:1/-1}
}
@container creation (max-width:319px){
 .pv-creation .pv-full .ctrl{grid-template-columns:1fr;gap:5px}
 .pv-creation .pv-full .neg .lab{padding-top:0}
 .pv-creation .pv-full .qty{max-width:none}
}
@container creation (max-width:244px){
 .pv-creation .pv-full .strip4{display:grid;grid-template-columns:1fr auto}
 .pv-creation .pv-full .strip4 .track{grid-column:1/-1;grid-row:2}
 .pv-creation .pv-full .inlineChoice{grid-template-columns:repeat(2,minmax(0,1fr))}
 .pv-creation .pv-full .pv-frames{grid-template-columns:repeat(2,minmax(0,1fr))}
}
.pv-creation .pv-full {grid-template-columns:minmax(0,1fr);grid-auto-rows:max-content;box-sizing:border-box}
.pv-full * {box-sizing:border-box}
.pv-creation .pv-full .pv-exclude {field-sizing:fixed;resize:none;height:32px;overflow:auto;color:var(--fg)}
/* Include the space below the prompt in the animated height. */
.pv-creation .pv-create-body {margin-bottom:0}
.pv-card-panel,.pv-card-panel-content {display:flow-root;min-width:0}
.pv-card-panel {overflow:clip;--idle-gap:17px}
@container creation (width <= 395px) {
  .pv-card-panel {--idle-gap:14px}
}
.pv-create-body:has(.pv-create-summary)+.pv-card-panel {--idle-gap:17px}
@media(max-height:540px){
  .pv-create-body:not(:has(.pv-create-summary))+.pv-card-panel {--idle-gap:6px}
}
.pv-card-panel-content {padding-top:var(--idle-gap)}
.pv-card-panel-content:has(.pv-full) {padding-top:13px}
.pv-card-panel[aria-hidden=true] {height:var(--idle-gap);pointer-events:none}
@media(prefers-reduced-motion:no-preference){
  .pv-create-actions .pv-param,.pv-create-actions .pv-more {transition:background-color 120ms,color 120ms}
  .pv-card-tools .pv-param[aria-expanded]>.pv-glyph {transition:transform 160ms ease-out}
  .pv-card-tools .pv-param[aria-expanded=true]>.pv-glyph {transform:rotate(180deg)}
}
.pv-creation .pv-full .slide {cursor:pointer}
.pv-creation .pv-full .items {grid-template-columns:minmax(0,1fr)}
.pv-creation .pv-full .audioPick .pv-glyph {display:inline-block}
.pv-creation .pv-total {white-space:nowrap;flex:none;font-size:12px;color:var(--hint);padding:0 3px}
.pv-creation .pv-full .qty button {flex:1 1 0;min-width:0}
.pv-creation .pv-full .pv-apply {width:28px;height:30px;border-radius:7px;background:var(--faint);color:var(--blue)}
.pv-creation .pv-full .pv-apply .pv-glyph {width:16px}
.pv-creation .pv-full .track:has(.pv-apply) {flex-wrap:wrap}
.pv-creation .pv-full .track:has(.pv-apply) .slide {min-width:60px}
.pv-creation .pv-full .inlineChoice button {min-width:0}
.pv-creation .pv-full .pv-frames {grid-template-columns:repeat(auto-fit,minmax(46px,1fr))}
.pv-creation .pv-full .pv-frames button {min-width:0}
.pv-creation .pv-full .qualityPick {font-variant-numeric:tabular-nums}
.pv-creation .pv-full .pv-glyph {height:15px}
.pv-creation .pv-full .seconds input {min-width:0}
.pv-creation .pv-full .strip4 {min-width:0}
.pv-creation .pv-full .setting {min-width:0}
.pv-creation .pv-full .qualityPick,.pv-creation .pv-full .audioPick {flex:none}
.pv-creation .pv-full .pv-mixed {color:var(--hint);font-size:11px}
.pv-creation .pv-full .track.pv-unset .slide {opacity:.55}
.pv-creation .pv-full .track:has(+.err),.pv-creation .pv-full .strip4:has(.err),.pv-creation .pv-full .setting:has(.err){flex-wrap:wrap}
.pv-creation .pv-full .err{flex:1 0 100%;white-space:normal;overflow-wrap:anywhere}
.pv-creation .pv-full .strip4:has(.err) .track{flex-basis:65%}
.pv-creation .pv-full .ctrl:has(.err){align-items:start}
.pv-creation .pv-full .inlineChoice button{white-space:nowrap}
.pv-creation .pv-full .lab{white-space:normal;overflow-wrap:anywhere}
.pv-creation .pv-full .track{min-width:0}
.pv-creation .pv-full .pv-exclude:focus{outline:none}
.pv-creation .pv-total{font-variant-numeric:tabular-nums}
.pv-create-actions .pv-total {margin-left:auto}
@container creation (width <= 395px) {
 .pv-create-actions:has(.pv-total) .pv-card-tools {padding-right:2px}
 .pv-create-actions:has(.pv-total) .pv-card-tools .pv-param {padding:0 6px;font-size:12px;gap:3px}
 .pv-create-actions:has(.pv-total) .pv-more {min-width:25px;padding:0 3px}
}
@container creation (max-width:430px){
 .pv-create-actions .pv-vary-tail {display:none}
 .pv-create-actions:has(.pv-total) .pv-card-tools:has(.pv-create-model) .pv-param {padding:0 4px;gap:1px;font-size:11px}
 .pv-create-actions:has(.pv-total) .pv-card-tools:has(.pv-ratio) .pv-glyph {width:11px}
}
@container creation (width < 218px){
 .pv-create-actions:has(.pv-total) .pv-more {padding:0;width:20px;min-width:20px}
}
@container creation (max-width:395px){
 .pv-creation .pv-full .audioPick span:not(.pv-glyph){display:none}
 .pv-creation .pv-full .track{gap:5px}
 .pv-creation .pv-full .inlineChoice button {font-size:11px}
 .pv-creation .pv-total {font-size:11px;padding:0}
}
@container creation (max-width:258px){
 .pv-creation .pv-full .strip4{display:grid;grid-template-columns:1fr auto}
 .pv-creation .pv-full .strip4 .track{grid-column:1/-1;grid-row:2}
 .pv-creation .pv-full .track .edge{display:none}
 .pv-creation .pv-full .inlineChoice{grid-template-columns:repeat(2,minmax(0,1fr))}
 .pv-creation .pv-full .track:has(.pv-apply) .slide {flex:1 0 100%}
 .pv-creation .pv-full .seconds input{width:28px}
}
.pv-compact-settings .pv-full {max-height:none}
.pv-creation .pv-viewer {box-sizing:border-box;width:min(540px,calc(100vw - 32px));max-height:90dvh;overflow-y:auto}
.pv-viewer .pv-stage {position:relative;display:grid;place-items:center;aspect-ratio:16/9;max-height:min(58dvh,max(68px,calc(90dvh - 114px)));width:100%;overflow:hidden;border-radius:9px;background:var(--soft)}
.pv-viewer .pv-stage :is(img,video) {position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.pv-viewer .pv-stage audio {width:100%;min-width:0}
.pv-viewer .pv-stage[aria-busy=true]>* {visibility:hidden}
.pv-creation .pv-viewer header,.pv-creation .pv-viewer footer {display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px}
.pv-creation .pv-viewer header {height:24px;margin:0 0 12px;font-size:14px;font-weight:600}
.pv-viewer header strong {white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-viewer header button,.pv-viewer footer span {font-size:12px;font-weight:400;color:var(--hint)}
.pv-creation .pv-viewer footer .pv-param {min-height:32px;background:var(--fg);color:var(--paper);padding:0 15px}
.pv-card-thumb {position:relative;flex:none;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.pv-card-thumb .pv-showcase-media-placeholder {display:none}
.pv-card-thumb:has(:is(img,video):not([data-ready=true]):not([data-failed])):after,.pv-stage[aria-busy=true]:after {
 content:'';position:absolute;inset:0;background:linear-gradient(105deg,light-dark(#d9dfe8,#3f4249) 25%,light-dark(#eef2f7,#565a62) 47%,light-dark(#d9dfe8,#3f4249) 68%);background-size:230% 100%;animation:pvLoad 1.4s linear infinite}
@keyframes pvLoad{from{background-position:100% 50%}to{background-position:0 50%}}
@media(prefers-reduced-motion:reduce){.pv-card-thumb:after,.pv-stage:after{animation:none!important}}
.pv-card-thumb video:not([data-ready=true]){visibility:hidden}

/* The host owns bubble padding, message actions, timestamp and selection. */
:is(body[data-ds-dark-theme],[data-theme="dark"],.theme-dark,:root.dark) .pv-sent {color-scheme:dark}
.pv-sent {
  color-scheme:light;
  display:inline-block;vertical-align:top;width:528px;max-width:100%;min-width:0;container:sent / inline-size;
  color:light-dark(#161d29,#f3f4f7);--sub:light-dark(#58677e,#b6bbc5);--rule:light-dark(#2239531c,#ffffff1a);
  --tile:light-dark(#ffffffa6,#ffffff0e);--link:light-dark(#315db6,#98baff);
  font-size:14px;line-height:22px;text-align:left;white-space:normal;overflow-wrap:anywhere;
}
.pv-sent * {box-sizing:border-box}
.pv-sent :is(.pv-sent-head,.pv-sent-assets,.pv-sent-item,.pv-sent-row,.pv-sent-spec) {display:flex;align-items:center;min-width:0}
.pv-sent-head {gap:7px}
.pv-sent-head img {width:19px;height:20px;object-fit:contain;flex:none}
.pv-sent-head strong {font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-sent-head small {margin-left:auto;max-width:48%;color:var(--sub);font-size:12px;line-height:18px;text-align:right}
.pv-sent-spec,.pv-sent-row {font-size:12px;line-height:20px;color:var(--sub);font-variant-numeric:tabular-nums}
.pv-sent-spec {margin-top:5px;gap:2px 8px;flex-wrap:wrap}
.pv-sent-spec>span:not(:first-child):before {content:"·";margin-right:8px}
.pv-sent-row {justify-content:space-between;gap:8px;margin-top:8px}
.pv-sent-row b {font-weight:500;color:inherit;text-align:right}
.pv-sent-row>span:first-child {flex-shrink:0}
.pv-sent-assets {gap:7px;margin-top:12px;overflow:auto;scrollbar-width:thin;color:var(--sub);overscroll-behavior-x:contain}
.pv-sent button {font:inherit;font-size:12px;line-height:18px;cursor:pointer;background:none;border:0;margin:0;padding:0;color:inherit}
.pv-sent button:focus-visible {outline:2px solid var(--link);outline-offset:-2px}
.pv-sent button.pv-sent-item {border-radius:8px;padding:3px 9px 3px 3px;gap:7px;flex:none;background:var(--tile);white-space:nowrap;color:light-dark(#161d29,#f3f4f7)}
.pv-sent button.pv-sent-item:hover {color:var(--link)}
.pv-sent button.pv-sent-item:disabled {cursor:default;color:var(--sub)}
.pv-sent-thumb {display:grid;place-items:center;width:52px;height:34px;border-radius:6px;overflow:hidden;background:linear-gradient(130deg,#778fb142,#be88cf38)}
.pv-sent-thumb img {width:100%;height:100%;min-height:0;min-width:0;object-fit:cover}
.pv-sent-copy {display:block;margin-top:12px;border-top:1px solid var(--rule);padding-top:10px}
.pv-sent-text {display:block;line-height:22px;white-space:pre-wrap;overflow-wrap:anywhere}
.pv-sent-text.is-short {display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pv-sent button.pv-sent-fold {display:flex;align-items:center;gap:4px;margin-top:6px;color:var(--link)}
.pv-sent-fold .pv-glyph {width:13px;height:13px}
.pv-sent-fold[aria-expanded=true] .pv-glyph {transform:rotate(180deg)}
@container sent (max-width:360px){
 .pv-sent-thumb {width:43px;height:30px}
 .pv-sent-head {gap:6px}
 .pv-sent-spec {gap:3px 6px}
 .pv-sent-spec>span:not(:first-child):before {margin-right:6px}
}
/* Shared creation and message-editor surfaces. */
.pv-message {display:inline-block;vertical-align:top;max-width:100%;width:528px;white-space:normal}
.pv-message-edit {width:712px}
.pv-edit-anchor:empty{display:none}
.pv-edit-action {display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:12px;line-height:20px;background:none;border:none;color:light-dark(#315db6,#98baff);cursor:pointer;padding:2px 4px}
.pv-edit-action:disabled{opacity:.45;cursor:default}
.pv-creation.pv-v18 {--pad:15px;--soft:light-dark(#f1f3f6,#303135);--field:light-dark(#fff,#161617);--line:light-dark(#dce2ec,#42454e);--link:light-dark(#335ded,#99bbff);--hint:light-dark(#626d7d,#b2b7c3);--blue:light-dark(#365def,#8bb3ff);--faint:light-dark(#e9efff,#273651);border-radius:16px;padding:12px var(--pad) 13px;border-color:light-dark(#b8cafc,#536891);background:light-dark(white,#222225);font:14px/22px "PingFang SC",system-ui,sans-serif;white-space:normal;word-break:normal;max-height:calc(100dvh - 108px);overflow:auto;scrollbar-width:thin}
.pv-v18 .pv-create-top {margin:0 0 10px;min-height:24px;gap:7px;font-size:13px}
.pv-v18 .pv-create-top :is(strong,small) {min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-v18 .pv-create-top strong {font-size:14px;font-weight:600}
.pv-v18 .pv-create-top small {font-size:12px;color:var(--hint)}
.pv-v18 .pv-create-top .pv-create-mode {max-width:68%;overflow:hidden}
.pv-v18 .pv-edit-tag {margin-left:auto;color:var(--link);font-size:12px;white-space:nowrap}
.pv-v18 .pv-create-mark {width:19px;height:20px}
.pv-v18 .pv-create-body,.pv-v18 .pv-create-body:has(.pv-create-summary) {margin:0;min-height:0}
.pv-v18 .pv-create-body textarea {padding:9px 11px;border-radius:10px;min-height:66px;max-height:142px;line-height:22px;border:1px solid var(--line);background:var(--field);font-size:14px;box-sizing:border-box}
.pv-v18 .pv-create-body textarea:focus {border-color:var(--blue)}
.pv-creation .pv-new {display:inline-block;margin-left:5px;padding:0 5px;border-radius:999px;font-size:10px;line-height:15px;font-weight:600;letter-spacing:.02em;color:#fff;background:linear-gradient(90deg,#5b7cff,#a45bff);vertical-align:1px}
.pv-creation .pv-v7-note {font-size:12px;color:var(--hint);line-height:1.5}
.pv-creation .pv-prompt-wrap {position:relative;border-radius:10px;background:var(--field)}
.pv-creation .pv-prompt-wrap textarea {position:relative;z-index:1;background:transparent}
.pv-creation .pv-prompt-marks {position:absolute;inset:0;padding:9px 11px;border:1px solid transparent;box-sizing:border-box;font-size:14px;line-height:22px;white-space:pre-wrap;overflow-wrap:anywhere;overflow:hidden;color:transparent;pointer-events:none;user-select:none}
.pv-creation .pv-ref-mark {color:transparent;background:color-mix(in srgb,var(--blue) 22%,transparent);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--blue) 55%,transparent);border-radius:4px}
.pv-creation .pv-ref-mark.is-missing {background:color-mix(in srgb,light-dark(#a03528,#ffb8a7) 18%,transparent);box-shadow:0 0 0 1.5px color-mix(in srgb,light-dark(#a03528,#ffb8a7) 55%,transparent)}
.pv-v18 .pv-create-summary {min-height:24px}
.pv-v18 .pv-card-assets {margin-top:12px;gap:6px}
.pv-v18 .pv-create-asset {padding:4px 9px 4px 4px;gap:7px}
.pv-v18 .pv-card-thumb {width:50px;height:36px}
.pv-v18 .pv-create-asset .pv-asset-name {display:grid;line-height:16px;font-size:12px;text-align:left}
.pv-v18 .pv-asset-name small {color:var(--link);font-size:11px}
.pv-v18 .pv-card-panel {--idle-gap:11px}
.pv-v18 .pv-card-panel-content:has(.pv-full){padding-top:11px}
.pv-v18 .pv-card-panel .pv-full,.pv-v18 .pv-card-panel .pv-options {margin:0 0 10px;max-height:min(344px,max(110px,100dvh - 540px))}
.pv-v18 .pv-create-actions {margin:0;gap:5px;min-height:33px}
.pv-v18 .pv-create-actions .pv-card-tools {gap:5px;padding:0;flex:0 1 auto;min-height:33px}
.pv-v18 .pv-create-actions .pv-card-tools button.pv-param {flex:none;width:max-content;max-width:none;gap:5px;padding:0 9px;font-size:12px;min-height:29px;line-height:19px}
.pv-v18 .pv-create-actions .pv-card-tools button.pv-param.pv-ratio {min-width:62px;font-variant-numeric:tabular-nums;padding-inline:9px;gap:5px;font-size:12px}
.pv-v18 .pv-param>span:not(.pv-glyph){white-space:nowrap;overflow:visible;text-overflow:clip;flex:none}
.pv-v18 .pv-create-actions button.pv-more {width:29px;height:29px;flex:none;padding:0}
.pv-v18 .pv-create-actions .pv-param[aria-pressed=true] {background:var(--faint);color:var(--link)}
.pv-v18 .pv-card-foot {display:flex;align-items:center;gap:10px;min-width:0;border-top:1px solid var(--line);padding-top:11px;margin-top:12px;font-size:12px;line-height:18px}
.pv-v18 .pv-card-info {margin-right:auto;color:var(--hint);min-width:0}
.pv-v18 .pv-card-foot .send {width:auto;height:32px;min-width:72px;border-radius:8px;font-size:13px;padding:0 13px;font-weight:600;white-space:nowrap}
.pv-v18 .pv-changes {display:flex;gap:7px;flex-wrap:wrap;color:var(--link);font-size:12px;line-height:18px;margin-bottom:2px;font-weight:500}
.pv-v18 .pv-card-foot button:not(.send) {padding:2px 4px}
.pv-v18 .pv-create-note {color:light-dark(#a03528,#ffb8a7);margin:4px 0 8px}
.pv-v18 button:disabled {opacity:.42;cursor:default}
.pv-v18 .pv-fusion {--tw:92px;--th:65px;margin-top:11px;min-width:0;font-size:12px;line-height:18px}
.pv-ref-heading,.pv-ref-line,.pv-ref-tools,.pv-ref-band,.pv-ref-list {display:flex;align-items:center;min-width:0}
.pv-ref-heading {font-size:11px;gap:10px;color:var(--hint);margin-bottom:7px}
.pv-ref-heading i {height:1px;flex:1;background:var(--line)}
.pv-ref-list,.pv-ref-band {gap:9px;align-items:start}
.pv-ref-list {overflow-x:auto;scrollbar-width:thin;overscroll-behavior-x:contain}
.pv-ref-list:empty{display:none}
.pv-ref {position:relative;width:var(--tw);flex:none;cursor:grab}
.pv-v18 .pv-ref-preview,.pv-v18 .pv-ref-add {width:var(--tw);height:var(--th);background:var(--soft);border-radius:9px;overflow:hidden}
.pv-v18 .pv-ref-add {flex-direction:column;border:1px dashed var(--hint);color:var(--hint);font-size:11px;gap:3px}
.pv-v18 .pv-ref-add b {font-size:22px;font-weight:300}
.pv-v18 .pv-ref-preview {position:relative}
.pv-v18 .pv-ref-preview .pv-card-thumb {width:100%;height:100%}
.pv-v18 .pv-ref-preview img {object-fit:cover;background:var(--soft);pointer-events:none}
.pv-v18 .pv-ref-remove {position:absolute;right:4px;top:4px;background:#162034ad;color:white;width:19px;height:19px;line-height:16px;border-radius:50%;font-size:16px}
.pv-v18 .pv-ref-line {height:26px;justify-content:space-between}
.pv-v18 .pv-ref-name {display:block;min-width:0;flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;padding-left:2px}
.pv-ref-line button:last-child {width:20px;font-size:16px;color:var(--hint)}
.pv-ref-tip {font-size:11px;color:var(--hint);margin-top:4px}
.pv-ref-tools {padding:7px 10px;background:var(--soft);gap:10px;border-radius:9px;flex-wrap:wrap}
.pv-ref-tools span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:auto;flex:1;min-width:40px}
.pv-ref-tools button {min-height:26px}
.pv-v18 .pv-ref-tools input {min-width:75px;flex:1;border-radius:7px;border:1px solid var(--line);background:var(--field);padding:5px 8px}
.pv-v18 .pv-ref-panel {--idle-gap:0px}
.pv-v18 .pv-blue,.pv-v18 .pv-ref-name:hover {color:var(--link)}
.pv-v18 .pv-ref button:focus-visible {outline-offset:-2px}
.pv-card-confirm {
  --gutter:24px;box-sizing:border-box;width:min(520px,100vw - 32px);max-width:none;max-height:min(85dvh,100dvh - 24px);
  padding:var(--gutter);margin:auto;overflow:auto;overscroll-behavior:contain;
  border-radius:16px;border:1px solid var(--line,var(--pv-line));background:var(--paper,var(--pv-surface));color:var(--fg,var(--pv-text));
  font:14px/22px system-ui;box-shadow:0 16px 54px #10182826
}
.pv-remove-target {display:flex;align-items:center;gap:10px;margin-top:12px}
.pv-card-confirm p {color:var(--hint);overflow-wrap:anywhere}
.pv-card-confirm mark {color:var(--link);background:var(--faint)}
.pv-shelf-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:8px;max-height:246px;overflow:auto}
.pv-draft-row,.pv-switch-info{display:flex;align-items:center;gap:8px;min-width:0;padding:9px;border-radius:12px;background:var(--pv-surface);border:1px solid var(--pv-line);min-height:76px}
.pv-draft-art{display:grid;place-items:center;flex:none;width:clamp(44px,17cqw,66px);height:50px;border-radius:8px;object-fit:cover;background:linear-gradient(135deg,var(--pv-soft),light-dark(#e6ecfa,#313948));color:var(--pv-brand)}
.pv-draft-name{flex:1;min-width:0}
.pv-draft-name :is(strong,small),.pv-switch-info small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-switch-info>div{min-width:0;overflow-wrap:anywhere}
.pv-switch-info{background:var(--pv-soft);border:none}
.pv-home .pv-shelf button.pv-resume,.pv-root .pv-queue-tools button,.pv-queue-tools.pv-root button{font-size:12px;white-space:nowrap;color:var(--pv-brand);padding:5px 7px;border-radius:8px;background:light-dark(#edf2ff,#283650);border:0;cursor:pointer}
.pv-queue-tools{display:flex;overflow:auto;gap:6px;max-width:100%;margin-bottom:6px}
.pv-home .pv-shelf button.pv-remove-draft{height:30px;width:20px;display:grid;place-items:center}
.pv-home .pv-shelf-button:hover,.pv-home .pv-shelf button.pv-remove-draft:hover{color:var(--pv-brand)}
.pv-v18 .pv-create-top .pv-hold{margin-left:auto;font-size:12px;padding:4px 8px;border-radius:8px;background:var(--soft);white-space:nowrap;flex:none}
.pv-v18 .pv-edit-tag+.pv-hold{margin-left:0}
.pv-card-confirm footer .pv-danger{margin-right:auto}
.pv-card-confirm footer .pv-switch-save{background:var(--pv-brand);color:light-dark(white,#15203a)}
.pv-shelf .pv-card-confirm{--paper:var(--pv-surface);--fg:var(--pv-text);--line:var(--pv-line);--hint:var(--pv-muted);--soft:var(--pv-soft)}
.pv-shelf .pv-card-confirm footer button{background:var(--pv-soft);padding:6px 10px}
.pv-card-confirm footer button{font-size:14px;min-height:36px}
.pv-v18 .pv-card-foot button{white-space:nowrap}

.pv-card-confirm::backdrop {background:#09091066}
.pv-card-confirm footer {display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.pv-card-confirm footer button {padding:5px 8px;background:var(--soft);border-radius:8px}
.pv-card-confirm .pv-danger {color:light-dark(#a53d18,#fbb788)}
/* Let creation and spending dialogs use the host window, even in a narrow pane. */
.pv-root .pv-budget-entry {
  display:flex;align-items:center;gap:12px;width:100%;margin-bottom:16px;padding:16px;
  color:var(--pv-text);background:var(--pv-surface);border:1px solid var(--pv-line);border-radius:14px;
  font:inherit;text-align:start;cursor:pointer;white-space:normal;box-sizing:border-box
}
.pv-root .pv-budget-entry:hover {border-color:var(--pv-brand)}
.pv-budget-entry>svg:first-child {color:var(--pv-brand)}
.pv-budget-entry>svg:last-child {margin-left:auto;color:var(--pv-muted)}
.pv-budget-entry span {display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}
.pv-budget-entry span strong {font-size:15px;line-height:22px;font-weight:600}
.pv-budget-entry span small {color:var(--pv-muted);font-size:13px;line-height:20px}
.pv-card-confirm:is(.pv-mode-guide,.pv-allowance) {
  --paper:var(--pv-surface);--fg:var(--pv-text);--hint:var(--pv-muted);overflow:hidden
}
.pv-card-confirm:is(.pv-mode-guide,.pv-allowance)[open] {display:flex;flex-direction:column;gap:0}
.pv-card-confirm:is(.pv-mode-guide,.pv-allowance)>:is(strong,.pv-budget-title,footer,.actions) {flex:none}
.pv-card-confirm>strong,.pv-allowance .pv-budget-title strong {font-size:18px;line-height:26px;font-weight:600}
.pv-card-confirm.pv-mode-guide>p {font-size:14px;line-height:22px;margin:8px 0 0}
.pv-card-confirm :is(.pv-guide-list,.pv-budget-body) {
  min-height:0;overflow-y:auto;overscroll-behavior:contain;margin:16px -6px;padding:4px 6px;scrollbar-width:thin
}
.pv-card-confirm .pv-guide-description b {font-size:15px;line-height:22px}
.pv-card-confirm .pv-guide-description span {font-size:13px;line-height:20px}
.pv-card-confirm .pv-budget-body {display:grid;gap:20px;grid-template-columns:minmax(0,1fr);grid-auto-rows:max-content}
.pv-card-confirm .pv-budget-title {gap:10px}
.pv-card-confirm .pv-budget-title button {padding:6px;display:flex;align-items:center;justify-content:center;min-height:30px}
.pv-card-confirm .pv-budget-title button svg {color:var(--pv-muted)}
.pv-budget-scope {display:grid;gap:9px}
.pv-card-confirm .pv-budget-modes button {min-height:36px;font-size:14px;line-height:20px}
.pv-card-confirm .pv-budget-field {min-height:46px;flex:0 1 240px;gap:10px;padding:0 14px;font-size:14px}
.pv-card-confirm .pv-budget-field input {font-size:24px;line-height:32px}
.pv-card-confirm .pv-limit-row {flex-wrap:nowrap;gap:16px}
.pv-card-confirm .pv-limit-row>span:first-child {flex:none;font-weight:500}
.pv-card-confirm .pv-budget-summary {gap:12px;padding-top:0;border:none}
.pv-card-confirm .pv-budget-summary strong {font-size:32px;line-height:40px}
.pv-card-confirm .pv-budget-line,.pv-card-confirm .pv-budget-body p {font-size:14px;line-height:22px}
.pv-card-confirm .pv-budget-body .pv-budget-scope p {font-size:13px;line-height:20px}
.pv-card-confirm .pv-budget-note {font-size:14px;line-height:22px;padding:14px 16px;gap:10px;border-radius:10px}
.pv-card-confirm .pv-budget-note svg {margin-top:3px}
.pv-card-confirm .pv-toggle-row input {width:34px;height:20px}
.pv-card-confirm .pv-toggle-row input:before {width:16px;height:16px}
.pv-card-confirm .pv-toggle-row input:checked:before {transform:translateX(14px)}
.pv-card-confirm details {margin:0}
.pv-card-confirm summary {font-size:14px;line-height:22px}
.pv-card-confirm details[open] summary {margin-bottom:12px}
.pv-card-confirm.pv-mode-guide footer,.pv-card-confirm.pv-allowance .actions {margin:0;padding-top:18px;border-top:1px solid var(--pv-divider);gap:12px}
.pv-card-confirm.pv-mode-guide footer button[data-keep],.pv-card-confirm.pv-allowance .actions button {
  min-height:36px;min-width:84px;font-size:14px;line-height:20px;padding:7px 18px;border-radius:9px
}
.pv-card-confirm.pv-allowance .actions button:not(.main) {border:1px solid var(--pv-line)}
@media(max-width:480px), (max-height:560px) {
  .pv-card-confirm {--gutter:16px;max-height:calc(100dvh - 24px)}
  .pv-card-confirm :is(.pv-guide-list,.pv-budget-body) {margin-block:10px;gap:14px}
  .pv-card-confirm .pv-budget-modes button {font-size:12px}
  .pv-card-confirm .pv-budget-field input {font-size:20px}
  .pv-card-confirm.pv-allowance .actions button {padding-inline:10px;min-width:60px}
  .pv-card-confirm.pv-mode-guide footer,.pv-card-confirm.pv-allowance .actions {padding-top:14px}
}

.pv-v18 .pv-create-actions .pv-card-tools button.pv-param.audio .pv-audio-label {display:inline;flex:none;white-space:nowrap}
.pv-creation.pv-v18 .pv-create-actions:has(.pv-voice-shortcut) .pv-card-tools {gap:4px}
.pv-creation.pv-v18 .pv-create-actions .pv-card-tools button.pv-voice-shortcut {padding-inline:5px;gap:3px}
.pv-v18 .pv-card-tools button.pv-ratio .pv-glyph {width:13px}
.pv-v18 .pv-create-actions .pv-card-tools button.pv-param.audio .pv-glyph {width:13px;height:13px}
/* Creation containers exclude the two 15px insets and two 1px borders. */
@container creation (max-width:403px){
 /* Keep query width stable. 16px frame inset minus 4px gives 12px. */
 .pv-creation.pv-v18 > :is(.pv-create-top,.pv-create-body,.pv-fusion,.pv-card-assets,.pv-card-panel,.pv-create-note,.pv-create-actions,.pv-card-foot) {margin-inline:-4px}
 .pv-creation.pv-v18 .pv-create-actions:has(.pv-voice-shortcut) .pv-card-tools button.pv-param {padding-inline:4px;gap:2px}
 .pv-v18 .pv-create-top strong {font-size:13px}
 .pv-v18 .pv-create-top small,.pv-v18 .pv-edit-tag {font-size:11px}
 .pv-v18 .pv-create-actions {gap:4px}
 .pv-v18 .pv-ref-list,.pv-v18 .pv-ref-band {gap:7px}
 .pv-v18.pv-bottom-edit .pv-card-foot {flex-wrap:wrap;justify-content:flex-end;gap:7px}
 .pv-v18.pv-bottom-edit .pv-card-info {width:100%}

 .pv-v18 .pv-fusion {--tw:76px;--th:56px}
 .pv-v18 .pv-create-actions .pv-card-tools {gap:4px}
 .pv-creation.pv-v18 .pv-create-actions .pv-card-tools button.pv-param {padding-inline:5px;gap:5px;font-size:12px}
 .pv-v18 .pv-create-actions .pv-card-tools button.pv-param.pv-ratio {min-width:56px}
 .pv-v18 .pv-card-foot {gap:6px}
 .pv-v18 .pv-card-foot .send {min-width:60px;padding:0 10px}
 .pv-v18 .pv-card-info {font-size:11px}
 .pv-v18 .pv-card-panel .pv-full {padding:8px}
}
@container creation (max-width:318px){
 .pv-v18 .pv-ref-name {font-size:11px}
 .pv-v18 .pv-ref-line button:last-child {width:18px}
 .pv-v18 .pv-create-top {gap:4px}
 .pv-v18 .pv-fusion {--tw:68px;--th:53px}
 .pv-v18 .pv-ref-tools {gap:7px}
}
@container creation (max-width:260px){
 .pv-v18 .pv-card-foot {flex-wrap:wrap;justify-content:flex-end}
 .pv-v18 .pv-card-info {width:100%}
 .pv-v18 .pv-ref-band,.pv-v18 .pv-ref-list{gap:4px}
}
@media(prefers-reduced-motion:no-preference){
 .pv-v18 :is(.subchoices,.pv-fold) {animation:pv18Choices 205ms cubic-bezier(.22,.74,.25,1)}
 @keyframes pv18Choices{from{opacity:0;transform:translateY(4px)}}
}

`

    function installStyles() {
      const id = 'dsh-pixverse-styles'
      let node = document.getElementById(id)
      if (!node) {
        node = document.createElement('style')
        node.id = id
        document.head.append(node)
      }
      node.textContent = CLIENT_CSS
    }

    function Icon({ name, size = 16 }) {
      if (ICON_ASSETS[name]) {
        return h('span', {
          'aria-hidden': true,
          className: 'pv-icon',
          style: { width: size, height: size, maskImage: 'url(' + ICON_ASSETS[name] + ')' },
        })
      }
      const paths = {
        createText: 'M4 1.5h8q2.5 0 2.5 2.5v8q0 2.5-2.5 2.5H4q-2.5 0-2.5-2.5V4q0-2.5 2.5-2.5M5 6V5h6v1M8 5v6M6 11h4',
        createImage: 'M4 1.5h8q2.5 0 2.5 2.5v8q0 2.5-2.5 2.5H4q-2.5 0-2.5-2.5V4q0-2.5 2.5-2.5M2 12l4-4 2 1 4-3 2 2M6 5a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
        createEdit: 'M5 5 14 14M5 11l9-9M6 3.5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0M6 12.5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0',
        danger: 'M8 2 1.6 13h12.8L8 2Zm0 4v3m0 2v.3',
        media: 'M2 3h12v10H2z M6.5 5.5l4 2.5-4 2.5z',
        wifi: 'M2 6a9 9 0 0 1 12 0 M4 8.5a6 6 0 0 1 8 0 M6 11a3 3 0 0 1 4 0 M8 13h.01',
        // Creation modes: same 16px / 1.2 stroke family as the home entries.
        modeFrames: 'M1.5 4.5h5v7h-5z M9.5 4.5h5v7h-5z M7.2 8h1.6',
        modeRefs: 'M5 2.5h7.5q1.5 0 1.5 1.5v6.5 M2 5.5h8.5q1.5 0 1.5 1.5v5q0 1.5-1.5 1.5H3.5Q2 13.5 2 12z M4 11.5l2-2 1.5 1.2 2-2.2',
        modeExtend: 'M1.5 4h8v8h-8z M4.5 6.5 6.8 8l-2.3 1.5z M11.5 8h3 M13 6.5 14.5 8 13 9.5',
        modeExpand: 'M5.5 2H2v3.5 M10.5 2H14v3.5 M14 10.5V14h-3.5 M2 10.5V14h3.5 M5.5 5.5h5v5h-5z',
        modeUpscale: 'M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 1 1 0-9 M10.3 10.3 14 14 M7 5v4 M5 7h4',
        modeMimic: 'M8 2.2a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 1 1 0-3.2 M5 14v-2.5a3 3 0 0 1 6 0V14 M1.5 7h2 M12.5 7h2 M2 9.5h1.5 M12.5 9.5H14',
        modeSwap: 'M5 2.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 1 1 0-3 M2.5 10a2.5 2.5 0 0 1 5 0 M11 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 1 1 0-3 M8.5 14a2.5 2.5 0 0 1 5 0 M9 3.5h3.5M11.5 2.5l1 1-1 1 M7 12.5H3.5M4.5 11.5l-1 1 1 1',
        modeTemplate: 'M2 2.5h5v5H2z M9 2.5h5v5H9z M2 9.5h5v4H2z M9 9.5h5v4H9z',
        modeSound: 'M2 6.2h2.5L8 3.5v9L4.5 9.8H2z M10.5 6a3 3 0 0 1 0 4 M12.5 4a6 6 0 0 1 0 8',
        modeLipsync: 'M8 1.8a2 2 0 0 1 2 2V8a2 2 0 0 1-4 0V3.8a2 2 0 0 1 2-2 M4 7.5a4 4 0 0 0 8 0 M8 11.5V14 M6 14h4',
        modeAvatar: 'M1.5 2.5h8.5v9H1.5z M5.8 4.8a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 1 1 0-2.8 M3.3 11.5a2.5 2.5 0 0 1 5 0 M11.5 5h3v4H13l-1.5 1.5z',
        modeMusic: 'M6 12.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0 M6 12.5V3.5L13.5 2v8.5 M13.5 10.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0 M6 6.5 13.5 5',
      }
      return h('svg', {
        'aria-hidden': true, width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: paths[name] }))
    }

    function Logo({ size = 20 }) {
      return h('span', {
        className: 'pv-logo', 'aria-hidden': true, style: { width: size, height: size },
      })
    }

    function Button({ as = 'button', variant = 'secondary', size = 'sm', icon, iconSize = 14, className = '', children, ...props }) {
      return h(as, {
        ...(as === 'button' ? { type: 'button' } : {}), ...props,
        className: 'pv-button pv-button--' + variant + ' pv-button--' + size + ' ' + className,
      }, icon ? h(Icon, { name: icon, size: iconSize }) : null, children)
    }

    function Card({ as = 'section', className = '', children, ...props }) {
      return h(as, { ...props, className: 'pv-card ' + className }, children)
    }

    function Badge({ tone = 'neutral', icon, className = '', children, ...props }) {
      return h('span', { ...props, className: 'pv-badge pv-tone--' + tone + ' ' + className },
        icon ? h(Icon, { name: icon, size: 12 }) : null, children)
    }

    function Feedback({ tone = 'neutral', title, children, actions, className = '', ...props }) {
      return h('div', {
        role: tone === 'danger' ? 'alert' : 'status', ...props,
        className: 'pv-feedback pv-tone--' + tone + ' ' + className,
      }, title ? h('strong', null, title) : null, children, actions ? h('div', { className: 'pv-actions' }, actions) : null)
    }

    function Field({ label, htmlFor, children, className = '' }) {
      return h('div', { className: 'pv-field ' + className },
        h('label', { htmlFor }, label), children)
    }

    function revealSwitchChoice(track, button) {
      if (!button || !track.clientWidth) return
      const { left, right } = track.getBoundingClientRect()
      const choice = button.getBoundingClientRect()
      if (choice.left < left) track.scrollLeft += choice.left - left
      else if (choice.right > right) track.scrollLeft += choice.right - right
    }

    function Switcher({ options, value, onChange, label, variant = 'filter', idPrefix, className = '', scrollPosition }) {
      const isTab = variant === 'tab'
      const track = useRef(null)
      const previousValue = useRef(value)
      const selected = '[aria-selected="true"], [aria-pressed="true"]'

      React.useLayoutEffect(() => {
        const node = track.current
        if (scrollPosition?.current != null) node.scrollLeft = scrollPosition.current
        else revealSwitchChoice(node, node.querySelector(selected))
        if (typeof ResizeObserver !== 'function') return undefined
        let width = node.clientWidth
        const observer = new ResizeObserver(() => {
          const nextWidth = node.clientWidth
          if (width === nextWidth) return
          width = nextWidth
          const focused = node.ownerDocument.activeElement
          revealSwitchChoice(node, node.contains(focused) ? focused : node.querySelector(selected))
        })
        observer.observe(node)
        return () => observer.disconnect()
      }, [scrollPosition])

      React.useLayoutEffect(() => {
        if (previousValue.current === value) return
        previousValue.current = value
        const node = track.current
        revealSwitchChoice(node, node.querySelector(selected))
      }, [value])

      const onKeyDown = event => {
        const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !keys.includes(event.key)) return
        const buttons = Array.from(event.currentTarget.children)
        const index = buttons.indexOf(event.target)
        if (index < 0) return
        event.preventDefault()
        const offset = event.key === 'ArrowLeft' ? -1 : 1
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
          : (index + offset + options.length) % options.length
        buttons[next].focus({ preventScroll: true })
        if (isTab) onChange(options[next][0])
      }
      return h('div', {
        ref: track,
        className: 'pv-switch pv-switch--' + variant + (className ? ' ' + className : ''), role: isTab ? 'tablist' : 'group',
        'aria-label': label, onKeyDown,
        onFocus: event => revealSwitchChoice(event.currentTarget, event.target),
        onScroll: scrollPosition ? event => { scrollPosition.current = event.currentTarget.scrollLeft } : undefined,
      }, options.map(([option, text]) => h('button', {
        key: option, type: 'button', className: 'pv-choice',
        ...(isTab ? {
          role: 'tab', 'aria-selected': option === value, tabIndex: option === value ? 0 : -1,
          id: idPrefix + '-tab-' + option, 'aria-controls': idPrefix + '-pane-' + option,
        } : { 'aria-pressed': option === value }),
        onClick: () => onChange(option),
      }, text)))
    }

    function useNotice() {
      const [notice, setNotice] = useState(null)
      const timer = useRef(null)
      const show = useCallback((value, duration = 4500) => {
        clearTimeout(timer.current)
        setNotice(value)
        if (value && duration > 0) timer.current = setTimeout(() => setNotice(null), duration)
      }, [])
      useEffect(() => () => clearTimeout(timer.current), [])
      return [notice, show]
    }

    function CopyPrompt({ text, t, compact = false }) {
      const [notice, show] = useNotice()
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(text)
          show(t('copied'), 1800)
        } catch {
          show(t('copyFailed'))
        }
      }
      const label = notice ?? t('copyPrompt')
      const icon = compact && notice ? (notice === t('copied') ? 'check' : 'danger') : 'copy'
      return h(Button, {
        variant: 'ghost', icon, onClick: copy,
        className: compact ? 'pv-button--icon' : undefined,
        title: compact ? label : undefined,
        'aria-label': compact ? t('copyPrompt') : undefined,
      }, h('span', {
        className: compact ? 'pv-icon-button-feedback' : undefined, 'aria-live': 'polite',
      }, label))
    }

    function usePrompt(text, maxLines, defaultExpanded = false) {
      const [expanded, setExpanded] = useState(defaultExpanded)
      const [overflow, setOverflow] = useState(false)
      const ref = useRef(null)
      useEffect(() => {
        const node = ref.current
        if (!node) return
        const measure = () => {
          const line = parseFloat(window.getComputedStyle(node).lineHeight)
          setOverflow(node.scrollHeight > line * maxLines + 2)
        }
        measure()
        if (typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
      }, [text, maxLines, expanded])
      return {
        overflow, expanded, toggle: () => setExpanded(value => !value),
        body: h('div', {
          className: 'pv-prompt' + (expanded ? '' : ' pv-prompt--clamped'),
          ref, style: { WebkitLineClamp: maxLines },
        }, text),
      }
    }

    function PromptActions({ prompt, text, t, expandable = true }) {
      return h(React.Fragment, null,
        expandable && (prompt.overflow || prompt.expanded) ? h(Button, {
          variant: 'ghost', onClick: prompt.toggle, 'aria-expanded': prompt.expanded,
        }, prompt.expanded ? t('showLess') : t('showMore')) : null,
        h(CopyPrompt, { text, t }))
    }

    function PromptText({ text, t, maxLines = 2, defaultExpanded = false, withLabel = false }) {
      const prompt = usePrompt(text, maxLines, defaultExpanded)
      if (!text) return null
      return h('div', { className: 'pv-prompt-block' },
        withLabel ? h('strong', null, t('promptLabel')) : null, prompt.body,
        h('div', { className: 'pv-actions' }, h(PromptActions, { prompt, text, t, expandable: !defaultExpanded })))
    }

    function safeMediaUrl(value) {
      if (typeof value !== 'string' || !value) return undefined
      try {
        const url = new URL(value, window.location.href)
        return ['https:', 'http:', 'blob:'].includes(url.protocol) ? url.href : undefined
      } catch {
        return undefined
      }
    }

    const OriginalImageMenuContext = React.createContext(null)

    function OriginalImageMenuProvider({ useContextMenu, sessionId, children }) {
      const bindings = useContextMenu()
      return h(OriginalImageMenuContext.Provider, { value: { bindings, sessionId } }, children)
    }

    function withOriginalImageMenu(component, useContextMenu, sessionId) {
      if (typeof useContextMenu !== 'function' || !sessionId) return component
      return h(OriginalImageMenuProvider, { useContextMenu, sessionId }, component)
    }

    function useOriginalImageMenuProps(original, name, mediaType) {
      const menu = React.useContext(OriginalImageMenuContext)
      if (typeof menu?.bindings?.getTriggerProps !== 'function') return {}
      const url = safeMediaUrl(original)
      if (!url) return {}
      const source = new URL(url)
      if (!['http:', 'https:'].includes(source.protocol) || source.username || source.password) return {}
      const mime = typeof mediaType === 'string' ? mediaType.split(';', 1)[0].trim().toLowerCase() : ''
      return menu.bindings.getTriggerProps({
        kind: 'image',
        value: {
          sessionId: menu.sessionId, url, name,
          ...(/^image\/[a-z0-9.+-]+$/.test(mime) ? { mediaType: mime } : {}),
        },
      })
    }

    function MediaPlayer(props) {
      return h(VideoSurface, { key: props.src, ...props })
    }

    function VideoSurface({ src, poster, errorPoster = poster, t, className = '', placeholder, onPlay, onError, style, preload = 'metadata', ...videoProps }) {
      const [failed, setFailed] = useState(false)
      const [played, setPlayed] = useState(false)
      const [buffering, setBuffering] = useState(false)
      const [retried, setRetried] = useState(false)
      const ref = useRef(null)
      const reloadButton = useRef(null)
      const source = safeMediaUrl(src)
      useEffect(() => {
        if (retried) (failed ? reloadButton.current : ref.current)?.focus({ preventScroll: true })
      }, [retried, failed])
      if (!source) return h('div', {
        className: 'pv-video pv-video--unavailable ' + className, style,
      }, h(Icon, { name: 'media', size: 22 }), h('span', null, placeholder ?? t('videoUnavailable')))
      if (failed) {
        const background = safeMediaUrl(errorPoster)
        return h('div', { className: 'pv-video pv-video--failed ' + className, style },
          background ? h('img', { className: 'pv-video-error-poster', src: background, alt: '' }) : null,
          h('div', { className: 'pv-video-error-body' },
            h('span', { className: 'pv-video-error-message', role: 'status' },
              h(Icon, { name: 'danger', size: 20 }), t('videoFailed')),
            h('button', {
              type: 'button', ref: reloadButton, className: 'pv-button pv-button--ghost pv-video-reload',
              onClick: () => {
                setRetried(true)
                setPlayed(false)
                setBuffering(false)
                setFailed(false)
              },
            }, t('reloadVideo'))))
      }
      return h('div', { className: 'pv-video ' + className, style },
        h('video', {
          controls: true, playsInline: true, ...videoProps, ref, src: source,
          poster: safeMediaUrl(poster), preload: retried ? 'auto' : preload,
          onPlay: event => { setPlayed(true); onPlay?.(event) },
          onWaiting: event => {
            if (!event.currentTarget.paused) setBuffering(true)
            videoProps.onWaiting?.(event)
          },
          onPlaying: event => { setBuffering(false); videoProps.onPlaying?.(event) },
          onPause: event => { setBuffering(false); videoProps.onPause?.(event) },
          onError: event => { setFailed(true); onError?.(event) },
        }),
        buffering ? h('span', { className: 'pv-video-buffering', role: 'status' }, t('videoLoading')) : null,
        !played && poster && !videoProps.autoPlay ? h(Button, {
          variant: 'ghost', className: 'pv-video-play', 'aria-label': t('playVideo'),
          onClick: () => { void ref.current?.play().catch(() => {}) },
        }, h(Icon, { name: 'play', size: 18 })) : null)
    }

    // Every PixVerse entry point opens the same way: place the tab, then expand
    // a collapsed sidebar. Never adds a hard dependency that would deactivate
    // the dock when the sidebar service is absent. Diagnostics are logged (no
    // key, account, or prompt data) so a real cold-start click can be traced.
    function openSidebarPanel(ctx, source = 'entry') {
      const viaGet = typeof ctx?.get === 'function'
      let sidebar
      if (viaGet) {
        // Prefer ctx.get: on a Cordis context the `ctx.sidebarRight` accessor is
        // a protected getter that throws without an inject declaration, so it
        // must not be read first when ctx.get exists.
        sidebar = ctx.get('sidebarRight')
      } else {
        try {
          sidebar = ctx?.sidebarRight
        } catch {
          sidebar = undefined
        }
      }
      report(`${source}: sidebar present=${sidebar !== undefined} via=${viaGet ? 'ctx.get' : 'ctx.sidebarRight'}`)
      if (sidebar === undefined || typeof sidebar.openTab !== 'function') {
        report(`${source}: unavailable openTab=${typeof sidebar?.openTab} isExpanded=${typeof sidebar?.isExpanded} toggleExpanded=${typeof sidebar?.toggleExpanded}`)
        return { ok: false, sidebar }
      }
      report(`${source}: methods openTab=${typeof sidebar.openTab} isExpanded=${typeof sidebar.isExpanded} toggleExpanded=${typeof sidebar.toggleExpanded}`)
      let wasExpanded = true
      if (typeof sidebar.isExpanded === 'function') {
        try {
          wasExpanded = sidebar.isExpanded()
        } catch (error) {
          report(`${source}: isExpanded-before threw ${error instanceof Error ? error.name + ': ' + error.message : String(error)}`)
        }
      }
      report(`${source}: isExpanded-before=${wasExpanded}`)
      try {
        sidebar.openTab(KIND)
        report(`${source}: openTab ok`)
      } catch (error) {
        const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
        report(`${source}: openTab threw ${message}`)
        return { ok: false, sidebar, error: message }
      }
      let afterOpen = 'n/a'
      if (typeof sidebar.isExpanded === 'function') {
        try {
          afterOpen = sidebar.isExpanded()
        } catch (error) {
          afterOpen = `threw:${error instanceof Error ? error.message : String(error)}`
        }
      }
      report(`${source}: isExpanded-after-open=${afterOpen}`)
      if (!wasExpanded && typeof sidebar.isExpanded === 'function' && typeof sidebar.toggleExpanded === 'function') {
        const ensureExpanded = () => {
          let settled = 'n/a'
          try {
            settled = sidebar.isExpanded()
          } catch (error) {
            settled = `threw:${error instanceof Error ? error.message : String(error)}`
          }
          report(`${source}: isExpanded-settled=${settled}`)
          if (settled === false) {
            try {
              sidebar.toggleExpanded()
              report(`${source}: toggleExpanded ok`)
            } catch (error) {
              report(`${source}: toggleExpanded threw ${error instanceof Error ? error.name + ': ' + error.message : String(error)}`)
            }
          }
        }
        if (typeof queueMicrotask === 'function') {
          report(`${source}: deferring ensure via queueMicrotask`)
          queueMicrotask(ensureExpanded)
        } else {
          ensureExpanded()
        }
      }
      return { ok: true, sidebar }
    }

    const TASK_STATUSES = {
      submitted: ['taskSubmitted', 'info', 'clock'],
      generating: ['taskGenerating', 'info', 'clock'],
      completed: ['taskCompleted', 'success', 'check'],
      failed: ['taskFailed', 'danger', 'danger'],
      timeout: ['taskTimeout', 'warning', 'clock'],
      moderation_failed: ['taskModeration', 'danger', 'danger'],
    }

    const TASK_MODES = {
      text: 'modeText', image: 'modeImage', first_last: 'modeFirstLast', fusion: 'modeFusion',
      expand: 'modeExpand', extend: 'modeExtend', upscale: 'modeUpscale', mimic: 'modeMimic',
      swap: 'modeSwap', sound_effect: 'modeSound', lip_sync: 'modeLipSync', avatar: 'modeAvatar',
    }

    const initialCatalog = { status: 'loading', tasks: [], region: null, account: null, accountError: null, key: null }
    const catalogListeners = new Set()
    let catalogSnapshot = initialCatalog
    let catalogLoadedAt = 0
    let catalogRequest
    let catalogTimer
    const refreshAttempts = new Map()
    const pendingRefreshes = new Map()

    function publishCatalog(value) {
      catalogSnapshot = value
      for (const listener of catalogListeners) listener(value)
    }

    function taskIdentity(task) {
      return [task.accountId ?? '',taskHistoryIsWorkflow(task)?'task':'video',task.videoId,task.createdAt ?? ''].join(':')
    }

    function refreshKey(task, region) {
      return [region, taskHistoryIsWorkflow(task) ? 'task' : 'video', task.videoId, task.createdAt, task.accountId].join(':')
    }

    function refreshOneTask(task, region) {
      const id = task.videoId
      const key = refreshKey(task, region)
      if (pendingRefreshes.has(key)) return pendingRefreshes.get(key)
      refreshAttempts.set(key, Date.now())
      const request = Promise.resolve().then(async () => {
        try {
          const response = await fetch(BRIDGE + '/pixverse/refresh?id=' + encodeURIComponent(id) + '&idType=' + (taskHistoryIsWorkflow(task) ? 'task' : 'video'), { method: 'POST' })
          return response.ok
        } catch {
          return false
        }
      }).finally(() => pendingRefreshes.delete(key))
      pendingRefreshes.set(key, request)
      return request
    }

    // 只在面板请求可能初始化运行包时短暂查询进度，结束后忽略迟到的响应。
    const runtimeListeners = new Set()
    function watchRuntime() {
      let stopped = false, timer
      const poll = async () => {
        try {
          const response = await fetch(BRIDGE + '/pixverse/runtime', { cache: 'no-store' })
          if (response.ok) {
            const value = await response.json()
            if (!stopped) for (const notify of runtimeListeners) notify(value)
          }
        } catch { /* 状态接口失败不影响原请求。 */ }
        if (!stopped) timer = setTimeout(poll, 700)
      }
      timer = setTimeout(poll, 350)
      return () => { stopped = true; clearTimeout(timer) }
    }

    // 短请求不额外访问宿主，下载和安装共用状态显示。
    async function withRuntimeProgress(url, options) {
      const stop = watchRuntime()
      try { return await fetch(url, options) }
      finally {
        stop()
        for (const notify of runtimeListeners) notify(null)
      }
    }

    // 面板读回账号与任务，不自动重发生成请求。
    async function loadCatalog({ force = false, afterMutation = false, pollTask = false } = {}) {
      if (catalogRequest) {
        if (!afterMutation) return catalogRequest
        await catalogRequest
        return loadCatalog({ force: true })
      }
      if (!force && document.visibilityState === 'hidden') return null
      const active = catalogSnapshot.checkingHistory || catalogSnapshot.tasks.some(task => !TERMINAL.has(task.status))
      if (!force && catalogSnapshot.status === 'ok' && !active && Date.now() - catalogLoadedAt < 30000) return catalogSnapshot
      catalogRequest = Promise.resolve().then(async () => {
        try {
          const response = await withRuntimeProgress(BRIDGE + '/pixverse/state', { cache: 'no-store' })
          if (!response.ok) throw new Error('State unavailable')
          const value = await response.json()
          const tasks = Array.isArray(value.tasks) ? value.tasks : []
          const snapshot = {
            ...value, status: 'ok', tasks, region: value.region ?? null,
            account: value.account ?? null, accountError: value.accountError ?? null, key: value.key ?? null,
          }
          if (snapshot.region !== catalogSnapshot.region) refreshAttempts.clear()
          catalogLoadedAt = Date.now()
          publishCatalog(snapshot)
          if (pollTask && snapshot.key?.configured && !snapshot.accountError && catalogListeners.size) {
            // One shared queue. Visiting the least recently checked task prevents
            // long-running rows at the front of the history starving newer jobs.
            const now = Date.now()
            const activeKeys = new Set()
            let next, oldest = Infinity
            for (const task of tasks) {
              if (task.homeEligible === false || TERMINAL.has(task.status)) continue
              const key = refreshKey(task, snapshot.region)
              activeKeys.add(key)
              const last = refreshAttempts.get(key) ?? -Infinity
              if (!pendingRefreshes.has(key) && now - last >= 15000 && last < oldest) {
                next = task
                oldest = last
              }
            }
            for (const key of refreshAttempts.keys()) if (!activeKeys.has(key)) refreshAttempts.delete(key)
            if (next) void refreshOneTask(next, snapshot.region).then(ok => {
              // The bridge persists the result before replying. Read it back
              // without scheduling another refresh from this same tick.
              if (ok && catalogListeners.size && document.visibilityState !== 'hidden')
                return loadCatalog({ afterMutation: true, force: true })
            })
          }
          return snapshot
        } catch {
          publishCatalog({ ...catalogSnapshot, status: 'offline' })
          return null
        }
      }).finally(() => { catalogRequest = undefined })
      return catalogRequest
    }

    const backgroundLoad = () => { void loadCatalog({ pollTask: true }) }
    const wakeCatalog = () => { void loadCatalog({ force: true, pollTask: true }) }
    const onCatalogVisible = () => { if (document.visibilityState === 'visible') wakeCatalog() }

    function subscribeCatalog(listener) {
      catalogListeners.add(listener)
      if (catalogListeners.size === 1) {
        backgroundLoad()
        catalogTimer = setInterval(backgroundLoad, 5000)
        document.addEventListener('visibilitychange', onCatalogVisible)
        window.addEventListener('focus', wakeCatalog)
        window.addEventListener('online', wakeCatalog)
      }
      return () => {
        catalogListeners.delete(listener)
        if (!catalogListeners.size) {
          clearInterval(catalogTimer)
          document.removeEventListener('visibilitychange', onCatalogVisible)
          window.removeEventListener('focus', wakeCatalog)
          window.removeEventListener('online', wakeCatalog)
        }
      }
    }

    function useCatalog() {
      return React.useSyncExternalStore(subscribeCatalog, () => catalogSnapshot, () => initialCatalog)
    }

    const HISTORY_TASK_KINDS = new Map([
      ['generate', 'generation'], ['generation', 'generation'], ['transition', 'generation'],
      ['edit', 'editing'], ['editing', 'editing'], ['template', 'template'],
      ['lipsync', 'audio'], ['avatar', 'audio'], ['agent', 'production'],
    ])
    const HISTORY_TASK_MODES = {
      generation: new Set(['text', 'image', 'firstlast', 'firstlastframe', 'firstlastframes', 'fusion',
        't2v', 'i2v', 'f2v', 'text2video', 'texttovideo', 'img2video', 'image2video', 'imagetovideo',
        'frame2video', 'frametovideo', 'reference2video', 'referencetovideo', 'videoreference',
        'multitransition', 'multiframetransition']),
      editing: new Set(['extend', 'expand', 'upscale', 'mimic', 'swap', 'restyle', 'videoextend', 'videoexpand']),
      template: new Set(['template', 'standard', 'workflow', 'effect', 'effects']),
      audio: new Set(['soundeffect', 'lipsync', 'avatar', 'imageavatar']),
      production: new Set(['mv', 'musicmv', 'vibemv']),
    }

    function historyTaskToken(value) {
      return typeof value === 'string' ? value.trim().toLowerCase().replace(/[\s_-]+/g, '') : ''
    }

    function historyTaskType(task) {
      const kind = historyTaskToken(task.kind)
      const mode = historyTaskToken(task.mode)
      const hasKind = typeof task.kind === 'string' ? task.kind.trim() !== '' : task.kind != null
      if (hasKind) {
        const type = HISTORY_TASK_KINDS.get(kind)
        // The Host records sound effects under edit, but the platform groups them with audio.
        if (type === 'editing' && mode === 'soundeffect') return 'audio'
        return type ?? 'other'
      }
      return Object.keys(HISTORY_TASK_MODES).find(type => HISTORY_TASK_MODES[type].has(mode)) ?? 'other'
    }

    function filterTasks(tasks, filter, type = 'all', search = '') {
      const query = search.trim().toLowerCase()
      const idQuery = query.replace(/^#/, '')
      return tasks.filter(task => {
        if (type !== 'all' && historyTaskType(task) !== type) return false
        if (filter === 'active' && TERMINAL.has(task.status)) return false
        if (filter === 'done' && task.status !== 'completed') return false
        if (filter === 'failed' && (!TERMINAL.has(task.status) || task.status === 'completed')) return false
        return query === ''
          || (idQuery !== '' && String(task.videoId ?? '').includes(idQuery))
          || (typeof task.prompt === 'string' && task.prompt.toLowerCase().includes(query))
      }).reverse()
    }

    function taskFilters(t, allLabel = 'filterAll') {
      return [['all', t(allLabel)], ['active', t('filterActive')], ['done', t('filterDone')], ['failed', t('filterFailed')]]
    }

    const CATEGORY_FILTER_LABELS = {
      all: 'taskTypeAll',
      generation: 'taskTypeGeneration',
      editing: 'taskTypeEditing',
      template: 'taskTypeTemplate',
      audio: 'taskTypeAudio',
      production: 'taskTypeProduction',
      other: 'taskTypeOther',
    }

    function CategoryBar({ t, value, onChange, label, className, present, scrollPosition }) {
      const options = Object.entries(CATEGORY_FILTER_LABELS)
        .filter(([key]) => key === 'all' || !present || present.has(key))
        .map(([key, labelKey]) => [key, t(labelKey)])
      return h(Switcher, { options, value, onChange, label, className: 'pv-category-bar ' + className, scrollPosition })
    }

    function TaskHistoryFilters({ t, type, setType, filter, setFilter, search, setSearch, refresh, typeScroll, statusScroll }) {
      const searchLabel = t('taskSearch')
      return h('div', { className: 'pv-task-history-filters' },
        h(CategoryBar, {
          t, value: type, onChange: setType, label: t('taskTypes'), className: 'pv-task-type-filters', scrollPosition: typeScroll,
        }),
        h('div', { className: 'pv-task-search-row' },
          h('label', { className: 'pv-task-search-field' },
            h(Icon, { name: 'historySearch', size: 15 }),
            h('input', {
              className: 'pv-task-search-input', type: 'search', 'aria-label': searchLabel, placeholder: searchLabel,
              value: search, onChange: event => setSearch(event.currentTarget.value),
            })),
          refresh),
        h(Switcher, {
          options: taskFilters(t, 'taskStatusAll'), value: filter, onChange: setFilter, label: t('taskStatuses'),
          className: 'pv-task-status-filters', scrollPosition: statusScroll,
        }))
    }

    function taskTitle(task, t) {
      const mode = TASK_MODES[task.mode]
      if (mode) return t(mode)
      const names = { edit: 'taskEdit', agent: 'taskAgent', template: 'taskTemplate', transition: 'taskTransition' }
      const kind = t(names[task.kind] ?? 'taskGenerate')
      return task.mode ? kind + ' · ' + task.mode : kind
    }

    function TaskStatus({ status, t }) {
      const [label, tone, icon] = TASK_STATUSES[status] ?? ['taskUnknown', 'neutral', 'clock']
      return h(Badge, { tone, icon, title: TASK_STATUSES[status] ? undefined : status }, t(label))
    }

    function isAuthRejection(error) {
      const code = String(error?.code ?? '')
      return ['401', '403', '10005'].includes(code)
        || /\bHTTP (?:401|403)\b|(?:api[\s_-]*key).*(?:invalid|not registered|expired)|(?:invalid|expired).*(?:api[\s_-]*key)/i.test(String(error?.message ?? ''))
    }

    function catalogWarning(catalog, t) {
      if (catalog.status === 'offline') return { tone: 'danger', icon: 'wifi', text: t('bridgeOffline') }
      if (catalog.key?.configured === false) return { tone: 'warning', icon: 'key', text: t('keyMissing'), settings: true }
      if (catalog.status === 'ok' && !catalog.key) return { tone: 'warning', icon: 'wifi', text: t('keyUnavailable'), settings: true }
      if (catalog.accountError) return {
        tone: 'warning', icon: 'danger',
        text: t(isAuthRejection(catalog.accountError) ? 'keyInvalid' : 'accountUnavailable'),
        settings: true,
      }
      return null
    }

    function useTaskRefresh(task, catalog, t) {
      const [busy, setBusy] = useState(false)
      const [notice, showNotice] = useNotice()
      const refresh = async () => {
        setBusy(true)
        showNotice(null)
        const ok = await refreshOneTask(task, catalog.region)
        const latest = await loadCatalog({ force: true, afterMutation: true })
        const result = !ok ? ['refreshFailed', 'danger']
          : !latest ? ['taskReadbackFailed', 'warning'] : ['refreshed', 'success']
        showNotice({ text: t(result[0]), tone: result[1] })
        setBusy(false)
      }
      return { busy, notice, refresh }
    }

    function useRefreshAll(catalog, t, responsive = false) {
      const [busy, setBusy] = useState(false)
      const [notice, showNotice] = useNotice()
      const inFlight = useRef(false)
      const unavailable = catalog.status !== 'ok' || catalog.tasks.length === 0
      const refreshAll = async () => {
        if (inFlight.current || unavailable) return
        inFlight.current = true
        setBusy(true)
        showNotice(null)
        try {
          const results = await Promise.all(catalog.tasks.map(task => refreshOneTask(task, catalog.region)))
          const latest = await loadCatalog({ force: true, afterMutation: true })
          const failed = results.filter(ok => !ok).length
          const failure = failed ? failed + '/' + results.length + ' ' + t('refreshFailed') : ''
          const message = latest ? failure || t('refreshed')
            : [failure, t('batchReadbackFailed')].filter(Boolean).join(' · ')
          const success = failed === 0 && latest !== null
          showNotice({ text: message, tone: success ? 'success' : 'warning' }, responsive && success ? 1500 : undefined)
        } finally {
          inFlight.current = false
          setBusy(false)
        }
      }
      const inlineSuccess = responsive && notice?.tone === 'success'
      const successful = inlineSuccess && !unavailable
      const phase = busy ? 'busy' : successful ? 'success' : 'idle'
      const label = t(busy ? 'refreshing' : successful ? 'refreshed' : 'refreshAll')
      const disabled = busy || unavailable
      const button = h(Button, {
        variant: 'ghost', icon: responsive ? (successful ? 'check' : 'historyRefresh') : 'refresh',
        iconSize: responsive ? 15 : undefined, className: responsive ? 'pv-task-history-refresh' : undefined,
        'aria-label': responsive ? label : undefined, title: responsive ? label : undefined,
        'aria-busy': responsive && busy ? true : undefined, 'aria-disabled': responsive && disabled ? true : undefined,
        'data-refresh-status': responsive ? phase : undefined,
        onClick: refreshAll, disabled: !responsive && disabled,
      }, responsive ? h('span', { className: 'pv-task-history-refresh-label', 'aria-hidden': true },
        h('span', { className: 'pv-task-history-refresh-sizer' }, t('refreshAll')),
        h('span', { className: 'pv-task-history-refresh-text' }, label)) : label)
      return {
        notice: inlineSuccess ? null : notice,
        button: responsive ? h(React.Fragment, null, button, h('span', {
          className: 'pv-icon-button-feedback', role: 'status',
        }, successful ? t('refreshed') : '')) : button,
      }
    }

    function useShowcase(enabled = true) {
      const [state, setState] = useState({ status: 'loading', cases: [] })
      const load = useCallback(async signal => {
        setState({ status: 'loading', cases: [] })
        try {
          const response = await fetch(`${BRIDGE}/pixverse/showcase`, { cache: 'no-store', signal })
          if (!response.ok) throw new Error(String(response.status))
          const value = await response.json()
          const cases = (Array.isArray(value.cases) ? value.cases : []).filter(isVisibleShowcase)
          if (!signal?.aborted) setState({ status: 'ok', cases })
        } catch {
          if (!signal?.aborted) setState({ status: 'error', cases: [] })
        }
      }, [])
      useEffect(() => {
        if (!enabled) return undefined
        const request = new AbortController()
        void load(request.signal)
        return () => request.abort()
      }, [enabled, load])
      return { ...state, load }
    }

    const showcaseCategoriesByCapability = {
      T2V: ['generation', 'showcaseTextVideo'],
      I2V: ['generation', 'showcaseImageVideo'],
      F2V: ['generation', 'showcaseFrames'],
      Fusion: ['generation', 'showcaseFusion'],
      Extend: ['editing', 'showcaseExtendVideo'],
      Expand: ['editing', 'modeExpand'],
      Upscale: ['editing', 'modeUpscale'],
      SoundEffect: ['audio', 'modeSound'],
      Mimic: ['editing', 'showcaseMimic'],
      Swap: ['editing', 'showcaseSwap'],
      '口型同步/视频数字人': ['audio', 'showcaseDigitalVideo'],
      '图片数字人': ['audio', 'modeAvatar'],
      Agent: ['production', 'showcaseSceneAgent'],
    }
    const showcaseInputLabelKeys = {
      'First frame': 'showcaseFirstFrame',
      'Last frame': 'showcaseLastFrame',
      'Person reference: person': 'showcasePerson',
      'Jacket reference: item': 'showcaseItem',
      'Location reference: place': 'showcasePlace',
    }

    function showcaseTitle(item, t) {
      return (t('showcaseLanguage') === 'zh-CN' ? item.titleZh : item.title)
        || item.title || item.titleZh || t('exampleChip')
    }

    function showcaseCategory(item) {
      return showcaseCategoriesByCapability[item.capability]?.[0]
    }

    function showcaseCapability(item, t) {
      const key = showcaseCategoriesByCapability[item.capability]?.[1]
      return key ? t(key) : item.capability
    }

    function showcaseInputLabel(input, t) {
      const key = showcaseInputLabelKeys[input.label]
      return key ? t(key) : input.label
    }

    function showcaseCount(inputs, t) {
      const isImageList = inputs.every(input => input.type === 'image')
      if (t('showcaseLanguage') === 'zh-CN') return `${inputs.length} ${isImageList ? '张' : '项'}`
      const name = isImageList ? 'image' : 'item'
      return `${inputs.length} ${name}${inputs.length === 1 ? '' : 's'}`
    }

    function showcaseDuration(value, t) {
      const number = Number(value)
      if (!Number.isFinite(number) || number <= 0) return ''
      const formatted = new Intl.NumberFormat(t('showcaseLanguage'), { maximumFractionDigits: 1 }).format(number)
      return `${formatted} ${t('showcaseSeconds')}`
    }

    // This media origin accepts Aliyun OSS resize and video snapshot transforms.
    // Leave media from other origins, including local preview fixtures, intact.
    function showcaseThumbnail(url, width, video = false) {
      if (!url) return ''
      try {
        const media = new URL(url)
        if (media.origin === 'https://media.pixverse.ai' && !media.search) {
          const process = video ? `video/snapshot,t_1000,f_jpg,w_${width}` : `image/resize,w_${width}`
          return `${media.origin}${media.pathname}?x-oss-process=${process}`
        }
      } catch {
        // Relative URLs are valid for local media.
      }
      return video ? '' : url
    }

    function showcasePoster(item, width) {
      const image = item.inputs?.find(input => input.type === 'image' && input.url)?.url
      return {
        src: showcaseThumbnail(item.poster, width) || showcaseThumbnail(item.outputUrl, width, true) || showcaseThumbnail(image, width),
        fallback: image,
      }
    }

    function ShowcaseImage({ src, fallback, alt = '', t, decorative = false, placeholderIcon = 'media' }) {
      const [failed, setFailed] = useState([])
      const [loaded, setLoaded] = useState('')
      const current = [src, fallback].map(safeMediaUrl).find(url => url && !failed.includes(url))
      if (!current) {
        return h('span', { className: 'pv-showcase-media-placeholder', 'aria-hidden': decorative || undefined },
          placeholderIcon === 'video' ? h('span', { className: 'pv-example-missing-media-mark', 'aria-hidden': true })
            : placeholderIcon ? h(Icon, { name: placeholderIcon }) : null,
          decorative ? null : h('span', null, t('showcaseMediaUnavailable')))
      }
      return h('img', {
        src: current,
        alt,
        loading: 'lazy',
        decoding: 'async',
        'data-ready': loaded === current,
        onLoad: () => setLoaded(current),
        onError: () => setFailed(urls => [...urls, current]),
      })
    }

    function ShowcaseDialog({ variant, title, count, onClose, t, children, belowHostMenu = false }) {
      const dialogRef = useRef(null)
      React.useLayoutEffect(() => {
        const dialog = dialogRef.current
        const trigger = dialog.ownerDocument.activeElement
        if (!belowHostMenu) dialog.showModal()
        dialog.querySelector('.pv-showcase-dialog-close')?.focus({ preventScroll: true })
        return () => {
          if (!belowHostMenu) dialog.close()
          trigger?.focus({ preventScroll: true })
        }
      }, [belowHostMenu])

      const onDialogKeyDown = event => {
        if (event.defaultPrevented) return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }
        if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
        const dialog = event.currentTarget
        const focusable = Array.from(dialog.querySelectorAll('a[href], button:not(:disabled), [tabindex]'))
          .filter(item => item.tabIndex >= 0 && item.getClientRects().length > 0)
        const first = focusable[0]
        const last = focusable.at(-1)
        const current = dialog.ownerDocument.activeElement
        if (event.shiftKey ? current === first : current === last) {
          event.preventDefault()
          const next = event.shiftKey ? last : first
          next?.focus()
        }
      }

      const dialog = h('dialog', {
        className: `pv-showcase-dialog pv-${variant}-dialog`,
        ref: dialogRef,
        open: belowHostMenu || undefined,
        'aria-modal': belowHostMenu || undefined,
        'aria-label': title,
        onKeyDown: belowHostMenu ? onDialogKeyDown : undefined,
        onCancel: event => { event.preventDefault(); onClose() },
        onClick: belowHostMenu ? undefined : event => {
          if (event.target !== event.currentTarget) return
          const rect = event.currentTarget.getBoundingClientRect()
          if (event.clientX < rect.left || event.clientX >= rect.right
            || event.clientY < rect.top || event.clientY >= rect.bottom) onClose()
        },
      },
        h('div', { className: 'pv-showcase-dialog-head' },
          h('h3', { 'aria-label': variant === 'material' ? title : undefined }, variant === 'material'
            ? [
                h('span', { key: 'full', className: 'pv-material-dialog-title--full' }, title),
                h('span', { key: 'compact', className: 'pv-material-dialog-title--compact' }, t('showcaseReferenceMaterials')),
                h('span', { key: 'short', className: 'pv-material-dialog-title--short' }, t('showcaseMaterialsShort')),
              ]
            : title),
          count ? h('span', { className: 'pv-muted' }, count) : null,
          h(Button, {
            className: 'pv-showcase-dialog-close',
            variant: 'ghost',
            'aria-label': t('showcaseClose'),
            onClick: onClose,
          }, h(Icon, { name: 'close' }))),
        children)
      // DSH's contextual menu is a higher regular portal. A top-layer dialog
      // would cover it and make the native image actions unreachable.
      return belowHostMenu ? createPortal(h('div', {
        className: 'pv-root pv-host-menu-dialog-layer',
        onClick: event => { if (event.target === event.currentTarget) onClose() },
      }, dialog), document.body) : dialog
    }

    function ShowcaseMaterial({ input, index, t, roleLabel, mosaic = false, inDialog = false, stage = false, stageCaption = false }) {
      const number = String(index + 1).padStart(2, '0')
      const label = roleLabel || showcaseInputLabel(input, t) || `${t('showcaseMaterial')} ${number}`
      const original = recreateOriginalUrl(input)
      let media
      if (input.url && input.type === 'image') {
        const src = showcaseThumbnail(input.url, inDialog ? 480 : 360)
        media = h(ShowcaseImage, { src, fallback: input.url, alt: !original && (mosaic || stage) ? label : '', t })
      } else if (input.url && input.type === 'video') {
        media = h(MediaPlayer, { src: input.url, t, preload: 'none', 'aria-label': label })
      } else if (input.url && input.type === 'audio') {
        media = h('audio', { controls: true, preload: 'none', src: input.url, 'aria-label': label })
      } else {
        media = h('div', { className: 'pv-showcase-media-placeholder' }, t('showcaseMediaUnavailable'))
      }

      const materialClass = 'pv-showcase-material' + (stage ? ' pv-showcase-material--stage' : '')
        + (stageCaption ? ' pv-showcase-material--captioned' : '')
      return h('figure', { className: materialClass },
        h(original ? 'a' : 'div', {
          className: 'pv-showcase-material-media' + (original ? ' pv-example-material-original' : ''),
          href: original, target: original ? '_blank' : undefined, rel: original ? 'noopener noreferrer' : undefined,
          'aria-label': original ? t('recreateOpenOriginal') + ' · ' + label : undefined,
        },
          media,
          mosaic || inDialog ? h('span', { className: 'pv-showcase-material-number', 'aria-hidden': true }, number) : null),
        stageCaption || (!mosaic && !stage)
          ? h('figcaption', { title: inDialog ? label : undefined }, inDialog ? `${number} ${label}` : label)
          : null)
    }

    function ShowcaseInput({ inputs, t, wide, originalRoles, textOnly = false }) {
      const [override, setOverride] = useState(null)
      const [showAll, setShowAll] = useState(false)
      const inputId = React.useId()
      const expanded = override ?? wide
      const mosaic = inputs.length > 3
      const count = showcaseCount(inputs, t)
      const label = [t('labelInput'), inputs.length ? count : ''].filter(Boolean).join(' · ')
      const roleLabels = originalRoles?.map(role => t(RECREATE_MATERIAL_LABELS[role]))

      return h('section', { className: 'pv-example-stage-section pv-example-input' },
        inputs.length === 0 ? h('div', { className: 'pv-example-no-input' },
          h('h4', null, t('labelInput')),
          h('p', { className: 'pv-subtle' }, t(textOnly ? 'showcaseNoInputRequired' : 'showcaseNoInput')))
          : h(React.Fragment, null,
            h('h4', { className: 'pv-example-input-title' },
              h(Button, {
                variant: 'ghost', className: 'pv-example-disclosure pv-disclosure',
                'aria-expanded': expanded, 'aria-controls': inputId,
                onClick: () => setOverride(!expanded),
              }, h('span', null, label),
              !expanded ? h('span', { className: 'pv-example-disclosure-hint', 'aria-hidden': true }, t('showcaseExpandInput')) : null,
              h(Icon, { name: 'chevronDown', size: 12 }))),
            h('div', { id: inputId, className: 'pv-example-input-body', hidden: !expanded },
              h('div', {
                className: 'pv-example-input-stage' + (mosaic ? ' pv-example-input-scroll' : ''),
                'data-count': Math.min(inputs.length, 3),
                tabIndex: mosaic ? 0 : undefined,
                role: mosaic ? 'region' : undefined,
                'aria-label': mosaic ? t('labelInput') : undefined,
              }, inputs.map((input, index) => h(ShowcaseMaterial, {
                key: index, input, index, t, mosaic, stage: true,
                roleLabel: roleLabels?.[index], stageCaption: Boolean(roleLabels && inputs.length === 3),
              }))),
              !mosaic && inputs.length < 3 && inputs.some(input => input.label)
                ? h('div', { className: 'pv-example-input-labels pv-subtle' },
                    inputs.map((input, index) => h('span', { key: index }, roleLabels?.[index] || showcaseInputLabel(input, t))))
                : null,
              inputs.length > 2 ? h('div', { className: 'pv-example-stage-caption pv-example-gallery-action' },
                h(Button, {
                  variant: 'ghost', className: 'pv-example-view-all', icon: 'chevronRight',
                  'aria-haspopup': 'dialog', onClick: () => setShowAll(true),
                }, t('showcaseAll'))) : null)),
        showAll ? h(ShowcaseDialog, {
          variant: 'material',
          title: t('showcaseAllMaterials'),
          count,
          onClose: () => setShowAll(false),
          t,
        }, h('div', {
          className: 'pv-material-grid',
          tabIndex: 0,
          role: 'region',
          'aria-label': t('showcaseAllMaterials'),
        }, inputs.map((input, index) => h(ShowcaseMaterial, {
          key: index, input, index, t, inDialog: true, roleLabel: roleLabels?.[index],
        })))) : null)
    }

    function ExampleResultPlayer({ item, outputUrl, t, playerLabel }) {
      const [played, setPlayed] = useState(false)
      const [failed, setFailed] = useState(false)
      const [playRejected, setPlayRejected] = useState(false)
      const stage = useRef(null)
      const poster = showcasePoster(item, 720)
      const start = () => {
        const video = stage.current?.querySelector('video')
        if (video) {
          setPlayRejected(false)
          void video.play().catch(() => setPlayRejected(true))
        }
      }
      const preview = !played && !failed
      return h('div', { ref: stage, className: 'pv-example-output-stage' + (!outputUrl ? ' pv-example-output-stage--unavailable' : '') },
        outputUrl ? h(React.Fragment, null,
          h(MediaPlayer, {
            src: outputUrl, t, preload: 'metadata', className: 'pv-example-native-player' + (preview ? ' pv-example-native-player--covered' : ''),
            controls: !preview, tabIndex: preview ? -1 : undefined,
            onPlay: event => {
              if (!played) event.currentTarget.focus({ preventScroll: true })
              setPlayed(true)
            },
            'aria-label': playerLabel, errorPoster: poster.src,
            onError: () => setFailed(true),
          }),
          preview ? h('button', {
            type: 'button', className: 'pv-example-result-play',
            'aria-label': t('playVideo'), onClick: start,
          }, h(ShowcaseImage, { ...poster, t, decorative: true, placeholderIcon: null }),
            h('span', { className: 'pv-example-play-mark', 'aria-hidden': true }, h(Icon, { name: 'play', size: 18 })),
            playRejected ? h('span', { className: 'pv-example-play-retry', role: 'status' }, t('videoFailed')) : null)
            : null)
          : h('div', { className: 'pv-showcase-media-placeholder' },
            h('span', { className: 'pv-example-missing-media-mark', 'aria-hidden': true }),
            h('span', null, t('showcaseNoOutput'))))
    }

    function ShowcasePromptSection({ prompt, displayPrompt = prompt, t, className = '' }) {
      const [feedback, show] = useNotice()
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(prompt)
          show('copied', 1800)
        } catch {
          show('copyFailed')
        }
      }
      return h('section', { className: 'pv-example-prompt ' + className },
        h('div', { className: 'pv-example-section-title' },
          h('h4', null, t('showcasePrompt')),
          h('span', {
            className: 'pv-example-copy-notice' + (feedback === 'copyFailed' ? ' pv-example-copy-notice--danger' : ''),
            role: 'status',
          }, feedback ? t(feedback) : ''),
          h(Button, {
            variant: 'ghost', className: 'pv-example-action-small', icon: 'copy', onClick: copy,
            'aria-label': t('copyPrompt'), title: t('copyPrompt'),
          })),
        h('p', { className: 'pv-example-prompt-text pv-subtle' }, displayPrompt))
    }

    const RECREATE_LEGACY_MARKER = /^\[PixVerse Recreate ([^\]\n]+)\]$/
    const RECREATE_READABLE_MARKER = /^(?:使用 PixVerse 示例|Use PixVerse example) (SC-\d{2}) · \S.*$/u
    const RECREATE_DEFINITIONS = new Map([
      ['SC-01', { mode: 'text', roles: [], promptField: 'prompt', originalModel: 'v6-max' }],
      ['SC-02', { mode: 'image', roles: ['source_image'], promptField: 'prompt', originalModel: 'v6-max' }],
      ['SC-03', { mode: 'first_last', roles: ['first_frame', 'last_frame'], promptField: 'prompt', legacy: true }],
      ['SC-04', { mode: 'fusion', roles: ['person', 'item', 'place'], promptField: 'prompt', legacy: true }],
      ['SC-05', { mode: 'extend', roles: ['source_video'], promptField: 'prompt' }],
      ['SC-06', { mode: 'expand', roles: ['source_video'], promptField: null }],
      ['SC-08', { mode: 'upscale', roles: ['source_video'], promptField: null }],
      ['SC-09', { mode: 'sound', roles: ['source_video'], promptField: 'sound_effect_content' }],
      ['SC-12', { mode: 'mimic', roles: ['target_image', 'motion_video'], promptField: null }],
      ['SC-13', { mode: 'lipsync', roles: ['source_video'], promptField: 'lip_sync_tts_content' }],
      ['SC-14', { mode: 'avatar', roles: ['presenter_image'], promptField: 'lip_sync_tts_content' }],
      ['SC-15', {
        mode: 'swap', roles: ['source_video', 'replacement_image', 'historical_mask'], promptField: null,
        missingRecipeReason: 'recreateSourceSubjectRequired',
        approvalNotice: 'recreateSwapApprovals',
      }],
      ['SC-16', { mode: 'musicMv', roles: ['character_image', 'music_audio'], promptField: 'mv_prompt' }],
    ])
    const RECREATE_MATERIAL_LABELS = {
      first_frame: 'showcaseFirstFrame',
      last_frame: 'showcaseLastFrame',
      person: 'showcasePerson',
      item: 'showcaseItem',
      place: 'showcasePlace',
      source_video: 'recreateSourceVideo',
      source_image: 'recreateSourceImage',
      target_image: 'recreateTargetImage',
      motion_video: 'recreateMotionVideo',
      character_image: 'recreateCharacterImage',
      music_audio: 'recreateMusicAudio',
      presenter_image: 'recreatePresenterImage',
      replacement_image: 'recreateReplacementImage',
      historical_mask: 'recreateHistoricalMask',
    }

    function recreateMaterialType(role) {
      if (role === 'music_audio') return 'audio'
      return role === 'source_video' || role === 'motion_video' ? 'video' : 'image'
    }

    function showcaseOriginalModel(item) {
      return String(item?.params?.model ?? '').trim().toLowerCase()
    }

    function isVisibleShowcase(item) {
      if (!item) return false
      const model = showcaseOriginalModel(item)
      return model === '' || model === 'v6'
        || (model === 'v6-max' && verifiedExampleRecipe(item)?.originalModel === model)
    }

    function recreateOriginalUrl(input, mediaType = 'image', pinned = false) {
      const href = input?.type === mediaType ? safeMediaUrl(input.url) : undefined
      if (!href) return undefined
      const source = new URL(href)
      if (source.origin !== 'https://media.pixverse.ai' || source.username || source.password) return undefined
      return pinned && (source.search || source.hash) ? undefined : href
    }

    function normalizeRecreateRoleTokens(prompt, formatRole = role => '〔' + role + '〕') {
      // Avoid DSH's native @ file links. Match only standalone recipe aliases,
      // leaving addressees, email and URL text intact.
      const recipeAlias = /(^|[^\p{L}\p{N}_@.+%\/\\-])@(person|item|place)(?![\p{L}\p{N}_@\/\\-]|\.[\p{L}\p{N}])/gu
      return prompt.replace(recipeAlias, (_, boundary, role) => boundary + formatRole(role))
    }

    function verifiedExampleRecipe(item) {
      const recipe = item.recreate
      const expected = RECREATE_DEFINITIONS.get(item.id)
      if (!expected || !recipe || recipe.caseId !== item.id || recipe.mode !== expected.mode) return null
      const { params, materials } = recipe
      const { roles, promptField, legacy, originalModel } = expected
      if (!params || typeof params !== 'object' || Array.isArray(params)) return null
      if (originalModel && (recipe.originalModel !== originalModel || showcaseOriginalModel(item) !== originalModel
        || params.model !== 'v6')) return null
      if (!Array.isArray(materials) || materials.length !== roles.length || !roles.every((role, index) => {
        const material = materials[index]
        return material?.role === role && ((legacy && material.mediaType === undefined) || material.mediaType === recreateMaterialType(role))
      })) return null
      if (legacy) {
        if (params.model !== 'v6' || params.quality !== '720p' || Number(params.duration) !== 8) return null
        if (recipe.caseId === 'SC-04' && params.aspectRatio !== '16:9') return null
      } else if ((recipe.promptField ?? null) !== promptField) return null
      return { ...expected, caseId: item.id, params }
    }

    function recreateQuality(item, t) {
      const value = item.recreate?.params?.quality
      if (!value || item.recreate.qualityFromOutput !== true) return value
      return `${value} (${t('recreateQualityFromOutput')})`
    }

    const cardNames = {
      '01':'文生视频','02':'图生视频','03':'首尾帧','04':'多参考视频','05':'视频延长',
      '06':'视频扩幅','08':'视频超分','09':'音效生成','12':'动作模仿','13':'视频口播',
      '14':'图片数字人','15':'主体替换','16':'音乐 MV','00':'标准文字模板',
    }
    // Explicit order: object keys such as '12' are integer-like and would be listed before '01'.
    const CARD_MODE_ORDER=['01','02','03','04','05','06','08','12','15','00','09','13','14','16']
    // One-line capability hint under each mode tile: what the mode needs or does.
    const CARD_MODE_HINTS={
      '01':['一段文字描述','From a text prompt'],'02':['一张图作首帧','One image as first frame'],'03':['首帧加尾帧','First and last frames'],
      '04':['V7 支持图片、视频和音频','V7 images, video and audio'],'05':['续写已有视频','Continue a video'],'06':['改成新画幅','Change the aspect ratio'],
      '08':['提升清晰度','Increase resolution'],'12':['跟随参考动作','Follow reference motion'],'15':['替换视频人物','Replace a person'],
      '00':['按模板 ID 生成','Generate from a template ID'],'09':['为视频配音效','Add sound effects'],'13':['视频人物对口型','Lip-sync a video'],
      '14':['让照片开口说话','Make a photo speak'],'16':['用音乐一键成片','Music video from a track'],
    }
    const CARD_MODE_ICONS={'01':'createText','02':'createImage','03':'modeFrames','04':'modeRefs','05':'modeExtend','06':'modeExpand',
      '08':'modeUpscale','12':'modeMimic','15':'modeSwap','00':'modeTemplate','09':'modeSound','13':'modeLipsync','14':'modeAvatar','16':'modeMusic'}
    // Same categories and order as the task page filters.
    const CARD_MODE_GROUPS=[['taskTypeGeneration',['01','02','03','04']],['taskTypeEditing',['05','06','08','12','15']],
      ['taskTypeTemplate',['00']],['taskTypeAudio',['09','13','14']],['taskTypeProduction',['16']]]
    // V6 is the default for every timed mode. Text, image and multi-reference also accept V7,
    // which the platform limits to 720p/1080p and at least 3 seconds.
    const CARD_MODEL='V6'
    const V7_CODES=['01','02','04']
    const cardModels=code=>V7_CODES.includes(code)?['V6','V7']:['V6']
    const qualitiesFor=(code,model)=>code==='16'||model==='V7'?['720p','1080p']:['360p','540p','720p','1080p']
    const minSeconds=model=>model==='V7'?3:1
    // V7 takes up to 60 seconds; V6 and every other timed mode stay at 15.
    const maxSeconds=model=>model==='V7'?60:15
    // New cards in V7-capable modes start on V7; quality and duration are pulled into V7's range.
    const fitModel=(code,{quality,duration},model)=>model==='V7'?{model,
      quality:qualitiesFor(code,'V7').includes(quality)?quality:'720p',duration:duration==null?duration:Math.min(60,Math.max(3,duration))}:
      {model,quality,duration:duration==null?duration:Math.min(15,duration)}
    const frameOptions = ['16:9','9:16','1:1','4:3','3:4','2:3','3:2','21:9']
    const cardMedia = new Map()
    const mediaExpiry = new Set()
    const activeCards = new Map()
    const cardIcons={
      "PixVerse": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDI0IiBoZWlnaHQ9IjEwMjQiIHZpZXdCb3g9IjAgMCAxMDI0IDEwMjQiIGZpbGw9Im5vbmUiPgo8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxMTAuMTM1IDE0MS44OSkgc2NhbGUoLjczKSI+PHBhdGggZD0iTTQ4OC4xMzMgOTg2LjY5OEwyNDUuMDE5IDg3Mi4yOTFWMjQ2LjIzNEMyNDUuMDE5IDIxNi41MDggMjU4LjAyNCAxODMuNTE1IDI3OS4wNDMgMTYyLjQ5NkwzMzUuMjU4IDEwNi4yODFMNTgxLjAwOSA5MDUuOTY2QzU5OC4yOTIgOTYxLjgwNCA1NDEuMDIxIDEwMTEuNTkgNDg4LjEzMyA5ODYuNjk4WiIgZmlsbD0idXJsKCNwYWludDBfbGluZWFyXzk2XzI4MjYpIiAvPgo8cGF0aCBkPSJNODI3LjAxNiAzNjIuMTgzTDU0OS43MjkgNTcuMTY3MkM1MDYuNjgzIDkuODE1OTIgNDMyLjc5NCA4LjA1NzU4IDM4Ny41NDQgNTMuMzA3N0wyNzkuMDQ0IDE2Mi40OTdDMjU4LjMzNCAxODYuMTY2IDI0Ni40OTkgMjExLjA1MiAyNDYuNDk5IDI0MC43NzdWODY2LjgzNEw4MDEuNzQ5IDUzMy42ODVDODYyLjM5NyA0OTcuMjk1IDg3NC41OTMgNDE0LjUxNyA4MjcuMDE2IDM2Mi4xODNaIiBmaWxsPSJ1cmwoI3BhaW50MV9saW5lYXJfOTZfMjgyNikiIC8+CjwvZz48ZGVmcz4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDBfbGluZWFyXzk2XzI4MjYiIHgxPSItMTk2LjUzMyIgeTE9IjI0NC42NDEiIHgyPSI1NzYuODIxIiB5Mj0iOTg0LjM3MSIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgo8c3RvcCBzdG9wLWNvbG9yPSIjRkU5RTU4IiAvPgo8c3RvcCBvZmZzZXQ9IjAuMzk2MDk5IiBzdG9wLWNvbG9yPSIjRTQ3MEVDIiAvPgo8c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM0NDJGQkEiIC8+CjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0icGFpbnQxX2xpbmVhcl85Nl8yODI2IiB4MT0iNjg4LjA1NSIgeTE9IjIzOS4xODQiIHgyPSItODUuMjk5NCIgeTI9Ijk3OC45MTUiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iI0ZGQTA1MiIgLz4KPHN0b3Agb2Zmc2V0PSIwLjM5NjA5OSIgc3RvcC1jb2xvcj0iI0UzNkNGQSIgc3RvcC1vcGFjaXR5PSIwLjgiIC8+CjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzQ0MkZCQSIgc3RvcC1vcGFjaXR5PSIwLjciIC8+CjwvbGluZWFyR3JhZGllbnQ+CjwvZGVmcz4KPC9zdmc+Cg==",
      "arrow": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNNCAxMkgyME0yMCAxMkwxNCA2TTIwIDEyTDE0IDE4IiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIxLjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgo8L3N2Zz4K",
      "check": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNMyAxMC44TDkuMDIwNDYgMTcuMjIxOEM5LjQxNTU0IDE3LjY0MzIgMTAuMDg0NSAxNy42NDMyIDEwLjQ3OTUgMTcuMjIxOEwyMSA2IiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIxLjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K",
      "close": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNNSA1TDE5IDE5TTE5IDVMNSAxOSIgc3Ryb2tlPSJjdXJyZW50Q29sb3IiIHN0cm9rZS13aWR0aD0iMS44IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9zdmc+Cg==",
      "down": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNMTkgOUwxMiAxNUw1IDkiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgo8L3N2Zz4K",
      "more": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDE2IDE2IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8Zz4KPHBhdGggZD0iTTkuNTI4IDYuNzc3NTFDOC41MTU0NyA2Ljc3NzUxIDcuNjk0NjYgNS45NTY3IDcuNjk0NjYgNC45NDQxN0M3LjY5NDY2IDMuOTMxNjUgOC41MTU0NyAzLjExMDg0IDkuNTI3OTkgMy4xMTA4NEMxMC41NDA1IDMuMTEwODQgMTEuMzYxMyAzLjkzMTY1IDExLjM2MTMgNC45NDQxN0MxMS4zNjEzIDUuOTU2NyAxMC41NDA1IDYuNzc3NTEgOS41MjggNi43Nzc1MVoiIHN0cm9rZT0iY3VycmVudENvbG9yIi8+CjxwYXRoIGQ9Ik02LjQ3MjAxIDEyLjg4ODhDNy40ODQ1MyAxMi44ODg4IDguMzA1MzQgMTIuMDY4IDguMzA1MzQgMTEuMDU1NUM4LjMwNTM0IDEwLjA0MyA3LjQ4NDUzIDkuMjIyMTggNi40NzIwMSA5LjIyMjE4QzUuNDU5NDggOS4yMjIxOCA0LjYzODY3IDEwLjA0MyA0LjYzODY3IDExLjA1NTVDNC42Mzg2NyAxMi4wNjggNS40NTk0OCAxMi44ODg4IDYuNDcyMDEgMTIuODg4OFoiIHN0cm9rZT0iY3VycmVudENvbG9yIi8+CjxwYXRoIGQ9Ik02LjE2Njc1IDQuOTY5NzNMMS44ODg5NyA0Ljk2OTczIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CjxwYXRoIGQ9Ik05LjgzMzI1IDExLjA4MDhMMTQuMTExIDExLjA4MDgiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPHBhdGggZD0iTTE0LjExMTMgNC45Njk3M0wxMi44ODkxIDQuOTY5NzMiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPHBhdGggZD0iTTEuODg4NjcgMTEuMDgwOEwzLjExMDg5IDExLjA4MDgiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9nPgo8L3N2Zz4K",
      "mute": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNMTUuNTQxNyAxMi4wMDAxQzE1LjU0MTcgMTEuNjU0OSAxNS4yNjE4IDExLjM3NTEgMTQuOTE2NyAxMS4zNzUxQzE0LjU3MTUgMTEuMzc1MSAxNC4yOTE3IDExLjY1NDkgMTQuMjkxNyAxMi4wMDAxSDE1LjU0MTdaTTcuODQ2ODMgNy43OTg1TDcuOTUwOSA4LjQxNDc3TDcuODQ2ODMgNy43OTg1Wk05LjE2NjEgNy4xODM1OUw4LjgyMjA2IDYuNjYxOEw4LjgyMjA2IDYuNjYxOEw5LjE2NjEgNy4xODM1OVpNOC40Mzk5NiA3LjYyMDU2TDguNjkyMzEgOC4xOTIzNUw4LjQzOTk2IDcuNjIwNTZaTTQuNzgzMjMgMTUuOTM1N0w0LjUyMDggMTYuNTAyOUw0Ljc4MzIzIDE1LjkzNTdaTTMuMjc4OTkgMTIuODU3MUwyLjY1NTE1IDEyLjg5NTFMMy4yNzg5OSAxMi44NTcxWk0zLjYzMjEyIDE0Ljg1MjZMNC4xODIzMyAxNC41NTYxTDMuNjMyMTIgMTQuODUyNlpNMTMuNDE2NyAxOC43MjkyTDEzLjIxNDkgMTguMTM3N0wxMy40MTY3IDE4LjcyOTJaTTE0Ljg0MzkgMTQuMTcxMkwxNS40NjgzIDE0LjIwMDJMMTQuODQzOSAxNC4xNzEyWk0xMy44OTk3IDE4LjQ4MzRMMTQuMjU5MSAxOC45OTQ3TDEzLjg5OTcgMTguNDgzNFpNOS4zNDg1NSA3LjA2MzNMOS42OTI1OCA3LjU4NTA5TDkuNjkyNTggNy41ODUwOUw5LjM0ODU1IDcuMDYzM1pNMTMuNDE2NyA1LjI3MDk3TDEzLjIxNDkgNS44NjI0OEwxMy40MTY3IDUuMjcwOTdaTTEzLjg5OTcgNS41MTY3N0wxNC4yNTkxIDUuMDA1NDJMMTMuODk5NyA1LjUxNjc3Wk00Ljc4MzIzIDguMDY0NDdMNC41MjA4IDcuNDk3MjRMNC43ODMyMyA4LjA2NDQ3Wk0zLjI3ODk5IDExLjE0MzFMMi42NTUxNSAxMS4xMDVMMy4yNzg5OSAxMS4xNDMxWk0zLjYzMjEyIDkuMTQ3NTdMNC4xODIzMyA5LjQ0NDAyTDMuNjMyMTIgOS4xNDc1N1pNMTAuMjU5MiAxNi43ODc5QzkuOTcwNTIgMTYuNTk4NyA5LjU4MzEgMTYuNjc5NCA5LjM5MzkxIDE2Ljk2ODFDOS4yMDQ3MiAxNy4yNTY4IDkuMjg1MzkgMTcuNjQ0MyA5LjU3NDExIDE3LjgzMzVMMTAuMjU5MiAxNi43ODc5Wk05LjE2NjEgNy4xODM1OUw5LjUxMDEzIDcuNzA1MzhMOS42OTI1OCA3LjU4NTA5TDkuMzQ4NTUgNy4wNjMzTDkuMDA0NTEgNi41NDE1MUw4LjgyMjA2IDYuNjYxOEw5LjE2NjEgNy4xODM1OVpNMy4yNzg5OSAxMi44NTcxTDMuOTAyODMgMTIuODE5QzMuODg1MjEgMTIuNTI5OSAzLjg3NSAxMi4yNTI4IDMuODc1IDEyLjAwMDFIMy4yNUgyLjYyNUMyLjYyNSAxMi4yODQ3IDIuNjM2NDQgMTIuNTg4MiAyLjY1NTE1IDEyLjg5NTFMMy4yNzg5OSAxMi44NTcxWk0zLjI1IDEyLjAwMDFIMy44NzVDMy44NzUgMTEuNzQ3NCAzLjg4NTIxIDExLjQ3MDIgMy45MDI4MyAxMS4xODExTDMuMjc4OTkgMTEuMTQzMUwyLjY1NTE1IDExLjEwNUMyLjYzNjQ0IDExLjQxMTkgMi42MjUgMTEuNzE1NCAyLjYyNSAxMi4wMDAxSDMuMjVaTTE0LjkxNjcgMTIuMDAwMUgxNC4yOTE3QzE0LjI5MTcgMTIuNDI2NSAxNC4yNjMgMTMuMjA5MiAxNC4yMTk2IDE0LjE0MjJMMTQuODQzOSAxNC4xNzEyTDE1LjQ2ODMgMTQuMjAwMkMxNS41MTE0IDEzLjI3MTEgMTUuNTQxNyAxMi40NjAxIDE1LjU0MTcgMTIuMDAwMUgxNC45MTY3Wk03LjAwMDA3IDcuODMzNFY4LjQ1ODRDNy40MDY0MiA4LjQ1ODQgNy42ODA2OCA4LjQ2MDQxIDcuOTUwOSA4LjQxNDc3TDcuODQ2ODMgNy43OTg1TDcuNzQyNzYgNy4xODIyMkM3LjU5OTY0IDcuMjA2MzkgNy40NDcxNyA3LjIwODQgNy4wMDAwNyA3LjIwODRWNy44MzM0Wk05LjE2NjEgNy4xODM1OUw4LjgyMjA2IDYuNjYxOEM4LjQ0ODggNi45MDc5MSA4LjMyMDQgNi45OTAxNiA4LjE4NzYxIDcuMDQ4NzdMOC40Mzk5NiA3LjYyMDU2TDguNjkyMzEgOC4xOTIzNUM4Ljk0MzAyIDguMDgxNyA5LjE3MDg5IDcuOTI5MDYgOS41MTAxNCA3LjcwNTM4TDkuMTY2MSA3LjE4MzU5Wk03Ljg0NjgzIDcuNzk4NUw3Ljk1MDkgOC40MTQ3N0M4LjIwNjMgOC4zNzE2NSA4LjQ1NTM0IDguMjk2OTMgOC42OTIzMSA4LjE5MjM1TDguNDM5OTYgNy42MjA1Nkw4LjE4NzYxIDcuMDQ4NzdDOC4wNDU0MyA3LjExMTUyIDcuODk2IDcuMTU2MzUgNy43NDI3NiA3LjE4MjIyTDcuODQ2ODMgNy43OTg1Wk03LjAwMDA3IDE2LjE2NjdWMTYuNzkxN0M3LjQ0NzE3IDE2Ljc5MTcgNy41OTk2NCAxNi43OTM3IDcuNzQyNzYgMTYuODE3OUw3Ljg0NjgzIDE2LjIwMTZMNy45NTA5IDE1LjU4NTRDNy42ODA2OCAxNS41Mzk3IDcuNDA2NDIgMTUuNTQxNyA3LjAwMDA3IDE1LjU0MTdWMTYuMTY2N1pNNy4wMDAwNyAxNi4xNjY3VjE1LjU0MTdDNS43OTcwMSAxNS41NDE3IDUuMzkwOTMgMTUuNTI4MiA1LjA0NTY3IDE1LjM2ODRMNC43ODMyMyAxNS45MzU3TDQuNTIwOCAxNi41MDI5QzUuMTc0NDIgMTYuODA1MyA1LjkxMzI3IDE2Ljc5MTcgNy4wMDAwNyAxNi43OTE3VjE2LjE2NjdaTTMuMjc4OTkgMTIuODU3MUwyLjY1NTE1IDEyLjg5NTFDMi43MTM3NCAxMy44NTYzIDIuNzQxNzQgMTQuNTE3NyAzLjA4MTkgMTUuMTQ5TDMuNjMyMTIgMTQuODUyNkw0LjE4MjMzIDE0LjU1NjFDNC4wMDA0NCAxNC4yMTg1IDMuOTY3MDQgMTMuODcyNSAzLjkwMjgzIDEyLjgxOUwzLjI3ODk5IDEyLjg1NzFaTTQuNzgzMjMgMTUuOTM1N0w1LjA0NTY3IDE1LjM2ODRDNC43MTIwNCAxNS4yMTQxIDQuMzU2NyAxNC44Nzk3IDQuMTgyMzMgMTQuNTU2MUwzLjYzMjEyIDE0Ljg1MjZMMy4wODE5IDE1LjE0OUMzLjM4NDUxIDE1LjcxMDcgMy45NDE4IDE2LjIzNSA0LjUyMDggMTYuNTAyOUw0Ljc4MzIzIDE1LjkzNTdaTTE0Ljg0MzkgMTQuMTcxMkwxNC4yMTk2IDE0LjE0MjJDMTQuMTYwMyAxNS40MTc4IDE0LjExNzUgMTYuMzExMSAxNC4wMDEzIDE2Ljk1NjlDMTMuODg1NSAxNy41OTk3IDEzLjcyMDkgMTcuODQ1MSAxMy41NDA0IDE3Ljk3MkwxMy44OTk3IDE4LjQ4MzRMMTQuMjU5MSAxOC45OTQ3QzE0Ljg0NzUgMTguNTgxMiAxNS4wOTY1IDE3LjkyNzkgMTUuMjMxNSAxNy4xNzgzQzE1LjM2NTkgMTYuNDMxNyAxNS40MTA3IDE1LjQzOTEgMTUuNDY4MyAxNC4yMDAyTDE0Ljg0MzkgMTQuMTcxMlpNMTMuNDE2NyAxOC43MjkyTDEzLjYxODYgMTkuMzIwN0MxMy44NDUxIDE5LjI0MzQgMTQuMDYzMiAxOS4xMzI0IDE0LjI1OTEgMTguOTk0N0wxMy44OTk3IDE4LjQ4MzRMMTMuNTQwNCAxNy45NzJDMTMuNDQxNCAxOC4wNDE2IDEzLjMyOTQgMTguMDk4NiAxMy4yMTQ5IDE4LjEzNzdMMTMuNDE2NyAxOC43MjkyWk05LjM0ODU1IDcuMDYzM0w5LjY5MjU4IDcuNTg1MDlDMTAuNzY3NCA2Ljg3NjQgMTEuNTIxNyA2LjM4MDY2IDEyLjExNjkgNi4wOTE1MkMxMi43MTA0IDUuODAzMTggMTMuMDA3MiA1Ljc5MTYyIDEzLjIxNDkgNS44NjI0OEwxMy40MTY3IDUuMjcwOTdMMTMuNjE4NiA0LjY3OTQ2QzEyLjkzNjggNC40NDY3OSAxMi4yNTkgNC42MzI3OCAxMS41NzA3IDQuOTY3MTdDMTAuODgzOSA1LjMwMDc3IDEwLjA0ODggNS44NTI5NSA5LjAwNDUxIDYuNTQxNTFMOS4zNDg1NSA3LjA2MzNaTTEzLjQxNjcgNS4yNzA5N0wxMy4yMTQ5IDUuODYyNDhDMTMuMzI5NCA1LjkwMTU1IDEzLjQ0MTQgNS45NTg1NiAxMy41NDA0IDYuMDI4MTNMMTMuODk5NyA1LjUxNjc3TDE0LjI1OTEgNS4wMDU0MkMxNC4wNjMyIDQuODY3NzcgMTMuODQ1MSA0Ljc1Njc4IDEzLjYxODYgNC42Nzk0NkwxMy40MTY3IDUuMjcwOTdaTTcuMDAwMDcgNy44MzM0VjcuMjA4NEM1LjkxMzI3IDcuMjA4NCA1LjE3NDQyIDcuMTk0ODMgNC41MjA4IDcuNDk3MjRMNC43ODMyMyA4LjA2NDQ3TDUuMDQ1NjcgOC42MzE3QzUuMzkwOTMgOC40NzE5NyA1Ljc5NzAxIDguNDU4NCA3LjAwMDA3IDguNDU4NFY3LjgzMzRaTTMuMjc4OTkgMTEuMTQzMUwzLjkwMjgzIDExLjE4MTFDMy45NjcwNCAxMC4xMjc2IDQuMDAwNDQgOS43ODE2MiA0LjE4MjMzIDkuNDQ0MDJMMy42MzIxMiA5LjE0NzU3TDMuMDgxOSA4Ljg1MTExQzIuNzQxNzQgOS40ODI0MyAyLjcxMzc0IDEwLjE0MzggMi42NTUxNSAxMS4xMDVMMy4yNzg5OSAxMS4xNDMxWk00Ljc4MzIzIDguMDY0NDdMNC41MjA4IDcuNDk3MjRDMy45NDE4IDcuNzY1MTIgMy4zODQ1MSA4LjI4OTQ3IDMuMDgxOSA4Ljg1MTExTDMuNjMyMTIgOS4xNDc1N0w0LjE4MjMzIDkuNDQ0MDJDNC4zNTY3IDkuMTIwNCA0LjcxMjA0IDguNzg2MDYgNS4wNDU2NyA4LjYzMTdMNC43ODMyMyA4LjA2NDQ3Wk05LjkxNjY3IDE3LjMxMDdMOS41NzQxMSAxNy44MzM1QzEwLjQzOTggMTguNDAwNyAxMS4xNTYyIDE4Ljg1NCAxMS43NjcgMTkuMTI0MkMxMi4zODU2IDE5LjM5NzggMTMuMDAwMiAxOS41MzE3IDEzLjYxODYgMTkuMzIwN0wxMy40MTY3IDE4LjcyOTJMMTMuMjE0OSAxOC4xMzc3QzEzLjAyNyAxOC4yMDE4IDEyLjc2NTYgMTguMTk5MSAxMi4yNzI3IDE3Ljk4MTFDMTEuNzcyIDE3Ljc1OTYgMTEuMTQxNSAxNy4zNjYxIDEwLjI1OTIgMTYuNzg3OUw5LjkxNjY3IDE3LjMxMDdaTTE0LjgxMTYgOS4xNDc1N0wxNS40MzU5IDkuMTE2NzNDMTUuMzg1NCA4LjA5NDExIDE1LjMzMDMgNy4yNTU5NSAxNS4xODkxIDYuNjA4MThDMTUuMDQ2IDUuOTUxMTYgMTQuNzkyIDUuMzc5ODkgMTQuMjU5MSA1LjAwNTQyTDEzLjg5OTcgNS41MTY3N0wxMy41NDA0IDYuMDI4MTNDMTMuNzAzNiA2LjE0Mjg0IDEzLjg1NDUgNi4zNTQ0NyAxMy45Njc4IDYuODc0MzFDMTQuMDgzMSA3LjQwMzQgMTQuMTM1OSA4LjEzNjA1IDE0LjE4NzQgOS4xNzg0TDE0LjgxMTYgOS4xNDc1N1oiIGZpbGw9ImN1cnJlbnRDb2xvciIvPgo8cGF0aCBkPSJNMTguNjY2NyAxNy4wMDAxQzE4LjY2NjcgMTcuMDAwMSAxOS45MTY3IDE1LjUwMDEgMTkuOTE2NyAxMi4wMDAxQzE5LjkxNjcgOS45NzIzMSAxOS40OTcyIDguNjE1ODUgMTkuMTQ0MiA3LjgzMzUiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjEuMjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8cGF0aCBkPSJNMTcgMTQuNTAwMkMxNyAxNC41MDAyIDE3LjQxNjcgMTMuNzUwMiAxNy40MTY3IDEyLjAwMDJDMTcuNDE2NyAxMS4yODE5IDE3LjM0NjUgMTAuNzMyMSAxNy4yNjM3IDEwLjMzMzUiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjEuMjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8cGF0aCBkPSJNMjAuMzMzNCAzLjY2NjVMMy42NjY3NSAyMC4zMzMyIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIxLjI1IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9zdmc+Cg==",
      "up": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNMTIgMjBMMTIgNE0xMiA0TDE4IDEwTTEyIDRMNiAxMCIgc3Ryb2tlPSJjdXJyZW50Q29sb3IiIHN0cm9rZS13aWR0aD0iMS44IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+Cg==",
      "vol": "data:image/svg+xml;base64,PHN2ZyBjbGFzcz0iaWNvbiIgYXJpYS1oaWRkZW49InRydWUiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBkPSJNMy4wMzEzMSAxMS40MTc1QzMuMDk3NjIgMTAuMzI5NiAzLjEzMDc4IDkuNzg1NTggMy40MTI2OSA5LjI2MjM3QzMuNjcwMjYgOC43ODQzMyA0LjE2MzA3IDguMzIwNjQgNC42NTU4OSA4LjA5MjYzQzUuMTk1MjkgNy44NDMwNyA1LjgxMzU1IDcuODQzMDcgNy4wNTAwOCA3Ljg0MzA3QzcuNTEwOTQgNy44NDMwNyA3Ljc0MTM3IDcuODQzMDcgNy45NjQ1OCA3LjgwNTM4QzguMTg1MjQgNy43NjgxMSA4LjQwMDQyIDcuNzAzNTYgOC42MDUxNSA3LjYxMzIxQzguODEyMjUgNy41MjE4MSA5LjAwNDYzIDcuMzk0OTYgOS4zODkzOSA3LjE0MTI4TDkuNTg2NDMgNy4wMTEzNkMxMS44NzUxIDUuNTAyMzQgMTMuMDE5NCA0Ljc0NzgzIDEzLjk4MDEgNS4wNzU2NUMxNC4xNjQyIDUuMTM4NSAxNC4zNDI1IDUuMjI5MjIgMTQuNTAxNyA1LjM0MTExQzE1LjMzMjIgNS45MjQ3MiAxNS4zOTUzIDcuMjgyNTYgMTUuNTIxNCA5Ljk5ODIyQzE1LjU2ODIgMTEuMDAzOCAxNS42IDExLjg2NDQgMTUuNiAxMi4zNDMxQzE1LjYgMTIuODIxOCAxNS41NjgyIDEzLjY4MjQgMTUuNTIxNCAxNC42ODc5QzE1LjM5NTMgMTcuNDAzNiAxNS4zMzIyIDE4Ljc2MTQgMTQuNTAxNyAxOS4zNDVDMTQuMzQyNSAxOS40NTY5IDE0LjE2NDIgMTkuNTQ3NiAxMy45ODAxIDE5LjYxMDVDMTMuMDE5NCAxOS45MzgzIDExLjg3NTEgMTkuMTgzOCA5LjU4NjQzIDE3LjY3NDhMOS4zODkzOSAxNy41NDQ5QzkuMDA0NjMgMTcuMjkxMiA4LjgxMjI1IDE3LjE2NDMgOC42MDUxNSAxNy4wNzI5QzguNDAwNDIgMTYuOTgyNiA4LjE4NTI0IDE2LjkxOCA3Ljk2NDU4IDE2Ljg4MDhDNy43NDEzNyAxNi44NDMxIDcuNTEwOTQgMTYuODQzMSA3LjA1MDA4IDE2Ljg0MzFDNS44MTM1NSAxNi44NDMxIDUuMTk1MjkgMTYuODQzMSA0LjY1NTg5IDE2LjU5MzVDNC4xNjMwNyAxNi4zNjU1IDMuNjcwMjYgMTUuOTAxOCAzLjQxMjY5IDE1LjQyMzhDMy4xMzA3OCAxNC45MDA2IDMuMDk3NjIgMTQuMzU2NiAzLjAzMTMxIDEzLjI2ODZDMy4wMTE2OSAxMi45NDY4IDMgMTIuNjMzMiAzIDEyLjM0MzFDMyAxMi4wNTI5IDMuMDExNjkgMTEuNzM5NCAzLjAzMTMxIDExLjQxNzVaIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIxLjUiLz4KPHBhdGggZD0iTTE5LjY0OTkgNi45NDMzNkMxOS42NDk5IDYuOTQzMzYgMjAuOTk5OSA4LjU2MzM2IDIwLjk5OTkgMTIuMzQzNEMyMC45OTk5IDE2LjEyMzQgMTkuNjQ5OSAxNy43NDM0IDE5LjY0OTkgMTcuNzQzNCIgc3Ryb2tlPSJjdXJyZW50Q29sb3IiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPHBhdGggZD0iTTE3Ljg1IDkuNjQzMzFDMTcuODUgOS42NDMzMSAxOC4zIDEwLjQ1MzMgMTguMyAxMi4zNDMzQzE4LjMgMTQuMjMzMyAxNy44NSAxNS4wNDMzIDE3Ljg1IDE1LjA0MzMiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPgo="
}
    function CardGlyph({name}) {
      return h('span',{className:'pv-glyph','aria-hidden':true,style:{'--glyph':'url('+cardIcons[name]+')'}})
    }

    function ChoicePopup({anchor,title,compact=false,tiles=false,values,groups,selected,columns,label,onPick,onClose}) {
      const ref=useRef(null)
      React.useLayoutEffect(()=>{
        const el=ref.current
        if(!anchor?.isConnected || !el)return
        el.showPopover?.()
        const place=()=>{
          const r=anchor.getBoundingClientRect()
          const padding=8
          const above=r.top-6-padding
          const below=innerHeight-r.bottom-6-padding
          el.style.maxHeight=Math.max(32,Math.min(tiles?680:350,innerHeight*(tiles?.88:.65),Math.max(above,below)))+'px'
          el.style.left=Math.max(padding,Math.min(r.left,innerWidth-el.offsetWidth-padding))+'px'
          el.style.top=(above>=el.offsetHeight||above>=below?r.top-6-el.offsetHeight:r.bottom+6)+'px'
        }
        place()
        const target=el.querySelector('[aria-pressed=true]')??el.querySelector('button')
        target?.focus({preventScroll:true})
        if(target)el.scrollTop=Math.max(0,target.offsetTop-el.clientHeight/2)
        window.addEventListener('resize',place)
        window.addEventListener('scroll',place,true)
        return ()=>{
          window.removeEventListener('resize',place)
          window.removeEventListener('scroll',place,true)
          if(el.matches(':popover-open'))el.hidePopover()
        }
      },[anchor])
      function keys(e) {
        if(e.key==='Tab'){e.preventDefault();onClose();return}
        // Tile grids reflow with the popover width, so read the live column count.
        const cols=tiles?(getComputedStyle(e.target.parentElement).gridTemplateColumns.split(' ').length||1):columns
        const jump={ArrowDown:cols,ArrowUp:-cols,ArrowLeft:-1,ArrowRight:1}[e.key]
        if(!jump)return
        e.preventDefault()
        const entries=Array.from(ref.current.querySelectorAll('button'))
        entries[(entries.indexOf(e.target)+jump+entries.length)%entries.length]?.focus()
      }
      return h('div',{popover:'manual',ref,className:'pv-create-pop'+(compact?' pv-model-pop':'')+(tiles?' pv-mode-tiles':''),onKeyDown:keys,role:'group','aria-label':title},
        compact||groups?null:h('strong',null,title),
        (groups??[{values}]).map((group,i)=>h(React.Fragment,{key:group.label??i},
          group.label?h('strong',{className:'pv-pop-group'},group.label):null,
          h('div',{className:tiles?'pv-tile-grid':columns>1?'pv-picker-grid':'',style:tiles?undefined:{'--cols':columns}},
            group.values.map(v=>h('button',{key:String(v),type:'button','aria-pressed':v===selected,onClick:()=>onPick(v)},
              label(v),!tiles&&columns===1&&v===selected?h(CardGlyph,{name:'check'}):null))))))
    }

    function AssetViewer({data,label,replace,close,t}) {
      const ref=useRef(null)
      const [status,setStatus]=useState('loading')
      const [attempt,retry]=useState(0)
      const zh=t('showcaseLanguage')==='zh-CN'
      const image=data.type==='image', video=data.type==='video'
      React.useLayoutEffect(()=>{
        const el=ref.current
        el.showModal()
        el.querySelector('[data-keep]')?.focus({preventScroll:true})
        return ()=>el.close()
      },[])
      const ready=()=>setStatus('ready')
      return h('dialog',{ref,className:'pv-viewer','aria-label':label,onCancel:e=>{e.preventDefault();close()},
        onClick:e=>{if(e.target===ref.current)close()}},
        h('header',null,h('strong',null,label),h('button',{type:'button',onClick:close},zh?'关闭':'Close')),
        h('div',{className:'pv-stage','aria-busy':status==='loading'},
          status==='failed'?h('button',{type:'button',className:'pv-param',onClick:()=>{retry(n=>n+1);setStatus('loading')}},zh?'加载失败，重试':'Failed to load. Retry'):
          h(image?'img':data.type,{key:attempt,src:data.url,onError:()=>setStatus('failed'),
            ...(image?{alt:label,onLoad:ready}:{controls:true,playsInline:true,preload:'auto',onLoadedData:ready})})),
        h('footer',null,h('span',null,zh?(video?'视频预览':image?'图片预览':'音频预览'):'Preview'),
          replace?h('button',{type:'button',className:'pv-param',onClick:replace},zh?'选择本地'+(video?'视频':image?'图片':'音频'):'Choose a file'):null))
    }

    function CardSeconds({value,label,change,quick,close,restore,invalid,en,min=1,max=15}) {
      const [draft,edit]=useState(null)
      const initial=useRef(value)
      const finished=useRef(false)
      const valid=v=>/^[1-9]\d?$/.test(String(v))&&Number(v)>=min&&Number(v)<=max
      const text=draft??(value==null?'':String(value))
      const bad=draft!==null&&!valid(text)
      const n=valid(text)?Number(text):value??8
      const update=(v,slide=false)=>{
        edit(String(v))
        if(!quick){
          invalid(!valid(v))
          if(slide&&valid(v)&&Number(v)!==value)change(Number(v))
        }
      }
      // A numeric prefix (e.g. the 1 in 16) is not a committed duration.
      const commit=()=>{
        if(quick||finished.current||draft===null||bad)return
        finished.current=true
        if(Number(text)!==value)change(Number(text))
        edit(null)
      }
      const apply=()=>{
        if(!valid(text))return
        if(quick){change(Number(text));close()}
        else {commit();restore()}
      }
      const keyboard=e=>{
        if(e.nativeEvent.isComposing)return
        if(e.key==='Escape'){
          e.stopPropagation();e.preventDefault()
          if(quick)return close()
          finished.current=true;invalid(false);edit(null)
          if(initial.current!==value)change(initial.current)
          restore()
        }else if(e.key==='Enter'){e.stopPropagation();e.preventDefault();apply()}
        else if(e.target.type==='text'&&['ArrowUp','ArrowDown'].includes(e.key)){
          e.preventDefault();update(Math.min(max,Math.max(min,n+(e.key==='ArrowUp'?1:-1))))
        }
      }
      const unit=en?'s':'秒'
      return h(React.Fragment,null,h('div',{className:'track'+(!text?' pv-unset':''),onKeyDown:keyboard,
        onFocus:e=>{finished.current=false;if(!bad)initial.current=value;if(e.target.type==='text')e.target.select()},
        onBlur:commit},
        h('span',{className:'edge'},String(min)),
        h('input',{type:'range',className:'slide',min,max,step:1,value:n,style:{'--fill':(n-min)*100/(max-min)+'%'},
          'aria-label':label+(en?' slider':'滑杆'),'aria-valuetext':text?text+unit:(en?'Mixed':'分项'),onChange:e=>update(e.target.value,true)}),
        h('span',{className:'edge'},String(max)),
        h('label',{className:'seconds'},h('input',{type:'text',inputMode:'numeric','aria-label':label,'aria-invalid':bad,
          placeholder:'–',value:text,onChange:e=>update(e.target.value)}),unit),
        quick?h('button',{type:'button',className:'pv-apply','aria-label':en?'Apply':'应用',disabled:!valid(text),onClick:apply},h(CardGlyph,{name:'check'})):null),
        bad&&quick?h('span',{role:'alert',className:'err'},en?'Enter '+min+'–'+max+' whole seconds.':'请输入 '+min+'–'+max+' 的整数秒数。'):null)
    }

    let cardSeat = false
    const cardRoles = code => (RECREATE_DEFINITIONS.get('SC-'+code)?.roles ?? []).filter(role=>role!=='historical_mask')
    const cardSlots=c=>c.options.names??(c.options.pictures?Array.from({length:c.options.pictures},(_,i)=>'picture'+(i+1)):
      [...cardRoles(c.code),...(c.options.audioFile?['voice_audio']:[])])
    const ratiosFor=code=>code==='16'?['9:16','16:9']:code==='06'?['16:9','9:16','1:1']:frameOptions
    const cardEnglish={'01':'Text to video','02':'Image to video','03':'First & last','04':'Multi-reference video','05':'Extend','06':'Expand','08':'Upscale','09':'Sound','12':'Mimic','13':'Lip sync','14':'Avatar','15':'Swap','16':'Music video','00':'Standard template'}
    const needsText = code => RECREATE_DEFINITIONS.get('SC-'+code)?.promptField !== null
    function initialCard(id, prompt, scope, params = {}, history=false) {
      const recorded=history?String(params?.model??'').toUpperCase():''
      const code=id.slice(-2)
      const base=['01','02','03','04','05','00'].includes(code)
      return {
        id,code,prompt,scope,options:{},
        refs:cardRoles(code).map((_,i)=>id.startsWith('SC-')?id+'.'+(i+1):'-'),
        quality:['08','09','13'].includes(code)?'':params.quality??'720p',
        duration:base?params.duration??5:null,
        aspectRatio:['01','04','06','16','00'].includes(code)?params.aspectRatio??(code==='16'?'9:16':'16:9'):'',
        audio:base&&code!=='00'?params.generateAudio??false:null,negative:'',extra:false,count:1,template:'',
        ...fitModel(code,{quality:['08','09','13'].includes(code)?'':params.quality??'720p',duration:base?params.duration??5:null},
          cardModels(code).includes(recorded)?recorded:V7_CODES.includes(code)&&base?'V7':CARD_MODEL),
      }
    }
    function newCreationCard(id,prompt,scope,params){
      const card=initialCard(id,prompt,scope,params)
      const prefs=catalogSnapshot.generationPreferences
      if(!prefs||!['01','02','03','04'].includes(card.code))return card
      const model=card.code==='03'?'V6':prefs.model==='auto'?card.model:prefs.model.toUpperCase()
      if(prefs.quality!=='auto')card.quality=prefs.quality
      if(prefs.audio!=='auto')card.audio=prefs.audio==='on'
      return Object.assign(card,fitModel(card.code,card,model))
    }
    function cardText(c) {
      const {id,code,scope,prompt,quality,duration,aspectRatio,audio,extra,count,template}=c
      const settings=[duration?(c.model||CARD_MODEL):'',quality,duration?duration+' 秒':'',aspectRatio,
        audio===null?'':audio?'有声':'无声',
        code==='09'?(extra?'保留原声':'移除原声'):'',
        code==='16'?(extra?'字幕开':'字幕关'):'',
        code==='13'?'Lyan':code==='14'?'Jessica Anne Bogart':'',code==='08'?'超分':'',
        duration&&code!=='05'?count+' 条':'',code==='00'?'模板 '+(template||'-'):'',c.negative?'排除='+encodeURIComponent(c.negative):'',Object.values(c.options).some(v=>v!==undefined)?'选项='+encodeURIComponent(JSON.stringify(c.options)):'','PV1:'+scope]
      return ['使用 PixVerse 示例 '+id+' · '+(c.title||cardNames[code]),
        '输入素材与顺序：'+(cardSlots(c).map((r,i)=>r+'='+c.refs[i]).join(' / ')||'无'),
        '生成参数：'+settings.filter(Boolean).join(' · '),'',prompt].join('\n')
    }
    function parseCard(state) {
      if (!state || state.phase!=='plain' || state.attachmentIds.length || state.occurrences?.length) return null
      const [head,materials,settings,separator,...body]=state.draft.split('\n')
      const match=/^使用 PixVerse 示例 ((?:SC|PV)-(\d\d)) · (.+)$/.exec(head)
      if(!match || !cardNames[match[2]] || !materials?.startsWith('输入素材与顺序：') ||
         !settings?.startsWith('生成参数：') || separator) return null
      const values=settings.slice(5).split(' · ')
      const scope=values.pop()?.match(/^PV1:([a-f0-9]{20})$/)?.[1]
      if(!scope) return null
      const c=initialCard(match[1],body.join('\n'),scope)
      c.title=match[3]
      c.refs=materials.endsWith('：无')?[]:materials.split('：')[1].split(' / ').map(v=>v.split('=')[1])
      if(c.duration){
        c.model=values.shift()
        if(!cardModels(c.code).includes(c.model))return null
      }
      if(c.quality) c.quality=values.shift()
      if(c.duration) c.duration=parseInt(values.shift())
      if(c.model==='V7'&&(!qualitiesFor(c.code,'V7').includes(c.quality)||!(c.duration>=3)))return null
      if(c.model==='V7'&&values.some(x=>x.startsWith('排除=')))return null
      if(c.aspectRatio) c.aspectRatio=values.shift()
      if(c.audio!==null) c.audio=values.shift()==='有声'
      c.extra=values.includes('字幕开')||values.includes('保留原声')
      c.count=parseInt(values.find(x=>x.endsWith(' 条'))??'1')
      try { c.negative=decodeURIComponent(values.find(x=>x.startsWith('排除='))?.slice(3)??'') } catch { return null }
      try { c.options=JSON.parse(decodeURIComponent(values.find(x=>x.startsWith('选项='))?.slice(3)??'%7B%7D')) } catch { return null }
      if(!c.options || typeof c.options!=='object'||c.options.names&&!Array.isArray(c.options.names)||c.options.pictures>7)return null
      c.template=values.find(x=>x.startsWith('模板 '))?.slice(3).replace('-','')??''
      return cardText(c).trimEnd()===state.draft.trimEnd()?c:null
    }

    // A display-only transform. Keep original message bytes for Host copy,
    // draft editing, quote validation and task submission.
    const SENT_KEY='pixverse.recipe'
    const sentRule={
      id:SENT_KEY,order:-20,
      match(text,from){
        if(from!==0||!text.startsWith('使用 PixVerse 示例 ')||text.length>65536)return
        try{
          const c=parseCard({phase:'plain',draft:text,attachmentIds:[],occurrences:[]})
          if(!c||c.refs.length>(c.code==='04'&&c.model==='V7'?40:7)||!Number.isInteger(c.count)||c.count<1||c.count>4)return
          if(c.refs.some(ref=>!/^SC-\d\d\.[1-7]$|^[\da-f-]{36}$/.test(ref)))return
          if(c.options.names?.some(x=>typeof x!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(x)))return
          const rows=c.options.variants
          if(rows!==undefined&&(!Array.isArray(rows)||rows.length!==c.count||rows.some(r=>!r||
              typeof r.quality!=='string'||!Number.isInteger(r.duration)||typeof r.generateAudio!=='boolean')))return
          return {id:SENT_KEY,start:0,end:text.length,data:{text}}
        }catch{return}
      }
    }
    let sentDirectory
    function readSentDirectory(){
      // The catalogue is bundled in the plugin. Never fetch a URL from message text.
      if(!sentDirectory)sentDirectory=fetch(BRIDGE+'/pixverse/showcase').then(r=>{
        if(!r.ok)throw Error()
        return r.json()
      }).then(({cases})=>new Map(cases.flatMap(item=>item.inputs.map((asset,i)=>[item.id+'.'+(i+1),asset]))))
        .catch(()=>{sentDirectory=null;return new Map()})
      return sentDirectory
    }
    function SentWords({text,more,less}){
      const field=useRef(null)
      const [long,setLong]=useState(false)
      const [open,setOpen]=useState(false)
      React.useLayoutEffect(()=>{
        const el=field.current
        const measure=()=>setLong(el.scrollHeight>67)
        measure()
        const observer=new ResizeObserver(measure)
        observer.observe(el)
        return ()=>observer.disconnect()
      },[text])
      return h('span',{className:'pv-sent-copy'},
        h('span',{ref:field,className:'pv-sent-text'+(open?'':' is-short')},text),
        long?h('button',{type:'button',className:'pv-sent-fold','aria-expanded':open,
          onClick:()=>setOpen(!open)},open?less:more,h(CardGlyph,{name:'down'})):null)
    }
    function SentAsset({label,asset,waiting,t,show}){
      const [failed,setFailed]=useState(false)
      const en=t('showcaseLanguage')!=='zh-CN'
      const url=asset?.url
      const type=asset?.type
      const src=type==='image'?showcaseThumbnail(url,128):type==='video'?showcaseThumbnail(url,128,true):''
      const name=url||waiting?label:label+(en?' · Unavailable':' · 已失效')
      return h('button',{type:'button',className:'pv-sent-item',title:name,disabled:!url,
        'aria-busy':waiting,onClick:()=>show({data:asset,label})},
        h('span',{className:'pv-sent-thumb','aria-hidden':true},src&&!failed?
          h('img',{alt:'',src,loading:'lazy',decoding:'async',onError:()=>setFailed(true)}):
          waiting?'':!url?'×':type==='audio'?'♫':type==='video'?'▷':'◇'),name)
    }
    function SentRecipe({raw,t}){
      const c=parseCard({phase:'plain',draft:raw,attachmentIds:[],occurrences:[]})
      const en=t('showcaseLanguage')!=='zh-CN'
      const tr=(zh,eng)=>en?eng:zh
      const [directory,setDirectory]=useState(null)
      const [viewer,show]=useState(null)
      const [,refresh]=useState(0)
      useEffect(()=>{
        if(!c.refs.some(ref=>cardMedia.has(ref)))return
        const expired=ref=>{
          if(c.refs.includes(ref)){refresh(i=>i+1);show(old=>old?.refId===ref?null:old)}
        }
        mediaExpiry.add(expired)
        return ()=>mediaExpiry.delete(expired)
      },[raw])
      const bundled=c.refs.some(r=>r.startsWith('SC-'))
      useEffect(()=>{
        if(!bundled)return
        let alive=true
        readSentDirectory().then(data=>{if(alive)setDirectory(data)})
        return ()=>{alive=false}
      },[bundled])
      const o=c.options, rows=o.variants
      const sound=v=>v?tr('有声','Sound'):tr('无声','Muted')
      const seconds=v=>v+tr(' 秒',' s')
      const mode=(en?cardEnglish:cardNames)[c.code]
      const title=c.title===mode||c.title===cardNames[c.code]||c.title===cardEnglish[c.code]?'PixVerse':c.title
      const spec=[c.duration&&(c.model||CARD_MODEL),!rows&&c.quality,!rows&&c.duration&&seconds(c.duration),
        !o.pictures&&c.aspectRatio&&c.aspectRatio!=='-'&&c.aspectRatio,
        !rows&&c.audio!==null&&sound(c.audio),c.count>1&&(en?c.count+' videos':c.count+' 条')]
      if(c.template)spec.push(tr('模板 ','Template ')+c.template)
      if(c.code==='09')spec.push(c.extra?tr('保留原声','Keep audio'):tr('移除原声','Remove audio'))
      if(c.code==='16')spec.push(c.extra?tr('字幕开','Captions on'):tr('字幕关','Captions off'))
      if(['13','14'].includes(c.code)){
        if(o.audioFile)spec.push(tr('上传音频','Uploaded audio'))
        else spec.push(typeof o.voice==='string'?o.voice:c.code==='13'?'Lyan':'Jessica Anne Bogart',Number.isFinite(o.speed)&&o.speed+'×')
        spec.push(o.sub?tr('字幕开','Captions on'):tr('字幕关','Captions off'))
      }
      if(c.code==='16'){
        if(typeof o.lip==='boolean')spec.push(o.lip?tr('口型同步','Lip sync'):tr('不同步口型','Lip sync off'))
        if(typeof o.outfit==='boolean')spec.push(o.outfit?tr('保留服装','Keep outfit'):tr('更换服装','Change outfit'))
      }
      const roles=cardSlots(c)
      const tags=spec.filter(Boolean)
      const negative=c.negative||(typeof o.negative==='string'&&o.negative)
      const details=[c.prompt,negative&&tr('负向提示词：','Exclude: ')+negative]
      for(const [key,zh,eng] of [['scene','场景描述','Scene'],['style','画面风格','Visual style'],['music','音乐风格','Music style'],['lyrics','歌词','Lyrics']]){
        if(typeof o[key]==='string'&&o[key].trim())details.push(tr(zh+'：',eng+': ')+o[key])
      }
      const prompt=details.filter(Boolean).join('\n')
      return h('span',{className:'pv-sent'},
        h('span',{className:'pv-sent-head'},h('img',{src:cardIcons.PixVerse,alt:'PixVerse'}),
          h('strong',{title},title),h('small',null,mode)),
        tags.length?h('span',{className:'pv-sent-spec'},tags.map((x,i)=>h('span',{key:i},x))):null,
        c.refs.length?h('span',{className:'pv-sent-assets'},c.refs.map((ref,i)=>{
          const role=roles[i]
          const label=Object.hasOwn(RECREATE_MATERIAL_LABELS,role)?t(RECREATE_MATERIAL_LABELS[role]):
            role==='voice_audio'?tr('配音','Audio'):role?.startsWith('picture')?tr('图片 ','Image ')+(i+1):role
          const local=cardMedia.get(ref)
          const asset=local?.scope===c.scope?local:directory?.get(ref)
          return h(React.Fragment,{key:i},i===1&&c.code==='03'?h('span',{'aria-hidden':true},'→'):null,
            h(SentAsset,{key:ref,label,asset,waiting:ref.startsWith('SC-')&&!directory,t,show:v=>show({...v,refId:ref})}))
        })):null,
        rows?.map((v,i)=>h('span',{key:i,className:'pv-sent-row'},h('span',null,en?'Video '+(i+1):'第 '+(i+1)+' 条'),
          h('b',null,[v.quality,seconds(v.duration),sound(v.generateAudio)].join('　·　')))),
        prompt?h(SentWords,{text:prompt,more:tr('展开提示词','Show prompt'),less:tr('收起提示词','Collapse prompt')}):null,
        viewer&&createPortal?createPortal(h('div',{className:'pv-root pv-creation',style:{display:'contents'}},
          h(AssetViewer,{...viewer,t,close:()=>show(null)})),document.body):null)
    }
    // Both public seats share a durable ChatNodeSeat. Only read its identity;
    // never write the host bubble, copy control, or bottom composer.
    const messageRows=new WeakMap()
    // Only the session composer owns editable content. These descriptors track
    // provenance; the current text always comes from the host InputState.
    const desks=new Map(), deskListeners=new Set()
    let deskRevision=0
    const watchDesk=fn=>{deskListeners.add(fn);return ()=>deskListeners.delete(fn)}
    const readDeskRevision=()=>deskRevision
    function changedDesk(){deskRevision++;for(const fn of deskListeners)fn()}
    function useDesk(id){
      React.useSyncExternalStore(watchDesk,readDeskRevision,readDeskRevision)
      return desks.get(id)
    }
    const deskKey=(id,scope)=>'pixverse.shelf.v1.'+scope+'.'+encodeURIComponent(id)
    const uid=()=>crypto.randomUUID()
    const plainDraft=(draft,draftRev=0)=>({draft,draftRev,phase:'plain',attachmentIds:[],occurrences:[],queue:[]})
    const asCard=text=>typeof text==='string'?parseCard(plainDraft(text)):null
    function shelf(id,scope){
      const data=JSON.parse(localStorage.getItem(deskKey(id,scope))||'[]')
      if(!Array.isArray(data)||data.some(x=>!x?.id||asCard(x.text)?.scope!==scope))throw Error('draft storage unavailable')
      return data
    }
    function writeShelf(id,scope,rows){
      const key=deskKey(id,scope),json=JSON.stringify(rows)
      if(rows.length)localStorage.setItem(key,json)
      else localStorage.removeItem(key)
      if((localStorage.getItem(key)||'[]')!==json)throw Error('draft write failed')
      changedDesk()
    }
    const queueText=row=>row?.source?.kind==='user'&&row.content?.length===1&&row.content[0].type==='text'?row.content[0].text:null
    const queueStatus=(state,item)=>{
      const row=state?.queue?.find(x=>x.id===item.queueId)
      return !row?'gone':queueText(row)===item.original?'ready':'changed'
    }
    function liveDesk(ctx,id){
      const c=readComposer(ctx,id)
      const key=ctx.get('uiSession')?.adapter?.current?.getSnapshot()?.key
      return c&&(!key||key===id)&&c.state.phase==='plain'&&!c.state.attachmentIds.length&&!c.state.occurrences?.length?c:null
    }
    function bindDesk(id,meta){
      if(meta)desks.set(id,meta)
      else desks.delete(id)
      changedDesk()
    }
    function replaceDesk(ctx,id,next,expect,backup=''){
      const live=liveDesk(ctx,id)
      if(!live||live.state.draft!==expect.draft||live.state.draftRev!==expect.draftRev)return false
      if(next?.kind==='queue'&&queueStatus(live.state,next)!=='ready')return false
      const prompt=next?.text??backup
      const old=desks.get(id)
      if(next)desks.set(id,{...next,backup,token:uid()})
      else desks.delete(id)
      const rollback=()=>bindDesk(id,old)
      try{
        if(live.input.requestDraftInitialization(live.binding,{prompt,whenDraftExists:'replace'})!=='applied'){rollback();return false}
      }catch{rollback();return false}
      if(old?.kind==='queue'&&next?.kind!=='queue'){
        try{localStorage.removeItem('pixverse.queue.edit.'+encodeURIComponent(id))}catch{}
      }
      changedDesk()
      requestAnimationFrame(()=>{if(next)activeCards.get(id)?.();else live.view.focus?.()})
      return true
    }
    function beginDesk(ctx,id,next,onOpened){
      const live=liveDesk(ctx,id)
      if(!live)return false
      const current=parseCard(live.state),old=desks.get(id)
      if(next.kind==='queue'&&queueStatus(live.state,next)!=='ready')return false
      if(current){
        if(old?.busy||old?.pending)return false
        if(old?.id===next.id||(!next.saved&&old?.origin&&old.origin===next.origin&&current.id===asCard(next.text)?.id)){
          activeCards.get(id)?.();onOpened?.();return true
        }
        const base=old||{id:uid(),kind:'new',text:live.state.draft,token:uid()}
        bindDesk(id,{...base,pending:{next,onOpened,expect:live.state}})
        return true
      }
      const ok=replaceDesk(ctx,id,next,live.state,next.adopt?'':live.state.draft)
      if(ok)onOpened?.()
      return ok
    }
    function summarize(c,en){
      const rows=c.options.variants
      const count=c.count>1?(c.count+(en?' videos':' 条')):''
      return [c.duration&&c.model,rows&&rows.some(r=>r.duration!==c.duration||r.quality!==c.quality||r.generateAudio!==c.audio)
        ?(en?'Individual settings':'逐条设置'):[c.quality,c.duration&&c.duration+(en?' s':' 秒'),c.audio==null?'':c.audio?(en?'Sound':'有声'):(en?'Muted':'无声')].filter(Boolean).join(' · '),count].filter(Boolean).join(' · ')
    }
    function DraftPoster({card,examples}){
      const ref=card.refs[0]||'', [source,num]=ref.split('.')
      const input=examples.cases.find(e=>e.id===source)?.inputs[Number(num)-1]
      const src=safeMediaUrl(input?.poster||(input?.type==='image'?input.url:null))
      return src?h('img',{src,alt:'',className:'pv-draft-art'}):h('span',{className:'pv-draft-art'},h(Icon,{name:'create'+(card.code==='01'?'Text':card.code==='02'?'Image':'Edit'),size:18}))
    }
    function DraftShelf({composer,catalog,t}){
      const {sessionId:id,ctx}=composer,scope=catalog.cardScope
      const state=composer.useInput(s=>s),current=useDesk(id),examples=useShowcase()
      const [all,expand]=useState(false),[deleting,remove]=useState(null),[error,fail]=useState('')
      const en=t('showcaseLanguage')!=='zh-CN',tr=(a,b)=>en?b:a
      useEffect(()=>{const sync=e=>{if(e.key===deskKey(id,scope))changedDesk()};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync)},[id,scope])
      if(!scope||!id)return null
      let rows
      try{rows=shelf(id,scope)}catch{return h('small',{role:'alert'},tr('草稿读取失败，原记录已保留。','Draft storage unavailable.'))}
      if(!rows.length)return null
      const close=()=>remove(null)
      const erase=()=>{
        try{
          const before=shelf(id,scope)
          if(before.find(x=>x.id===deleting.id)?.time!==deleting.time)throw Error()
          writeShelf(id,scope,before.filter(x=>x.id!==deleting.id))
          if(current?.id===deleting.id)bindDesk(id,{...current,id:uid(),saved:false})
          fail('')
        }catch{fail(tr('未能删除，请检查草稿后重试。','Could not delete draft.'))}
        close()
      }
      return h('section',{className:'pv-shelf'},h('div',{className:'pv-home-heading'},
        h('h3',null,tr('草稿','Drafts'),' ',h('small',null,rows.length)),rows.length>2?h('button',{onClick:()=>expand(!all)},all?tr('收起','Collapse'):tr('查看全部 ›','Show all ›')):null),
        h('div',{className:'pv-shelf-grid'},(all?rows:rows.slice(0,2)).map(row=>{
          const c=asCard(row.text),active=current?.id===row.id&&!!parseCard(state)
          const title=c.title||cardNames[c.code]
          const missing=c.refs.some(ref=>!ref?.startsWith('SC-')&&!cardMedia.has(ref))
          const restore=()=>{
            fail('')
            const detached=row.kind==='queue'&&queueStatus(state,row)!=='ready'
            if(detached){
              remove({...row,asCopy:true})
              return
            }
            if(!beginDesk(ctx,id,row))fail(tr('请先处理当前附件、引用或待确认问题。','Finish the current interaction or handle attachments first.'))
          }
          return h('div',{key:row.id,className:'pv-draft-row'},h(DraftPoster,{card:c,examples}),
            h('div',{className:'pv-draft-name'},h('strong',{title:c.prompt||title},title===cardNames[c.code]&&c.prompt?c.prompt:title),
              h('small',null,active?tr('已在底部打开','Open below'):missing?tr('需补传素材','Missing media'):row.kind==='queue'?tr('排队项副本','Queued copy'):row.kind==='edit'?tr('来自已发消息','From message'):en?cardEnglish[c.code]:cardNames[c.code],' · ',new Date(row.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})),
              h('small',{title:summarize(c,en)},summarize(c,en))),
            h('button',{className:'pv-resume',onClick:restore},active?tr('编辑中','Editing'):tr('恢复','Restore')),
            !active?h('button',{className:'pv-remove-draft',title:tr('删除草稿','Delete draft'),onClick:()=>remove(row)},h('svg',{width:15,height:15,viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:1.3},h('path',{d:'M2 4h12M6 4V2h4v2M4 4l.6 10h6.8L12 4M7 6v6m2-6v6'}))):null)
        })),error?h('small',{role:'alert'},error):null,
        deleting?.asCopy?h(CardConfirm,{title:tr('原队列项已变化','Queue item changed'),close},
          h('p',null,tr('无法覆盖原项。可将这份草稿作为新创作打开，发送时会重新报价。','Open as a new draft. Sending will require a new quote.')),
          h('footer',null,h('button',{onClick:close},tr('取消','Cancel')),h('button',{onClick:()=>{
            close()
            const copy={id:uid(),kind:'new',text:deleting.text}
            if(!beginDesk(ctx,id,copy))fail(tr('请先处理当前编辑。','Finish the current edit first.'))
          }},tr('打开副本','Open copy')))):
        deleting?h(CardConfirm,{title:tr('删除这份草稿？','Delete draft?'),close},
          h('p',null,tr('删除后无法恢复，已发送的消息和任务不受影响。','This cannot be undone. Sent messages and tasks are kept.')),
          h('footer',null,h('button',{onClick:close},tr('取消','Cancel')),h('button',{className:'pv-danger',onClick:erase},tr('删除','Delete')))):null)
    }
    function QueueTools({ctx,sessionId:id,useInput,t}){
      const state=useInput(s=>s),[error,fail]=useState('')
      const session=readComposer(ctx,id)?.binding?.session
      const catalog=useCatalog()
      if(!session?.updateQueue||!state.queue?.length)return null
      const en=t('showcaseLanguage')!=='zh-CN'
      const buttons=state.queue.map((row,i)=>{
        const text=queueText(row),c=asCard(text)
        if(!c||c.scope!==catalog.cardScope)return null
        return h('button',{key:row.id,title:c.prompt||c.title,onClick:()=>{
          fail('')
          if(!beginDesk(ctx,id,{id:uid(),origin:'queue:'+row.id,kind:'queue',queueId:row.id,original:text,text}))
            fail(en?'Cannot edit this item yet.':'请先处理当前附件或待确认问题。')
        }},(en?'Edit queued #':'编辑队列 · ')+(i+1)+' '+(en?cardEnglish[c.code]:cardNames[c.code]))
      }).filter(Boolean)
      return buttons.length?h('div',{className:'pv-root pv-queue-tools'},buttons,error):null
    }

    function EditAction({messageId,sessionId,t,ctx}){
      const anchor=useRef(null)
      const [source,setSource]=useState(null)
      const [issue,warn]=useState('')
      React.useLayoutEffect(()=>{
        const key=anchor.current?.closest('[data-chat-node-key]')
        if(!key||messageId==null||!sessionId)return
        const row=messageRows.get(key)??{}
        messageRows.set(key,row)
        const sync=recipe=>{
          setSource(recipe)
        }
        row.action=sync
        sync(row.recipe??null)
        return ()=>{if(row.action===sync)delete row.action}
      },[sessionId,messageId])
      const begin=()=>{
        warn('')
        if(!source||source.sessionId!==sessionId)return
        if(!beginDesk(ctx,sessionId,{id:uid(),origin:'edit:'+messageId,kind:'edit',original:source.raw,text:source.raw}))
          warn(t('showcaseLanguage')==='zh-CN'?'请先处理附件、引用或待确认问题。':'Finish the current interaction first.')
      }
      return h('span',{ref:anchor,className:'pv-edit-anchor'},issue,source&&source.sessionId===sessionId?
        h('button',{type:'button',className:'pv-edit-action',onClick:begin,
          title:t('showcaseLanguage')==='zh-CN'?'重新编辑':'Edit again'},
          h('svg',{width:14,height:14,viewBox:'0 0 16 16',fill:'none',stroke:'currentColor',strokeWidth:1.35,'aria-hidden':true},
            h('path',{d:'M3 10.5 11.2 2.3a1.8 1.8 0 0 1 2.5 2.5L5.5 13 2 14zM10 3.5l2.5 2.5'})),
          t('showcaseLanguage')==='zh-CN'?'重新编辑':'Edit again'):null)
    }
    function RecipeMessage({sessionId,raw,t,ctx}){
      const root=useRef(null)
      const identity=useRef(null)
      React.useLayoutEffect(()=>{
        const key=root.current?.closest('[data-chat-node-key]')
        if(!key||!sessionId)return
        const row=messageRows.get(key)??{}
        messageRows.set(key,row)
        const recipe={sessionId,raw}
        identity.current=recipe
        row.recipe=recipe
        row.action?.(recipe)
        return ()=>{
          if(row.recipe===recipe){delete row.recipe;row.action?.(null)}
        }
      },[sessionId,raw])
      return h('span',{ref:root,className:'pv-message'},h(SentRecipe,{raw,t}))
    }
    function changesFor(a,b,tr){
      const list=[]
      const changed=(x,y)=>JSON.stringify(x)!==JSON.stringify(y)
      if(changed(a.refs,b.refs)||changed(cardSlots(a),cardSlots(b)))list.push(tr('素材','Media'))
      if(a.prompt!==b.prompt)list.push(tr('正文','Prompt'))
      if(a.negative!==b.negative)list.push(tr('负向词','Negative prompt'))
      if(a.template!==b.template)list.push(tr('模板','Template'))
      if(a.extra!==b.extra)list.push(b.code==='09'?tr('原声','Audio'):tr('字幕','Captions'))
      const defaults={sub:false,speed:1,lip:true,outfit:true,audioFile:false,pictures:0,voice:b.code==='13'?'Lyan':'Jessica Anne Bogart'}
      for(const [key,zh,en] of [['voice','音色','Voice'],['audioFile','配音来源','Source'],['speed','语速','Speed'],['sub','字幕','Captions'],['scene','场景','Scene'],['music','音乐风格','Music'],['lyrics','歌词','Lyrics'],['style','画面风格','Style'],['lip','口型','Lip sync'],['outfit','服装','Outfit'],['negative','负向词','Exclude']]){
        if(b.options.audioFile&&['voice','speed'].includes(key))continue
        if((a.options[key]??defaults[key]??'')!==(b.options[key]??defaults[key]??''))list.push(tr(zh,en))
      }
      if(a.aspectRatio!==b.aspectRatio&&!b.options.pictures)list.push(a.aspectRatio+' → '+b.aspectRatio)
      if(a.count!==b.count)list.push(a.count+' → '+b.count+tr(' 条',' videos'))
      const rows=c=>c.options.variants??Array.from({length:c.count},()=>({duration:c.duration,quality:c.quality,generateAudio:c.audio}))
      const x=rows(a),y=rows(b)
      const compare=k=>y.some((r,i)=>r[k]!==x[Math.min(i,x.length-1)][k])
      if(a.count===1&&b.count===1){
        if(a.quality!==b.quality)list.push(a.quality+' → '+b.quality)
        if(a.duration!==b.duration)list.push(a.duration+' → '+b.duration+tr(' 秒',' s'))
      }else if(compare('quality')||compare('duration'))list.push(tr('分项参数','Per-video settings'))
      if(compare('generateAudio'))list.push(y.every(r=>r.generateAudio===y[0].generateAudio)?y[0].generateAudio?tr('有声','Sound'):tr('无声','Muted'):tr('分项声音','Mixed audio'))
      return list
    }
    function pvLineIcon(kind,size=18){
      const paths={
        preferences:prefIcons.sliders,
        wallet:'M19 11V7H5a2 2 0 0 1 0-4h12v4 M3 5v13a2 2 0 0 0 2 2h14v-4 M21 11h-5a2.5 2.5 0 0 0 0 5h5Z M16 13.5h.1',
        clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
        chat:'M20 12a8 8 0 0 1-11 7.5L4 21l1-5A8 8 0 1 1 20 12Z',
        info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5M12 7.5v.5',
        warn:'M10.3 4.5a2 2 0 0 1 3.4 0l8 14A1.7 1.7 0 0 1 20 21H4a1.7 1.7 0 0 1-1.7-2.5ZM12 10v4m0 3v.1',
        close:'M6 6l12 12M18 6 6 18',
        arrow:'m9 6 6 6-6 6',
        down:'m6 9 6 6 6-6',
        plus:'M5 12h14M12 5v14',
        play:'M6 4v16l13-8Z',
        audio:'M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4',
      }
      return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,
        strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,style:{flexShrink:0}},h('path',{d:paths[kind]}))
    }
    function ModeExample({code,files}){
      const [previews,show]=useState([])
      useEffect(()=>{
        if(!files)return
        const urls=files.slice(0,2).map(file=>file instanceof Blob&&file.type.startsWith('image/')?URL.createObjectURL(file):safeMediaUrl(file.url)||null)
        show(urls)
        return ()=>urls.forEach(url=>{if(url?.startsWith('blob:'))URL.revokeObjectURL(url)})
      },[files])
      // The same frame geometry holds a selected thumbnail or a diagram of the input.
      const frame=i=>{
        const kind=files?.[i]?.type?.split('/')[0]
        const night=i===1
        const scene=h('svg',{className:'pv-scene',viewBox:'0 0 88 48',preserveAspectRatio:'xMidYMid slice',fill:'none'},
          h('rect',{width:88,height:48,fill:night?'#273d69':'#cfe5fe'}),
          h('circle',{cx:night?51:38,cy:14,r:6,fill:night?'#f5faff':'#ffbb5a'}),
          h('path',{d:'M0 37 18 19 37 34 57 15 88 37V48H0Z',fill:night?'#4b6496':'#8eb7ed'}),
          h('path',{d:'M0 43 28 29 43 40 63 26 88 38V48H0Z',fill:night?'#192c51':'#456fbb'}))
        return h('span',{className:'pv-mini-frame'},!files?.[i]?scene:
          kind==='audio'||kind==='video'?pvLineIcon(kind==='audio'?'audio':'play',18):
          previews[i]?h('img',{alt:'',src:previews[i],onError:()=>show(list=>list.map((url,n)=>n===i?null:url))}):null,
          files?.[i]&&!previews[i]&&kind!=='video'&&kind!=='audio'?h(Icon,{name:'createImage',size:18}):null)
      }
      return h('span',{className:'pv-mini-flow flow-'+code,'aria-hidden':true},
        code==='01'?h('svg',{width:48,height:26,viewBox:'0 0 48 26',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round'},
          h('path',{d:'M3 8V5H17V8M10 5V21M7 21H13 M24 6H45M24 13H45M24 20H37'})):frame(0),
        ['03','04'].includes(code)?frame(1):null)
    }
    function CardConfirm({title,close,children,variant='',heading}){
      const ref=useRef(null)
      React.useLayoutEffect(()=>{
        const el=ref.current
        el.showModal()
        el.querySelector('[data-keep]')?.focus({preventScroll:true})
        return ()=>el.close()
      },[])
      return h('dialog',{ref,className:'pv-card-confirm '+variant,'aria-label':title,onCancel:e=>{e.preventDefault();close()},
        onKeyDown:e=>e.stopPropagation()},heading??h('strong',null,title),children)
    }
    function installSentRecipes(scope,t){
      const ui=scope.uiConversation??scope.get?.('uiConversation')
      if(!ui?.userText?.register)return
      scope.effect(()=>ui.userText.register(sentRule),'pixverse: sent recipe text')
      scope.slots.inject('conversation.user.text.node',()=>scope.slots.register({
        name:'conversation.user.text.node',key:SENT_KEY,priority:100,
      },({node,raw,sessionId})=>h(RecipeMessage,{sessionId,key:raw??node.data.text,raw:raw??node.data.text,ctx:scope,t})))
      scope.slots.inject('conversation.chat.user-actions',()=>scope.slots.register({
        name:'conversation.chat.user-actions',id:'pixverse-reedit',order:30,
      },props=>h(EditAction,{...props,t,ctx:scope})))
    }

    function VoicePreview({source,language}) {
      const player=useRef(null)
      const [playing,play]=useState(false)
      const [elapsed,tick]=useState(0)
      const [total,duration]=useState(0)
      const [levels,setLevels]=useState([])
      const [failed,fail]=useState(false)
      useEffect(()=>{
        if(!source.file || source.file.size>12*1024*1024 || !window.OfflineAudioContext)return
        let alive=true
        const context=new OfflineAudioContext(1,1,8000)
        source.file.arrayBuffer().then(bytes=>context.decodeAudioData(bytes)).then(audio=>{
          if(!alive)return
          const data=audio.getChannelData(0)
          const stride=Math.max(1,Math.floor(data.length/90))
          const peaks=Array.from({length:90},(_,i)=>{
            let peak=0
            for(let j=stride*i;j<Math.min(data.length,stride*(i+1));j+=4)peak=Math.max(peak,Math.abs(data[j]))
            return peak
          })
          const max=Math.max(0.01,...peaks)
          setLevels(peaks.map(v=>Math.round(2+18*v/max)))
        }).catch(()=>{})
        return ()=>{alive=false}
      },[source])
      const format=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
      return h(React.Fragment,null,
        h('audio',{ref:player,hidden:true,src:source.url,preload:'metadata',onTimeUpdate:e=>tick(e.currentTarget.currentTime),
          onLoadedMetadata:e=>duration(e.currentTarget.duration),onPlay:()=>play(true),onPause:()=>play(false),onError:()=>fail(true)}),
        h('button',{type:'button',className:'plain',disabled:failed,'aria-label':playing?language('暂停','Pause'):language('播放','Play'),
          onClick:()=>playing?player.current.pause():player.current.play().catch(()=>fail(true))},playing?'Ⅱ':'▷'),
        h('span',{className:'pv-audio-name',title:source.name},failed?language('无法播放','Playback failed'):source.name),
        h('span',{className:'pv-wave','aria-hidden':true},levels.map((height,i)=>h('i',{key:i,style:{height,background:i/90<elapsed/total?'var(--blue)':'var(--hint)'}}))),
        h('span',null,format(playing?elapsed:total)))
    }

    // Both mounts are owned by PixVerse. Move only the settings subtree, never
    // clone the composer, and never touch another session's tab.
    const settingsSeats=new Map()
    const seatChanges=new Set()
    const watchSeats=notify=>{seatChanges.add(notify);return ()=>seatChanges.delete(notify)}
    function useShortSettings(ctx,sessionId,expanded) {
      const [short,setShort]=useState(false)
      const target=React.useSyncExternalStore(watchSeats,()=>settingsSeats.get(sessionId))
      useEffect(()=>{
        const query=window.matchMedia('(max-height: 359px)')
        const sync=()=>setShort(query.matches)
        sync()
        query.addEventListener('change',sync)
        return ()=>query.removeEventListener('change',sync)
      },[])
      useEffect(()=>{
        if(expanded&&short&&createPortal&&sidebarAvailable(ctx))openSidebarPanel(ctx,'short-card')
      },[short,expanded,ctx])
      return short && expanded && createPortal ? target : null
    }
    function SettingsSeat({sessionId}){
      const ref=useRef(null)
      useEffect(()=>{
        const node=ref.current
        const resize=new ResizeObserver(([entry])=>{
          const available=entry.contentRect.width>=240
          if(available && settingsSeats.get(sessionId)!==node)settingsSeats.set(sessionId,node)
          else if(!available&&settingsSeats.get(sessionId)===node)settingsSeats.delete(sessionId)
          else return
          for(const notify of seatChanges)notify()
        })
        resize.observe(node)
        return ()=>{
          resize.disconnect()
          if(settingsSeats.get(sessionId)===node)settingsSeats.delete(sessionId)
          for(const notify of seatChanges)notify()
        }
      },[sessionId])
      return h('div',{ref,className:'pv-settings-seat'})
    }
    // Animate only the space above the action row. Keep the exiting panel
    // inert until it fades, and reverse from its current height on rapid taps.
    function ComposerPanel({stage,align,compact=false,children}){
      const slot=useRef(null)
      const content=useRef(null)
      const previous=useRef(null)
      const running=useRef(null)
      const lastHeight=useRef(0)
      const [,unmount]=useState(0)
      React.useLayoutEffect(()=>{
        if(children)previous.current=children
      })
      React.useLayoutEffect(()=>{
        const el=slot.current
        const inner=content.current
        const opening=Boolean(stage)
        el.inert=!opening
        const gap=compact?0:parseFloat(getComputedStyle(el).getPropertyValue('--idle-gap'))
        const current=running.current
        const from=current?el.getBoundingClientRect().height:lastHeight.current
        const opacity=current?Number(getComputedStyle(el).opacity):from>gap ? 0.8 : 0
        current?.cancel()
        running.current=null
        if(opening)align?.current?.()
        const to=opening?inner.getBoundingClientRect().height:gap
        lastHeight.current=to
        const finish=()=>{
          running.current=null
          if(!opening&&previous.current){
            previous.current=null
            unmount(n=>n+1)
          }
        }
        if(!el.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches||(!from&&!opening)){
          finish()
          return
        }
        const animation=el.animate([
          {height:from+'px',opacity:opening?opacity:(current?opacity:1)},
          {height:to+'px',opacity:opening?1:0}
        ],{duration:opening?(from>gap?205:245):180,easing:'cubic-bezier(.22,.74,.25,1)'})
        running.current=animation
        animation.onfinish=()=>{if(running.current===animation)finish()}
        return ()=>{animation.onfinish=null}
      },[stage])
      React.useLayoutEffect(()=>{
        const observer=new ResizeObserver(()=>{
          if(content.current&&!running.current)lastHeight.current=slot.current.getBoundingClientRect().height
        })
        observer.observe(content.current)
        return ()=>{observer.disconnect();running.current?.cancel()}
      },[])
      return h('div',{className:'pv-card-panel'+(compact?' pv-ref-panel':''),ref:slot,'aria-hidden':stage?undefined:true},
        h('div',{ref:content,className:'pv-card-panel-content'},
          h(React.Fragment,{key:stage?'active':'leaving'},children||previous.current)))
    }

    function ComposerDesk(props){
      const desk=useDesk(props.sessionId)
      // Keep the queue identity across Web reloads. A detached pending edit
      // must never silently become an ordinary submission.
      const raw=props.useInput(s=>s.draft)
      const key='pixverse.queue.edit.'+encodeURIComponent(props.sessionId)
      const recovered=React.useMemo(()=>{
        try{
          const record=JSON.parse(localStorage.getItem(key)||'null')
          if(record?.kind==='queue'&&record.text===raw&&asCard(record.original)?.scope===asCard(raw)?.scope)return record
        }catch{}
        return null
      },[key,raw])
      React.useLayoutEffect(()=>{
        if(!desk&&recovered)bindDesk(props.sessionId,recovered)
        else if(desk?.kind==='queue'){
          try{
            const {id,origin,queueId,original,token}=desk
            localStorage.setItem(key,JSON.stringify({id,origin,queueId,original,token,kind:'queue',text:raw}))
          }catch{}
        }
      },[props.sessionId,desk,raw,key,recovered])
      return h(CreationCard,{...props,key:props.sessionId+':'+(desk?.token||recovered?.token||''),desk:desk||recovered||undefined})
    }
    function speechRules(card, region, voices, text) {
      const {code,options} = card
      const active = (code==='13' || code==='14') && !options.audioFile
      const requested = options.voice ?? (code==='13' ? 'Lyan' : 'Jessica Anne Bogart')
      const matches = active ? voices.filter(v=>v.name===requested) : []
      const voice = matches.length===1 ? matches[0] : null
      const min = code==='14' ? 30 : 1
      const max = code==='13' && voice?.type==='custom' ? 1000 : 200
      const length = active ? Array.from(text.trim()).length : 0
      return {voice, min, max, length, invalid:active && (length<min || length>max)}
    }

    function CreationCard({sessionId,useInput,inputActions,ctx,t,desk}) {
      const edit=desk&&desk.kind!=='new'?{...desk,original:asCard(desk.original)||asCard(desk.text),
        close:()=>release(),update:patch=>{if(patch.state&&current())inputActions.insertText(patch.state.draft,{start:0,end:state.draft.length,draftRev:state.draftRev})}}:null
      const state=useInput(s=>s)
      const card=parseCard(state)
      const catalog=useCatalog()
      const examples=useShowcase()
      const field=useRef(null)
      const marks=useRef(null)
      React.useLayoutEffect(()=>{if(field.current&&marks.current)marks.current.scrollTop=field.current.scrollTop})
      const box=useRef(null)
      const picker=useRef(null)
      const [menu,setMenu]=useState('')
      const [refEditing,setRefEditing]=useState(false)
      const [badSeconds,setBadSeconds]=useState({})
      const durationError=Object.values(badSeconds).some(Boolean)
      const quick=['duration','quality','aspectRatio','generateAudio'].includes(menu)
      const [expanded,expand]=useState(false)
      useEffect(()=>{if(!expanded)setBadSeconds({})},[expanded])
      const shortTarget=useShortSettings(ctx,sessionId,expanded&&!edit)
      const [voiceList,setVoiceList]=useState(null)
      const [templateInfo,setTemplateInfo]=useState(null)
      const [attempt,retry]=useState(0)
      const [music,showMusic]=useState(false)
      const [managedRole,setManagedRole]=useState(null)
      const anchor=useRef(null)
      const speech=useRef(null)
      const more=useRef(null)
      const settingsTrigger=useRef(null)
      const settingsBox=useRef(null)
      const sourceField=useRef(null)
      const [error,setError]=useState('')
      const [promptTouched,touchPrompt]=useState(false)
      const [busy,setBusy]=useState(false)
      const pendingFile=useRef(null)
      const lastPrompt=useRef({})
      const parkedRefs=useRef(null)
      React.useLayoutEffect(()=>{parkedRefs.current=null},[sessionId,desk?.id,card?.scope])
      const parkedNegative=useRef('')
      const [newName,setName]=useState('')
      const [renaming,setRenaming]=useState(false)
      const [removed,setRemoved]=useState(null)
      const [dialog,setDialog]=useState(null)
      const drag=useRef(null), cursor=useRef(null), upload=useRef(null), retired=useRef(new Map()), refButtons=useRef([])
      const [,refreshMedia]=useState(0)
      useEffect(()=>{
        const notify=()=>refreshMedia(v=>v+1)
        mediaExpiry.add(notify)
        return ()=>mediaExpiry.delete(notify)
      },[])
      const en=t('showcaseLanguage')!=='zh-CN'
      const tr=(zh,english)=>en?english:zh
      const names=en?cardEnglish:cardNames
      const bank=code=>['13','14'].includes(code)?'speech':code==='16'?'mv':code==='09'?'sound':'visual'
      const scope = catalog.cardScope
      const scene = card?.code==='13' ? 'lip_sync' : card?.code==='14' ? 'avatar' : null
      const wantVoices = scene && scope && card.scope===scope && !card.options.audioFile
      const voiceKey = wantVoices ? [scope,scene,catalog.voiceRevision,attempt].join(':') : null
      const currentList = voiceKey && voiceList?.key===voiceKey ? voiceList : null
      const voices = currentList?.voices ?? []
      const voiceState = currentList?.status ?? 'loading'
      useEffect(()=>{
        if(!voiceKey) { setVoiceList(null); return }
        const request=new AbortController()
        fetch(BRIDGE+'/pixverse/card-voices?scene='+scene,{signal:request.signal})
          .then(r=>{if(!r.ok)throw Error();return r.json()})
          .then(v=>{
            if(request.signal.aborted)return
            if(v.scope && v.scope!==scope)throw Error()
            const rows=Array.isArray(v.voices)?v.voices.filter(x=>x?.name):[]
            setVoiceList({key:voiceKey,voices:rows,status:rows.length?'ready':'empty'})
          }).catch(()=>{if(!request.signal.aborted)setVoiceList({key:voiceKey,status:'error'})})
        return ()=>request.abort()
      },[voiceKey,scene,scope])

      // Recheck the specific card after typing. Stale replies must never block another draft.
      const templateID = card?.code==='00' && /^[1-9]\d*$/.test(card.template)
        && Number.isSafeInteger(Number(card.template)) ? card.template : null
      const templateQuery = templateID && scope && card.scope===scope
        ? 'id='+templateID+'&duration='+card.duration+'&quality='+encodeURIComponent(card.quality) : null
      useEffect(()=>{
        setTemplateInfo(null)
        if(!templateQuery)return
        const request=new AbortController()
        const timer=setTimeout(async()=>{
          try {
            const r=await fetch(BRIDGE+'/pixverse/card-template?'+templateQuery,{signal:request.signal})
            if(!r.ok)return
            const data=await r.json()
            if(!request.signal.aborted && data.scope===scope && data.durations?.length)
              setTemplateInfo({scope,query:templateQuery,durations:data.durations,invalid:data.invalidDuration===true})
          } catch { /* Quoting remains authoritative if the optional lookup fails. */ }
        },400)
        return ()=>{clearTimeout(timer);request.abort()}
      },[templateQuery,scope])
      const [composition,compose]=useState(null)
      const id=card?.id
      const alignPanel=useRef(null)
      // Empty conversations center the composer. Keep its bottom edge stable
      // as inline settings grow, without changing the host layout or its DOM.
      React.useLayoutEffect(()=>{
        const el=box.current
        if(!el||!id||edit)return
        let collapsedHeight=0, collapsedCenter=0, centered=false
        const align=()=>{
          const rect=el.getBoundingClientRect()
          const matrix=getComputedStyle(el).transform
          const offset=matrix==='none'?0:new DOMMatrixReadOnly(matrix).m42
          const center=rect.top-offset+rect.height/2
          const panel=el.querySelector('.pv-full,.pv-options')
          if(!panel){
            collapsedHeight=rect.height
            collapsedCenter=center
            centered=false
          }else if(Math.abs(rect.height-collapsedHeight)>1){
            centered=Math.abs(center-collapsedCenter)<0.1
          }
          // The percentage resolves against this frame's height. A fixed pixel
          // offset from ResizeObserver alone trails fast transitions by one frame.
          const anchor=collapsedHeight && centered
          el.style.transform=anchor?'translateY(min(0px, max(calc('+collapsedHeight/2+'px - 50%), calc(50% - '+(center-16)+'px))))':''
        }
        alignPanel.current=align
        const observer=new ResizeObserver(align)
        observer.observe(el)
        window.addEventListener('resize',align)
        align()
        return ()=>{observer.disconnect();window.removeEventListener('resize',align);el.style.transform='';alignPanel.current=null}
      },[sessionId,id])
      const closeMenu=(focus=true)=>{
        const trigger=anchor.current
        setMenu('')
        // Restore focus before the list unmounts so the next Escape still
        // bubbles through this card, even within the same animation frame.
        if(focus && trigger?.isConnected)trigger.focus({preventScroll:true})
      }
      React.useLayoutEffect(()=>{
        const focus=()=> (field.current??box.current?.querySelector('button:not(:disabled),input:not([hidden]):not(:disabled)'))?.focus({preventScroll:true})
        activeCards.set(sessionId,focus)
        setDialog(null);setRemoved(null);setRenaming(false);cursor.current=null;retired.current.clear();setBusy(false)
        settingsTrigger.current=null;setMenu('');setError('');compose(null);expand(card?.code==='00');showMusic(false)
        setBadSeconds({});setRefEditing(false);setManagedRole(null);speech.current=null;touchPrompt(false)
        focus()
        return ()=>{upload.current?.abort();upload.current=null;activeCards.delete(sessionId)}
      },[sessionId,id])
      useEffect(()=>{
        const close=e=>{
          if(e.target.closest?.('.pv-create-actions .send:disabled'))return
          if(!box.current?.contains(e.target)&&!settingsBox.current?.contains(e.target))setMenu('')
          else if(!e.target.closest?.('.pv-create-pop,.pv-fold,.pv-viewer,.pv-quick,.subchoices,[aria-expanded],.pv-create-asset,.pv-param'))setMenu('')
        }
        document.addEventListener('pointerdown',close)
        return ()=>document.removeEventListener('pointerdown',close)
      },[])
      React.useLayoutEffect(()=>{
        if(quick||menu.startsWith('row:')){
          const region=(quick?box.current:settingsBox.current??box.current)?.querySelector(quick?'.pv-quick':'.subchoices')
          const target=region?.querySelector('input[type=range],button[aria-pressed=true]')??region?.querySelector('button')
          target?.focus({preventScroll:true})
          target?.scrollIntoView({block:'nearest'})
        }
        if(menu==='voice'){
          const fold=(settingsBox.current??box.current)?.querySelector('.pv-fold')
          const selected=fold?.querySelector('[aria-pressed=true]')??fold?.querySelector('button')
          selected?.focus({preventScroll:true})
          selected?.scrollIntoView({block:'nearest'})
        }
      },[menu,voiceState])
      if(!card)return null
      const {code,refs}=card
      const stale=catalog.status!=='ok'||catalog.accountError||catalog.cardScope!==card.scope
      const current=()=>{
        const live=readComposer(ctx,sessionId)?.state
        const key=ctx.get('uiSession')?.adapter?.current?.getSnapshot()?.key
        return (!key||key===sessionId)&&live?.phase==='plain'&&live.draftRev===state.draftRev&&live.draft===state.draft&&!live.attachmentIds.length
      }
      const write=(next,exit=false)=>{
        if(desk?.busy||desk?.unknown)return
        if(card.options.variants&&!next.options&&['quality','duration','audio'].some(key=>key in next)){
          const variants=card.options.variants.map(row=>({...row,...('quality'in next?{quality:next.quality}:{}),
            ...('duration'in next?{duration:next.duration}:{}),...('audio'in next?{generateAudio:next.audio}:{})}))
          next.options={...card.options,variants}
        }
        if(!exit&&(next.code??code)==='04'&&next.refs){
          const types=next.refs.map(ref=>material(ref)?.type??card.options.types?.[refs.indexOf(ref)]??'image')
          const options={...(next.options??card.options)}
          if(types.some(t=>t!=='image')){
            options.types=types
            options.names??=roles
          }else delete options.types
          next={...next,options}
        }
        const text=exit?card.prompt:cardText({...card,...next})
        if(!exit&&!parseCard({...state,draft:text})) return setError(tr('无法写入当前参数','Unable to save these settings'))
        if(!current()||!inputActions.insertText(text,{start:0,end:state.draft.length,draftRev:state.draftRev})) {
          setError('草稿已变化，请重试');return
        }
        if(!('negative' in next || next.options) || next.code)setMenu('')
        setError('');inputActions.persistDraft?.()
        if(exit) requestAnimationFrame(()=>readComposer(ctx,sessionId)?.view.focus())
      }
      const material=ref=>{
        const local=cardMedia.get(ref)
        if(local)return local.scope===card.scope?local:undefined
        const [source,i]=ref.split('.')
        return examples.cases.find(item=>item.id===source)?.inputs[Number(i)-1]
      }
      const roles=cardSlots(card)
      const reference=roles.indexOf(managedRole)
      const optionsFor=patch=>({...card.options,...patch})
      const extra=(key,value)=>write({options:optionsFor({[key]:value})})
      const fusion=code==='04'
      const speaking=['13','14'].includes(code)
      const usePrompt=needsText(code)&&!card.options.audioFile
      const mixedMedia=fusion&&card.model==='V7'
      const cap=mixedMedia?40:7
      const type=i=>fusion?(card.options.types?.[i]??'image'):roles[i]?.includes('video')?'video':roles[i]?.includes('audio')?'audio':'image'
      const remember=()=>{
        const el=field.current
        if(el)cursor.current={start:el.selectionStart,end:el.selectionEnd,scroll:el.scrollTop}
        if(el&&marks.current)marks.current.scrollTop=el.scrollTop
      }
      const insertRole=i=>{
        const el=field.current
        if(!el||busy||renaming||composition!==null)return
        let {start,end,scroll}=cursor.current??{start:el.value.length,end:el.value.length,scroll:el.scrollTop}
        for(const match of el.value.matchAll(/〔[^〕]+〕/g)){
          const limit=match.index+match[0].length
          if(start>match.index&&start<limit)start=limit
          if(end>match.index&&end<limit)end=limit
        }
        const token='〔'+roles[i]+'〕'
        write({prompt:el.value.slice(0,start)+token+el.value.slice(end)})
        requestAnimationFrame(()=>{
          if(!el.isConnected)return
          el.focus({preventScroll:true});el.setSelectionRange(start+token.length,start+token.length)
          el.scrollTop=scroll;remember()
        })
      }
      const mentions=Array.from(card.prompt.matchAll(/〔([^〕]*)〕/g),m=>m[1])
      const missingRole=fusion&&mentions.some(r=>!roles.includes(r))
      const reservedNames=()=>new Set([...roles,...mentions,...(removed?.roles??[]),...retired.current.keys()])
      const rename=(i,name)=>{
        const owner=retired.current.get(roles[i])??Symbol()
        const taken=[...reservedNames()].some(v=>v.toLowerCase()===name.toLowerCase()&&v!==roles[i]&&retired.current.get(v)!==owner)
        if(name!==roles[i]&&(!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(name)||taken))
          return setError(tr('名称须唯一，以英文字母开头，最多 24 个字母、数字或下划线。','Use a unique name starting with a letter, up to 24 letters, digits or underscores.'))
        if(name!==roles[i]){
          retired.current.set(roles[i],owner);retired.current.set(name,owner)
          const prompt=card.prompt.replaceAll('〔'+roles[i]+'〕','〔'+name+'〕')
          write({prompt,options:optionsFor({names:roles.map((r,j)=>i===j?name:r)})})
          setRemoved(null)
        }
        collapseTools(i)
      }
      const move=(i,to)=>{
        if(busy||renaming||i===to||!roles[i]||!roles[to])return
        const order=roles.map((_,j)=>j)
        order.splice(to,0,...order.splice(i,1))
        write({refs:order.map(j=>refs[j]),options:optionsFor({names:order.map(j=>roles[j])})})
        const focusAt=refEditing?order.indexOf(reference):to
        requestAnimationFrame(()=>refButtons.current[focusAt]?.focus())
      }
      const removeImage=i=>{
        if(busy||roles.length<2||!roles[i])return
        const token='〔'+roles[i]+'〕'
        const prompt=card.prompt.replaceAll(token,'')
        const without=list=>list.filter((_,j)=>i!==j)
        const names=without(roles)
        if(!retired.current.has(roles[i]))retired.current.set(roles[i],Symbol())
        setRemoved({roles:[roles[i]],ref:refs[i],index:i,before:card.prompt,after:prompt})
        setDialog(null);setRefEditing(false)
        write({refs:without(refs),prompt,options:optionsFor({names})})
        requestAnimationFrame(()=>refButtons.current[Math.min(i,names.length-1)]?.focus())
      }
      const undoImage=(confirmed=false)=>{
        if(!removed||busy||renaming)return
        if(removed.added){
          if(!confirmed&&removed.roles.some(role=>mentions.includes(role)))return setDialog({kind:'undoAdd'})
          const keep=(_,j)=>!removed.roles.includes(roles[j])
          const prompt=removed.roles.reduce((v,r)=>v.replaceAll('〔'+r+'〕',''),card.prompt)
          write({refs:refs.filter(keep),prompt,options:optionsFor({names:roles.filter(keep)})})
          setRefEditing(false);setRemoved(null);setDialog(null)
          return
        }
        if(roles.length>=cap)return
        if(!confirmed&&removed.before!==removed.after&&card.prompt!==removed.after)return setDialog({kind:'undo'})
        const names=[...roles],images=[...refs]
        names.splice(removed.index,0,removed.roles[0]);images.splice(removed.index,0,removed.ref)
        // Keep name ownership across undo, replacement, rename and reorder.
        write({refs:images,prompt:removed.before!==removed.after?removed.before:card.prompt,options:optionsFor({names})})
        setRemoved(null);setDialog(null)
      }
      const stage=async(files,index,choice)=>{
        if(!files.length||busy||upload.current||!current()||stale||renaming)return
        const kinds=files.map(file=>file.type.split('/')[0])
        const existing=refs.filter(r=>r!=='-')
        if(code==='02'&&!choice){
          if(files.length>1||kinds[0]!=='image'||(index===-1&&existing.length)){
            return setDialog({kind:'switchMedia',files,existing,images:kinds.every(t=>t==='image'),rev:state.draftRev})
          }
          index=0
        }
        const switching=choice==='04'||choice==='03'
        const append=index===-1&&!switching
        if(!append&&!switching&&(files.length!==1||!roles[index]||(code==='15'&&index===0)))return
        const prior=switching?existing.map(()=>'image'):refs.map((_,i)=>type(i)).filter((_,i)=>i!==index)
        const combined=[...prior,...kinds]
        if(choice==='04'||fusion){
          const v7=choice==='04'||mixedMedia
          const limits={image:v7?30:7,video:v7?5:0,audio:v7?5:0}
          if(combined.some(t=>!Object.hasOwn(limits,t)||combined.filter(k=>k===t).length>limits[t]))
            return setError(v7?tr('最多 30 张图片、5 段视频和 5 段音频。','Up to 30 images, 5 videos and 5 audio clips.'):tr('V6 最多 7 张图片，音视频请切换至 V7。','V6 supports 7 images. Switch to V7 for video or audio.'))
        }
        const ctrl=new AbortController()
        upload.current=ctrl;setBusy(true);setError('')
        const fresh=()=>!ctrl.signal.aborted&&box.current?.isConnected&&current()&&catalogSnapshot.cardScope===card.scope
        try{
          for(const [j,file] of files.entries()){
            const kind=mixedMedia||choice==='04'?kinds[j]:switching||append?'image':type(index)
            if(!file.type.startsWith(kind+'/')||!file.size||file.size>(kind==='image'?20:80)*1048576)throw Error()
            if(kind==='image'){const bitmap=await createImageBitmap(file);bitmap.close()}
          }
          const ids=[]
          for(const file of files){
            if(!fresh())throw Error()
            const result=await fetch(BRIDGE+'/pixverse/card-asset',{method:'POST',body:file,signal:ctrl.signal})
            if(!result.ok)throw Error()
            const data=await result.json()
            if(!data.id||!fresh()||data.scope&&data.scope!==card.scope)throw Error()
            ids.push(data.id)
          }
          ids.forEach((key,j)=>{
            const file=files[j],url=URL.createObjectURL(file)
            cardMedia.set(key,{url,type:kinds[j],name:file.name,file,scope:card.scope})
            setTimeout(()=>{URL.revokeObjectURL(url);cardMedia.delete(key);for(const notify of mediaExpiry)notify(key)},3600000)
          })
          if(switching)changeMode(choice,[...existing,...ids])
          else if(append){
            const names=[...roles],used=new Set([...reservedNames()].map(n=>n.toLowerCase()))
            let n=1
            for(const file of files){
              while(used.has('ref'+n))n++
              names.push('ref'+n++)
            }
            write({refs:[...refs,...ids],options:optionsFor({names})})
            setRemoved({added:true,roles:names.slice(roles.length)})
            requestAnimationFrame(()=>refButtons.current[names.length-1]?.scrollIntoView({block:'nearest',inline:'nearest'}))
          }else write({refs:refs.map((v,j)=>index===j?ids[0]:v)})
          setDialog(null);setRefEditing(false)
        }catch{
          if(!ctrl.signal.aborted)setError(tr('素材未写入，请核对类型、大小和当前会话后重试。','Media unchanged. Check type, size and session, then retry.'))
        }finally{
          if(upload.current===ctrl){upload.current=null;setBusy(false)}
        }
      }
      const replace=e=>{
        const files=Array.from(e.target.files)
        e.target.value=''
        if(!files.length)return
        const target=pendingFile.current
        if(target?.rev!==state.draftRev||target.id!==id)return setError(tr('草稿已变化，请重新选择。','Draft changed. Choose again.'))
        return stage(files,target.index)
      }
      const changeMode=(value,chosen)=>{
        if(value===code)return setMenu('')
        // A single-frame projection may hide, but must not discard, other references.
        if(fusion || (code==='03'&&!parkedRefs.current)){
          parkedRefs.current=refs.flatMap((ref,i)=>ref==='-'?[]:[{ref,kind:type(i),name:fusion?roles[i]:'ref'+(i+1)}])
        }
        if(usePrompt) lastPrompt.current[bank(code)]=card.prompt
        const next=initialCard('PV-'+value,needsText(value)?lastPrompt.current[bank(value)]??'':'',card.scope)
        next.title=cardNames[value]
        const retained=refs.map((ref,i)=>({ref,type:type(i)}))
        next.refs=next.refs.map((_,i)=>{
          const role=cardRoles(value)[i]
          const need=role.includes('video')?'video':role.includes('audio')?'audio':'image'
          const at=retained.findIndex(a=>a.type===need)
          return at<0?'-':retained.splice(at,1)[0].ref
        })
        if(value==='04'){
          const inputs=chosen??refs.filter(ref=>ref!=='-')
          const parked=parkedRefs.current
          if(parked?.length&&!chosen&&['01','02','03'].includes(code)){
            const visible=[...inputs]
            next.refs=parked.map(item=>item.kind==='image'&&visible.length?visible.shift():item.ref)
            next.options.names=parked.map(item=>item.name)
            for(const ref of visible){
              let i=1
              while(next.options.names.includes('ref'+i))i++
              next.refs.push(ref)
              next.options.names.push('ref'+i)
            }
          }else{
            next.refs=inputs
            next.options.names=inputs.map((_,i)=>'ref'+(i+1))
          }
        }
        if(chosen)next.refs=chosen
        if(['02','03','04'].includes(value)&&['02','03','04'].includes(code)){
          next.prompt=card.prompt
          next.count=card.count
          if(card.options.variants)next.options.variants=card.options.variants
        }
        if(card.quality&&next.quality&&(value!=='16'||['720p','1080p'].includes(card.quality)))next.quality=card.quality
        if(card.duration && next.duration) next.duration=card.duration
        if(next.duration){
          // Keep an explicit V6/V7 choice between V7-capable modes; otherwise use the new mode's default.
          const keep=V7_CODES.includes(code)&&V7_CODES.includes(value)
          Object.assign(next,fitModel(value,next,value==='04'&&(chosen||next.refs.some(ref=>material(ref)?.type!=='image')||next.refs.length>7)?'V7':keep?card.model:next.model))
        }
        if(next.options.variants)next.options.variants=next.options.variants.map(row=>{
          const {quality,duration}=fitModel(value,row,next.model)
          return {...row,quality,duration}
        })
        if(typeof card.audio==='boolean' && typeof next.audio==='boolean') next.audio=card.audio
        if(card.aspectRatio && next.aspectRatio && !card.options.pictures) {
          next.aspectRatio=ratiosFor(value).includes(card.aspectRatio)?card.aspectRatio:'-'
        }
        if(['01','02','03','04','00'].includes(value))next.negative=card.negative||parkedNegative.current
        if(next.model==='V7'&&next.negative){parkedNegative.current=next.negative;next.negative=''}
        else if(next.negative)parkedNegative.current=''
        // Validate the next editor projection before mutating the host draft.
        if(!parseCard({...state,draft:cardText(next)}))return setError('当前参数无法切换，请检查输入。')
        write(next)
      }
      const btn=(label,click,props={})=>h('button',{type:'button',onClick:click,...props},label)
      const glyph=name=>h(CardGlyph,{name})
      const assetIndex=menu.startsWith('asset')?Number(menu.slice(5)):-1
      const selected=material(refs[assetIndex]??'')
      const options={
        model:cardModels(code),
        mode:CARD_MODE_ORDER.filter(k=>k!=='15'||code==='15'),
        quality:qualitiesFor(code,card.model),aspectRatio:ratiosFor(code),
      }
      const variants=Array.from({length:card.count},(_,i)=>card.options.variants?.[i]??{quality:card.quality,duration:card.duration,generateAudio:card.audio})
      const resizeBatch=count=>{
        if(count!==card.count){
          const rows=variants.slice(0,count)
          while(rows.length<count)rows.push({...rows[rows.length-1]})
          const first=rows[0]
          const options={...card.options}
          if(count===1)delete options.variants
          else options.variants=rows
          write({count,options,quality:first.quality,duration:first.duration,audio:first.generateAudio})
        }
        setMenu('')
      }
      const speechRulesForCard = speechRules(card, catalog.region, voices, composition ?? card.prompt)
      const missingVoice = wantVoices && !speechRulesForCard.voice
      const voiceName = speechRulesForCard.voice?.name ?? tr('选择音色','Select voice')
      const voiceHint=!missingVoice?'':voiceState==='loading'?tr('正在读取音色…','Loading voices…'):
        voiceState==='error'?tr('读取失败，请打开音色列表重试。','Open the voice list to retry.'):
        voiceState==='empty'?tr('暂无可用音色，请重试或上传配音。','No voices available. Retry or upload audio.'):
        tr('当前音色不可用，请选择音色或上传配音。','Voice unavailable. Select another voice or upload audio.')
      const invalidDuration=templateInfo?.scope===scope && templateInfo?.query===templateQuery && templateInfo?.invalid
      const durationHint=invalidDuration
        ? tr('当前时长不可用，模板标注 '+templateInfo.durations.join('/')+' 秒，请点时长调整。',
          'Duration unavailable. Template lists '+templateInfo.durations.join('/')+'s. Adjust duration.') : ''
      const fieldLabel=k=>({quality:tr('画质','Quality'),duration:tr('时长','Duration'),generateAudio:tr('声音','Sound')})[k]
      const formatChoice=(k,v)=>k==='duration'?v+tr(' 秒',' s'):k==='generateAudio'?(v?tr('有声','Sound'):tr('无声','Muted')):String(v)
      const choices=menu==='generateAudio'?[false,true]:options[menu]
      const selectedChoice=menu==='model'?card.model||CARD_MODEL:menu==='mode'?code:variants.every(row=>row[menu]===variants[0][menu])?(variants[0][menu]??card[menu]):undefined
      const changeModel=v=>{
        if(v===(card.model||CARD_MODEL)||!cardModels(code).includes(v))return
        if(fusion&&v!=='V7'&&(refs.length>7||card.options.types))return setError(tr('请先移除音视频，并保留最多 7 张图片。','Remove videos and audio and keep up to 7 images first.'))
        const fit=row=>v==='V7'?{...row,quality:qualitiesFor(code,v).includes(row.quality)?row.quality:'720p',duration:Math.min(60,Math.max(3,row.duration))}:
          {...row,duration:Math.min(15,row.duration)}
        const rows=variants.map(fit)
        // V7 does not take a negative prompt: park it and bring it back on V6.
        let negative=card.negative
        if(v==='V7'){if(card.negative)parkedNegative.current=card.negative;negative=''}
        else if(!negative&&parkedNegative.current){negative=parkedNegative.current;parkedNegative.current=''}
        write({model:v,negative,quality:rows[0].quality,duration:rows[0].duration,...(card.options.variants?{options:{...card.options,variants:rows}}:{})})
      }
      const selectChoice=v=>{
        if(menu==='model'){changeModel(v);return setMenu('')}
        if(menu==='mode')return changeMode(v)
        if(v!==selectedChoice)write({[menu==='generateAudio'?'audio':menu]:v})
        setMenu('')
      }
      const mixed=key=>variants.some(row=>row[key]!==variants[0][key])
      const ratioRequired=Boolean(card.aspectRatio&&!card.options.pictures&&!options.aspectRatio.includes(card.aspectRatio))
      const { min:speechMin, max:speechLimit, length:speechLength, invalid:speechInvalid } = speechRulesForCard
      const invalid=renaming||Boolean(dialog)||Boolean(fusion&&!refs.length)||durationError||menu==='duration'||ratioRequired||invalidDuration||speechInvalid||missingVoice||Boolean(stale)||busy||composition!==null||refs.some(ref=>ref==='-'||!material(ref))||
        missingRole||(usePrompt&&code!=='02'&&!card.options.pictures&&!card.prompt.trim())||(code==='00'&&!templateID)
      const pending=desk?.pending
      const queue=desk?.kind==='queue'
      const lost=queue&&queueStatus(state,desk)!=='ready'&&!desk.busy
      const blocked=busy||renaming||durationError||composition!==null||!!dialog||!!desk?.busy||!!desk?.unknown
      const release=()=>replaceDesk(ctx,sessionId,null,state,desk?.backup||'')
      const keep=()=>{
        if(pending)bindDesk(sessionId,{...desk,pending:null,problem:''})
        if(lost)bindDesk(sessionId,{...desk,pending:null,ackLost:true})
        requestAnimationFrame(()=>activeCards.get(sessionId)?.())
      }
      const failSwitch=msg=>{
        setError(msg)
        if(desk)bindDesk(sessionId,{...desk,problem:msg})
      }
      const finish=(save,switching)=>{
        const live=liveDesk(ctx,sessionId)
        const expected=switching?pending.expect:state
        if(!live||live.state.draftRev!==expected.draftRev||live.state.draft!==expected.draft||desks.get(sessionId)!==desk)
          return failSwitch(tr('内容已变化，请返回检查。','Draft changed. Review it first.'))
        if(blocked&&save)return failSwitch(tr('请先完成当前修改。','Finish your changes first.'))
        if(save){
          try{
            const items=shelf(sessionId,card.scope)
            const detached=queue&&queueStatus(live.state,desk)!=='ready'
            const id=detached?uid():desk?.id||uid()
            const row={id,kind:detached?'new':desk?.kind||'new',original:detached?undefined:desk?.original,
              origin:detached?undefined:desk?.origin,queueId:detached?undefined:desk?.queueId,
              text:state.draft,time:Date.now(),saved:true}
            writeShelf(sessionId,card.scope,[row,...items.filter(x=>x.id!==id)])
          }catch{return failSwitch(tr('暂存失败，当前内容已保留。请重试。','Could not save. Your edits are still here.'))}
        }
        const target=switching?pending.next:null
        if(target&&asCard(target.text)?.scope!==catalogSnapshot.cardScope)return failSwitch(tr('连接已变化，请重新选择。','Connection changed. Choose again.'))
        if(!replaceDesk(ctx,sessionId,target,expected,desk?.backup||''))return failSwitch(tr('目标已变化，当前编辑已保留。','Target changed. Edits kept.'))
        if(switching)pending.onOpened?.()
        if(save)openPanelView(ctx,'save-draft','home')
      }
      const retireSaved=()=>{
        if(!desk?.saved)return
        try{
          const rows=shelf(sessionId,card.scope)
          // Leave any newer version saved from another window alone.
          const next=rows.filter(x=>x.id!==desk.id||x.time!==desk.time)
          if(next.length!==rows.length)writeShelf(sessionId,card.scope,next)
        }catch{report('could not retire saved draft after acceptance')}
      }
      const updateQueue=async()=>{
        const live=liveDesk(ctx,sessionId)
        if(!live||!current()||desks.get(sessionId)!==desk||desk.busy||desk.unknown||queueStatus(live.state,desk)!=='ready')return
        bindDesk(sessionId,{...desk,busy:true})
        let result
        try{
          result=await live.binding.session.updateQueue(desk.queueId,{kind:'edit',content:[{type:'text',text:state.draft}]})
        }catch{
          if(desks.get(sessionId)?.token===desk.token)bindDesk(sessionId,{...desk,unknown:true,error:tr('请核实队列结果，勿重复提交。','Check the queue before retrying.')})
          return
        }
        if(desks.get(sessionId)?.token!==desk.token)return
        if(!result?.ok)return bindDesk(sessionId,{...desk,error:tr('未能更新，请核对队列。修改已保留。','Could not update. Edits kept.')})
        retireSaved()
        if(!release())bindDesk(sessionId,{...desk,unknown:true,error:tr('队列已更新，请勿重复发送。','Queue updated. Do not resend.')})
      }
      const send=()=>{
        if(blocked||pending||lost||state.phase!=='plain')return
        if(invalid||!current()||catalogSnapshot.cardScope!==card.scope||draftRecipeReferences(card.prompt).length)return setError(reason||(!current()||catalogSnapshot.cardScope!==card.scope?tr('当前会话或连接已变化，请重新填入。','The conversation or connection changed. Fill the card again.'):tr('请检查素材与提示词，未发送。','Check the media and prompt. Not sent.')))
        if(queue)return updateQueue()
        inputActions.persistDraft?.()
        inputActions.submit()
        // Host clears the document only on acceptance. Keep the editor on rejection.
        const live=readComposer(ctx,sessionId)
        if(live){
          const accepted=()=>{
            const s=live.view.state.getSnapshot()
            if(s.phase!=='plain')return false
            if(!s.draft&&desk&&desks.get(sessionId)===desk){
              retireSaved()
              bindDesk(sessionId,null)
              if(desk.backup&&!s.attachmentIds.length)live.input.requestDraftInitialization(live.binding,{prompt:desk.backup,whenDraftExists:'keep'})
            }
            return true
          }
          if(!accepted()){
            const stop=live.view.state.subscribe(()=>{if(accepted())stop()})
            setTimeout(stop,60000)
          }
        }
      }
      const voiceAudio=Boolean(card.options.audioFile)
      const canExpand=['00','01','02','03','04','05','13','14','16'].includes(code)
      const showMenu=(name,event)=>{
        const region=settingsBox.current??box.current
        if(durationError&&!name.startsWith('row:'))return region?.querySelector('[aria-invalid=true]')?.focus()
        if(expanded&&!quick&&region?.querySelector('.pv-generation')){
          const dest=name==='aspectRatio'?'.pv-frames [aria-pressed=true]':card.count!==1?null:
            name==='duration'?'.seconds input':name==='quality'?'.inlineChoice:not(.pv-frames) [aria-pressed=true]':null
          const target=dest&&region.querySelector(dest)
          if(target){target.focus();target.scrollIntoView({block:'nearest'});return}
        }
        anchor.current=event.currentTarget
        setMenu(menu===name?'':name)
      }
      const shortcut=(key,value)=>{
        if(!mixed(key))return toggle(key,value)
        const title=fieldLabel(key)+tr('分项',' varies')
        return toggle(key,h(React.Fragment,null,fieldLabel(key),h('span',{className:'pv-vary-tail'},tr('分项',' varies'))),{title,'aria-label':title})
      }
      const toggle=(name,label,props={})=>btn(h(React.Fragment,null,h('span',null,label),glyph('down')),
        e=>showMenu(name,e),{className:name==='mode'?'pv-create-mode':'pv-param','aria-expanded':menu===name,...props})
      const fc=(label,content)=>h('div',{className:'pv-fc'},h('span',{className:'pv-lab'},label),content)
      const segments=(list,value,change,unit=v=>v)=>h('div',{className:'pv-segments'},list.map(v=>
        btn(unit(v),()=>change(v),{key:String(v),'aria-pressed':value===v})))
      const sw=(label,key,initial=false)=>fc(label,btn(null,()=>extra(key,!(card.options[key]??initial)),{
        role:'switch','aria-label':label,'aria-checked':card.options[key]??initial,className:'pv-toggle'}))
      const editField=(label,key,placeholder=label,multi=false)=>fc(label,h(multi?'textarea':'input',{
        'aria-label':label,placeholder,value:card.options[key]??'',maxLength:2000,rows:multi?2:undefined,
        onChange:e=>extra(key,e.target.value)}))
      const settings=(...rows)=>h('div',{className:'pv-options'},...rows)
      const sourceName=tr('配音来源','Voice source')
      const sourceLabel=voiceAudio?tr('上传音频','Upload audio'):tr('文字配音','Text to speech')
      const pickFile=i=>{
        pendingFile.current={index:i,id,rev:state.draftRev}
        picker.current.multiple=i===-1||code==='02';picker.current.accept=mixedMedia||code==='02'?'image/*,video/mp4,video/quicktime,audio/mpeg,audio/wav,audio/mp4':type(i)+'/*'
        picker.current.click()
      }
      const changeSource=audio=>{
        if(audio===voiceAudio)return
        const opts={...card.options,audioFile:audio}
        let next
        if(audio){
          speech.current={prompt:card.prompt,voice:card.options.voice,speed:card.options.speed}
          delete opts.voice;delete opts.speed
          next={prompt:'',refs:[refs[0],'-']}
        }else{
          const saved=speech.current
          if(saved?.voice)opts.voice=saved.voice
          if(saved?.speed)opts.speed=saved.speed
          next={prompt:saved?.prompt??'',refs:[refs[0]]}
        }
        setMenu('')
        write({...next,options:opts})
      }
      const focusSetting=(event,openVoice=false)=>{
        const same=expanded&&settingsTrigger.current===event.currentTarget
        if(same&&(!openVoice||menu==='voice')){
          setMenu('');expand(false);event.currentTarget.focus({preventScroll:true});return
        }
        settingsTrigger.current=event.currentTarget
        event.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'})
        expand(true)
        if(openVoice){showMenu('voice',event);return}
        setMenu('')
        requestAnimationFrame(()=>sourceField.current?.querySelector('button[aria-pressed=true]')?.focus())
      }
      const voiceRow=()=>h(React.Fragment,null,
        fc(tr('音色','Voice'),toggle('voice',voiceName,{title:voiceName,className:'pv-field-val','aria-label':tr('音色','Voice')})),
        menu==='voice'?h('div',{className:'pv-fold',onKeyDown:e=>{
          if(!['ArrowUp','ArrowDown'].includes(e.key))return
          const list=[...e.currentTarget.querySelectorAll('button')]
          if(!list.length)return
          e.preventDefault()
          list[(list.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+list.length)%list.length].focus()
        }},voiceState==='ready'?h(React.Fragment,null,
          voices.map(({name:v})=>btn(h(React.Fragment,null,h('span',null,v),v===voiceName?glyph('check'):null),
            ()=>{extra('voice',v);closeMenu()},{key:v,title:v,'aria-label':v,'aria-pressed':v===voiceName})),
          btn(tr('刷新音色','Refresh voices'),()=>retry(v=>v+1))):
          voiceState==='loading'?h('small',null,tr('正在读取音色…','Loading voices…')):
          h(React.Fragment,null,h('small',{role:'status'},voiceState==='empty'?tr('当前站点没有可用音色','No voices available'):tr('音色读取失败','Unable to load voices')),
            btn(tr('重试','Retry'),()=>retry(v=>v+1)))):null)
      const subtitle=()=>sw(tr('字幕','Captions'),'sub')
      function speechSettings(){
        return settings(
          h('div',{className:'pv-fc',ref:sourceField},h('span',{className:'pv-lab'},sourceName),
            segments([false,true],voiceAudio,changeSource,v=>v?tr('上传音频','Upload audio'):tr('文字配音','Text to speech'))),
          !voiceAudio?voiceRow():null,
          voiceAudio?subtitle():h('div',{className:'pv-half'},
            fc(tr('语速','Speed'),segments([0.8,1,1.2],card.options.speed??1,v=>extra('speed',v),v=>v+'×')),subtitle()),
          code==='14'?editField(tr('场景描述','Scene'),'scene',tr('动作与场景描述','Scene and movement')):null)
      }
      const thumb=(i,small=false)=>{
        const data=material(refs[i])
        if(!data)return '＋'
        if(data.type==='audio')return fusion?h('span',{className:'pv-ref-audio','aria-hidden':true},
          [5,12,20,9,24,30,11,18,9,24,15,8,4].map((height,k)=>h('i',{key:k,style:{height}}))):'♫'
        const video=data.type==='video'
        const src=safeMediaUrl(data.poster)||(data.file?null:showcaseThumbnail(data.url,96,video))
        return h('span',{className:'pv-card-thumb'},video&&!src?
          h('video',{key:data.url,src:data.url,preload:'auto',muted:true,playsInline:true,'aria-hidden':true,onLoadedData:e=>e.currentTarget.dataset.ready='true',onError:e=>e.currentTarget.dataset.failed='true'}):
          h(ShowcaseImage,{key:data.url,src,fallback:video?null:data.url,t,decorative:true,placeholderIcon:video?'video':'media'}))
      }
      function collapseTools(i=reference){
        setRefEditing(false);setRenaming(false);setError('')
        requestAnimationFrame(()=>refButtons.current[i]?.focus({preventScroll:true}))
      }
      const manage=i=>{
        if(refEditing&&i===reference)return collapseTools(i)
        setManagedRole(roles[i]);setName(roles[i]);setRefEditing(true);setRenaming(false);setMenu('');expand(false)
      }
      const roleName=i=>code==='02'?tr('首帧图','First frame'):Object.hasOwn(RECREATE_MATERIAL_LABELS,roles[i])?t(RECREATE_MATERIAL_LABELS[roles[i]]):roles[i]
      const fusionPanel=()=>{
        const i=reference, disable=busy||renaming
        const remove=j=>mentions.includes(roles[j])?setDialog({kind:'remove',index:j}):removeImage(j)
        const list=roles.map((role,j)=>{
          const name=roleName(j),data=material(refs[j])
          return h('div',{key:role,className:'pv-ref',draggable:!disable,
            onDragStart:e=>{drag.current=j;e.dataTransfer.setData('application/x-pv-reference',role);e.dataTransfer.effectAllowed='move'},
            onDragEnd:()=>{drag.current=null},onDragOver:e=>{if(drag.current!==null){e.preventDefault();e.currentTarget.dataset.drop=''}},
            onDragLeave:e=>delete e.currentTarget.dataset.drop,
            onDrop:e=>{delete e.currentTarget.dataset.drop;if(drag.current!==null){e.preventDefault();e.stopPropagation();move(drag.current,j);drag.current=null}},
            onKeyDown:e=>{if(e.altKey&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(j,j+(e.key==='ArrowRight'?1:-1))}}},
            btn(data?h(React.Fragment,null,thumb(j),data.type==='video'?h('span',{style:{position:'absolute',left:4,bottom:4,color:'white',background:'#151923aa',borderRadius:4,padding:'2px',display:'flex'}},pvLineIcon('play',12)):null):tr('补传','Upload'),e=>data?showMenu('asset'+j,e):pickFile(j),
              {className:'pv-ref-preview',title:name,disabled:disable,'aria-label':(data?tr('预览','Preview '):tr('补传','Upload '))+name}),
            roles.length>1?btn(pvLineIcon('close',14),()=>remove(j),{className:'pv-ref-remove','aria-label':tr('移除','Remove ')+name,disabled:disable}):null,
            h('div',{className:'pv-ref-line'},
              btn(name,()=>insertRole(j),{className:'pv-ref-name',title:role,'aria-label':tr('引用','Reference ')+name,disabled:disable}),
              btn(h('svg',{width:16,height:16,viewBox:'0 0 16 16','aria-hidden':true},[3,8,13].map(cx=>h('circle',{key:cx,cx,cy:8,r:1.2,fill:'currentColor'}))),()=>manage(j),{ref:el=>{refButtons.current[j]=el},'aria-label':tr('管理','Manage ')+name,disabled:busy||renaming,'aria-expanded':refEditing&&i===j})))
        })
        const actions=refEditing&&roles[i]?h('div',{className:'pv-ref-tools',key:renaming?'rename':'manage'},
          renaming?h(React.Fragment,null,
            h('input',{value:newName,autoFocus:true,'aria-label':tr('参考名','Reference name'),onChange:e=>setName(e.target.value),
              onKeyDown:e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();rename(i,newName)}}}),
            btn(tr('取消','Cancel'),()=>collapseTools()),btn(tr('保存','Save'),()=>rename(i,newName),{className:'pv-blue'})):
          h(React.Fragment,null,h('span',{title:roles[i]},roleName(i)),
            btn(tr('替换','Replace'),()=>pickFile(i),{disabled:busy}),
            btn(tr('改名','Rename'),()=>setRenaming(true),{disabled:busy}),
            btn(tr('‹ 左移','‹ Left'),()=>move(i,i-1),{disabled:busy||i===0}),
            btn(tr('右移 ›','Right ›'),()=>move(i,i+1),{disabled:busy||i===roles.length-1}))):null
        return h('section',{className:'pv-fusion'},
          h('div',{className:'pv-ref-heading'},tr('参考素材','References'),h('small',null,roles.length+' / '+cap),h('small',null,roles.length>=cap?tr('已满','Full'):mixedMedia?tr('图片、视频、音频','Image · Video · Audio'):tr('仅图片','Images only'))),
          h('div',{className:'pv-ref-band'},h('div',{className:'pv-ref-list'},list),
            btn(roles.length>=cap?tr('已达上限','Limit reached'):h(React.Fragment,null,pvLineIcon('plus'),tr('添加素材','Add media')),()=>pickFile(-1),{className:'pv-ref-add',disabled:disable||refs.length>=cap})),
          h(ComposerPanel,{stage:actions?(renaming?'rename':'manage'):'',compact:true},actions),
          h('div',{className:'pv-ref-tip'},removed?
            h(React.Fragment,null,removed.added?tr('已添加 '+removed.roles.length+' 个素材','Added '+removed.roles.length):tr('已移除 ','Removed ')+removed.roles[0],btn(tr('撤销','Undo'),()=>undoImage(),{className:'pv-blue',disabled:disable})):
            tr('可多选 · 点击名称引用，拖动素材排序','Select multiple files · Click a name to reference, drag to reorder')))
      }
      const control=(label,content,cls='')=>h('div',{className:'ctrl '+cls},h('span',{className:'lab'},label),content)
      const choose=(key,values,value,apply,cls='')=>h('div',{className:'inlineChoice '+cls,onKeyDown:e=>{
        if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return
        e.preventDefault()
        const all=[...e.currentTarget.querySelectorAll('button')]
        all[(all.indexOf(e.target)+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+all.length)%all.length].focus()
      }},values.map(v=>btn(key==='model'&&v==='V7'?h(React.Fragment,null,'V7',h('span',{className:'pv-new'},'New')):formatChoice(key,v),()=>apply(v),{key:String(v),'aria-pressed':v===value})))
      const applyRow=(i,key,v)=>{
        if(variants[i][key]===v)return
        if(card.count===1)return write({[key==='generateAudio'?'audio':key]:v})
        const rows=variants.map((row,j)=>j===i?{...row,[key]:v}:row)
        write({options:optionsFor({variants:rows}),quality:rows[0].quality,duration:rows[0].duration,audio:rows[0].generateAudio})
      }
      const generationSettings=()=>{
        const single=card.count===1
        return h('div',{className:'pv-full pv-generation'},
          control(tr('负向提示词','Negative prompt'),card.model==='V7'?h('span',{className:'pv-v7-note'},tr('V7 暂不支持负向提示词，切回 V6 可继续使用。','V7 does not take a negative prompt. Switch to V6 to use it.')):
            h('textarea',{className:'pv-exclude',rows:1,maxLength:500,'aria-label':tr('负向提示词','Negative prompt'),
            placeholder:tr('不希望出现的内容（可选）','Negative prompt (optional)'),value:card.negative,onChange:e=>write({negative:e.target.value})}),'neg'),
          card.aspectRatio?control(tr('画幅','Ratio'),choose('aspectRatio',options.aspectRatio,card.aspectRatio,v=>write({aspectRatio:v}),'pv-frames')):null,
          control(tr('生成数量','Count'),h('div',{className:'qty'},[1,2,3,4].map(n=>btn(n,()=>resizeBatch(n),{key:n,'aria-pressed':card.count===n,disabled:durationError})))),
          single?control(tr('分辨率','Quality'),choose('quality',options.quality,variants[0].quality,v=>applyRow(0,'quality',v))):null,
          h('div',{className:'items'+(single?' single':'')},variants.map((row,i)=>{
            const pick='row:'+i+':quality', prefix=(i+1)+' '
            return h('div',{key:i,className:'ctrl'},h('span',{className:'lab'},single?fieldLabel('duration'):tr('第 '+(i+1)+' 条','Video '+(i+1))),
              h('div',{className:single?'setting':'strip4'},
                single?null:toggle(pick,row.quality,{className:'qualityPick','aria-label':prefix+fieldLabel('quality')}),
                h(CardSeconds,{value:row.duration,label:prefix+fieldLabel('duration'),en,min:minSeconds(card.model),max:maxSeconds(card.model),
                  change:v=>applyRow(i,'duration',v),restore:()=>more.current?.focus(),
                  invalid:bad=>setBadSeconds(prev=>({...prev,[i]:bad}))}),
                single?null:btn(h(React.Fragment,null,glyph(row.generateAudio?'vol':'mute'),h('span',null,formatChoice('generateAudio',row.generateAudio))),
                  ()=>applyRow(i,'generateAudio',!row.generateAudio),{className:'audioPick','aria-label':prefix+fieldLabel('generateAudio'),
                    title:formatChoice('generateAudio',row.generateAudio),'aria-pressed':row.generateAudio})),
              badSeconds[i]?h('span',{role:'alert',className:'err'},tr('请输入 '+minSeconds(card.model)+'–'+maxSeconds(card.model)+' 的整数秒数。','Enter '+minSeconds(card.model)+'–'+maxSeconds(card.model)+' whole seconds.')):null,
              menu===pick?choose('quality',options.quality,row.quality,v=>{applyRow(i,'quality',v);closeMenu()},'subchoices'):null)
          })))
      }
      const quickSettings=()=>h('div',{className:'pv-full pv-quick',key:menu},
        control(title,menu==='duration'?h(CardSeconds,{value:selectedChoice,quick:true,en,min:minSeconds(card.model),max:maxSeconds(card.model),label:fieldLabel('duration'),
          change:selectChoice,close:closeMenu}):choose(menu,choices,selectedChoice,v=>{selectChoice(v);closeMenu()},menu==='aspectRatio'?'pv-frames':'')))
      function editSettings(){
        if(speaking)return speechSettings()
        if(code==='00')return settings(
          fc(tr('模板 ID','Template ID'),h('input',{placeholder:tr('输入模板 ID','Enter template ID'),value:card.template,inputMode:'numeric',onChange:e=>write({template:e.target.value.replace(/\D/g,'')})})),
          fc(tr('输入方式','Input'),segments([0,1,2],card.options.pictures??0,n=>write({options:optionsFor({pictures:n}),refs:Array.from({length:n},(_,i)=>refs[i]??'-')}),n=>[tr('文字','Text'),tr('一张图','1 image'),tr('两张图','2 images')][n])),
          fc(tr('负向词','Exclude'),h('input',{value:card.negative,maxLength:500,'aria-label':tr('负向提示词','Negative prompt'),onChange:e=>write({negative:e.target.value})})))
        if(code==='05')return settings(editField(tr('负向词','Exclude'),'negative'))
        if(code==='16')return settings(
          fc(tr('编辑内容','Edit'),segments([false,true],music,showMusic,v=>v?tr('音乐与歌词','Music & lyrics'):tr('画面','Visuals'))),
          music?editField(tr('音乐风格','Music style'),'music'):editField(tr('画面风格','Visual style'),'style',tr('MV 风格','MV style')),
          music?editField(tr('歌词','Lyrics'),'lyrics',undefined,true):h('div',{className:'pv-half'},sw(tr('口型同步','Lip sync'),'lip',true),sw(tr('保留服装','Keep outfit'),'outfit',true)))

        return generationSettings()
      }
      const summary={
        '06':tr('选择扩展后的画幅。','Choose the output ratio.'),
        '08':tr('按原视频提升清晰度。','Enhance the source video.'),
        '12':tr('让目标人物跟随参考视频中的动作。','Follow the reference motion.'),
        '15':tr('先确认要替换的人物，再确认生成。','Confirm the subject, then the replacement.'),
      }
      const audioData=voiceAudio?material(refs[1]):null
      const reason=renaming?tr('请先保存名称，或取消改名。','Save or cancel the rename first.'):
        fusion&&!refs.length?tr('请添加至少一个参考素材。','Add at least one reference.'):
        ratioRequired?tr('原画幅不适用于当前模式，请选择画幅。','Choose a supported ratio for this mode.'):
        durationHint?durationHint:
        voiceHint?voiceHint:
        speechInvalid && (speechLength || promptTouched || speechMin>1)?
          tr('台词需 '+speechMin+'–'+speechLimit+' 字，当前 '+speechLength+' 字','Speech: '+speechLength+' characters (requires '+speechMin+'–'+speechLimit+')'):
        missingRole?tr('提示词中有已移除的参考素材，请修改引用。','Remove missing references from the prompt.'):
        refs.some(ref=>ref.length===36&&!material(ref))?tr('本地素材已失效，请重新选择。','Local media expired. Select it again.'):
        stale?(catalog.status==='loading'?tr('正在连接 PixVerse…','Connecting to PixVerse…'):
          catalog.status!=='ok'?tr('暂时连不上 PixVerse，恢复后即可发送。','PixVerse is unreachable. You can send once it reconnects.'):
          catalog.accountError?(isAuthRejection(catalog.accountError)?tr('API Key 无效，请到「设置」检查后再发送。','The API key was rejected. Check it in Settings.'):tr('暂时读不到账号信息，恢复后即可发送。','Account details are unavailable. You can send once they load.')):
          !catalog.cardScope?tr('请先到「设置」填写 API Key。','Add an API key in Settings first.'):
          tr('API Key 或地域已切换，这张卡属于之前的账号，请重新填入。','The API key or region changed. Fill the card again.')):
        busy?tr('正在准备素材…','Preparing media…'):
        refs.includes('-')&&!voiceAudio?tr('请补齐输入素材','Add the missing media'):
        code==='00'&&!templateID?tr('请填写有效的模板 ID','Enter a valid template ID'):
        promptTouched&&usePrompt&&code!=='02'&&!card.options.pictures&&composition===null&&!card.prompt.trim()?
          (speaking?tr('请输入口播内容','Enter the speech'):tr('请填写提示词','Enter a prompt')):
        menu==='duration'?tr('请先点 ✓ 应用时长','Apply the duration first'):''
      const title=card.count>1&&['quality','duration','generateAudio'].includes(menu)?
        tr('全部 '+card.count+' 条','All '+card.count):
        ({model:t('paramModel'),mode:tr('创作方式','Mode'),quality:tr('分辨率','Resolution'),duration:tr('时长（秒）','Duration (s)'),aspectRatio:tr('画幅','Aspect ratio')})[menu]??fieldLabel(menu)
      const expandMore=()=>{
        if(renaming)return
        if(durationError){
          const bad=(settingsBox.current??box.current)?.querySelector('[aria-invalid=true]')
          if(bad){bad.focus();return}
        }
        settingsTrigger.current=more.current
        setMenu('');setRefEditing(false);setBadSeconds({})
        expand(!expanded||refEditing||quick)
      }
      const moreButton=canExpand?btn(glyph('more'),expandMore,{ref:more,title:expanded&&!quick?tr('收起全部设置','Collapse all settings'):tr('展开全部设置','Expand all settings'),className:'plain pv-more','aria-expanded':expanded&&!quick,'aria-label':tr('更多参数','More settings')}):null
      const notice=edit?.error||error||reason
      // Reminders about what is still to do are not errors: keep them in the neutral hint colour.
      const hintNotice=!edit?.error&&!error&&(busy||[tr('正在连接 PixVerse…','Connecting to PixVerse…'),tr('暂时连不上 PixVerse，恢复后即可发送。','PixVerse is unreachable. You can send once it reconnects.'),tr('暂时读不到账号信息，恢复后即可发送。','Account details are unavailable. You can send once they load.'),
        tr('请先点 ✓ 应用时长','Apply the duration first'),tr('请填写提示词','Enter a prompt'),tr('请输入口播内容','Enter the speech'),
        tr('请补齐输入素材','Add the missing media'),tr('请填写有效的模板 ID','Enter a valid template ID'),
        tr('请添加至少一个参考素材。','Add at least one reference.'),tr('请先保存名称，或取消改名。','Save or cancel the rename first.'),
      ].includes(reason))
      const sendHint=notice||(invalid?(voiceAudio?tr('请上传配音','Add audio'):tr('请填写必要内容','Complete the required fields')):tr('发送创作请求（⌘/Ctrl + Enter）','Send creation request (⌘/Ctrl + Enter)'))
      const cancelEdit=()=>{
        if(!edit){
          if(desk?desk.text!==state.draft:!!card.prompt.trim())return setDialog({kind:'cancel'})
          return release()
        }
        if(edit.busy)return
        if(state.draft!==desk.text||renaming||busy||durationError)setDialog({kind:'cancel'})
        else edit.close()
      }
      const restore=()=>{
        upload.current?.abort()
        if(current()&&inputActions.insertText(cardText(initial),{start:0,end:state.draft.length,draftRev:state.draftRev}))inputActions.persistDraft?.()
      }
      const onEscape=e=>{
        if(e.key!=='Escape'||e.nativeEvent.isComposing)return
        e.stopPropagation();e.preventDefault()
        if(dialog)setDialog(null)
        else if(menu){
          if(menu==='voice'&&anchor.current?.classList.contains('pv-voice-shortcut'))expand(false)
          closeMenu()
        }
        else if(refEditing)collapseTools()
        else if(expanded){expand(false);setBadSeconds({});(settingsTrigger.current?.isConnected?settingsTrigger.current:more.current)?.focus()}
        else cancelEdit()
      }
      const controls=()=>{
        if(!dialog)return null
        const close=()=>setDialog(null)
        const group=dialog.kind==='info'||dialog.kind==='switchMedia'
        if(group){
          const info=dialog.kind==='info'
          const {files,images,existing,rev}=dialog
          const total=info?0:existing.length+files.length
          const choose=value=>{
            close()
            if(rev!==state.draftRev)return setError(tr('草稿已变化，请重新选择。','Draft changed. Choose again.'))
            stage(value==='02'?files.slice(0,1):files,0,value)
          }
          const choices=info?['01','02','03','04']:['04',...(images&&total===2?['03']:[]),...(images?['02']:[])]
          const descriptions={
            '01':tr('用文字描述场景和动作。','Describe a scene and its motion.'),
            '02':info?tr('用一张图片指定视频的第一帧。','Use one image as the first frame.'):tr('忽略其余素材。','Leaves out all other inputs.'),
            '03':tr('第一张做首帧，第二张做尾帧。','The first image opens the shot, the second ends it.'),
            '04':info?tr('V7 可组合图片、视频和音频，V6 仅支持图片。','Combine images, video and audio on V7. V6 supports images only.'):
              tr('用全部 '+total+' 个素材引导画面和动作。','Use all '+total+' inputs together.'),
          }
          const samples=info?null:[...existing.map(r=>material(r)?.file??material(r)).filter(Boolean),...files]
          return h(CardConfirm,{title:info?tr('选择生成模式','Choose a mode'):tr('这些素材怎么用？','How should these inputs be used?'),close,variant:'pv-mode-guide'},
            !info?h('p',null,tr('图生视频只用一张图。切换后保留提示词。','Image to video takes one first frame. Your prompt stays.')):null,
            h('div',{className:'pv-guide-list'},choices.map(k=>h(info?'div':'button',{
              key:k,className:'pv-guide-row',...(info?{}:{type:'button',onClick:()=>choose(k)})},
              h(ModeExample,{code:k,files:k==='02'?files:samples}),
              h('span',{className:'pv-guide-description'},h('b',null,!info&&k==='02'?tr('仅用新选第一张','Use first new image'):names[k],
                !info&&k!=='02'?h('small',null,k==='04'?'V7':'V6'):null),
                h('span',null,descriptions[k])),info?null:pvLineIcon('arrow',16)))),
            h('footer',null,btn(info?tr('知道了','Got it'):tr('取消','Cancel'),close,{'data-keep':true})))
        }
        const remove=dialog.kind==='remove',undoAdd=dialog.kind==='undoAdd',undo=dialog.kind==='undo'||undoAdd
        const role=roles[dialog.index],token='〔'+role+'〕'
        const start=card.prompt.indexOf(token)
        const title=remove?tr('移除 '+roleName(dialog.index)+'？','Remove '+roleName(dialog.index)+'?'):undoAdd?tr('撤销添加并移除对应引用？','Undo added images and references?'):undo?tr('恢复之前的提示词？','Restore previous prompt?'):tr('放弃本次修改？','Discard changes?')
        return h(CardConfirm,{title,close:()=>setDialog(null)},
          remove?h(React.Fragment,null,
            h('div',{className:'pv-remove-target'},thumb(dialog.index),roleName(dialog.index)),
            h('p',null,tr('提示词中有 '+mentions.filter(r=>r===role).length+' 处引用，移除会一起去掉这些标记。','Removing will also delete '+mentions.filter(r=>r===role).length+' references.')),
            h('p',null,card.prompt.slice(Math.max(0,start-24),start),h('mark',null,token),card.prompt.slice(start+token.length,start+token.length+24))):
            h('p',null,undoAdd?tr('只删除新增素材和对应标记，其他文字将保留。','Other text will be preserved.'):undo?tr('之后编辑的文字将被覆盖。','This overwrites later edits.'):tr('原消息和任务会保留。','The original message and task will remain.')),
          h('footer',null,btn(tr('取消','Cancel'),()=>setDialog(null)),
            remove?btn(tr('替换并保留引用','Replace, keep references'),()=>{setDialog(null);pickFile(dialog.index)}):null,
            btn(remove?tr('移除素材和引用','Remove both'):undo?tr('确认恢复','Restore'):tr('放弃修改','Discard'),
              ()=>remove?removeImage(dialog.index):undo?undoImage(true):release(),{className:'pv-danger'})))
      }
      const assets=!fusion&&roles.length?h('div',{className:'pv-card-assets'},roles.map((role,i)=>{
        const label=role==='voice_audio'?tr('配音','Audio'):role.startsWith('picture')?tr('图片','Image')+role.slice(7):roleName(i)
        const locked=code==='15'&&i===0
        const data=material(refs[i])
        return h(React.Fragment,{key:role},
          code==='03'&&i===1?btn(h(React.Fragment,null,glyph('arrow'),glyph('arrow')),()=>write({refs:[...refs].reverse()}),{disabled:busy,'aria-label':tr('交换首尾帧','Swap frames'),className:'pv-create-swap'}):null,
          btn(h(React.Fragment,null,thumb(i),h('span',{className:'pv-asset-name'},label,
            h('small',null,locked?tr('已锁定','Locked'):data?tr('更换','Replace'):tr('补传','Upload')))),
            e=>{if(!data)pickFile(i);else showMenu('asset'+i,e)},
            {className:'pv-create-asset',title:label,disabled:busy||(!data&&locked),'aria-label':tr('查看或替换','Preview or replace ')+label}))
      })):null
      const initial=desk?.saved?asCard(desk.text):edit?.original
      const changes=initial&&initial.code!==card.code?[tr('模式','Mode')]:initial?changesFor(initial,card,tr):[]
      if(initial&&initial.duration&&card.duration&&initial.model!==card.model)changes.unshift(initial.model+' → '+card.model)
      if(initial&&card.scope!==initial.scope)changes.push(tr('连接','Connection'))
      const canRebind=edit&&catalog.status==='ok'&&catalog.key?.configured&&catalog.cardScope&&card.scope!==catalog.cardScope&&!catalog.accountError
      const sendBlock=invalid||blocked||lost||!!pending||state.phase!=='plain'
      const label=queue?tr('保存修改','Save changes'):edit?tr('重新发送','Resend'):tr('发送创作请求','Send creation request')
      const foot=h('div',{className:'pv-card-foot'},
        h('div',{className:'pv-card-info'},
          changes.length?h('div',{className:'pv-changes'},changes.join(' · '),btn(tr('还原','Restore'),restore,{disabled:!!desk?.busy||!!desk?.unknown})):null,
          h('span',null,code==='00'?tr('所选为请求模型，模板可能指定其他模型','Template may override the requested model'):queue?tr('仅更新排队项，顺序不变','Update in place, keep position'):code==='15'?tr('选人、替换分两步计费','Separate charges for selection and swap'):edit?tr('原任务保留，重发将重新计费','Original kept. New charges apply.'):tr('发送后按授权方式结算','Spending settings apply'))),
        btn(tr('取消','Cancel'),cancelEdit,{disabled:desk?.busy}),
        btn(edit?label:tr('发送 ↑','Send ↑'),send,
          {className:'send','aria-label':label,title:sendHint,disabled:sendBlock}))
      const promptSwitchDialog=pending||lost&&!desk.ackLost
      return h('section',{ref:box,className:'pv-root pv-creation pv-v18'+(edit?' pv-bottom-edit':''),'aria-label':edit?tr('重新编辑','Edit again'):tr('PixVerse 创作卡','PixVerse creation'),
        onKeyDown:onEscape,
        onPaste:e=>{if((fusion||code==='02')&&e.clipboardData.files.length){e.preventDefault();stage([...e.clipboardData.files],-1)}},
        onDragOver:e=>{if((fusion||code==='02')&&e.dataTransfer.types.includes('Files'))e.preventDefault()},
        onDrop:e=>{if((fusion||code==='02')&&e.dataTransfer.files.length){e.preventDefault();stage([...e.dataTransfer.files],-1)}}},
        h(QueueTools,{ctx,sessionId,useInput,t}),
        h('div',{className:'pv-create-row pv-create-top'},
          h('img',{alt:'',src:cardIcons.PixVerse,className:'pv-create-mark'}),
          edit?h('strong',{title:card.title},card.title):toggle('mode',names[code],{title:names[code]}),
          ['01','02','03','04'].includes(code)?btn(pvLineIcon('info',16),()=>setDialog({kind:'info'}),{className:'pv-mode-info','aria-label':tr('生成模式说明','Explain modes'),disabled:busy}):null,
          edit?h('small',null,names[code]):card.title!==names[code]&&card.title!==cardNames[code]?h('small',null,card.title):null,
          edit||desk?.saved?h('span',{className:'pv-edit-tag'},queue?tr('编辑队列','Queue'):edit?tr('重新编辑','Editing'):tr('编辑草稿','Draft')):null,
          btn(tr('暂存','Save'),()=>finish(true,false),{className:'pv-hold',disabled:blocked,title:tr('暂存到右侧首页','Save to Home')})),
        promptSwitchDialog?h(CardConfirm,{title:pending?tr('切换前，如何处理当前编辑？','What should happen to your edits?'):
          tr('这条消息已离开队列或发生变化','This queued item has changed'),close:keep},
          h('p',null,pending?tr('你将打开','Opening ')+(asCard(pending.next.text)?.title||'PixVerse'):tr('修改尚未发送，可以另存为草稿。','Save your changes as a draft.')),
          h('div',{className:'pv-switch-info'},h(DraftPoster,{card,examples}),h('div',null,h('strong',null,card.title===cardNames[code]&&card.prompt.trim()?card.prompt.slice(0,48):card.title),h('small',null,summarize(card,en)))),
          h('p',{role:desk.problem?'alert':undefined},desk.problem||tr('暂存后，可在右侧 PixVerse 首页的「草稿」中恢复。','Find saved drafts on PixVerse Home.')),
          h('footer',null,btn(tr('放弃修改','Discard'),()=>finish(false,!!pending),{className:'pv-danger'}),
            btn(tr('继续编辑','Keep editing'),keep,{'data-keep':true}),btn(pending?tr('暂存并切换','Save and switch'):tr('暂存副本','Save copy'),()=>finish(true,!!pending),{className:'pv-switch-save'}))):null,
        lost&&desk.ackLost?h('small',{role:'alert'},tr('原队列项不可更新，请暂存副本。','Queue item unavailable. Save a copy.')):null,
        h('div',{className:'pv-create-body'},
          usePrompt?h('div',{className:'pv-prompt-wrap'},h('div',{ref:marks,className:'pv-prompt-marks','aria-hidden':true},
            (composition??card.prompt).split(/(〔[^〕]*〕)/).map((part,i)=>i%2?h('mark',{key:i,className:'pv-ref-mark'+(fusion&&!roles.includes(part.slice(1,-1))?' is-missing':'')},part):part),'\n\u200b'),
            h('textarea',{ref:field,rows:2,'aria-label':tr('提示词','Prompt'),placeholder:speechMin===30?tr('输入 30–200 字台词','Enter 30–200 characters'):speaking?tr('输入口播内容','Enter speech'):code==='02'?tr('描述画面（可选）','Optional prompt'):tr('描述画面和动作…','Describe the scene…'),
            onSelect:remember,onBlur:remember,onScroll:remember,value:composition??card.prompt,onCompositionStart:e=>compose(e.currentTarget.value),
            onCompositionEnd:e=>{compose(null);write({prompt:e.currentTarget.value})},
            onChange:e=>{touchPrompt(true);composition!==null?compose(e.target.value):write({prompt:e.target.value})},
            onKeyDown:e=>{if(e.key!=='Escape')e.stopPropagation();if(!e.nativeEvent.isComposing&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();send()}}
          })):h('div',{className:'pv-create-summary'},voiceAudio?(audioData?h(VoicePreview,{key:audioData.url,source:audioData,language:tr}):tr('上传一段配音后即可继续。','Upload an audio track to continue.')):summary[code])),
        fusion?fusionPanel():assets,
        h(ComposerPanel,{key:sessionId+':'+id,align:alignPanel,
          stage:quick?menu:expanded&&canExpand&&!shortTarget?'settings-'+(menu==='voice'||menu.startsWith('row:')?menu:'base'):''},
          quick?quickSettings():expanded&&canExpand&&!shortTarget?editSettings():null),
        !quick&&expanded&&canExpand&&shortTarget?createPortal(h('section',{ref:settingsBox,className:'pv-root pv-creation pv-compact-settings'},
          h('header',null,names[code],btn(tr('返回草稿','Return to draft'),()=>{setMenu('');setBadSeconds({});expand(false);requestAnimationFrame(()=>field.current?.focus())},{className:'pv-param'})),
          editSettings()),shortTarget):null,
        controls(),
        notice?h('div',{className:'pv-create-note'+(hintNotice?' is-hint':''),role:hintNotice?'status':'alert'},notice,canRebind?
          btn(tr('使用当前连接并重新准备素材','Switch and prepare inputs again'),()=>{
            const next={...card,scope:catalog.cardScope,refs:refs.map(ref=>ref.startsWith('SC-')?ref:'-')}
            edit.update({state:plainDraft(cardText(next),state.draftRev+1),rev:edit.rev+1,error:''})
          },{className:'pv-blue',disabled:busy||edit.busy||edit.unknown}):null):null,
        h('div',{className:'pv-create-row pv-create-actions'},
          h('div',{className:'pv-card-tools',onFocus:e=>e.target.scrollIntoView({block:'nearest',inline:'nearest'})},
            card.duration?toggle('model',card.model==='V7'?h(React.Fragment,null,'V7',h('span',{className:'pv-new'},'New')):card.model||CARD_MODEL,{className:'pv-param pv-create-model',title:t('paramModel')+' · '+(card.model||CARD_MODEL),
            'aria-label':t('paramModel')+' '+(card.model||CARD_MODEL)}):null,
            code==='08'?h('small',null,tr('画质增强','Enhance')):null,
            card.quality?code==='15'?h('small',null,tr('720p · 选人和替换分别计费','720p · Two separate charges')):shortcut('quality',variants[0].quality):null,
            card.duration?shortcut('duration',variants[0].duration+tr(' 秒',' s')):null,
            card.aspectRatio&&!card.options.pictures?toggle('aspectRatio',ratioRequired?tr('选择画幅','Choose ratio'):card.aspectRatio,{className:'pv-param pv-ratio'}):null,
            card.audio!==null&&code!=='00'?(card.count>1?toggle('generateAudio',mixed('generateAudio')?fieldLabel('generateAudio'):formatChoice('generateAudio',variants[0].generateAudio),{'aria-pressed':mixed('generateAudio')?'mixed':variants[0].generateAudio}):
              btn(h(React.Fragment,null,glyph(card.audio?'vol':'mute'),h('span',{className:'pv-audio-label'},card.audio?tr('有声','Sound'):tr('无声','Muted'))),
                ()=>write({audio:!card.audio}),{className:'pv-param audio','aria-pressed':card.audio,'aria-label':card.audio?tr('有声','Sound'):tr('无声','Muted')})):null,
            speaking?btn(h(React.Fragment,null,sourceLabel,glyph('down')),e=>focusSetting(e),{className:'pv-param pv-source-shortcut','aria-expanded':Boolean(expanded&&settingsTrigger.current?.classList.contains('pv-source-shortcut'))}):null,
            speaking&&!voiceAudio?btn(h(React.Fragment,null,h('span',null,voiceName),glyph('down')),e=>focusSetting(e,true),
              {className:'pv-param pv-voice-shortcut',title:voiceName,'aria-expanded':menu==='voice'}):null,
            ['09','16'].includes(code)?btn(code==='09'?(card.extra?tr('保留原声','Keep audio'):tr('移除原声','Remove audio')):(card.extra?tr('字幕开','Captions on'):tr('字幕关','Captions off')),()=>write({extra:!card.extra}),{className:'pv-param'}):null),
          moreButton,
          card.count>1?h('span',{className:'pv-total'},tr('共 '+card.count+' 条',card.count+' videos')):null,
        ),
        foot,
        h('input',{hidden:true,type:'file',ref:picker,onChange:replace}),
        menu==='mode'||menu==='model'?h(ChoicePopup,{key:menu,compact:menu==='model',anchor:anchor.current,title,values:choices,selected:selectedChoice,
          groups:menu==='mode'?CARD_MODE_GROUPS.map(([key,list])=>({label:t(key),values:list.filter(v=>choices.includes(v))})).filter(g=>g.values.length):undefined,
          tiles:menu==='mode',
          columns:1,label:v=>menu==='model'?(v==='V7'?h(React.Fragment,null,'V7',h('span',{className:'pv-new'},'New')):v):h(React.Fragment,null,h('span',{className:'pv-tile-icon'},h(Icon,{name:CARD_MODE_ICONS[v],size:16})),
            h('span',{className:'pv-tile-name'},names[v]),
            h('span',{className:'pv-tile-desc'},en?CARD_MODE_HINTS[v][1]:CARD_MODE_HINTS[v][0])),
          onPick:v=>{selectChoice(v);closeMenu()},onClose:closeMenu}):null,
        assetIndex>=0&&selected?h(AssetViewer,{key:refs[assetIndex],label:anchor.current?.title||roles[assetIndex],data:selected,t,close:closeMenu,
          replace:code==='15'&&assetIndex===0?null:()=>{closeMenu();pickFile(assetIndex)}}):null)
    }

    function makeRecreateDraft(item, title, t, taskPrompt = item.recreate?.draftText ?? item.prompt) {
      const recipe = verifiedExampleRecipe(item)
      if (!recipe) return null
      const { params, roles, promptField, legacy } = recipe
      if (promptField && (typeof taskPrompt !== 'string' || !taskPrompt.trim())) return null
      const materials = roles.map(role => t(RECREATE_MATERIAL_LABELS[role]))
      const settings = [
        typeof params.model === 'string' ? params.model.toUpperCase() : '',
        recreateQuality(item, t), showcaseDuration(params.duration, t), params.aspectRatio,
        !legacy && typeof params.generateAudio === 'boolean'
          ? t(params.generateAudio ? 'recreateAudioOn' : 'recreateAudioOff') : '',
        typeof item.recreate.voice === 'string' ? item.recreate.voice : '',
        typeof item.recreate.style === 'string' ? item.recreate.style : '',
      ].filter(Boolean)
      const separator = t('showcaseLanguage') === 'zh-CN' ? '：' : ': '
      const lines = [
        t('recreateUseExample') + ' ' + item.id + ' · ' + title.replace(/\s+/g, ' ').trim(),
        t('recreateInputRoles') + separator + (materials.join(' / ') || t('showcaseNoInputRequired')),
        t('labelParams') + separator + (settings.join(' · ') || t('recreateExampleSettings')),
      ]
      if (promptField) {
        const prompt = taskPrompt.trim()
        lines.push('', recipe.caseId === 'SC-04' ? normalizeRecreateRoleTokens(prompt) : prompt)
      }
      return { caseId: item.id, text: lines.join('\n'), roles, cardParams:params, cardTitle:title, cardPrompt:lines[4]??'' }
    }

    function readComposer(ctx, sessionId) {
      if (!sessionId) return null
      try {
        const binding = ctx?.get('sessions')?.binding(sessionId)
        const input = ctx?.get('conversation')?.input
        if (!binding || !input) return null
        const view = input.for(binding.ctx)
        const state = view.state.getSnapshot()
        return { binding, input, view, state }
      } catch {
        return null
      }
    }

    function draftRecipeReferences(draft) {
      const lines = (draft ?? '').split(/\r?\n/)
      return lines.flatMap((line, index) => {
        const text = line.trim()
        const readable = RECREATE_READABLE_MARKER.exec(text)
        // The original draft put the heading directly under its identical legacy marker.
        if (readable && RECREATE_LEGACY_MARKER.exec(lines[index - 1]?.trim() ?? '')?.[1] === readable[1]) return []
        if (readable) {
          const expected = RECREATE_DEFINITIONS.get(readable[1])
          const hasSummary = /^(?:输入素材与顺序：|Input order and roles: )\S/u.test(lines[index + 1]?.trim() ?? '')
            && /^(?:生成参数：|Parameters: )\S/u.test(lines[index + 2]?.trim() ?? '')
          const hasPrompt = lines[index + 3]?.trim() === '' && lines.slice(index + 4).some(value => value.trim())
          const noPrompt = lines.slice(index + 3).every(value => !value.trim())
          const complete = hasSummary && (expected?.promptField === null ? noPrompt : hasPrompt)
          return [{ caseId: readable[1], complete }]
        }
        const legacy = RECREATE_LEGACY_MARKER.exec(text)
        return legacy ? [{ caseId: legacy[1], complete: RECREATE_DEFINITIONS.get(legacy[1])?.legacy === true }] : []
      })
    }

    function draftHasRecipe(draft, caseId) {
      const references = draftRecipeReferences(draft)
      return references.length === 1 && references[0].complete && references[0].caseId === caseId
    }

    function ExampleDetailHeader({ title, titleId, description, modelNotice, approvalNotice, approvalNoticeId, action, feedback, filled = false }) {
      return h('header', { className: 'pv-example-detail-header' },
        h('div', { className: 'pv-example-title-row' },
          h('h3', { id: titleId }, title),
          filled ? null : action),
        description ? h('p', { className: 'pv-subtle' }, description) : null,
        modelNotice ? h('p', { className: 'pv-subtle pv-example-model-notice' }, modelNotice) : null,
        approvalNotice ? h('p', { className: 'pv-subtle', id: approvalNoticeId }, approvalNotice) : null,
        filled && action ? h('div', { className: 'pv-example-filled-action' }, action) : null,
        feedback)
    }

    const selectComposerDraft = state => state.draft

    function matchesInsertedDraft(text, draft) {
      return Boolean(draft && text === draft.text)
    }

    // All PixVerse entry points replace the native text document in one
    // operation. The host keeps the separate attachment list and send lock.
    const exampleDefaults=new Map()
    function promptSwitch(previous, card) {
      if(!previous || !['01','02'].includes(previous.code) || !['01','02'].includes(card.code)
         || previous.code===card.code || previous.scope!==card.scope)return false
      const {quality,duration,audio,model,negative,count}=previous
      Object.assign(card,{quality,duration,audio,model,negative,count,prompt:previous.prompt})
      if(previous.options.variants)card.options.variants=previous.options.variants
      return previous.refs.every(ref=>ref==='-')&&!previous.options.pictures
    }
    function useComposerDraftInsertion(composer, draft, onInserted) {
      const { ctx, sessionId, inputActions } = composer ?? {}
      const [notice, setNotice] = useState(null)
      // A second press within the same draft confirms replacing a non-empty composer.
      const pendingReplace = useRef(null)
      const insert = () => {
        if (!draft?.text?.trim()) return
        const current = readComposer(ctx, sessionId)
        if (!current || !inputActions || typeof current.input.requestDraftInitialization !== 'function') {
          return setNotice('recreateComposerUnavailable')
        }
        if (current.state.phase !== 'plain') return setNotice('recreateDraftLocked')
        try {
          const foreground = ctx.get('uiSession')?.adapter?.current?.getSnapshot()?.key
          if (foreground && foreground !== sessionId) return setNotice('recreateSessionChanged')
          let text=draft.text
          const scope=catalogSnapshot.cardScope
          const before=parseCard(current.state)
          let seamless=false,rememberExample
          const target=draft.caseId || (draft.custom && 'PV-'+draft.custom)
          if(cardSeat && scope && target && !current.state.attachmentIds.length) {
            const card=(!draft.history&&draft.custom?newCreationCard:initialCard)(target,draft.cardPrompt??(draft.history?draft.text:''),scope,draft.cardParams??{},!!draft.history)
            if(draft.custom&&!draft.history){
              if(before&&desks.get(sessionId)?.kind==='new')promptSwitch(before,card)
              if(!before && !current.state.occurrences?.length && !draftRecipeReferences(current.state.draft).length && ['01','02'].includes(card.code)){
                card.prompt=current.state.draft
                seamless=true
              }
            }
            if(draft.history && before?.scope===scope && !before.prompt.trim() && before.id.startsWith('SC-')
              && exampleDefaults.get(sessionId)===cardText({...before,prompt:''}))seamless=true
            card.title=draft.history ? cardNames[card.code]+' #'+draft.history : draft.cardTitle
            text=cardText(card)
            if(draft.caseId && before?.id!==target)rememberExample=cardText({...card,prompt:''})
            const origin=draft.history?'history:'+draft.history:'start:'+target
            const previous=desks.get(sessionId)
            const same=before&&before.scope===scope&&previous?.origin===origin&&before.id===target
            const ready=()=>{setNotice(null);onInserted?.()}
            if(same){activeCards.get(sessionId)?.();return ready()}
            // A cleared pristine example may be replaced by a history prompt.
            const cleared=draft.history&&seamless&&previous?.kind==='new'&&!previous?.saved
            if(before&&(!cleared||before.scope!==scope)){
              if(rememberExample) {
                const onReady=()=>{exampleDefaults.set(sessionId,rememberExample);ready()}
                if(!beginDesk(ctx,sessionId,{id:uid(),origin,kind:'new',text},onReady))return setNotice('recreateDraftLocked')
                return
              }
              if(!beginDesk(ctx,sessionId,{id:uid(),origin,kind:'new',text},ready))return setNotice('recreateDraftLocked')
              return
            }
            const next={id:uid(),origin,kind:'new',text,adopt:seamless}
            if(cleared){
              if(!replaceDesk(ctx,sessionId,next,current.state,desks.get(sessionId)?.backup||''))return setNotice('recreateDraftLocked')
              ready()
            }else if(!beginDesk(ctx,sessionId,next,ready))return setNotice('recreateDraftLocked')
            if(rememberExample)exampleDefaults.set(sessionId,rememberExample)
            return
          }
          const existing = current.state.draft ?? ''
          // An empty prompt alone says nothing about changes to the recipe.
          if(before)return setNotice('recreateDraftLocked')
          const pending = pendingReplace.current
          if (existing.trim() && existing !== text && !(pending && pending.sessionId === sessionId && pending.rev === current.state.draftRev && pending.text === text && pending.existing === existing)) {
            // Re-ask whenever the composer changed after the first press, so newly typed text is never replaced silently.
            pendingReplace.current = { text, existing, sessionId, rev:current.state.draftRev }
            return setNotice('recreateReplaceConfirm')
          }
          pendingReplace.current = null
          if (current.state.draft!==text) {
            const result = current.input.requestDraftInitialization(current.binding, {
              prompt: text, whenDraftExists: 'replace',
            })
            if (result !== 'applied') return setNotice('recreateWriteRejected')
            if(rememberExample){
              if(exampleDefaults.size>=32)exampleDefaults.delete(exampleDefaults.keys().next().value)
              exampleDefaults.set(sessionId,rememberExample)
            }
            try { inputActions.persistDraft?.() } catch { /* Native edit already accepted. */ }
          }
        } catch {
          return setNotice('recreateWriteRejected')
        }
        setNotice(null)
        try { if(activeCards.has(sessionId))activeCards.get(sessionId)();else current.view.focus() } catch { /* A hidden composer cannot take focus. */ }
        onInserted?.()
      }
      return { insert, notice }
    }

    function ExampleRecreateHeader({ t, draft, header, composer, controlsOnly = false }) {
      const value = composer.useInput(selectComposerDraft) ?? ''
      const filled = draftHasRecipe(value, draft.caseId)
      const { notice, insert } = useComposerDraftInsertion(composer, draft)

      const compact=filled && controlsOnly
      const action = h(Button, {
        'aria-label':compact?t('recreateFilled'):undefined,
        variant: filled ? 'secondary' : 'primary',
        className: 'pv-recreate-button',
        onClick: filled ? () => activeCards.has(composer.sessionId) ? activeCards.get(composer.sessionId)() : readComposer(composer.ctx, composer.sessionId)?.view.focus() : insert,
        title: filled ? t('recreateRefocus') : undefined,
        'aria-describedby': header.approvalNoticeId,
      }, compact?h(CardGlyph,{name:'check'}):null,
        h('span', { 'aria-live': 'polite' }, compact?(t('showcaseLanguage')==='zh-CN'?'已填入':'Added'):t(filled ? 'recreateFilled' : notice === 'recreateReplaceConfirm' ? 'recreateReplaceAction' : notice ? 'recreateRetry' : 'recreateAction')))

      const feedback = notice ? h(Feedback, {
            className: 'pv-recreate-feedback', tone: 'warning',
            title: t(notice === 'recreateReplaceConfirm' ? 'recreateReplaceTitle' : 'recreateNotWritten'),
          }, t(notice)) : null

      if (controlsOnly) return h(React.Fragment, null, action, feedback)
      return h(ExampleDetailHeader, { ...header, action, feedback })
    }


    function ExampleFilledMaterials({ inputs, roles, t, textOnly = false }) {
      const headingId = React.useId()
      const count = inputs.length === roles.length ? inputs.length : 0
      const text = [t('labelInput'), count ? showcaseCount(inputs, t) : ''].filter(Boolean).join(' · ')
      return h('section', { className: 'pv-example-filled-materials', 'aria-labelledby': headingId },
          h('h4', { id: headingId }, text),
          count > 0 ? h('ul', { className: 'pv-example-filled-material-list' }, roles.map((role, index) => {
            const input = inputs[index]
            const label = t(RECREATE_MATERIAL_LABELS[role])
            const mediaType = recreateMaterialType(role)
            const isImage = mediaType === 'image'
            const original = recreateOriginalUrl(input, mediaType)
            const media = input?.type === mediaType ? safeMediaUrl(input.url) : undefined
            const action = t(isImage ? 'recreateViewOriginal' : mediaType === 'video' ? 'recreateViewOriginalVideo' : 'recreateListenOriginal')
            const playerClass = 'pv-example-filled-material-player'
            const player = !media || isImage ? null : mediaType === 'video'
              ? h(MediaPlayer, { src: media, t, preload: 'none', className: playerClass, 'aria-label': label })
              : h('audio', { src: media, controls: true, preload: 'none', className: playerClass, 'aria-label': label })
            return h('li', { key: role, className: 'pv-example-filled-material-row' + (isImage ? '' : ' pv-example-filled-material-row--timed') },
              isImage ? h(original ? 'a' : 'span', {
                className: 'pv-example-filled-material-thumb', href: original,
                target: original ? '_blank' : undefined, rel: original ? 'noopener noreferrer' : undefined,
                'aria-label': original ? t('recreateOpenOriginal') + ' · ' + label : undefined,
              },
                h(ShowcaseImage, { src: showcaseThumbnail(media, 160), fallback: media, t, decorative: true, placeholderIcon: null })) : null,
              h('span', { className: 'pv-example-filled-material-label' }, label),
              original ? h('a', {
                className: 'pv-example-filled-material-link', href: original, target: '_blank', rel: 'noopener noreferrer',
                'aria-label': action + ' · ' + label,
              }, action, ' ', h('span', { 'aria-hidden': true }, '↗')) : null,
              player)
          })) : h('p', { className: 'pv-subtle pv-example-filled-material-empty' }, t(textOnly ? 'showcaseNoInputRequired' : 'showcaseNoInput')))
    }

    function HomeTemplateResult({ t, item, header, composer, draft, outputUrl, homeConfigure, canWriteDraft }) {
      const { params } = item.recreate
      const speech=item.id==='SC-13'
      const originalVideo=speech?recreateOriginalUrl(item.inputs[0],'video'):null
      const caption = speech ? [t('showcaseLanguage')==='zh-CN'?'视频口播':'Lip sync',item.id].join(' · ') : [t('modeFirstLast'), params.model.toUpperCase(), params.quality,
        showcaseDuration(params.duration, t)].filter(Boolean).join('  ·  ')
      return h('div', { className: 'pv-home-result' },
        h(ExampleDetailHeader, { ...header, description: caption }),
        h(ExampleResultPlayer, { t, item, outputUrl, playerLabel: header.title }),
        homeConfigure && !header.filled
          ? h(Button, { className: 'pv-recreate-button', variant:'primary', onClick:homeConfigure }, t('homeConnectTemplate'))
          : canWriteDraft
            ? h(ExampleRecreateHeader, { t, draft, header, composer, controlsOnly:true })
            : h(Button, { className:'pv-recreate-button', disabled:true, title:t('recreateComposerUnavailable') }, t('recreateUnavailable')),
        h('section', null, h('h4', null, t('labelInput')),
          speech ? h('a',{className:'pv-speech-original',href:originalVideo,target:'_blank',rel:'noopener noreferrer'},
            h('span',{className:'pv-card-thumb'},h(ShowcaseImage,{src:safeMediaUrl(item.inputs[0].poster)||showcaseThumbnail(originalVideo,164,true),t,decorative:true})),
            t('recreateSourceVideo'),h('span',null,t('recreateViewOriginalVideo'),' ↗')) :
          h('div', { className: 'pv-home-frames' }, draft.roles.map((role, index) => {
            const input = item.inputs[index]
            const original = recreateOriginalUrl(input)
            const label = t(RECREATE_MATERIAL_LABELS[role])
            return h(original ? 'a' : 'div', {
              key: role, href: original, target: original ? '_blank' : undefined, rel: original ? 'noopener noreferrer' : undefined,
              'aria-label': original ? t('recreateOpenOriginal') + ' · ' + label : undefined,
            }, h('span', { className: 'pv-home-frame' },
              h(ShowcaseImage, { src: showcaseThumbnail(input.url, 640), fallback: original, decorative: true, t })),
              h('span', null, label))
          }))))
    }

    function ShowcaseDetailDraftState({ item, composer, ...detail }) {
      const draft = composer.useInput(selectComposerDraft) ?? ''
      return h(ShowcaseDetail, { ...detail, item, composer, filled: draftHasRecipe(draft, item.id) })
    }

    function ShowcaseDetail({ item, t, wide, onBack, composer, filled: draftFilled = false, fromHome = false, homeConfigure }) {
      const { params = {} } = item
      const inputs = Array.isArray(item.inputs) ? item.inputs : []
      const expected = RECREATE_DEFINITIONS.get(item.id)
      const recipe = expected && !expected.legacy ? item.recreate : undefined
      const adaptedFromMax = expected?.originalModel && verifiedExampleRecipe(item)?.originalModel === expected.originalModel
      const quoteUnavailable = Boolean(expected && item.recreate?.unavailableReason === 'quote')
      const textOnly = expected?.mode === 'text'
      const titleId = React.useId()
      const recreateDescriptionId = React.useId()
      const mediaMeta = [
        item.width > 0 && item.height > 0 ? item.width + ' × ' + item.height : '',
        showcaseDuration(item.duration, t),
      ].filter(Boolean).join(' · ')
      const parameters = [
        [t('paramModel'), adaptedFromMax ? 'V6 Max' : params.model],
        [t('showcaseParamQuality'), recreateQuality(item, t) ?? params.quality],
        [t('showcaseParamDuration'), showcaseDuration(params.duration, t)],
        [t('taskDetailAspect'), recipe?.params?.aspectRatio],
        [t('recreateVoice'), recipe?.voice],
        [t('recreateMusicStyle'), recipe?.style],
      ].filter(([, value]) => value)
      const outputUrl = safeMediaUrl(item.outputUrl)
      const title = showcaseTitle(item, t)
      const description = [showcaseCapability(item, t), item.id].filter(Boolean).join(' · ')
      const expectedRoles = expected?.roles
      const completeInputs = expected && inputs.length === expectedRoles.length
        && inputs.every((input, index) => expected.legacy
          ? input?.type === 'image' && /^https?:/.test(safeMediaUrl(input.url) ?? '')
          : Boolean(recreateOriginalUrl(input, recreateMaterialType(expectedRoles[index]), true)))
      const draft = completeInputs && !quoteUnavailable ? makeRecreateDraft(item, title, t) : null
      const filled = draftFilled && Boolean(draft)
      const canWriteDraft = composer?.sessionId && typeof composer?.useInput === 'function'
        && typeof composer.inputActions?.captureInsertion === 'function'
        && typeof composer.inputActions?.insertText === 'function'
      const header = {
        title, titleId, description, filled,
        modelNotice: adaptedFromMax ? t('recreateV6FromMax') : undefined,
        ...(draft && canWriteDraft && expected.approvalNotice ? {
          approvalNotice: t(expected.approvalNotice), approvalNoticeId: recreateDescriptionId,
        } : {}),
      }
      const unavailable = !expected ? null
        : quoteUnavailable ? 'recreateQuoteUnavailable'
          : !recipe && expected.missingRecipeReason ? expected.missingRecipeReason
            : !completeInputs ? 'recreateMissingSources'
              : !draft ? 'recreateInvalidRecipe'
                : !canWriteDraft ? 'recreateComposerUnavailable' : null

      const retainPreview=fromHome || (item.id==='SC-13' && filled && cardSeat)
      return h('article', { className: 'pv-example-detail' + (filled ? ' pv-example-detail--filled' : ''), 'aria-labelledby': titleId },
        h('div', { className: 'pv-example-back-row' }, h(Button, {
          variant: 'ghost', className: 'pv-example-back',
          icon: 'chevronRight', onClick: onBack,
        }, t(fromHome ? 'homeBack' : 'showcaseBack'))),
        retainPreview && draft
          ? h(HomeTemplateResult, { t, item, header, composer, draft, outputUrl, homeConfigure, canWriteDraft })
          : draft && canWriteDraft ? h(ExampleRecreateHeader, { t, draft, header, composer })
          : h(ExampleDetailHeader, {
              ...header,
              action: filled || unavailable ? h(Button, {
                variant: 'secondary', className: 'pv-recreate-button', disabled: true,
                'aria-describedby': unavailable ? recreateDescriptionId : undefined,
              }, t(filled ? 'recreateFilled' : 'recreateUnavailable')) : null,
              feedback: unavailable ? h('p', { className: 'pv-recreate-unavailable-reason pv-subtle', id: recreateDescriptionId }, t(unavailable)) : null,
            }),
        retainPreview && draft ? null : filled ? h(ExampleFilledMaterials, { inputs, roles: draft?.roles ?? [], textOnly, t })
          : h(React.Fragment, null,
            h('div', { className: 'pv-example-stages' },
              h('section', { className: 'pv-example-stage-section pv-example-output' },
                h('div', { className: 'pv-example-section-title' },
                  h('h4', null, t('showcaseOutput')),
                  outputUrl ? h(Button, {
                    as: 'a', variant: 'ghost', className: 'pv-example-action-small', icon: 'external',
                    href: outputUrl, target: '_blank', rel: 'noopener noreferrer',
                    'aria-label': t('showcaseOpenVideo'), title: t('showcaseOpenVideo'),
                  }) : null),
                h(ExampleResultPlayer, { item, outputUrl, t }),
                outputUrl && mediaMeta ? h('p', { className: 'pv-example-output-meta pv-subtle' }, mediaMeta) : null),
              h(ShowcaseInput, { inputs, t, wide, textOnly, originalRoles: inputs.length === expectedRoles?.length ? expectedRoles : undefined })),
            parameters.length ? h(ParameterCard, {
              className: 'pv-example-parameters', title: t('labelParams'), fields: parameters,
            }) : null,
            item.prompt ? h(ShowcasePromptSection, {
              prompt: item.prompt, t,
              displayPrompt: item.id === 'SC-04'
                ? normalizeRecreateRoleTokens(item.prompt, role => t(RECREATE_MATERIAL_LABELS[role]))
                : undefined,
            }) : null))
    }

    function ShowcaseCard({ item, onOpen, t }) {
      const title = showcaseTitle(item, t)
      const category = showcaseCategory(item)
      const capability = showcaseCapability(item, t)
      const categoryName = category ? t(CATEGORY_FILTER_LABELS[category]) : ''
      const subtitle = [capability, categoryName].filter((label, index, labels) => label && labels.indexOf(label) === index).join(' · ')
      const playable = Boolean(safeMediaUrl(item.outputUrl))
      return h(Card, { as: 'article', className: 'pv-example-card' },
        h(Button, {
          className: 'pv-example-summary',
          variant: 'ghost',
          'data-example-id': item.id,
          'aria-label': title,
          onClick: () => onOpen(item.id),
        },
          h('span', { className: 'pv-example-row-thumb' },
            h(ShowcaseImage, { ...showcasePoster(item, 200), t, decorative: true, placeholderIcon: playable ? null : 'video' }),
            playable ? h('span', { className: 'pv-example-play-mark', 'aria-hidden': true },
              h(Icon, { name: 'play', size: 12 })) : null),
          h('span', { className: 'pv-example-heading' },
            h('strong', { title }, title),
            subtitle ? h('span', { className: 'pv-muted' }, subtitle) : null),
          h(Icon, { name: 'chevronRight', size: 12 })))
    }

    function ShowcaseFeedback({ showcase, t }) {
      if (showcase.status === 'loading') {
        return h(Feedback, { title: t('showcaseLoading') })
      }
      if (showcase.status === 'error') {
        return h(Feedback, {
          tone: 'danger',
          title: t('showcaseUnavailable'),
          actions: h(Button, { onClick: () => void showcase.load() }, t('refresh')),
        })
      }
      if (showcase.cases.length === 0) {
        return h(Feedback, { title: t('showcaseNoCases') })
      }
      return null
    }

    function ShowcaseList({ showcase, t, composer }) {
      const [category, setCategory] = useState('all')
      const [activeId, setActiveId] = useState(null)
      const [wide, setWide] = useState(false)
      const pane = useRef(null)
      const restore = useRef(null)
      const categoryScroll = useRef(null)
      const cases = showcase.cases
      const active = activeId === null ? null : cases.find(item => item.id === activeId)
      const presentCategories = new Set(cases.map(showcaseCategory).filter(Boolean))
      const selection = presentCategories.has(category) ? category : 'all'
      const visible = selection === 'all' ? cases : cases.filter(item => showcaseCategory(item) === selection)

      React.useLayoutEffect(() => {
        const node = pane.current
        const measure = () => setWide(node.getBoundingClientRect().width >= 608)
        measure()
        if (typeof ResizeObserver !== 'function') return undefined
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
      }, [])

      React.useLayoutEffect(() => {
        const node = pane.current
        const scroll = node.closest('.pv-panel__scroll')
        if (active) {
          if (scroll) scroll.scrollTop = 0
          node.querySelector('.pv-example-back')?.focus({ preventScroll: true })
        } else if (restore.current) {
          const { id, position } = restore.current
          restore.current = null
          if (scroll) scroll.scrollTop = position
          const button = Array.from(node.querySelectorAll('[data-example-id]')).find(item => item.dataset.exampleId === id)
          button?.focus({ preventScroll: true })
        }
      }, [active])

      const open = id => {
        restore.current = { id, position: pane.current.closest('.pv-panel__scroll')?.scrollTop ?? 0 }
        setActiveId(id)
      }

      const Detail = active && composer?.sessionId && typeof composer.useInput === 'function'
        && RECREATE_DEFINITIONS.has(active.id) ? ShowcaseDetailDraftState : ShowcaseDetail
      return h('div', { ref: pane, className: 'pv-showcase' },
        active ? h(Detail, { key: active.id, item: active, t, wide, composer, onBack: () => setActiveId(null) })
          : h(React.Fragment, null,
            cases.length > 0 ? h('div', { className: 'pv-showcase-category-dock' }, h(CategoryBar, {
              t, value: selection, onChange: setCategory, label: t('showcaseCategories'),
              className: 'pv-showcase-categories', present: presentCategories, scrollPosition: categoryScroll,
            })) : null,
            h(ShowcaseFeedback, { showcase, t }),
            visible.length ? h('div', { className: 'pv-example-gallery-grid' },
              visible.map(item => h(ShowcaseCard, { key: item.id, item, t, onOpen: open }))) : null))
    }

    function DockShowcaseCard({ item, t }) {
      const [playing, setPlaying] = useState(false)
      const [promptOpen, setPromptOpen] = useState(false)
      const title = showcaseTitle(item, t)
      const poster = showcasePoster(item, 640)
      return h(Card, { as: 'article', className: 'pv-example-dock-card' },
        h('div', { className: 'pv-example-dock-media' },
          playing
            ? h(MediaPlayer, { src: item.outputUrl, poster: poster.src, t, autoPlay: true })
            : item.outputUrl
              ? h('button', {
                className: 'pv-example-dock-play',
                type: 'button',
                onClick: () => setPlaying(true),
                'aria-label': `${t('showcasePlay')} · ${title}`,
              },
                h(ShowcaseImage, { ...poster, t, decorative: true }),
                h('span', { className: 'pv-example-play-mark', 'aria-hidden': true },
                  h(Icon, { name: 'play', size: 14 })))
              : h(ShowcaseImage, { src: poster.src, fallback: poster.fallback, t, decorative: true })),
        h('div', { className: 'pv-example-dock-caption' },
          h('strong', { title }, title),
          item.prompt ? h(Button, {
            className: 'pv-example-dock-prompt',
            variant: 'ghost',
            'aria-haspopup': 'dialog',
            'aria-label': `${t('showcasePrompt')} · ${title}`,
            onClick: () => setPromptOpen(true),
          }, t('showcasePrompt')) : null),
        promptOpen ? h(ShowcaseDialog, {
          variant: 'prompt', title: t('showcasePrompt'), onClose: () => setPromptOpen(false), t,
        }, h('div', { className: 'pv-example-prompt-scroll' },
          h(PromptText, { text: item.prompt, t, defaultExpanded: true }))) : null)
    }

    function ShowcaseGrid({ showcase, t }) {
      if (showcase.status !== 'ok' || showcase.cases.length === 0) {
        return h(ShowcaseFeedback, { showcase, t })
      }
      return h('div', { className: 'pv-example-dock-grid' },
        showcase.cases.map(item => h(DockShowcaseCard, { key: item.id, item, t })))
    }

    function keySummary(value) {
      return {
        configured: value.configured === true,
        source: value.source,
        hasStoredFile: typeof value.hasStoredFile === 'boolean' ? value.hasStoredFile : value.source === 'file',
        // The bridge supplies a mask. Do not render an unexpected raw value.
        hint: /^(?:\*{4}|[^\s]{4}…[^\s]{4}|[•* ]{4,24})$/.test(value.hint ?? '') ? value.hint : '',
        region: value.region === 'cn' || value.region === 'global' ? value.region : null,
      }
    }

    function settingsNotice(operation, result, effective, requestedRegion) {
      if (!effective || result?.ok !== true) {
        return ['warning', effective ? 'keyChangeUnconfirmed' : 'keyReadbackFailed']
      }
      if (operation === 'clear') {
        if (effective.hasStoredFile) return ['danger', 'keyClearFailed']
        return effective.configured ? ['success', 'keyClearedFallback'] : ['success', 'keyCleared']
      }
      if (operation === 'region') {
        return effective.region === requestedRegion
          ? ['success', 'regionSwitched']
          : ['warning', 'regionEffectiveDiffers']
      }
      if (effective.source !== 'file') return ['info', 'keySavedFallback']
      const probes = Array.isArray(result.probes) ? result.probes : []
      if (result.detected === 'cn' || result.detected === 'global') return ['success', 'keySavedVerified']
      if (probes.length === 2 && probes.every(isAuthRejection)) return ['danger', 'keySavedRejected']
      return ['warning', 'keySavedUnverified']
    }

    function useKey(onChange, catalogRegion, onVerified) {
      const [state, setState] = useState({ phase: 'loading', effective: null })
      const [busy, setBusy] = useState(null)
      const [notice, setNotice] = useState(null)
      const pending = useRef(false)
      const readCount = useRef(0)

      const load = useCallback(async () => {
        const id = ++readCount.current
        try {
          const response = await fetch(`${BRIDGE}/pixverse/key`, { cache: 'no-store' })
          if (!response.ok) throw new Error('Key status unavailable')
          const value = await response.json()
          if (typeof value?.configured !== 'boolean') throw new Error('Key status unavailable')
          const effective = keySummary(value)
          if (id === readCount.current) setState({ phase: 'ready', effective })
          return effective
        } catch {
          if (id === readCount.current) setState(current => ({ ...current, phase: 'offline' }))
          return null
        }
      }, [])

      useEffect(() => {
        if (!pending.current) void load()
        return () => { readCount.current++ }
      }, [load, catalogRegion])

      const mutate = async (operation, value) => {
        if (pending.current) return false
        pending.current = true
        setBusy(operation)
        setNotice(null)
        try {
          const endpoint = operation === 'region' ? 'region' : 'key'
          const request = operation === 'clear'
            ? { method: 'DELETE' }
            : {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(operation === 'save' ? { apiKey: value } : { region: value }),
              }
          let result = null
          try {
            const response = await withRuntimeProgress(`${BRIDGE}/pixverse/${endpoint}`, request)
            if (response.ok) result = await response.json()
          } catch {
            // A request can succeed on the host before its response is interrupted.
          }
          let effective = await load()
          if (effective) {
            try {
              const latest = await onChange?.()
              if (typeof latest?.key?.configured === 'boolean') {
                effective = keySummary({ ...latest.key, region: latest.region })
                setState({ phase: 'ready', effective })
                if (operation === 'save' && settingsNotice(operation, result, effective, value)[1] === 'keySavedVerified'
                    && latest.region === result.detected && latest.account && !latest.accountError) onVerified?.()
              }
            } catch {
              // The verified source and region are still available in settings.
            }
          }
          setNotice(settingsNotice(operation, result, effective, value))
          return operation === 'save' && result?.ok === true
        } finally {
          pending.current = false
          setBusy(null)
        }
      }

      return { ...state, busy, load, mutate, notice, setNotice }
    }

    function regionName(region, t) {
      if (region === 'cn') return t('regionCn')
      if (region === 'global') return t('regionGlobal')
      return '—'
    }

    const KEY_SOURCE_LABELS = {
      config: 'keySourceConfig',
      env: 'keySourceEnv',
      file: 'keySourceFile',
      envFile: 'keySourceEnvFile',
      none: 'keyMissing',
    }

    function SettingsView({ t, onChange, catalogRegion, onVerified, origin, onCancel }) {
      const key = useKey(onChange, catalogRegion, onVerified)
      const [draft, setDraft] = useState('')
      const id = React.useId()
      const effective = key.effective
      const source = effective?.source
      const override = source === 'config' || source === 'env'
      const resolved = key.phase === 'ready'
      const disabled = !resolved || key.busy !== null
      const badFormat = key.notice?.[1] === 'keyBadFormat'
      const sourceText = KEY_SOURCE_LABELS[source] ? t(KEY_SOURCE_LABELS[source]) : '—'
      const badge = {
        loading: ['neutral', 'keyReading'],
        offline: ['warning', 'keyUnavailable'],
        ready: effective?.configured ? ['success', 'keyConfigured'] : ['neutral', 'keyMissing'],
      }[key.phase]
      const region = effective?.region
      const site = region === 'cn' ? 'platform.pai.video' : region === 'global' ? 'platform.pixverse.ai' : null
      const label = t('showcaseLanguage') === 'zh-CN' && site
        ? (region === 'cn' ? '中国 China' : '国际 Global') : regionName(region, t)
      const busyLabel = { clear: 'keyClearing', region: 'keySwitchingRegion', save: 'keyCheckingRegion' }[key.busy]
      const feedback = key.notice && !badFormat ? key.notice
        : key.phase === 'offline' ? ['warning', 'keyReadbackFailed']
          : busyLabel ? ['info', busyLabel]
            : null
      const save = async event => {
        event.preventDefault()
        if (disabled) return
        const value = draft.trim()
        if (!/^[\x21-\x7e]{8,400}$/.test(value)) {
          key.setNotice(['danger', 'keyBadFormat'])
          return
        }
        if (await key.mutate('save', value)) setDraft('')
      }

      const homeField = useRef(null)
      useEffect(() => {
        if (origin && !disabled) homeField.current?.focus()
      }, [origin, disabled])
      if (origin) {
        const zh = t('showcaseLanguage') === 'zh-CN'
        const continuation = {
          Text: zh ? '保存后在对话中描述画面。' : 'Continue with a description after saving.',
          Image: zh ? '保存后在对话中添加首帧图片。' : 'Add your first frame in the chat after saving.',
          Edit: zh ? '保存后在对话中添加要编辑的视频。' : 'Add your video in the chat after saving.',
          Template: zh ? '保存后将花店昼夜变化模板填入对话。' : 'Add the flower shop template to your draft after saving.',
        }[origin.mode]
        return h('form', { className: 'pv-card pv-home-config', onSubmit: save },
          h('h2', null, t('keyHeading')),
          h('label', { className: 'pv-field' }, t('keyEnter'),
            h('div', { className: 'pv-settings-input' }, h('input', { type:'password', ref:homeField, value:draft,
              autoComplete:'off', placeholder:zh ? '输入 API Key' : 'Enter API Key', disabled,
              onChange: event => { setDraft(event.target.value); key.setNotice(null) } }))),
          h('div', null, h('p', {className:'pv-subtle'}, zh ? '保存后自动识别所属站点。' : 'The site is detected after saving.'),
            continuation ? h('p', {style:{marginTop:6}}, continuation) : null),
          feedback ? h(Feedback, {tone:feedback[0]}, t(feedback[1])) : null,
          h('div', {className:'pv-actions'},
            h(Button, {variant:'primary',type:'submit',size:'md',disabled:disabled || !draft.trim()}, t(key.busy === 'save' ? 'keySaving' : 'saveKey')),
            h(Button, {variant:'ghost',disabled:Boolean(key.busy),onClick:onCancel}, t('recreateCancel'))))
      }
      return h('div', { className: 'pv-settings' },
        h(Card, { className: 'pv-settings-card', 'aria-labelledby': `${id}-heading` },
          h('div', { className: 'pv-settings-heading' },
            h('h2', { id: `${id}-heading` }, h(Icon, { name: 'key', size: 20 }), t('keyHeading')),
            h(Badge, { tone: badge[0], icon: effective?.configured && resolved ? 'check' : undefined }, t(badge[1]))),
          feedback ? h(Feedback, {
            tone: feedback[0],
            actions: key.phase === 'offline' ? h(Button, {
              disabled: key.busy !== null, type: 'button',
              onClick: () => {
                key.setNotice(null)
                void key.load()
              },
            }, t('keyReadAgain')) : undefined,
          }, t(feedback[1])) : null,
          h('form', { className: 'pv-settings-form', onSubmit: save, 'aria-busy': key.busy !== null },
            h('div', { className: 'pv-settings-summary pv-settings-source' },
              h('span', { className: 'pv-settings-label' }, t('keySource')),
              h('div', { className: 'pv-settings-source-value' },
                h('span', null, sourceText),
                effective?.configured
                  ? h('span', { className: 'pv-settings-mask', 'aria-label': t('keyMasked') },
                      effective.hint || '•••• •••• ••••')
                  : null)),
            h('div', { className: 'pv-settings-summary pv-settings-region' },
              h('span', { className: 'pv-settings-label' }, t('regionLabel')),
              h('span', { className: 'pv-settings-region-value' }, label,
                site ? h('a', { href: 'https://' + site + '/', target: '_blank', rel: 'noopener noreferrer' }, site) : null)),
            h(Field, { className: 'pv-settings-field', label: t(effective?.configured ? 'keyUpdate' : 'keyEnter'), htmlFor: id },
              h('div', { className: 'pv-settings-input' + (badFormat ? ' pv-settings-input--invalid' : '') },
                h(Icon, { name: 'key', size: 14 }),
                h('input', {
                  id, type: 'password', value: draft, autoComplete: 'off', spellCheck: false, autoCapitalize: 'none',
                  placeholder: t('keyPlaceholder'), disabled,
                  'aria-describedby': `${id}-help`,
                  'aria-invalid': badFormat,
                  onChange: event => {
                    setDraft(event.target.value)
                    key.setNotice(null)
                  },
                })),
              h('p', {
                className: 'pv-settings-help' + (badFormat ? ' pv-settings-help--invalid' : ''),
                id: `${id}-help`, role: badFormat ? 'alert' : undefined,
              }, badFormat ? t('keyBadFormat') : t('keySaveHelp'), override ? ` ${t('keyOverrideHelp')}` : null)),
            h('div', { className: 'pv-settings-divider', 'aria-hidden': true }),
            h('div', { className: 'pv-actions pv-settings-actions' },
              h(Button, {
                variant: 'danger', size: 'md', type: 'button',
                disabled: disabled || !effective?.hasStoredFile,
                onClick: () => { void key.mutate('clear') },
              }, t(key.busy === 'clear' ? 'keyClearing' : 'keyClearLocal')),
              h(Button, { variant: 'primary', size: 'md', type: 'submit', disabled: disabled || draft.trim() === '' },
                t(key.busy === 'save' ? 'keySaving' : 'saveKey'))))))
    }

    let panelView = 'home'
    const panelViewListeners = new Set()

    function setPanelView(view) {
      panelView = view
      for (const listener of panelViewListeners) listener(view)
    }

    function usePanelView() {
      const [view, setView] = useState(() => panelView)
      useEffect(() => {
        panelViewListeners.add(setView)
        setView(panelView)
        return () => panelViewListeners.delete(setView)
      }, [])
      return view
    }

    function openPanelView(ctx, source, view) {
      try {
        const result = openSidebarPanel(ctx, source)
        if (!result.ok) return false
        setPanelView(view)
        return true
      } catch (error) {
        report(source + ': sidebar unavailable (' + (error instanceof Error ? error.name : 'unknown') + ')')
        return false
      }
    }

    const fallbackDockId = 'pixverse-expanded-dock'
    const unscopedDock = Symbol('pixverse-dock')
    const dockListeners = new Set()
    let expandedDock

    function setDockExpanded(sessionId, expanded) {
      const owner = sessionId ?? unscopedDock
      const next = expanded ? owner : expandedDock === owner ? undefined : expandedDock
      if (next === expandedDock) return
      expandedDock = next
      for (const listener of dockListeners) listener()
    }

    function useDockExpanded(sessionId) {
      const owner = sessionId ?? unscopedDock
      const subscribe = useCallback(listener => {
        dockListeners.add(listener)
        return () => dockListeners.delete(listener)
      }, [])
      const snapshot = useCallback(() => expandedDock === owner, [owner])
      return React.useSyncExternalStore(subscribe, snapshot, snapshot)
    }

    function SharedKeyStatus({ t, ctx, onUnavailable, onOpened, expanded, controlsId }) {
      const catalog = useCatalog()
      const configured = catalog.status === 'ok' ? catalog.key?.configured : undefined
      const missing = configured === false
      const state = missing ? 'missing' : configured === true ? 'configured' : 'unreadable'
      const view = missing ? 'settings' : 'tasks'
      const labels = {
        missing: ['sharedKeyMissing', 'sharedKeyMissingShort'],
        configured: ['sharedKeyConfigured', 'sharedKeyConfiguredShort'],
        unreadable: ['sharedKeyUnreadable', 'sharedKeyUnreadableShort'],
      }
      const [labelKey, shortKey] = labels[state]
      const label = t(labelKey)
      const accessibleName = 'PixVerse · ' + label + ' · ' + t(missing ? 'sharedKeyOpenSettings' : 'openSidebar')
      const fallback = typeof expanded === 'boolean' && !sidebarAvailable(ctx)
      const open = () => {
        if (openPanelView(ctx, 'shared-key-status', view)) onOpened?.()
        else onUnavailable?.(view)
      }
      return h('div', { className: 'pv-root pv-shared-status', 'data-key-state': state },
        h(Button, {
          className: 'pv-shared-status__button',
          onClick: open, title: accessibleName, 'aria-label': accessibleName,
          'aria-expanded': fallback ? expanded : undefined,
          'aria-controls': fallback && expanded ? controlsId : undefined,
        },
          h('span', { className: 'pv-shared-status__logo', 'aria-hidden': true }),
          h('span', { className: 'pv-shared-status__label pv-shared-status__label--full', 'aria-hidden': true }, label),
          h('span', { className: 'pv-shared-status__label pv-shared-status__label--compact', 'aria-hidden': true }, t(shortKey)),
          h('span', { className: 'pv-shared-status__tail', 'aria-hidden': true }),
          h('span', { className: 'pv-shared-status__state-icon', 'aria-hidden': true })))
    }

    function StatusEntry({ t, ctx, sessionId }) {
      const expanded = useDockExpanded(sessionId)
      return h(SharedKeyStatus, {
        t, ctx, expanded, controlsId: expanded ? fallbackDockId : undefined,
        onOpened: () => setDockExpanded(sessionId, false),
        onUnavailable: () => setDockExpanded(sessionId, !expanded),
      })
    }

    function ExpandedDockEntry({ t, ctx, composer }) {
      const { sessionId } = composer
      const expanded = useDockExpanded(sessionId)
      return expanded ? h(PixVerseDock, {
        t, ctx, composer, onClose: () => setDockExpanded(sessionId, false),
      }) : null
    }

    function PixVerseDock({ t, ctx, composer, onClose }) {
      const catalog = useCatalog()
      const [category, setCategory] = useState('all')
      const [notice, showNotice] = useNotice()
      const latest = catalog.tasks.at(-1)
      const warning = catalogWarning(catalog, t)
      const contentId = React.useId()
      const openSidebar = () => {
        if (openPanelView(ctx, 'dock-expanded', category === 'showcase' ? 'showcase' : 'tasks')) onClose()
        else showNotice(t('sidebarUnavailable'))
      }
      const credits = catalog.account?.credits
      return h(Card, { as: 'div', className: 'pv-root pv-dock', id: fallbackDockId },
        h('button', {
          type: 'button', className: 'pv-dock__summary pv-disclosure', onClick: onClose,
          'aria-expanded': true, 'aria-controls': contentId,
        },
          h('span', { className: 'pv-dock__title' }, h(Logo, { size: 20 }), h('strong', null, t('title'))),
          warning ? h(Badge, { tone: warning.tone, icon: warning.icon }, warning.text)
            : latest ? h(TaskStatus, { status: latest.status, t })
              : h(Badge, { tone: catalog.status === 'loading' ? 'info' : 'neutral' },
                  t(catalog.status === 'loading' ? 'tasksLoading' : 'emptyTitle')),
          latest ? h('span', { className: 'pv-dock__latest pv-muted' },
            taskTitle(latest, t), h('span', { className: 'pv-dock__id' }, ' #' + latest.videoId)) : null,
          typeof credits === 'number' ? h('span', { className: 'pv-dock__credits pv-muted' }, credits.toLocaleString() + ' ' + t('credits')) : null,
          h('span', { className: 'pv-dock__open' }, h(Icon, { name: 'chevronDown', size: 14 }), t('collapse'))),
        h(DockExpanded, { id: contentId, catalog, category, setCategory, notice, t, composer, openSidebar }))
    }

    function DockExpanded({ id, catalog, category, setCategory, notice, t, composer, openSidebar }) {
      const all = useRefreshAll(catalog, t, true)
      const scroll = useRef(null)
      const categoryScroll = useRef(null)
      const { activeTask, openTask, closeTask } = useTaskHistorySelection({ catalog, scroll })
      const Detail = typeof composer?.useInput === 'function' ? TaskDetailWithDraftValue : TaskDetail
      return h('div', { className: 'pv-dock__expanded', id },
        activeTask ? null : h(React.Fragment, null,
          h('div', { className: 'pv-task-toolbar' },
            h(Switcher, { options: [...taskFilters(t), ['showcase', t('viewShowcase')]],
              value: category, onChange: setCategory, label: t('dockCategories'), className: 'pv-dock__categories',
              scrollPosition: categoryScroll }),
            h('div', { className: 'pv-actions pv-dock__actions' },
              category !== 'showcase' ? all.button : null,
              h(Button, { variant: 'ghost', icon: 'panel', onClick: openSidebar }, t('openSidebar')))),
          notice || all.notice ? h(Feedback, {
            className: 'pv-task-feedback', tone: notice ? 'warning' : all.notice.tone,
          }, notice || all.notice.text) : null),
        h('div', { className: 'pv-dock__scroll', ref: scroll, 'data-task-history-scroll': '' },
          activeTask ? h(Detail, {
            key: catalog.region + ':' + taskIdentity(activeTask), task: activeTask, catalog, composer, t, onBack: closeTask,
          }) : category === 'showcase' ? h(DockExamples, { t })
            : h(TaskHistoryGrid, { catalog, filter: category, t, onOpen: openTask })))
    }

    function DockExamples({ t }) {
      return h(ShowcaseGrid, { showcase: useShowcase(), t })
    }

    function PanelExamples({ t, composer }) {
      return h(ShowcaseList, { showcase: useShowcase(), t, composer })
    }

    // 展示初始化阶段及安全的错误类别，重试仅安装运行包并重新读取状态。
    function RuntimeNotice({ catalog, t }) {
      const [progress, update] = useState(null)
      const [busy, setBusy] = useState(false)
      useEffect(() => {
        runtimeListeners.add(update)
        return () => runtimeListeners.delete(update)
      }, [])
      const state = progress ?? catalog.runtime
      const zh = t('showcaseLanguage') === 'zh-CN'
      const tr = (cn, en) => zh ? cn : en
      const retry = async () => {
        if (busy) return
        setBusy(true)
        try {
          await withRuntimeProgress(BRIDGE + '/pixverse/runtime', { method: 'POST' })
          await loadCatalog({ force: true, afterMutation: true })
        } catch { /* 保留失败状态供用户再次重试。 */ }
        finally { setBusy(false) }
      }
      const reasons = {
        network: tr('无法从 GitHub 下载，请检查网络', 'Check access to GitHub Releases'),
        integrity: tr('下载文件校验失败', 'Download verification failed'),
        cache: tr('缓存损坏，请移走对应的运行包缓存', 'Damaged cache. Move the affected runtime cache aside'),
        disk: tr('请检查磁盘空间和写入权限', 'Check disk space and write access'),
        platform: tr('当前平台或插件版本不兼容', 'Unsupported platform or plugin version'),
        launch: tr('运行包启动失败', 'Runtime startup failed'),
      }
      let label
      if (state?.phase === 'downloading') label = tr('正在下载运行包 ', 'Downloading runtime ') +
        Math.floor(100 * state.received / state.total) + '% · ' + (state.total / 1048576).toFixed(1) + ' MiB'
      if (state?.phase === 'installing') label = tr('正在校验和安装运行包', 'Verifying and installing runtime')
      if (state?.phase === 'checking') label = tr('正在检查运行包', 'Checking runtime')
      if (state?.phase === 'failed') label = reasons[state.reason] ?? reasons.launch
      if (!label && !catalog.legacyInstall) return null
      return h('div', { className:'pv-axis', role:'status' },
        label ? h('div', null, label, state.phase === 'failed'
          ? h(Button, { icon:'refresh', disabled:busy, onClick:retry }, t('retry')) : null) : null,
        catalog.legacyInstall ? h('div', null, tr('检测到旧版安装记录，请在插件管理中核对，仅启用一个 PixVerse。请保留任务和密钥。',
          'Legacy install detected. Keep only one PixVerse enabled. Preserve your tasks and key.')) : null)
    }

    function PanelHeader({ catalog, t, view, id }) {
      const warning = catalogWarning(catalog, t)
      const credits = catalog.account?.credits
      const account = catalog.account?.accountId
      const region = typeof catalog.region === 'string' ? regionName(catalog.region, t) : null
      const site = catalog.region === 'cn' ? 'platform.pai.video' : catalog.region === 'global' ? 'platform.pixverse.ai' : null
      const subtitle = catalog.status === 'loading' ? t('readingRegion') : account && site && !warning
        ? h('a', { href: 'https://' + site + '/', target: '_blank', rel: 'noopener noreferrer' }, region + ' · ' + site + ' ↗') : t('homeTag')
      return h('header', { className: 'pv-panel__header' },
        h('div', { className: 'pv-axis' },
          h('div', { className: 'pv-panel__identity' },
            h(Logo, { size: 34 }),
            h('div', { className: 'pv-panel__name' }, h('h2', null, t('title')),
              subtitle ? h('div', { className: 'pv-panel__subtitle' }, subtitle) : null),
            view === 'home' && warning && catalog.key?.configured === false && catalog.status === 'ok' ? null : warning
              ? (warning.settings
                ? h(Button, { variant: 'ghost', onClick: () => setPanelView('settings'), className: 'pv-account-warning' },
                    h(Badge, { tone: warning.tone, icon: warning.icon }, warning.text))
                : h(Badge, { tone: warning.tone, icon: warning.icon }, warning.text))
              : typeof credits === 'number' ? h('span', { className: 'pv-panel__credits' },
                  h('span', null, t('panelCreditBalance')), h('strong', null, credits.toLocaleString()))
                : catalog.status === 'loading' ? h('span', { className: 'pv-panel__credit-loading', 'aria-hidden': true }) : null),
          h(Switcher, {
            options: [['home', t('viewHome')], ['tasks', t('viewTasks')], ['showcase', t('viewShowcase')], ['settings', t('viewSettings')]],
            value: view, onChange: setPanelView, label: t('title'), variant: 'tab', idPrefix: id,
          })))
    }

    const TASK_HISTORY_MODE_LABELS = new Map([
      ['text', 'modeText'], ['t2v', 'modeText'], ['text2video', 'modeText'], ['texttovideo', 'modeText'],
      ['image', 'modeImage'], ['i2v', 'modeImage'], ['img2video', 'modeImage'], ['image2video', 'modeImage'],
      ['imagetovideo', 'modeImage'],
      ['firstlast', 'modeFirstLast'], ['firstlastframe', 'modeFirstLast'], ['firstlastframes', 'modeFirstLast'],
      ['frame2video', 'modeFirstLast'], ['frametovideo', 'modeFirstLast'], ['f2v', 'modeFirstLast'],
      ['fusion', 'modeFusion'], ['reference2video', 'modeFusion'], ['referencetovideo', 'modeFusion'],
      ['videoreference', 'taskHistoryVideoReference'],
      ['multitransition', 'taskHistoryMultiFrame'], ['multiframetransition', 'taskHistoryMultiFrame'],
      ['extend', 'showcaseExtendVideo'], ['videoextend', 'showcaseExtendVideo'],
      ['expand', 'modeExpand'], ['videoexpand', 'modeExpand'],
      ['upscale', 'taskHistoryUpscale'], ['mimic', 'modeMimic'],
      ['swap', 'taskHistorySwap'], ['restyle', 'taskHistoryRestyle'],
      ['soundeffect', 'modeSound'],
      ['lipsync', 'taskHistoryLipSync'], ['avatar', 'modeAvatar'], ['imageavatar', 'modeAvatar'],
      ['mv', 'taskHistoryMusicVideo'], ['musicmv', 'taskHistoryMusicVideo'], ['vibemv', 'taskHistoryMusicVideo'],
    ])

    const HISTORY_CARD_GROUP_LABELS = {
      generation: 'taskTypeGeneration',
      editing: 'taskTypeEditing',
      audio: 'taskTypeAudio',
      production: 'taskTypeProduction',
    }

    function taskHistoryTitle(task, t) {
      const type = historyTaskType(task)
      if (type === 'other') return t('taskHistoryLegacy')
      if (type === 'template') return t('taskHistoryTemplate')
      const mode = historyTaskToken(task.mode)
      const label = HISTORY_TASK_MODES[type]?.has(mode) ? TASK_HISTORY_MODE_LABELS.get(mode) : undefined
      return t(label ?? HISTORY_CARD_GROUP_LABELS[type] ?? 'taskHistoryLegacy')
    }

    function taskHistoryIsWorkflow(task) {
      return task.idType === 'task' || (task.idType !== 'video'
        && historyTaskType(task) === 'template' && historyTaskToken(task.mode) === 'workflow')
    }

    function taskHistoryDate(task) {
      if (!task.createdAt) return null
      const date = new Date(task.createdAt)
      if (!Number.isFinite(date.getTime())) return null
      const pad = number => String(number).padStart(2, '0')
      return {
        label: pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()),
        dateTime: date.toISOString(),
      }
    }

    function TaskIdCopy({ task, t, className = '' }) {
      const [notice, show] = useNotice()
      if (task.videoId == null || task.videoId === '') return null
      const label = t(taskHistoryIsWorkflow(task) ? 'taskHistoryCopyTaskId' : 'taskHistoryCopyVideoId')
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(String(task.videoId))
          show('copied', 1800)
        } catch {
          show('copyFailed')
        }
      }
      return h(Button, {
        variant: 'ghost',
        className: 'pv-task-history-copy ' + className,
        'aria-label': label,
        title: notice ? t(notice) : label,
        onClick: copy,
        'data-copy-state': notice ?? undefined,
      }, notice ? h(Icon, { name: notice === 'copied' ? 'check' : 'danger', size: 14 })
        : h('span', { className: 'pv-task-history-copy-icon', 'aria-hidden': true }),
        h('span', { className: 'pv-icon-button-feedback', 'aria-live': 'polite' }, notice ? t(notice) : ''))
    }

    function TaskHistoryCard({ task, t, onOpen }) {
      const title = taskHistoryTitle(task, t)
      const id = task.videoId == null || task.videoId === '' ? '' : '#' + task.videoId
      const date = taskHistoryDate(task)
      const [statusKey, tone] = TASK_STATUSES[task.status] ?? ['taskUnknown', 'warning']
      const status = t(statusKey)
      const cover = safeMediaUrl(task.poster)
      const thumbnail = showcaseThumbnail(cover, 164) || showcaseThumbnail(task.url, 164, true)
      return h(Card, { as: 'article', className: 'pv-task-history-card' },
        h('span', { className: 'pv-task-history-cover', 'aria-hidden': true },
          h(ShowcaseImage, { src: thumbnail, fallback: cover, decorative: true, placeholderIcon: 'video', t })),
        h('div', { className: 'pv-task-history-content' },
          h('div', { className: 'pv-task-history-heading' },
            h('h3', { className: 'pv-task-history-title' }, title),
            h('span', { className: 'pv-task-history-state pv-tone--' + tone, title: status }, status)),
          h('div', { className: 'pv-task-history-id-row' },
            h('span', { className: 'pv-task-history-id' }, id),
            id ? h(TaskIdCopy, { task, t }) : null),
          date ? h('time', { className: 'pv-task-history-date', dateTime: date.dateTime }, date.label)
            : h('span', { className: 'pv-task-history-date', 'aria-hidden': true })),
        h('span', { className: 'pv-task-history-arrow', 'aria-hidden': true }),
        h(Button, {
          variant: 'ghost', className: 'pv-task-history-open',
          'data-task-id': task.videoId, 'data-task-key':taskIdentity(task),
          'aria-label': [t('taskHistoryOpen'), title, status, id].filter(Boolean).join(' · '),
          title: [title, id].filter(Boolean).join(' · '),
          onClick: () => onOpen(task),
        }))
    }

    function TaskHistorySkeleton({ t }) {
      return h('div', { className: 'pv-task-history-grid', 'aria-busy': true, role: 'status', 'aria-label': t('tasksLoading') },
        [1, 2, 3].map(key => h(Card, {
          as: 'article', key, className: 'pv-task-history-card pv-task-history-card--loading', 'aria-hidden': true,
        }, h('span', { className: 'pv-task-history-cover' }),
          h('div', { className: 'pv-task-history-content' },
            h('span', { className: 'pv-skeleton' }), h('span', { className: 'pv-skeleton' }), h('span', { className: 'pv-skeleton' })))))
    }

    function taskGridColumns(grid) {
      return getComputedStyle(grid).getPropertyValue('--pv-task-history-columns')
    }

    function taskListViewportTop(scroll, filters) {
      return filters?.getBoundingClientRect().bottom ?? scroll.getBoundingClientRect().top + scroll.clientTop
    }

    function visibleTaskAnchor(scroll, grid, filters) {
      if (!grid || scroll.scrollTop === 0) return null
      const top = taskListViewportTop(scroll, filters)
      const bottom = scroll.getBoundingClientRect().bottom
      for (const button of grid.querySelectorAll('[data-task-id]')) {
        const rect = button.getBoundingClientRect()
        if (rect.bottom > top && rect.top < bottom) {
          return { id: button.dataset.taskKey, offset: rect.top - top, columns: taskGridColumns(grid) }
        }
      }
      return null
    }

    function restoreTaskAnchor(scroll, grid, filters, anchor) {
      if (!anchor || !grid || taskGridColumns(grid) === anchor.columns) return false
      const button = Array.from(grid.querySelectorAll('[data-task-id]'))
        .find(candidate => candidate.dataset.taskKey === anchor.id)
      if (!button) return false
      scroll.scrollTop += button.getBoundingClientRect().top
        - taskListViewportTop(scroll, filters) - anchor.offset
      return true
    }

    function TaskHistoryGrid({ catalog, filter, type = 'all', search = '', t, onOpen }) {
      const gridRef = useRef(null)
      const matching = filterTasks(catalog.tasks, filter, type, search)
        .sort((left, right) => (Date.parse(right.createdAt) || 0) - (Date.parse(left.createdAt) || 0))
      React.useLayoutEffect(() => {
        const grid = gridRef.current
        const scroll = grid?.closest('[data-task-history-scroll]')
        const filters = scroll?.querySelector('.pv-task-history-filters')
        if (!scroll) return
        let columns = taskGridColumns(grid)
        let anchor = visibleTaskAnchor(scroll, grid, filters)
        let adjustedPosition = null
        const remember = () => {
          if (!grid.clientWidth || taskGridColumns(grid) !== columns) return
          if (scroll.scrollTop === adjustedPosition) return
          adjustedPosition = null
          anchor = visibleTaskAnchor(scroll, grid, filters)
        }
        const observer = new ResizeObserver(() => {
          if (!grid.clientWidth) return
          const nextColumns = taskGridColumns(grid)
          if (columns === nextColumns) return
          if (restoreTaskAnchor(scroll, grid, filters, anchor)) {
            adjustedPosition = scroll.scrollTop
            anchor = { ...anchor, columns: nextColumns }
          } else {
            anchor = visibleTaskAnchor(scroll, grid, filters)
          }
          columns = nextColumns
        })
        observer.observe(grid)
        scroll.addEventListener('scroll', remember, { passive: true })
        return () => {
          observer.disconnect()
          scroll.removeEventListener('scroll', remember)
        }
      }, [catalog.region, catalog.status, filter, matching.length, search, type])
      const offline = catalog.status === 'offline'
      return h('div', { className: 'pv-task-history-layout' },
        catalog.status === 'loading' ? h(TaskHistorySkeleton, { t }) : h(React.Fragment, null,
          offline ? h(Feedback, {
            className: 'pv-task-feedback', tone: 'warning', title: t('bridgeOffline'),
            actions: h(Button, { icon: 'refresh', onClick: () => { void loadCatalog({ force: true }) } }, t('retry')),
          }, t(catalog.tasks.length ? 'cachedTasks' : 'offline')) : null,
          matching.length ? h('div', { className: 'pv-task-history-grid', ref: gridRef }, matching.map(task => h(TaskHistoryCard, {
            key: catalog.region + ':' + taskIdentity(task), task, t, onOpen,
          }))) : !offline || catalog.tasks.length ? h(Feedback, {
            title: t(catalog.tasks.length ? 'noMatchingTasks' : 'emptyTitle'),
          }, t(catalog.tasks.length ? (search.trim() ? 'noMatchingTaskSearchHint' : 'noMatchingTasksHint') : 'empty')) : null))
    }

    function taskExampleId(task) {
      const recipe = RECREATE_DEFINITIONS.get(task.showcaseId)
      if (!recipe) return null
      const mode = historyTaskToken(task.mode)
      const kind = historyTaskToken(task.kind)
      const savedMode = { sound: 'soundeffect', musicMv: 'mv' }[recipe.mode] ?? historyTaskToken(recipe.mode)
      const savedKind = { lipsync: 'lipsync', avatar: 'avatar', musicMv: 'agent' }[recipe.mode]
        ?? (['text', 'image', 'first_last', 'fusion'].includes(recipe.mode) ? 'generate' : 'edit')
      return mode === savedMode && (kind === savedKind || (kind === 'generation' && savedKind === 'generate'))
        ? task.showcaseId : null
    }

    function taskOriginalMedia(value, t, roles) {
      if (!Array.isArray(value)) return []
      return value.flatMap((input, index) => {
        if (!['image', 'video', 'audio'].includes(input?.type)) return []
        const sourceUrl = recreateOriginalUrl(input, input.type)
        const href = input.type !== 'image' && /\.(png|jpe?g|webp|gif)(?:$|[?#])/i.test(sourceUrl ?? '') ? undefined : sourceUrl
        const id = typeof input.id === 'number' && Number.isSafeInteger(input.id) && input.id > 0
          ? String(input.id) : typeof input.id === 'string' && /^[1-9]\d*$/.test(input.id) ? input.id : undefined
        if (!href && (!id || roles)) return []
        const name = typeof input.name === 'string' ? input.name.trim() : ''
        const originalLabel = typeof input.label === 'string' ? showcaseInputLabel({ label: input.label.trim() }, t) : ''
        const defaultLabel = t(input.type === 'video' ? 'recreateSourceVideo' : input.type === 'audio' ? 'recreateMusicAudio' : 'taskDetailImageLabel') + (id ? ' #' + id : ' ' + (index + 1))
        const label = roles ? t(RECREATE_MATERIAL_LABELS[roles[index]])
          : originalLabel || name || defaultLabel
        const mediaType = typeof input.mediaType === 'string' && /^image\/(?:png|jpeg|webp|gif|avif|bmp)$/iu.test(input.mediaType)
          ? input.mediaType.toLowerCase() : undefined
        const displayLabel = !href && id && label !== defaultLabel ? label + ' #' + id : label
        return [{ type: input.type, href, id, label: displayLabel, name: name || undefined, mediaType }]
      })
    }

    function TaskDetailInputTile({ input, t, modal = false, useNativeMenu = true }) {
      const { href, label, name, mediaType } = input
      const menuProps = useOriginalImageMenuProps(useNativeMenu && input.type === 'image' ? href : undefined, name || label, mediaType)
      if (input.type !== 'image') {
        return h('li', { className: 'pv-task-detail-input-tile' },
          h('div', { className: 'pv-task-detail-input-link' },
            h('div', { className: 'pv-task-detail-input-image' }, href
              ? h(input.type, { src: href, controls: true, preload: 'metadata', 'aria-label': label })
              : h('span', { className: 'pv-task-detail-input-placeholder' }, t('taskDetailMediaUnavailable'))),
            h(href ? 'a' : 'span', { className: 'pv-task-detail-input-label', title: label,
              ...(href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {}) }, label)))
      }
      return h('li', { className: 'pv-task-detail-input-tile' },
        h(href ? 'a' : 'div', href ? {
          ...menuProps, className: 'pv-task-detail-input-link', href, target: '_blank', rel: 'noopener noreferrer',
          'aria-label': t('recreateOpenOriginal') + ' · ' + label,
        } : { className: 'pv-task-detail-input-link pv-task-detail-input-link--unavailable' },
          h('span', { className: 'pv-task-detail-input-image' }, href ? h(ShowcaseImage, {
            src: showcaseThumbnail(href, modal ? 480 : 360), fallback: href, t, decorative: true,
          }) : h('span', { className: 'pv-task-detail-input-placeholder' }, t('taskDetailOriginalUnavailable'))),
          h('span', { className: 'pv-task-detail-input-label', title: label }, label)))
    }

    function TaskDetailInputs({ inputs, unavailable, loading, t }) {
      const [showAll, setShowAll] = useState(false)
      const headingId = React.useId()
      const imageMenu = React.useContext(OriginalImageMenuContext)
      const belowHostMenu = typeof createPortal === 'function' && typeof imageMenu?.bindings?.getTriggerProps === 'function'
      if (!inputs?.length) {
        return h('section', { className: 'pv-task-detail-inputs' },
          h('h4', null, t('taskDetailOriginalInputs')),
          h('p', null, t(loading ? 'showcaseLoading' : unavailable ? 'taskDetailMediaUnavailable' : 'taskDetailInputsMissing')))
      }
      const count = showcaseCount(inputs, t)
      const modalTitle = t('showcaseAllMaterials')
      return h('section', { className: 'pv-task-detail-inputs pv-task-detail-inputs--gallery', 'aria-labelledby': headingId },
        h('div', { className: 'pv-task-detail-input-heading' },
          h('h4', { id: headingId }, t('taskDetailOriginalGallery') + ' · ' + count),
          inputs.length > 2 ? h(Button, {
            variant: 'ghost',
            className: 'pv-task-detail-input-view-all' + (inputs.length <= 4 ? ' pv-task-detail-input-view-all--narrow' : ''),
            'aria-haspopup': 'dialog', onClick: () => setShowAll(true),
          }, t('showcaseAll')) : null),
        h('ul', {
          className: 'pv-task-detail-input-list',
          'data-input-count': inputs.length,
          tabIndex: inputs.length > 2 ? 0 : undefined,
          'aria-labelledby': headingId,
        }, inputs.map((input, index) => h(TaskDetailInputTile, { key: (input.href ?? input.id) + ':' + index, input, t }))),
        showAll ? h(ShowcaseDialog, { variant: 'material', title: modalTitle, count, t, belowHostMenu, onClose: () => setShowAll(false) },
          h('ul', {
            className: 'pv-material-grid pv-task-detail-input-modal-grid',
            tabIndex: 0, 'aria-label': modalTitle,
          }, inputs.map((input, index) => h(TaskDetailInputTile, {
            key: (input.href ?? input.id) + ':' + index, input, t, modal: true, useNativeMenu: belowHostMenu,
          })))) : null)
    }

    function ParameterCard({ title, fields, empty, className }) {
      return h(Card, { className: 'pv-parameter-card ' + className },
        h('h4', null, title),
        fields.length ? h('dl', null, fields.map(([label, value]) => h('div', { key: label },
          h('dt', null, label), h('dd', null, value))))
          : h('p', { className: 'pv-task-detail-unrecorded' }, empty))
    }

    function TaskDetailParameters({ params, loading, showAudio, t }) {
      const fields = [
        ['paramModel', typeof params?.model === 'string' ? params.model.trim().toUpperCase() : ''],
        ['taskDetailResolution', typeof params?.quality === 'string' ? params.quality.trim() : ''],
        ['taskDetailDuration', showcaseDuration(params?.duration, t)],
        ['taskDetailAspect', typeof params?.aspectRatio === 'string' ? params.aspectRatio.trim() : ''],
        ['taskDetailAudio', showAudio && typeof params?.generateAudio === 'boolean'
          ? t(params.generateAudio ? 'taskDetailAudioOn' : 'taskDetailAudioOff') : ''],
      ].filter(([, value]) => Boolean(value)).map(([label, value]) => [t(label), value])
      return h(ParameterCard, {
        className: 'pv-task-detail-parameters', title: t('taskDetailParameters'), fields,
        empty: t(loading ? 'showcaseLoading' : 'taskDetailParametersMissing'),
      })
    }

    function videoResultUrl(value) {
      const url = safeMediaUrl(value)
      if (!url) return undefined
      const source = new URL(url)
      return ['http:', 'https:'].includes(source.protocol) && !source.username && !source.password ? url : undefined
    }

    function VideoResultActions({ ctx, url, id, t, identifier }) {
      const pending = useRef(false)
      const [busy, setBusy] = useState(false)
      const [feedback, setFeedback] = useState(null)
      const [copyState, showCopyState] = useNotice()
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(url)
          showCopyState('copied', 1800)
        } catch {
          showCopyState('copyFailed')
        }
      }
      const save = async () => {
        if (pending.current) return
        let files
        try {
          files = typeof ctx?.get === 'function' ? ctx.get('fileActions') : ctx?.fileActions
        } catch {}
        if (typeof files?.save !== 'function') {
          setFeedback('receiptDownloadUnavailable')
          return
        }
        pending.current = true
        setBusy(true)
        setFeedback(null)
        try {
          const extension = new URL(url).pathname.match(/\.(?:mp4|mov|webm)$/i)?.[0] ?? ''
          const outcome = await files.save({ url, name: 'pixverse-' + id + extension }, 'download')
          setFeedback(outcome?.status === 'saved' ? 'receiptDownloadSaved'
            : outcome?.status === 'requested' ? 'receiptDownloadStarted' : null)
        } catch {
          setFeedback('receiptDownloadError')
        } finally {
          pending.current = false
          setBusy(false)
        }
      }
      return h('div', { className: 'pv-result-actions' },
        h('div', { className: 'pv-result-actions-row' },
          identifier,
          h(Button, {
            className: 'pv-result-action-copy', onClick: copy,
            icon: copyState === 'copied' ? 'check' : copyState ? 'danger' : 'copy',
            title: t(copyState ?? 'receiptCopyLink'), 'aria-label': t('receiptCopyLink'),
            'data-copy-state': copyState ?? undefined,
          }, h('span', { className: 'pv-result-action-name' }, t(copyState ?? 'receiptCopy')),
          h('span', { className: 'pv-icon-button-feedback', 'aria-live': 'polite' }, copyState ? t(copyState) : '')),
          h(Button, {
            as: 'a', className: 'pv-result-action-open', icon: 'external',
            href: url, target: '_blank', rel: 'noopener noreferrer',
            'aria-label': t('receiptOpen'), title: t('receiptOpen'),
          }, h('span', { className: 'pv-result-action-name' }, t('receiptOpen'))),
          h(Button, {
            icon: 'download', iconSize: 14, onClick: save, disabled: busy, 'aria-busy': busy || undefined,
            'aria-label': t('receiptDownload'), title: t('receiptDownload'),
          }, h('span', { className: 'pv-result-action-name' }, t('receiptDownload')))),
        feedback ? h('p', { className: 'pv-result-action-status pv-subtle', role: 'status' }, t(feedback)) : null)
    }

    const VIDEO_RECEIPT_KEY = 'pixverse-video-receipts'
    const EMPTY_RECEIPT_SOURCE = { getSnapshot: () => undefined, subscribe: () => () => {} }

    function parseReceiptJson(value) {
      if (typeof value !== 'string') return null
      try { return JSON.parse(value) } catch { return null }
    }

    function videoReceiptQuery(call) {
      const args = parseReceiptJson(call.arguments)
      const template = call.name === 'pixverse_template' && args?.action === 'get'
      if (!template && call.name !== 'pixverse_get_video') return null
      const id = template ? args?.taskId : args?.videoId
      if (!Number.isSafeInteger(id) || id < 1) return null
      return { id, template }
    }

    function schemaVideoUrl(value, page) {
      const key = value?.type === 'JSExpression' && typeof value.value === 'string'
        ? /^\s*(?:this\.)?state\.([a-z_$][a-z0-9_$]*)\s*$/i.exec(value.value)?.[1] : undefined
      return videoResultUrl(key ? page?.state?.[key] : value)
    }

    function legacyOriginalVideoLabel(anchor) {
      const children = anchor.children ?? anchor.props?.children
      const child = Array.isArray(children) && children.length === 1 ? children[0] : children
      const label = typeof child === 'string' ? child : child?.componentName === 'Text' ? child.props?.text : undefined
      return typeof label === 'string' && label.replace(/\s*↗\uFE0F?\s*$/u, '').trim() === '在新窗口打开原始视频'
    }

    function embeddedVideoFacts(message) {
      const urls = new Set()
      const linkGroups = new Map()
      const isVideo = node => node?.componentName === 'video' || node?.componentName === 'Video'
      for (const block of message?.content ?? []) {
        if (block?.type !== 'text' || typeof block.text !== 'string') continue
        const fences = /\x60{3}schemaJson[^\S\r\n]*\r?\n([\s\S]*?)\x60{3}|<schemaJson>\s*([\s\S]*?)<\/schemaJson>/gi
        for (const match of block.text.matchAll(fences)) {
          const data = parseReceiptJson(match[1] ?? match[2])
          const pages = Array.isArray(data) ? data : [data]
          for (const page of pages) {
            const stack = [page]
            while (stack.length) {
              const component = stack.pop()
              if (component === null || typeof component !== 'object') continue
              if (isVideo(component)) {
                const url = schemaVideoUrl(component.props?.src, page)
                if (url) urls.add(url)
              }
              if (!Array.isArray(component.children)) continue
              const siblings = component.children
              for (const child of siblings) stack.push(child)
              const videos = new Map()
              const anchors = new Map()
              for (const [index, child] of siblings.entries()) {
                if (isVideo(child)) {
                  const url = schemaVideoUrl(child.props?.src, page)
                  if (url && !videos.has(url)) videos.set(url, index)
                } else if (child?.componentName === 'a' && child.props?.target === '_blank') {
                  const url = schemaVideoUrl(child.props.href, page)
                  if (url) anchors.set(url, [...(anchors.get(url) ?? []), { child, index }])
                }
              }
              for (const [url, videoIndex] of videos) {
                const links = anchors.get(url)
                if (!links?.length) continue
                linkGroups.set(url, !linkGroups.has(url) && links.length === 1
                  && links[0].index > videoIndex && legacyOriginalVideoLabel(links[0].child))
              }
            }
          }
        }
      }
      return { urls, legacyLinks: [...linkGroups].filter(([, eligible]) => eligible).map(([url]) => url) }
    }

    function receiptUpdate(event) {
      return Number.isSafeInteger(event.data?.turn)
        ? { id: String(event.data.turn), role: 'update' } : null
    }

    // Normal calls and PTC subcalls must both match a real, successful query.
    // Never manufacture a player by scraping URLs from assistant or user text.
    function readVideoReceipt(query, message, seq) {
      if (!query || !message || message.isError === true || !Array.isArray(message.content)) return null
      const result = parseReceiptJson(message.content.find(block => block?.type === 'text')?.text)
      if (!result || (query.template ? result.taskId : result.videoId) !== query.id
        || typeof result.status !== 'string' || !result.status) return null
      const media = query.template ? result.urls : [result.url]
      const urls = result.status === 'completed' && Array.isArray(media)
        ? [...new Set(media.filter(value => typeof value === 'string' && /^https?:\/\//i.test(value))
          .map(videoResultUrl).filter(Boolean))] : []
      return {
        ...query, seq, status: result.status, urls, info: result.receipt,
        poster: videoResultUrl(result.poster),
        failureReason: typeof result.failureReason === 'string' ? result.failureReason : '',
      }
    }

    // tool/ptc-dispatch has no turn number. The host's chat projection attaches
    // its result to the parent call. This store is scoped to one session + turn.
    function turnTools(ctx, sessionId, turn) {
      if (!sessionId || turn?.status !== 'closed' || !Number.isSafeInteger(turn.turn)) return EMPTY_RECEIPT_SOURCE
      try {
        const chat = ctx.get('uiConversation')?.binding?.(sessionId)?.target?.('chat')?.getSnapshot?.()
        const source = chat?.nodes?.turnDataSource?.(turn.turn, 'tool-call')
        if (typeof source?.subscribe === 'function' && typeof source.getSnapshot === 'function') return source
      } catch { /* Detached session or older host. Keep direct tool receipts. */ }
      return EMPTY_RECEIPT_SOURCE
    }

    function includeNestedReceipts(data, tools, turn) {
      if (!Array.isArray(tools)) return data
      const receipts = [...(data?.receipts ?? [])]
      const pending = tools.flatMap(item => Array.isArray(item?.root?.subCalls) ? item.root.subCalls : [])
      const visited = new Set()
      let changed = false
      for (let i = 0; i < pending.length; i++) {
        const block = pending[i]
        if (!block || visited.has(block)) continue
        visited.add(block)
        if (Array.isArray(block.subCalls)) pending.push(...block.subCalls)
        if (block.kind !== 'tool-result' || !block.call || block.isError !== false) continue
        const query = videoReceiptQuery({ name: block.call.name, arguments: block.call.argsRaw })
        const value = readVideoReceipt(query, block, block.seq)
        if (!value) continue
        const pos = receipts.findIndex(old => old.id === value.id && old.template === value.template)
        if (pos >= 0) {
          const old = receipts[pos]
          if (old.urls.length && !value.urls.length) continue
          if (Boolean(old.urls.length) === Boolean(value.urls.length) && (old.seq ?? 0) >= (value.seq ?? 0)) continue
          receipts[pos] = value
        } else receipts.push(value)
        changed = true
      }
      return changed ? { turn, embedded: new Set(), legacyLinksByStep: new Map(), ...data, receipts } : data
    }

    const videoReceiptDefinition = {
      kind: VIDEO_RECEIPT_KEY,
      match: {
        'turn/start': event => ({ id: String(event.data.turn), role: 'start' }),
        'tool/call': event => event.data.name === 'pixverse_get_video' || event.data.name === 'pixverse_template'
          ? receiptUpdate(event) : null,
        'tool/result': event => event.surfaceOp === 'append' ? receiptUpdate(event) : null,
        'assistant/message': event => event.surfaceOp === 'append' ? receiptUpdate(event) : null,
      },
      start: (_context, match) => ({
        turn: match.event.data.turn, calls: new Map(), receipts: [], embedded: new Set(),
        legacyLinksByStep: new Map(),
      }),
      update: ({ state }, { event }) => {
        if (event.type === 'assistant/message') {
          const { step, message } = event.data
          const { urls, legacyLinks } = embeddedVideoFacts(message)
          const legacyLinksByStep = new Map(state.legacyLinksByStep)
          if (Number.isSafeInteger(step) && step > 0) {
            if (legacyLinks.length) legacyLinksByStep.set(step, legacyLinks)
            else legacyLinksByStep.delete(step)
          }
          return { ...state, embedded: new Set([...state.embedded, ...urls]), legacyLinksByStep }
        }
        if (event.type === 'tool/call') {
          const call = videoReceiptQuery(event.data)
          return call ? { ...state, calls: new Map(state.calls).set(event.data.callId, call) } : state
        }
        const message = event.data.message
        const current = readVideoReceipt(state.calls.get(message?.source?.callId), message, event.seq)
        if (!current) return state
        return {
          ...state,
          receipts: [...state.receipts.filter(old => old.id !== current.id || old.template !== current.template), current],
        }
      },
      buildLocationData: (context, scope, previous) => {
        const state = context.state
        if (scope !== 'turn' || !state || (!state.receipts.length && !state.embedded.size)) return null
        if (previous?.value === state) return previous
        return { kind: 'turn', turn: state.turn, key: VIDEO_RECEIPT_KEY, value: state }
      },
    }

    function ConversationVideoReceipt({ receipt, url, ctx, t }) {
      const label = t(receipt.template ? 'receiptTaskId' : 'receiptVideoId')
      const identifier = h('p', {
        className: 'pv-receipt-id pv-subtle', title: label + ' ' + receipt.id,
      }, label, ' ', receipt.id)
      const task = receipt.info
      const example = t('showcaseLanguage') === 'zh-CN' ? task?.titleZh || task?.title : task?.title || task?.titleZh
      const taskTitle = task?.mode || task?.kind ? taskHistoryTitle(task, t) : ''
      const title = [taskTitle, example].filter(Boolean).join(' · ') || t('receiptTitle')
      const params = task?.generationParams
      const summary = [
        typeof params?.model === 'string' ? params.model.toUpperCase() : '',
        typeof params?.quality === 'string' ? params.quality : '',
        Number.isFinite(params?.duration) ? showcaseDuration(params.duration, t) : '',
        typeof params?.aspectRatio === 'string' ? params.aspectRatio : '',
      ].filter(Boolean).join(' · ')
      return h('article', {
        className: 'pv-root pv-video-receipt',
        'aria-label': t('receiptTitle') + ' · ' + receipt.id,
        'data-pixverse-receipt-id': String(receipt.id),
      },
        h('div', { className: 'pv-receipt-heading' },
          h('h3', { title }, title),
          summary ? h('p', { className: 'pv-receipt-parameters pv-subtle' }, summary) : null),
        url ? h(ExampleResultPlayer, {
          item: { outputUrl: url, poster: receipt.poster, inputs: [] }, outputUrl: url, t, playerLabel: t('taskVideo'),
        }) : null,
        url ? h(VideoResultActions, { ctx, url, id: receipt.id, t, identifier })
          : h('p', { className: 'pv-subtle' }, receipt.status === 'completed' ? t('taskNoVideo')
            : h(TaskStatus, { status: receipt.status, t }), receipt.failureReason ? ' ' + receipt.failureReason : null),
        url ? null : identifier)
    }

    function legacyVideoLinkStyles(sessionId, data) {
      if (typeof sessionId !== 'string' || !sessionId || typeof window.CSS?.escape !== 'function') return null
      const confirmed = new Set(data.receipts.flatMap(receipt => receipt.urls))
      const escape = window.CSS.escape
      const session = '[data-conversation-session="' + escape(sessionId) + '"]'
      const selectors = []
      for (const [step, links] of data.legacyLinksByStep) {
        // The host's conversationContextKey prefixes the kind with its length.
        const key = '14:assistant-step' + data.turn + ':' + step
        const scope = session + ' [data-chat-node-key="' + escape(key) + '"] dsh-genui-card'
        for (const url of links) {
          if (!confirmed.has(url)) continue
          const path = escape(url)
          const anchor = 'a[href="' + path + '"][target="_blank"]'
          const video = 'video[src="' + path + '"]'
          selectors.push(scope + ' :has(> ' + video + '):not(:has(> ' + anchor + ' ~ ' + anchor + ')) > ' + video + ' ~ ' + anchor)
        }
      }
      return selectors.length ? h('style', { 'data-pv-legacy-video-links': '' }, selectors.join(',\n') + ' { display: none !important; }') : null
    }

    // Tool messages are immutable. Resolve pending receipts against the
    // profile's owner-filtered history, leaving archived successful URLs intact.
    function resolveReceipt(receipt, catalog) {
      if (catalog.status !== 'ok' || !catalog.region) return receipt
      const meta = receipt.info
      if (meta?.region && meta.region !== catalog.region) return receipt
      const row = catalog.tasks.find(task => String(task.videoId) === String(receipt.id)
        && task.homeEligible !== false && (task.region ?? 'global') === catalog.region
        && taskHistoryIsWorkflow(task) === receipt.template
        && (!meta?.createdAt || meta.createdAt === task.createdAt)
        && (!meta?.kind || meta.kind === task.kind) && (!meta?.mode || meta.mode === task.mode))
      if (!row || !row.status || row.status === 'unknown') return receipt
      if (receipt.status === 'generating' && row.status === 'submitted') return receipt
      const candidates = receipt.template && Array.isArray(row.urls) ? [...row.urls,row.url] : [row.url]
      const urls = row.status === 'completed' ? [...new Set(candidates.map(videoResultUrl).filter(Boolean))] : []
      if (receipt.status === 'completed' && !urls.length) return receipt
      return {
        ...receipt, status: row.status, urls,
        info: { kind: row.kind, mode: row.mode, generationParams: row.generationParams, ...meta },
        poster: videoResultUrl(row.poster) || receipt.poster,
        failureReason: TERMINAL.has(row.status) && row.status !== 'completed' && typeof row.failureReason === 'string'
          ? row.failureReason : '',
      }
    }

    function LiveReceipt({ original, embedded, ctx, t }) {
      const [resolved, setResolved] = useState(null)
      const receipt = resolved?.original === original ? resolved.value : original
      const pending = !TERMINAL.has(receipt.status)
      useEffect(() => {
        if (!pending) return
        let finished = false
        const update = catalog => {
          if (finished) return
          const value = resolveReceipt(original, catalog)
          if (value === original) return
          finished = TERMINAL.has(value.status)
          if (finished || value.status !== original.status) setResolved({ original, value })
        }
        const release = subscribeCatalog(update)
        // A new turn can have been created during the idle 30s cache window.
        // Coalesce simultaneous mounts and respect background visibility.
        if (document.visibilityState !== 'hidden') wakeCatalog()
        return release
      }, [original, pending])
      return (receipt.urls.length ? receipt.urls : [undefined])
        .filter(url => !embedded?.has(url))
        .map(url => h(ConversationVideoReceipt, { key: url || 'pending', receipt, url, ctx, t }))
    }

    function ConversationVideoReceipts({ turn, sessionId, ctx, t }) {
      const source = turn?.data?.source?.(VIDEO_RECEIPT_KEY) ?? EMPTY_RECEIPT_SOURCE
      const direct = React.useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
      const toolSource = turnTools(ctx, sessionId, turn)
      const tools = React.useSyncExternalStore(toolSource.subscribe, toolSource.getSnapshot, toolSource.getSnapshot)
      const data = React.useMemo(() => includeNestedReceipts(direct, tools, turn?.turn), [direct, tools, turn?.turn])
      const [hasGenUi, setHasGenUi] = useState(() => Boolean(window.customElements?.get('dsh-genui-card')))
      useEffect(() => {
        if (!data?.embedded.size || hasGenUi || !window.customElements) return undefined
        let mounted = true
        window.customElements.whenDefined('dsh-genui-card').then(() => { if (mounted) setHasGenUi(true) })
        return () => { mounted = false }
      }, [data?.embedded.size, hasGenUi])
      if (turn?.status !== 'closed' || !data?.receipts.length) return null
      // GenUI owns its archived player and footer; this slot cannot insert into that card.
      const cards = data.receipts.map(original => h(LiveReceipt, {
        key: (original.template ? 'template:' : 'video:') + original.id,
        original, embedded: hasGenUi ? data.embedded : null, ctx, t,
      }))
      return h(React.Fragment, null, hasGenUi ? legacyVideoLinkStyles(sessionId, data) : null, cards)
    }

    function TaskDetailResult({ task, outputUrl, failure, reason, action, ctx, t }) {
      return h('section', { className: 'pv-task-detail-result' + (failure ? ' pv-task-detail-result--failed' : '') },
        h('div', { className: 'pv-example-section-title' },
          h('h4', null, t('showcaseOutput')),
          action ? h('div', { className: 'pv-task-detail-result-actions' }, action) : null),
        failure ? h(Feedback, { tone: 'danger', className: 'pv-task-detail-failure' },
          h('div', { className: 'pv-task-detail-failure-title' },
            h(Icon, { name: 'danger', size: 16 }),
            t(task.status === 'timeout' ? 'taskTimeout' : task.status === 'moderation_failed' ? 'taskModeration' : 'taskDetailFailed')),
          h('div', { className: 'pv-task-detail-failure-reason pv-subtle' }, reason || t('taskNoFailureReason')))
          : outputUrl ? h(React.Fragment, { key: outputUrl },
              h(ExampleResultPlayer, {
                item: { outputUrl, poster: task.poster, inputs: [] }, outputUrl, t, playerLabel: t('taskVideo'),
              }),
              h(VideoResultActions, { ctx, url: outputUrl, id: task.videoId, t }))
            : h('p', { className: 'pv-task-detail-unrecorded pv-task-detail-result-message' },
              t(task.status === 'completed' ? 'taskNoVideo' : 'taskDetailPending')))
    }

    function TaskDetailWithDraftValue(props) {
      const value = props.composer.useInput(selectComposerDraft) ?? ''
      return h(TaskDetail, { ...props, draftValue: value })
    }

    function TaskDetail({ task, catalog, t, onBack, composer, draftValue = '' }) {
      const { busy, notice, refresh } = useTaskRefresh(task, catalog, t)
      const headingId = React.useId()
      const date = taskHistoryDate(task)
      const failure = ['failed', 'timeout', 'moderation_failed'].includes(task.status)
      const outputUrl = failure ? undefined : videoResultUrl(task.url)
      const reason = typeof task.failureReason === 'string' ? task.failureReason.trim() : ''
      const prompt = typeof task.prompt === 'string' ? task.prompt : ''
      const caseId = taskExampleId(task)
      const usablePrompt = Boolean(prompt.trim()) && draftRecipeReferences(prompt).length === 0
      const replayable = task.status === 'completed' || failure
      const mode = historyTaskToken(task.mode)
      const kind = historyTaskToken(task.kind)
      const originalInputs = taskOriginalMedia(task.originalInputs, t)
      const hasInputRecord = Array.isArray(task.originalInputs) && task.originalInputs.some(input => input != null)
      const pureText = !hasInputRecord && !originalInputs?.length && (!caseId || caseId === 'SC-01')
        && (!kind || kind === 'generate' || kind === 'generation')
        && ['text', 't2v', 'text2video', 'texttovideo'].includes(mode)
      const custom=pureText?'01':({image:'02',i2v:'02',firstlast:'03',firstlastframe:'03',fusion:'04',extend:'05'})[mode]
      const draft = replayable && custom && usablePrompt && (pureText || (cardSeat && catalog.cardScope))
        ? { text:prompt,custom,history:String(task.videoId),cardParams:task.generationParams } : null
      const canWrite = Boolean(composer?.sessionId && typeof composer.inputActions?.captureInsertion === 'function'
        && typeof composer.inputActions?.insertText === 'function')
      const draftAction = useComposerDraftInsertion(composer, draft)
      const origin=draftValue?.split('\n')[0]?.match(/^使用 PixVerse 示例 PV-\d{2} · .+ #([0-9]+)$/)?.[1]
      const filled = draft && (origin ? origin===draft.history : matchesInsertedDraft(draftValue, draft))
      const action = draft && canWrite ? h(Button, {
        variant: 'ghost', icon: filled ? 'check' : 'copy', iconSize: 14,
        className: 'pv-task-detail-replay pv-task-detail-replay--prompt',
        disabled: !draft || !canWrite, onClick: draftAction.insert,
        title: filled ? t('recreateRefocus') : undefined,
      }, t(filled ? 'recreateFilled' : 'taskDetailUsePrompt')) : null
      const generationParams = task.generationParams
      const progress = Number.isFinite(task.progress) && task.progress >= 0 && task.progress <= 100
        ? t('taskProgress') + ' ' + task.progress + '%' : ''
      const credits = typeof task.credits === 'number' ? task.credits.toLocaleString() + ' ' + t('credits') : ''
      const taskId = '#' + task.videoId
      return h('article', { className: 'pv-task-details', 'aria-labelledby': headingId },
        h('nav', { className: 'pv-task-detail-nav', 'aria-label': t('taskHistoryNavigation') },
          h(Button, {
            variant: 'ghost', className: 'pv-example-back pv-task-back',
            icon: 'chevronRight', onClick: onBack,
          }, t('taskHistoryBack'))),
        h('div', { className: 'pv-task-detail-body' },
          h('header', null,
            h('div', { className: 'pv-task-detail-title' },
              h('h3', { id: headingId }, taskHistoryTitle(task, t)),
              h(TaskStatus, { status: task.status, t })),
            h('div', { className: 'pv-task-detail-meta pv-subtle' },
              h('div', { className: 'pv-task-detail-identifiers' },
                h('span', { className: 'pv-task-detail-id', title: taskId }, taskId),
                h(TaskIdCopy, { task, t, className: 'pv-task-detail-copy' }),
                date ? h('time', { dateTime: date.dateTime }, date.label) : null,
                credits || progress ? h('span', { className: 'pv-task-detail-extra' },
                  [credits, progress].filter(Boolean).join(' · ')) : null),
              h('div', { className: 'pv-task-detail-refresh' },
                busy || notice ? h('span', {
                  role: 'status', className: 'pv-task-refresh-status pv-tone--' + (notice?.tone ?? 'info'),
                }, busy ? t('refreshing') : notice.text) : null,
                h(Button, {
                  variant: 'ghost', className: 'pv-example-action-small', icon: 'refresh',
                  disabled: busy || catalog.status !== 'ok', onClick: refresh,
                  'aria-label': t('refresh') + ' ' + taskId, title: t('refresh'),
                }))),
            catalog.status === 'offline' ? h('p', { className: 'pv-task-detail-offline pv-subtle', role: 'status' }, t('cachedTasks')) : null),
          h(TaskDetailResult, { task, outputUrl, failure, reason, action, ctx: composer?.ctx, t }),

          draftAction.notice ? h(Feedback, {
            className: 'pv-recreate-feedback', tone: 'warning', title: t('taskDetailDraftFailed'),
          }, t(draftAction.notice)) : null,
          pureText ? null : h(TaskDetailInputs, { inputs: originalInputs, unavailable: hasInputRecord, loading: false, t }),
          h(TaskDetailParameters, { params: generationParams, loading: false, showAudio: Boolean(task.generationParams), t }),
          prompt.trim() ? h(ShowcasePromptSection, { prompt, t, className: 'pv-task-detail-prompt' })
            : null))
    }


    function useTaskHistorySelection({ catalog, scroll, view = 'tasks' }) {
      const [selected, setSelected] = useState(null)
      const taskRestore = useRef(null)
      const activeTask = selected && selected.region === catalog.region
        ? catalog.tasks.find(task => taskIdentity(task) === selected.id) : null
      const activeTaskId = activeTask ? taskIdentity(activeTask) : null
      const openTask = task => {
        const entry = { id: taskIdentity(task), region: catalog.region }
        const element = scroll.current
        const anchor = element ? visibleTaskAnchor(element, element.querySelector('.pv-task-history-grid'),
          element.querySelector('.pv-task-history-filters')) : null
        taskRestore.current = { ...entry, position: element?.scrollTop ?? 0, anchor }
        setSelected(entry)
      }

      React.useLayoutEffect(() => {
        const element = scroll.current
        if (!element) return
        if (view === 'tasks' && activeTaskId !== null) {
          element.scrollTop = 0
          element.querySelector('.pv-task-back')?.focus({ preventScroll: true })
        } else if (view === 'tasks' && taskRestore.current) {
          const { id: taskId, region, position, anchor } = taskRestore.current
          taskRestore.current = null
          const trigger = region === catalog.region
            ? Array.from(element.querySelectorAll('[data-task-id]')).find(button => button.dataset.taskKey === taskId)
            : null
          element.scrollTop = trigger ? position : 0
          if (trigger) restoreTaskAnchor(element, element.querySelector('.pv-task-history-grid'),
            element.querySelector('.pv-task-history-filters'), anchor)
          trigger?.focus({ preventScroll: true })
        } else {
          element.scrollTop = 0
        }
      }, [view, activeTaskId, catalog.region, scroll])
      useEffect(() => {
        if (selected && activeTaskId === null && catalog.status !== 'loading') setSelected(null)
      }, [selected, activeTaskId, catalog.status])
      return { activeTask, openTask, closeTask: () => setSelected(null) }
    }

    // The sidebar owns pinning and selection. Its main panel is only needed when
    // the user has no foreground chat and must choose where to open PixVerse.
    const visiblePanels = new Set()
    const visibilityListeners = new Set()
    function SidebarIcon({ size, active, t }) {
      const catalog = useCatalog()
      const open = React.useSyncExternalStore(fn => {
        visibilityListeners.add(fn)
        return () => visibilityListeners.delete(fn)
      }, () => visiblePanels.size > 0)
      const missing = catalog.key?.configured === false
      return h('span', { className: 'pv-root pv-sidebar-logo', style: { display: 'inline-flex' },
        'data-open': Boolean(active || open), 'data-missing': missing,
        title: missing ? t('homeMissing') : t('title') }, h(Logo, { size }))
    }

    function installLauncher(ctx, t, ready) {
      const layout = ctx.get('layout')
      const current = ctx.get('uiSession')?.adapter?.current
      const workspace = ctx.get('uiWorkspace')
      if (!layout?.panelInfo?.subscribe || !current?.subscribe || !workspace?.openSession || !workspace?.startSession) return false
      const panel = () => layout.panelInfo.getSnapshot().activePanelId
      const session = () => current.getSnapshot().key
      let previous = panel()
      let main = false
      let icon = false
      let frame
      const reveal = key => {
        cancelAnimationFrame(frame)
        const deadline = performance.now() + 3000
        const open = () => {
          if (!main || !icon || panel() !== null || session() !== key) return
          if (openPanelView(ctx, 'launcher', 'home')) { ready(true); return }
          // New sessions adopt the right pane asynchronously. Only retry a
          // rejected open while this same conversation is still foreground.
          if (performance.now() < deadline) frame = requestAnimationFrame(open)
          else ready(false)
        }
        frame = requestAnimationFrame(open)
      }
      const sync = () => {
        const active = panel()
        const before = previous
        previous = active
        if (active === KIND && before === null && session()) {
          // Restore the foreground conversation during the same store update.
          const key = session()
          layout.selectPanel(null)
          reveal(key)
        }
      }
      function StudioHome() {
        const catalog = useCatalog()
        const samples = useShowcase()
        const [settings, manage] = useState(false)
        const [error, fail] = useState('')
        const [busy, wait] = useState(false)
        const [refreshing, refresh] = useState(false)
        const zh = t('showcaseLanguage') === 'zh-CN'
        const tr = (cn,en) => zh ? cn : en
        const connected = catalog.status === 'ok' && catalog.key?.configured && catalog.account && !catalog.accountError
        const missing = catalog.status === 'ok' && catalog.key?.configured === false
        const site = catalog.region === 'cn' ? 'platform.pai.video' : catalog.region === 'global' ? 'platform.pixverse.ai' : ''
        const sample = code => samples.cases.find(x=>x.id==='SC-'+code)
        const actions = [
          ['01','createText',tr('文生视频','Text to video'),tr('从海面升起，飞向夕阳下的白色灯塔。','Fly over the sea toward a lighthouse at sunset.'),tr('镜头从海面缓慢升高，沿礁石向白色灯塔推进。海浪拍打岩岸，夕阳照亮塔身。','Rise above the waves and approach a white lighthouse in the sunset.')],
          ['02','createImage',tr('图生视频','Image to video'),tr('让杯口冒出热气，湖面泛起涟漪。','Add steam to the cup and ripples to the lake.'),tr('保持人物和帐篷的位置不变，让咖啡杯上方冒出细细的热气，远处的湖面泛起涟漪，镜头轻轻推近。','Keep the person and tent in place. Slowly push in as steam rises and ripples cross the lake.')],
          ['03','modeFrames',tr('首尾帧','First and last frames'),tr('从白天到夜晚，花店的灯一盏盏亮起。','Light up a flower shop from day to night.'),tr('保持机位和建筑不变，从白天自然过渡到夜晚。橱窗里的暖灯依次亮起，最后停在尾帧。','Lock the camera and transition from day to night. Illuminate the windows one by one and finish on the last frame.')],
          ['04','modeRefs',tr('多参考视频','Multi-reference'),tr('组合人物、服装和山景，拍一段徒步短片。','Combine a hiker, a jacket and a mountain trail.'),tr('在〔place〕，〔person〕穿着〔item〕沿山路前行。镜头跟随脚步，远处的雪山逐渐清晰。','At 〔place〕, 〔person〕 wears 〔item〕 and walks along the trail. Follow the steps as the mountains come into focus.')],
        ]
        const sessions = ctx.get('sessions')
        const page = useRef(null)
        const lock = useRef(false)
        const retry = async () => {
          refresh(true)
          try {
            await Promise.all([loadCatalog({force:true}),samples.load()])
          } finally { refresh(false) }
        }
        const create = async (code,prompt) => {
          if (lock.current) return
          if (!connected) {
            if (missing) manage(true)
            else await retry()
            return
          }
          const scope = catalog.cardScope
          const item = sample(code)
          fail('')
          if (!scope || !cardSeat || !item || !verifiedExampleRecipe(item) || !(item.inputs??[]).every(i=>safeMediaUrl(i.url))) {
            fail(tr('创作素材暂不可用，请刷新后重试。','Refresh to reload the creation tools and media.'))
            return
          }
          const space = ctx.get('workspaces')?.list?.getSnapshot()?.items
          const selected = space?.find(row => row.sessionIds?.includes(session())) ?? space?.[0]
          if (!selected || !sessions?.create) {
            fail(tr('请先打开一个工作区。','Open a workspace first.'))
            return
          }
          lock.current = true
          wait(true)
          const currentPage = page.current
          try {
            const source = session()
            const target = await sessions.create({workspaceId:selected.workspaceId})
            if (panel() !== KIND || !currentPage.isConnected) return
            if (!target || target===source || catalogSnapshot.cardScope!==scope) throw Error()
            const text=cardText(newCreationCard(code==='01'?'PV-01':'SC-'+code,prompt,scope))
            // Only populate the explicitly created session. Never fall back to the last draft.
            workspace.openSession(target)
            const deadline=performance.now()+5000
            let entered=false
            const fill=()=>{
              if(!main || catalogSnapshot.cardScope!==scope) return
              if(panel()!==null || session()!==target){
                if(!entered && (panel()===KIND || panel()===null) && (!session() || session()===source || session()===target) && performance.now()<deadline) requestAnimationFrame(fill)
                return
              }
              entered=true
              const live=liveDesk(ctx,target)
              if(live && !live.state.draft && !desks.has(target)){
                if(replaceDesk(ctx,target,{id:uid(),origin:'studio:'+code,kind:'new',text},live.state)) return
              }
              if(live?.state.draft || desks.has(target)) return
              if(performance.now()<deadline) requestAnimationFrame(fill)
              else report("studio: input unavailable")
            }
            fill()
          } catch {
            fail(tr('未能打开新会话，请重试。','Could not open a new chat. Try again.'))
          } finally { lock.current=false; wait(false) }
        }
        const link = (href,text) => h('a',{href,target:'_blank',rel:'noopener noreferrer'},text+' ↗')
        const image = (url,i) => h(ShowcaseImage,{key:i,src:url,decorative:true,t})
        const scene = ([code,icon,name,line,prompt])=>{
          const item=sample(code)
          const inputs=item?.inputs??[]
          const preview=showcasePoster((code==='01'?sample('06'):item)??{},720)
          return h('button',{key:code,type:'button',disabled:busy||refreshing||catalog.status==='loading',
            onClick:()=>create(code,prompt),'data-studio':code},
            h('span',{className:'pv-scene-img'},code==='03'||code==='02'?
              inputs.map((i,n)=>image(showcaseThumbnail(i.url,720),n)):
              h(ShowcaseImage,{...preview,decorative:true,t}),
              code==='04'?h('i',null,inputs.map((i,n)=>image(showcaseThumbnail(i.url,96),n))):null),
            h('span',{className:'pv-row'},h('strong',null,h(Icon,{name:icon}),name),
              h('em',null,connected?tr('新开会话  ›','New chat  ›'):missing?tr('配置 API Key  ›','Set API key  ›'):t('retry'))),
            h('small',null,line))
        }
        const credits=catalog.account?.credits
        return h('div',{className:'pv-root pv-launch',ref:page},
          h('div',{className:'pv-start'},
            h('header',null,h(Logo,{size:46}),
              h('div',null,h('h1',null,'PixVerse'),h('p',null,tr('用文字和图片生成视频，调整镜头、动作与节奏。','Create videos from text and images.'))),
              session()?h(Button,{variant:'ghost',onClick:()=>layout.selectPanel(null)},tr('‹  返回会话','‹  Back to chat')):null),
            h(RuntimeNotice, { catalog, t }),
            h('section',{className:'pv-acct'},
              h('div',{className:'pv-row'},h('div',null,h('strong',null,tr('PixVerse 账号','PixVerse account')),
                site?h('p',null,regionName(catalog.region,t),' · ',link('https://'+site+'/',site)):null),
                h('small',{role:'status',style:{color:connected?'var(--pv-success)':'var(--pv-warning)'}},
                  connected?tr('●  已连接','●  Connected'):missing?t('keyMissing'):catalog.status==='loading'?t('keyReading'):tr('连接异常','Disconnected'))),
              h('div',{className:'pv-row'},h('div',null,h('small',null,tr('剩余积分','Credits')),h('b',null,connected&&credits!=null?credits.toLocaleString():'—')),
                h(Button,{onClick:()=>manage(!settings),'aria-expanded':settings},settings?tr('收起','Close'):missing?tr('配置 API Key','Set API key'):tr('账号与生成设置','Account & generation')),
                site?h(Button,{as:'a',href:'https://'+site+'/',target:'_blank',rel:'noopener noreferrer'},tr('前往平台 ↗','Platform ↗')):null),
              settings?h(PreferenceSettings,{t,catalog}):null,
              settings&&connected&&catalog.cardScope?h(BudgetPanel,{t,catalog,settings:true,key:catalog.cardScope}):null,
              settings?h(SettingsView,{t,catalogRegion:catalog.region,onChange:()=>loadCatalog({force:true,afterMutation:true})}):null),
            h('div',{className:'pv-row pv-version'},h('small',null,tr('PixVerse 插件 ','PixVerse '),CLIENT_VERSION),
              h(Button,{icon:'refresh',variant:'ghost',onClick:retry,disabled:refreshing||busy},tr('刷新','Refresh'))),
            h('h2',null,tr('开始创作','Start creating')),
            h('p',null,connected?tr('选一个场景，新会话会填好创作卡，编辑后再发送。','Choose a scene to edit in a new chat before sending.'):tr('连接账号后即可在新会话中创作。','Connect your account to create in a new chat.')),
            error?h(Feedback,{tone:'warning'},error):null,
            h('div',{className:'pv-start-grid'},actions.map(scene)),
            h('footer',null,link('https://docs.platform.pixverse.ai/',tr('使用文档','Documentation')),link('https://pixverse.ai/',tr('PixVerse 官网','PixVerse')))))
      }
      ctx.slots.inject('main', () => {
        const dispose = ctx.slots.register({ name: 'main', key: KIND, locale: NS }, StudioHome)
        main = true
        ready(icon)
        return () => { main = false; ready(false); dispose() }
      })
      ctx.slots.inject('sidebar.panellist', () => {
        const dispose = ctx.slots.register({ name: 'sidebar.panellist', id: KIND, order: 15,
          label: () => t('title'), locale: NS }, props => h(SidebarIcon, { ...props, t }))
        icon = true
        ready(main)
        return () => { icon = false; ready(false); dispose() }
      })
      ctx.effect(() => {
        const offPanel = layout.panelInfo.subscribe(sync)
        const offSession = current.subscribe(sync)
        return () => { cancelAnimationFrame(frame); offPanel(); offSession() }
      }, 'pixverse: left navigation')
      return true
    }

    function HomeRecent({ task, t, onOpen }) {
      const title = taskHistoryTitle(task, t)
      const [status, tone] = TASK_STATUSES[task.status] ?? ['taskUnknown', 'warning']
      const params = task.generationParams ?? task.params
      const url = safeMediaUrl(task.url)
      const summary = [params?.model?.toUpperCase?.(), params?.quality, showcaseDuration(params?.duration, t)].filter(Boolean)
      return h('article', { className: 'pv-home-recent' },
        url ? h(ExampleResultPlayer, { key: task.videoId, item: { outputUrl: url, poster: task.poster }, outputUrl: url, t, playerLabel: title })
          : h('div', { className: 'pv-home-placeholder' },
            h(ShowcaseImage, { src: task.poster, decorative: true, placeholderIcon: 'video', t })),
        h('div', { className: 'pv-home-meta' },
          h('button', { type: 'button', className: 'pv-home-detail', onClick: () => onOpen(task),
            'data-task-id': task.videoId, 'data-task-key':taskIdentity(task), 'aria-label': t('taskHistoryOpen') + ' · ' + title },
            h('strong', null, title), h('span', { className: 'pv-badge pv-tone--' + tone }, t(status))),
          h('div', null, '#' + task.videoId, h(TaskIdCopy, { task, t })),
          h('div', null, taskHistoryDate(task)?.label, h('span', null, summary.join('  ·  ')))))
    }

    function Home({ t, catalog, composer, onOpen, onConfigure, resume, returnFocus }) {
      const showcase = useShowcase()
      const item = showcase.cases.find(entry => entry.id === 'SC-03')
      const template = item && item.recreate?.mode === 'first_last' && !item.recreate.unavailableReason
        && item.inputs?.length === 2 && item.inputs.every(input => input.type === 'image' && safeMediaUrl(input.url))
        ? makeRecreateDraft(item, showcaseTitle(item, t), t) : null
      const latest = catalog.tasks.filter(task => task.homeEligible !== false && (!task.region || task.region === catalog.region)
        && (!task.accountId || String(task.accountId) === String(catalog.account?.accountId ?? catalog.historyAccountId))).reduce((first, task) => !first || Date.parse(task.createdAt) > Date.parse(first.createdAt) ? task : first, null)
      const missing = catalog.status === 'ok' && catalog.key?.configured === false
      const ready = catalog.status === 'ok' && catalog.key?.configured && catalog.account && !catalog.accountError
      const [intent, setIntent] = useState(resume)
      const draft = intent?.draft
      const [preview, setPreview] = useState(false)
      const root = useRef(null)
      const trigger = useRef(resume?.trigger ?? 'Template')
      React.useLayoutEffect(() => {
        if (preview && item) {
          const scroller = root.current?.closest('.pv-panel__scroll')
          if (scroller) scroller.scrollTop = 0
          if (trigger.current === 'TemplateTitle' && !resume) root.current?.querySelector('.pv-example-back')?.focus({ preventScroll:true })
        }
      }, [preview, item])
      const action = useComposerDraftInsertion(composer, draft, () => {
        if (draft?.caseId === 'SC-03') setPreview(true)
      })
      React.useLayoutEffect(() => {
        if (preview || !returnFocus.current) return
        const trigger = root.current?.querySelector('[data-start="' + returnFocus.current + '"]')
        if (trigger) { trigger.focus(); returnFocus.current = null }
      }, [preview, item, missing])
      const feedback = useRef(null)
      React.useLayoutEffect(() => {
        if (action.notice) feedback.current?.scrollIntoView({ block: 'nearest' })
      }, [action.notice])
      const handled = useRef(null)
      useEffect(() => {
        if (!intent || handled.current === intent) return
        if (!ready || intent.sessionId !== composer.sessionId) return
        const foreground = composer.ctx.get('uiSession')?.adapter?.current?.getSnapshot()?.key
        if (foreground && foreground !== intent.sessionId) return
        handled.current = intent
        action.insert()
      }, [intent, ready, composer.sessionId])
      const choose = (draft, mode) => {
        if (!draft) return
        trigger.current = mode
        const next = { draft, mode, sessionId: composer.sessionId }
        if (ready) setIntent(next)
        else onConfigure(next)
      }
      const heading = (label, more, view) => h('div', { className: 'pv-home-heading' },
        h('h3', null, t(label)), h('button', { type: 'button', onClick: () => setPanelView(view) }, t(more) + '  ›'))
      if (preview && item) {
        const Detail = typeof composer.useInput === 'function' ? ShowcaseDetailDraftState : ShowcaseDetail
        return h('div', {className:'pv-showcase', ref:root}, h(Detail, { t, item, composer, wide:false, fromHome:true,
          homeConfigure: !ready ? () => onConfigure({ draft: template, mode:'Template', trigger:trigger.current, sessionId:composer.sessionId }) : null,
          onBack: () => { returnFocus.current = trigger.current; setPreview(false) } }))
      }
      return h('div', { ref:root, className: 'pv-home' + (latest ? ' pv-home--recent' : '') },
        missing ? h('div', { className: 'pv-home-key' },
          h(Icon, { name: 'key' }),
          h('div', null, h('strong', null, t('homeMissing')), h('span', null, t(latest ? 'homeReconnect' : 'homeIntro'))),
          h(Button, { variant: 'primary', 'data-start':'Setup', onClick: () => onConfigure({mode:'Setup',sessionId:composer.sessionId}) }, t('homeConfigure'))) : null,
        h('section', null, h('h2', null, t('homeStart')),
          h('div', { className: 'pv-home-options' }, ['Text', 'Image', 'Edit'].map(mode =>
            h('button', { key: mode, type: 'button', 'data-start':mode, onClick: () => choose({ text: t('homeDraft' + mode), custom:({Text:'01',Image:'02',Edit:'05'})[mode] }, mode) },
              h('span', null, h(Icon, { name: 'create' + mode, size: 18 })),
              h('strong', null, t('home' + mode)), h('small', null, t('homeHint' + mode)))))),
        composer?.useInput&&composer.sessionId?h(DraftShelf,{composer,catalog,t,key:composer.sessionId+catalog.cardScope}):null,
        action.notice ? h('div', { ref: feedback }, h(Feedback, { tone: 'warning' }, t(action.notice))) : null,
        latest ? h('section', null, heading('homeRecent', 'homeTasks', 'tasks'),
          h(HomeRecent, { task: latest, t, onOpen })) : null,
        h('section', null, heading('homeRecommended', 'homeExamples', 'showcase'),
          item ? h('article', { className: 'pv-home-template' },
            h(ExampleResultPlayer, { item, outputUrl: safeMediaUrl(item.outputUrl), playerLabel: showcaseTitle(item, t), t }),
            h('div', { className: 'pv-home-template-info' },
              h('button', {type:'button',className:'pv-template-link', 'data-start':'TemplateTitle', onClick:()=>{ trigger.current = 'TemplateTitle'; setPreview(true) }},
                h('strong', null, showcaseTitle(item, t))),
              h('small', null, [t('modeFirstLast'), showcaseDuration(item.params?.duration, t)].filter(Boolean).join('  ·  ')),
              h('p', null, t('homeDescription')),
              h(Button, { variant: 'primary', 'data-start':'Template', disabled: !template, onClick: () => choose(template, 'Template') }, t(template ? 'homeUse' : 'recreateUnavailable'))))
            : h(ShowcaseFeedback, { showcase: { ...showcase, cases: [] }, t })))
    }

    const prefIcons={sliders:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M13 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',film:'M3 4h18v16H3zM7 4v16m10-16v16M3 9h4m10 0h4M3 15h4m10 0h4',cross:'M6 6l12 12M6 18 18 6',reset:'M3 10a9 9 0 1 1 1 7M3 4v6h6',info:'M12 11v5M12 7.5v.2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',moon:'M21 13A9 9 0 0 1 11 3 9 9 0 1 0 21 13Z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',spark:'M10 4q1 9 9 9-8 0-9 9-1-9-9-9 8 0 9-9M19 1v6m-3-3h6',sound:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',silent:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5'}
    const preferenceUrl=BRIDGE+'/pixverse/preferences'
    const initialPreferences={model:'auto',quality:'auto',audio:'auto'}
    async function preferenceRequest(sid,body,signal){
      const url=preferenceUrl+(sid?'?session='+encodeURIComponent(sid):'')
      const res=await fetch(url,{signal,cache:'no-store',...(body?{method:'POST',headers:{
        'Content-Type':'application/json','X-PixVerse-Action':'preferences'},body:JSON.stringify(body)}:{})})
      if(!res.ok)throw Error('Preferences unavailable')
      return res.json()
    }

    function PreferenceWindow({t,project,sid,defaults,close}){
      const tr=(cn,en)=>t('showcaseLanguage')==='zh-CN'?cn:en
      const settings=!project
      const [value,set]=useState(defaults)
      const [error,fail]=useState('')
      const [busy,wait]=useState(false)
      const ref=useRef(null)
      const reset=settings?initialPreferences:defaults
      const actual=settings?null:{
        model:value.model==='auto'?project.recommended.model:value.model,
        quality:value.quality==='auto'?project.recommended.quality:value.quality,
        audio:value.audio==='auto'?project.recommended.generateAudio:value.audio==='on',
      }
      React.useLayoutEffect(()=>{
        const el=ref.current
        el.showModal()
        el.querySelector('input:checked')?.focus({preventScroll:true})
        // A long-poll response alone does not prove the dialog was displayed.
        const frame=requestAnimationFrame(()=>{
          if(settings||document.hidden||!el.open||!el.getClientRects().length)return
          preferenceRequest(sid,{id:project.id,action:'shown'}).then(data=>{
            if(!data.shown)close()
          }).catch(()=>{if(el.open)close()})
        })
        return ()=>{cancelAnimationFrame(frame);el.close()}
      },[])
      const finish=async apply=>{
        if(busy)return
        if(settings&&!apply)return close()
        wait(true)
        try{
          const data=await preferenceRequest(sid,{id:project?.id,action:settings?'settings':apply?'confirm':'cancel',choices:value})
          if(data.defaults)publishCatalog({...catalogSnapshot,generationPreferences:data.defaults})
          close()
        }catch{
          wait(false)
          fail(tr('请求已过期或连接不可用，请重试。','Request expired or unavailable. Try again.'))
          if(!apply)close()
        }
      }
      const glyph=(name,size=16)=>h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
        strokeWidth:1.75,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:prefIcons[name]}))
      const group=(field,label,options)=>h('div',{className:'options',role:'radiogroup','aria-label':label},
        options.map(([id,name,icon])=>h('label',{key:id},
          h('input',{type:'radio',name:'pv-pref-'+field,value:id,checked:value[field]===id,
            disabled:busy,
            onChange:()=>{fail('');set({...value,[field]:id})}}),
          h('span',null,icon?glyph(icon):null,name))))
      const auto=tr('自动','Auto'),yes=tr('有声','On'),no=tr('无声','Off')
      const fields=[
        ['model',tr('模型','Model'),[['auto',tr('Agent 推荐','Agent pick'),'spark'],['v6','V6'],['v7','V7']]],
        ['quality',tr('清晰度','Resolution'),[['auto',auto],['720p','720p'],['1080p','1080p']]],
        ['audio',tr('镜头原声','Clip audio'),[['auto',auto],['on',yes,'sound'],['off',no,'silent']]],
      ]
      const tip=text=>h('p',{className:'tip'},glyph('info'),h('span',null,text))
      const panel=h('dialog',{ref,className:'pv-pref-dialog','aria-labelledby':'pv-pref-heading',
        onCancel:e=>{e.preventDefault();finish(false)},onKeyDown:e=>e.stopPropagation()},
        h('article',null,
          h('header',null,glyph('sliders',20),
            h('h1',{id:'pv-pref-heading'},tr('生成偏好','Generation preferences')),
            h('span',null,settings?tr('通用设置','Defaults'):tr('首次设置','First setup')),
            h('button',{className:'pref-close','aria-label':tr('关闭','Close'),disabled:busy,onClick:()=>finish(false)},glyph('cross',18))),
          h('main',null,
            h('p',{className:'intro'},tr('保存后，新项目会自动沿用，不再询问。你可以随时在设置中修改。','New projects use these settings without asking again. Change them anytime in Settings.')),
            h('div',{className:'pref-choices'},fields.map(([field,label,options])=>h('div',{key:field,className:'line'},
              h('div',{className:'label'},label),group(field,label,options)))),
            settings?tip(tr('自动项由 Agent 根据项目选择。已确认的项目保持原设置。','The agent chooses automatic options per project. Existing projects keep their settings.')):
              h('section',{'aria-live':'polite','aria-atomic':true},
                h('div',{className:'summary'},h('div',{className:'sum'},h('span',null,tr('本次采用','Using')),
                  h('b',null,actual.model.toUpperCase(),h('i',null,'·'),actual.quality,h('i',null,'·'),actual.audio?yes:no))),
                tip(tr('选择「仅做规划」可继续讨论分镜，本轮不生成，也不保存设置。','Plan only keeps the conversation going without generating clips or saving preferences.'))),
            error?h('p',{role:'alert'},error):null),
          h('footer',null,
            h('button',{className:'pref-reset',disabled:busy||Object.keys(reset).every(k=>reset[k]===value[k]),onClick:()=>set(reset)},
              glyph('reset'),tr('恢复初始值','Reset')),
            h('button',{className:'pref-cancel',disabled:busy,onClick:()=>finish(false)},settings?tr('取消','Cancel'):tr('仅做规划','Plan only')),
            h('button',{className:'primary',disabled:busy,onClick:()=>finish(true)},
              settings?tr('保存设置','Save'):tr('保存并继续','Save & go')))))
      const wrapped=h('div',{className:'pv-root',style:{display:'contents'}},panel)
      return createPortal?createPortal(wrapped,document.body):wrapped
    }

    function PreferenceSettings({t,catalog}){
      const [opened,open]=useState(false)
      const prefs=catalog.generationPreferences??initialPreferences
      const cn=t('showcaseLanguage')==='zh-CN'
      const auto=cn?'自动':'Auto'
      const summary=prefs.configured?[prefs.model==='auto'?(cn?'Agent 推荐':'Agent pick'):prefs.model.toUpperCase(),
        prefs.quality==='auto'?auto:prefs.quality,prefs.audio==='auto'?auto:prefs.audio==='on'?(cn?'有声':'On'):(cn?'无声':'Off')].join(' · '):(cn?'未设置':'Not set')
      return h(React.Fragment,null,
        h('button',{type:'button',className:'pv-budget-entry',onClick:()=>open(true),'aria-haspopup':'dialog'},pvLineIcon('preferences',20),
          h('span',null,h('strong',null,cn?'生成偏好':'Generation preferences'),
            h('small',null,summary)),pvLineIcon('arrow',16)),
        opened?h(PreferenceWindow,{defaults:prefs,t,close:()=>open(false)}):null)
    }

    function ProjectListener({sid,t,ctx}){
      const [project,update]=useState(null)
      useEffect(()=>{
        const ctrl=new AbortController()
        let timer
        const poll=async()=>{
          if(ctrl.signal.aborted)return
          const current=ctx.get?.('uiSession')?.adapter?.current?.getSnapshot()?.key
          if(document.hidden||(current&&current!==sid)){update(null);timer=setTimeout(poll,1200);return}
          try{
            const result=await preferenceRequest(sid,null,ctrl.signal)
            if(ctrl.signal.aborted)return
            if(result.defaults?.configured){
              update(null)
              publishCatalog({...catalogSnapshot,generationPreferences:result.defaults})
              return
            }
            const active=ctx.get?.('uiSession')?.adapter?.current?.getSnapshot()?.key
            const next=document.hidden||(active&&active!==sid)?null:result.project
            update(old=>old?.id===next?.id?old:next)
            timer=setTimeout(poll,next?1200:250)
          }catch{if(!ctrl.signal.aborted)timer=setTimeout(poll,3000)}
        }
        poll()
        return ()=>{clearTimeout(timer);ctrl.abort()}
      },[sid,ctx])
      return project?h(PreferenceWindow,{key:project.id,project,sid,t,defaults:project.defaults,close:()=>update(null)}):null
    }

    function BudgetPanel({catalog,sid,t,settings}){
      const tr=(zh,en)=>t('showcaseLanguage')==='zh-CN'?zh:en
      const [opened,show]=useState(false)
      const bodyRef=useRef(null)
      const [g,update]=useState(null),[draft,edit]=useState(null),[step,review]=useState(0)
      const [error,warn]=useState(''),[saving,save]=useState(false)
      React.useLayoutEffect(()=>{
        if(!opened || !bodyRef.current)return
        const body=bodyRef.current
        body.scrollTop=0
        const field=step?null:body.querySelector('input[type=number]')
        const target=field??body.closest('dialog')?.querySelector('[data-keep]')
        target?.focus({preventScroll:true})
      },[opened,step,draft?.mode])
      const url=BRIDGE+'/pixverse/budget?session='+encodeURIComponent(sid||'')
      useEffect(()=>{
        let live=true,timer
        const read=async()=>{
          try{
            const res=await fetch(url)
            if(!res.ok)throw Error()
            const data=await res.json()
            if(live)update(data)
          }catch{if(live)update(null)}
          if(live)timer=setTimeout(read,3000)
        }
        if(!saving)read()
        return ()=>{live=false;clearTimeout(timer)}
      },[url,saving])
      if(!g)return settings?h('p',null,tr('正在读取本地预算…','Reading local budget…')):null
      const labels={once:tr('逐次确认','Per request'),session:tr('本次会话','Session'),day:tr('单日预算','Daily')}
      const active=g.mode!=='once'
      const summary=(g.waiting?tr('并发已满，排队中 · ','Queued · '):'')+labels[g.mode]+(active?' · '+(g.blocked?tr('已暂停','Paused'):
        tr('剩余 ','Left ')+g.remaining.toLocaleString()+' / '+g.limit.toLocaleString()+tr(' 积分',' credits')):'')
      const button=(label,onClick,disabled=false,primary=false)=>h('button',{type:'button',disabled:saving||disabled,onClick,className:primary?'main':''},label)
      const start=mode=>{edit(mode?{mode,limit:g.limit??'',risky:g.risky??false,renew:g.renew??false,revision:g.revision,localRevision:g.localRevision}:null);review(0);warn('')}
      const close=()=>{if(!saving){show(false);start(null)}}
      const open=()=>{start(active?null:sid?'session':'day');show(true)}
      const entry=settings?h('button',{type:'button',className:'pv-budget-entry',onClick:open,'aria-haspopup':'dialog',disabled:g.pending},
        pvLineIcon('wallet',20),h('span',null,h('strong',null,tr('生成预算','Generation budget')),
          h('small',null,g.pending?tr('正在授权','Approval pending'):summary)),pvLineIcon('arrow',16)):
        active?h('div',{className:'pv-allowance strip'},summary,button(tr('管理','Manage'),open,g.pending)):null
      if(!opened)return entry
      const patch=data=>edit({...draft,...data})
      const commit=async()=>{
        save(true)
        try{
          const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-PixVerse-Action':'budget'},
            body:JSON.stringify({...draft,scope:catalog.cardScope,limit:Number(draft.limit),confirmed:true,riskAccepted:step===2})})
          if(!res.ok)throw Error()
          update(await res.json());start(null);show(false)
        }catch{start(null);warn(tr('未保存，请刷新后核对额度和在途任务。','Changes not saved. Check budget and pending tasks.'))}
        finally{save(false)}
      }
      const daily=draft?.mode==='day',off=draft?.mode==='once'
      const changed=draft&&(daily||g.mode==='day'?draft.revision!==g.revision:draft.localRevision!==g.localRevision)
      const editing=draft&&!changed&&!g.pending
      const danger=editing&&step===2
      const unit=tr('积分','credits')
      const current=editing?draft.mode:g.mode
      const blocked=g.pending||g.blocked||!!g.inFlight
      const amount=Number(draft?.limit)
      const valid=Number.isSafeInteger(amount)&&amount>0&&(current!==g.mode||amount>=g.used)
      const flag=(key,label)=>h('label',{className:'pv-toggle-row'},h('span',null,label),
        h('input',{type:'checkbox',role:'switch',checked:draft[key],onChange:e=>patch({[key]:e.target.checked})}))
      const row=(key,value)=>h('div',{className:'pv-budget-line'},h('span',null,key),h('b',null,value))
      const limit=value=>h('div',{className:'pv-budget-total'},h('strong',null,Number(value).toLocaleString()),' ',unit)
      const hint=daily?(draft.renew?tr('所有会话共用，每天本地零点恢复，直至关闭。','Shared across chats. Renews at local midnight until disabled.'):
        tr('所有会话共用，今晚零点到期。','All chats until local midnight.')):tr('仅限当前会话。','Applies only to this chat.')
      const changeMode=mode=>{
        if(mode==='once'){
          if(active){start('once');review(1)}else start(null)
        }else if(editing)patch({mode,renew:false})
        else start(mode)
      }
      const segment=h('div',{className:'pv-budget-modes',role:'group','aria-label':tr('授权范围','Scope')},
        ...['once','session','day'].filter(k=>sid||k!=='session').map(k=>h('button',{key:k,type:'button',
          'aria-pressed':current===k,disabled:saving||g.pending||(k==='day'&&g.sharedBusy)||(k!=='once'&&blocked),onClick:()=>changeMode(k)},labels[k])))
      const status=g.blocked||g.pending||g.remaining<=0
      const idle=active?h(React.Fragment,null,
        h('div',{className:'pv-budget-summary'},
        h('div',{className:'pv-budget-line'},h('span',null,tr('剩余额度','Remaining')),h('span',null,labels[g.mode])),
        h('div',{className:'pv-balance-row'},limit(g.remaining),
          h('span',{className:'pv-budget-state'+(status?' paused':'')},
            g.blocked?tr('已暂停','Paused'):g.pending?tr('处理中','Pending'):g.remaining<=0?tr('已用完','Depleted'):tr('已授权','Authorized'))),
        h('div',{className:'pv-meter',role:'meter','aria-label':tr('剩余额度','Remaining'),'aria-valuemin':0,'aria-valuemax':g.limit,
            'aria-valuenow':Math.max(0,g.remaining)},h('div',{style:{width:Math.max(0,Math.min(100,100*g.remaining/g.limit))+'%'}})),
        h('div',{className:'pv-budget-line'},h('span',null,tr('已计入 ','Used ')+g.used.toLocaleString()+(g.reserved?tr(' · 预留 ',' · Reserved ')+g.reserved:'')),
          h('span',null,tr('共 ','Total ')+g.limit.toLocaleString()))),
        g.renew||g.risky?h('small',null,[g.renew&&tr('每日自动恢复','Renews daily'),g.risky&&tr('允许无报价单笔执行','Unquoted tasks enabled')].filter(Boolean).join(' · ')):null):
        h(React.Fragment,null,segment,h('p',null,sid?tr('每次生成前，先确认本次所需积分。','Review each request, or set a budget to generate without interruptions.'):
          tr('单日预算由所有会话共用。会话预算请在对话中设置。','Daily budgets span chats. Set a session budget in a chat.')))
      const title=!editing||!step?tr('生成预算','Generation budget'):off?tr('关闭预算授权？','Disable budget?'):
        danger?tr('允许无报价执行？','Allow unquoted tasks?'):tr('核对预算授权','Review budget')
      const heading=h('div',{className:'pv-budget-title'},pvLineIcon(danger?'warn':'wallet',20),
        h('strong',null,title),h('small',null,catalog.region==='cn'?tr('国内','CN'):tr('海外','Global')),
        h('button',{type:'button','data-keep':true,'aria-label':tr('关闭','Close'),disabled:saving,onClick:close},pvLineIcon('close',18)))
      return h(React.Fragment,null,entry,h(CardConfirm,{title,close,heading,variant:'pv-allowance'+(danger?' risk':'')},
        h('div',{className:'pv-budget-body',ref:bodyRef},
        error?h('p',{role:'alert'},error):null,
        g.waiting?h('p',{role:'status'},tr('并发已满。已保留额度，稍后重新报价并尝试当前任务。','At capacity. Credits reserved while waiting to re-quote this task.')):null,
        daily&&g.sharedBusy&&!g.pending?h('p',null,tr('其他会话正在授权，暂时不能切换为共享预算。','Wait for other approvals before sharing a daily budget.')):null,
        g.blocked?h('p',{role:'alert'},tr('扣费不明或超额，已暂停。请核对平台账单。','Paused. Check the bill for an overrun or unknown charge.')):null,
        g.pending||changed?h('p',null,tr('授权处理中或已变更，请重新核对。','Authorization pending or changed. Review again.')):null,
        !editing?idle:h(React.Fragment,null,
          !step?h(React.Fragment,null,h('div',{className:'pv-budget-scope'},segment,h('p',null,hint)),
            h('label',{className:'pv-limit-row'},h('span',null,tr('总额度','Total limit')),
              h('span',{className:'pv-budget-field'},
              h('input',{type:'number',min:1,step:1,inputMode:'numeric',placeholder:'0',value:draft.limit,'aria-invalid':draft.limit!==''&&!valid,onChange:e=>patch({limit:e.target.value})}),unit)),
            draft.limit!==''&&!valid?h('p',{role:'alert'},!Number.isSafeInteger(amount)||amount<1?
              tr('请输入大于零的整数。','Enter a positive whole number.'):tr('总额度不能低于已计入的积分。','The limit cannot be less than usage.')):null,
            g.mode===current&&g.used?row(tr('已计入','Already counted'),g.used+' '+unit):null,
            daily?flag('renew',tr('每天零点自动恢复','Renew daily at midnight')):null,
            h('details',{open:draft.risky||undefined},h('summary',null,tr('高级设置','Advanced'),pvLineIcon('down',15)),
              flag('risky',tr('无报价时仍允许单笔执行','Allow unquoted single tasks')))):
            !off?h('div',{className:'pv-budget-summary'},
              h('div',{className:'pv-budget-line'},limit(amount),h('b',null,labels[current])),h('p',null,hint),
              active&&current===g.mode?row(tr('调整后剩余','New balance'),(amount-g.used)+' '+unit):null):null,
          off?h('p',null,tr('恢复逐次确认。已经提交的任务仍可能扣费。','Return to per-request approval. Submitted tasks may still incur charges.')):
            h(React.Fragment,null,
              (daily&&g.otherSessions)||(active&&g.mode!==current)?h('p',null,tr('将替换原预算，重新计额。','Replaces previous budgets with a fresh limit.')):null,
              h('div',{className:'pv-budget-note'+(draft.risky?' caution':''),role:danger?'alert':'note'},pvLineIcon(draft.risky?'warn':'info',16),
                h('span',null,danger?tr('无报价时也会自动执行，每次仅一笔。实际费用可能超过剩余额度，超额或扣费不明后暂停。','Each unquoted task can incur charges beyond your remaining budget. One task at a time. Overruns or unclear charges pause spending.'):draft.risky?tr('额度内自动执行。无报价时每次仅执行一笔，可能超过剩余额度。超额或扣费不明时暂停。','Automatic within budget. One unquoted task at a time may exceed it. Known overruns or unclear charges pause spending.'):
                  tr('额度内自动执行。超额、无报价或扣费不明时暂停。','Automatic within budget. Pauses for missing quotes, unknown charges or overruns.')))),
          )),
        !editing?h('div',{className:'actions'},
          active?button(tr('关闭授权','Disable'),()=>changeMode('once'),g.pending):button(tr('取消','Cancel'),close),
          active?button(tr('调整额度','Adjust'),()=>start(g.mode),blocked,true):null):
        h('div',{className:'actions'},button(tr('取消','Cancel'),close),
            button(!step?tr('核对授权','Review'):off?tr('确认关闭','Disable'):danger?tr('我接受超额风险','Accept overrun risk'):tr('确认授权','Authorize'),
              ()=>!step||(!off&&draft.risky&&step===1)?review(step+1):commit(),!off&&(!valid||(daily&&g.sharedBusy)),true))))
    }

    function PixVerseTab({ t, composer }) {
      const catalog = useCatalog()
      const view = usePanelView()
      const [filter, setFilter] = useState('all')
      const [type, setType] = useState('all')
      const [search, setSearch] = useState('')
      const intent = useRef(null)
      const returnFocus = useRef(null)
      const [resume, setResume] = useState(null)
      useEffect(() => {
        return () => { intent.current = null }
      }, [composer.sessionId])
      useEffect(() => {
        if (view === 'home') closeTask()
        if (view !== 'settings') intent.current = null
        if (view !== 'home') setResume(null)
      }, [view])
      const [settingsOpened, setSettingsOpened] = useState(view === 'settings')
      const all = useRefreshAll(catalog, t, true)
      const id = React.useId()
      const scroll = useRef(null)
      const typeScroll = useRef(null)
      const statusScroll = useRef(null)
      useEffect(() => {
        const node = scroll.current
        const mark = visible => {
          if (visible) visiblePanels.add(node)
          else visiblePanels.delete(node)
          for (const notify of visibilityListeners) notify()
        }
        const observer = new IntersectionObserver(([entry]) => mark(entry.isIntersecting))
        observer.observe(node)
        return () => { observer.disconnect(); mark(false) }
      }, [])
      const { activeTask, openTask, closeTask } = useTaskHistorySelection({ catalog, scroll, view })
      const Detail = typeof composer?.useInput === 'function' ? TaskDetailWithDraftValue : TaskDetail
      useEffect(() => {
        if (view === 'settings') setSettingsOpened(true)
      }, [view])

      const section = (name, content) => h('div', {
        id: id + '-pane-' + name, role: 'tabpanel', hidden: name !== view,
        'aria-labelledby': id + '-tab-' + name,
      }, content)
      return h('div', { className: 'pv-root pv-panel' },
        h('div', { className: 'pv-panel__narrow', role: 'status', title: t('narrowSidebar') },
          h(Icon, { name: 'panel', size: 24 }),
          h('span', { className: 'pv-panel__narrow-label' }, t('narrowSidebar'))),
        h(SettingsSeat,{sessionId:composer.sessionId}),
        h(PanelHeader, { catalog, t, view, id }),
        catalog.cardScope&&view!=='settings'?h(BudgetPanel,{t,catalog,sid:composer.sessionId,key:catalog.cardScope}):null,
        h(RuntimeNotice, { catalog, t }),
        h('div', { className: 'pv-panel__scroll', ref: scroll, 'data-task-history-scroll': '' },
          h('div', { className: 'pv-axis pv-panel__content' + (view === 'tasks' ? ' pv-panel__content--tasks' : '') },
            section('home', view === 'home' ? h(Home, { t, catalog, composer, resume, returnFocus,
              onOpen: task => { openTask(task); setPanelView('tasks') },
              onConfigure: next => { intent.current = next ?? { sessionId: composer.sessionId }; setPanelView('settings') },
            }) : null),
            section('tasks', view === 'tasks' ? activeTask ? h(Detail, {
              key: catalog.region + ':' + taskIdentity(activeTask), task: activeTask, catalog, composer, t, onBack: closeTask,
            }) : h('div', { className: 'pv-task-history-pane' },
              h(TaskHistoryFilters, {
                t, type, setType, filter, setFilter, search, setSearch, refresh: all.button, typeScroll, statusScroll,
              }),
              all.notice ? h(Feedback, { tone: all.notice.tone, className: 'pv-task-feedback' }, all.notice.text) : null,
              h(TaskHistoryGrid, { catalog, filter, type, search, t, onOpen: openTask })) : null),
            section('showcase', view === 'showcase' ? h(PanelExamples, { t, composer }) : null),
            view==='settings'?h(PreferenceSettings,{t,catalog}):null,
            view==='settings'&&catalog.cardScope?h(BudgetPanel,{t,catalog,sid:composer.sessionId,settings:true,key:catalog.cardScope}):null,
            section('settings', view === 'settings' || settingsOpened
              ? h(SettingsView, { t, key: view === 'settings' && intent.current ? 'guided' : 'normal',
                  origin: view === 'settings' ? intent.current : null,
                  onCancel: () => {
                    returnFocus.current = intent.current?.trigger ?? intent.current?.mode
                    intent.current = null
                    setPanelView('home')
                  }, onVerified: () => {
                  if (!intent.current || panelView !== 'settings' || composer.sessionId !== intent.current.sessionId) return
                  setResume(intent.current.draft ? intent.current : null)
                  intent.current = null
                  setPanelView('home')
                }, catalogRegion: catalog.status === 'ok' ? catalog.region : undefined,
                  onChange: () => loadCatalog({ force: true, afterMutation: true }) }) : null))))
    }

    function sidebarAvailable(ctx) {
      try {
        const service = typeof ctx.get === 'function' ? ctx.get('sidebarRight') : ctx.sidebarRight
        return typeof service?.openTab === 'function'
      } catch {
        return false
      }
    }

    function OpenButton({ ctx, t }) {
      const [feedback, showFeedback] = useNotice()
      return h('span', { className: 'pv-root pv-entry' },
        h('button', {
          type: 'button', className: 'pv-entry__hit', title: t('openSidebar'),
          onClick: () => {
            const opened = openPanelView(ctx, 'open-button', 'home')
            showFeedback(opened ? null : t('sidebarUnavailable'))
          },
        }, h('span', { className: 'pv-entry__visual' }, h(Logo, { size: 14 }), t('title'))),
        feedback ? h('span', { className: 'pv-entry__notice', role: 'status' }, feedback) : null)
    }

    return {
      // Keep the dependency list minimal: an unresolvable injected service
      // prevents the whole client plugin (including the dock) from activating.
      inject: ['slots', 'locale'],
      apply(ctx) {
        installStyles()
        report(`client-loaded ${CLIENT_VERSION}`)
        let t = key => zh[key] ?? key
        try {
          ctx.locale.register(NS, { zh, en })
          t = ctx.locale.bind(NS)
        } catch {
          // Keep the Chinese fallback.
        }

        try {
          if(typeof ctx.inject==='function')ctx.inject(['uiConversation','slots'],scope=>installSentRecipes(scope,t))
          else installSentRecipes(ctx,t)
        } catch { report('user text seat unavailable') }
        let receiptsRegistered = false
        const registerTurnReceipts = () => {
          if (receiptsRegistered) return
          let dispose
          try {
            const conversation = typeof ctx.get === 'function' ? ctx.get('uiConversation') : ctx.uiConversation
            if (typeof conversation?.events?.register !== 'function') return
            dispose = conversation.events.register(videoReceiptDefinition)
            ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
              name: 'conversation.chat.turnTail',
              id: VIDEO_RECEIPT_KEY,
              locale: NS,
            }, ({ turn, sessionId } = {}) => h(ConversationVideoReceipts, { turn, sessionId, ctx, t })))
            ctx.effect(() => dispose, 'pixverse: video receipt events')
            receiptsRegistered = true
          } catch (error) {
            dispose?.()
            report('video receipt seat unavailable: ' + (error instanceof Error ? error.message : String(error)))
          }
        }
        registerTurnReceipts()

        try {
          ctx.slots.inject('conversation.composer', () => {
            const dispose=ctx.slots.register({
              name:'conversation.composer', priority:1000,
              select: owner => {
                if(!owner.sessionId || owner.pendingInteraction) return null
                const card=parseCard(readComposer(ctx,owner.sessionId)?.state)
                return card ? {kind:card.id} : null
              },
            },props=>h(ComposerDesk,{...props,ctx,t}))
            cardSeat=true
            return ()=>{cardSeat=false;dispose()}
          })
        } catch { cardSeat=false }
        // DSH's + menu and slash palette share the public command registry.
        ctx.inject?.(['commandUi'], scope => {
          scope.effect(()=>scope.get('commandUi').register({
            name:'pixverse',label:()=> 'PixVerse',icon:Logo,
            description:()=>t('showcaseLanguage')==='zh-CN'?'用当前文字创作视频':'Create a video from this draft',
            available:({sessionId})=>cardSeat && !!sessionId,
            ui:{kind:'action',run:({sessionId})=>{
              const start=readComposer(ctx,sessionId)?.state
              if(!start || start.phase!=='plain')return
              if(parseCard(start))return activeCards.get(sessionId)?.()
              if(start.attachmentIds.length || start.occurrences?.length || draftRecipeReferences(start.draft).length)
                return openPanelView(ctx,'command','home')
              void loadCatalog({force:true,afterMutation:true}).then(snapshot=>{
                const live=readComposer(ctx,sessionId)
                const key=ctx.get('uiSession')?.adapter?.current?.getSnapshot()?.key
                if(!live || (key && key!==sessionId) || live.state.phase!=='plain' || live.state.draftRev!==start.draftRev ||
                  live.state.draft!==start.draft || live.state.attachmentIds.length || live.state.occurrences?.length)return
                if(!snapshot?.key?.configured||!snapshot.cardScope||snapshot.accountError)return openPanelView(ctx,'command','settings')
                const prompt=cardText(newCreationCard('PV-01',start.draft,snapshot.cardScope))
                if(beginDesk(ctx,sessionId,{id:uid(),kind:'new',origin:'start:PV-01',text:prompt,adopt:true}))
                  requestAnimationFrame(()=>activeCards.get(sessionId)?.())
              }).catch(()=>report('PixVerse command unavailable'))
            }}
          }),'pixverse: create from composer')
        })
        ctx.slots.inject('conversation.input.dock',()=>ctx.slots.register({
          name:'conversation.input.dock',id:'pixverse-queue',order:21,inject:sessionId=>({sessionId})
        },({sessionId,useInput})=>sessionId?h(React.Fragment,null,
          h(ProjectListener,{key:sessionId,sid:sessionId,t,ctx}),
          useInput?h(QueueTools,{ctx,sessionId,useInput,t}):null):null))
        const injectDockSession = sessionId => ({ pixVerseSessionId: sessionId })

        let launcherInstalled = false
        let launcherReady = false
        const fallbackListeners = new Set()
        const availability = available => {
          launcherReady = available
          for (const fn of fallbackListeners) fn()
        }
        function Fallback({ children }) {
          const active = React.useSyncExternalStore(fn => {
            fallbackListeners.add(fn)
            return () => fallbackListeners.delete(fn)
          }, () => launcherReady && sidebarAvailable(ctx))
          return active ? null : children
        }
        const fallback = component => h(Fallback, null, component)
        // The Host statistics share this one-line slot below the composer.
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'pixverse-status',
          order: 30,
          inject: injectDockSession,
        }, ({ pixVerseSessionId } = {}) => fallback(h(StatusEntry, { t, ctx, sessionId: pixVerseSessionId }))))

        // Host-owned full-width slot above the composer for the expanded fallback.
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'pixverse-panel',
          order: 30,
          inject: injectDockSession,
        }, ({ pixVerseSessionId, sessionId = pixVerseSessionId, useInput, inputActions, useContextMenu } = {}) =>
          fallback(withOriginalImageMenu(h(ExpandedDockEntry, {
            t, ctx, composer: { ctx, sessionId, useInput, inputActions },
          }), useContextMenu, sessionId))))

        // Composer tool row: a compact entry point for the sidebar tab.
        try {
          ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
            name: 'conversation.input.left',
            id: 'pixverse-open',
            order: 30,
          }, () => fallback(h(OpenButton, { ctx, t }))))
        } catch (error) {
          console.warn('[pixverse] composer entry registration failed', error)
        }

        // Right sidebar: a full task panel. On a cold start the sidebar services
        // mount after this plugin, so register immediately and again when the
        // optional services become available.
        const registerSidebar = () => {
          if (sidebarReady) return true
          const tabs = typeof ctx.get === 'function' ? ctx.get('sidebarRightTabs') : ctx.sidebarRightTabs
          if (tabs === undefined) return false
          try {
            tabs.register({
              id: TAB_ID,
              kind: KIND,
              priority: 'extension',
              title: () => t('title'),
            })
            report('tab: type registered')
          } catch (error) {
            // A hot-reloaded module finds its previous registration still live; reuse it.
            const message = error instanceof Error ? error.message : String(error)
            if (!message.includes('already registered')) {
              report(`tab type failed: ${message}`)
              return false
            }
            report('tab: type already registered, reusing')
          }
          // The seat resolves the body by the type id, older builds by kind; register both
          // keys inside one injection so the owner key keeps a single registration set.
          try {
            ctx.slots.inject('sidebar.right.pane.tab', () => {
              const disposers = TAB_KEYS.map(key => ctx.slots.register({
                name: 'sidebar.right.pane.tab',
                key,
                locale: NS,
              }, ({ sessionId, useInput, inputActions, useContextMenu } = {}) => withOriginalImageMenu(h(PixVerseTab, {
                key: sessionId, t, composer: { ctx, sessionId, useInput, inputActions },
              }), useContextMenu, sessionId)))
              report(`tab body ok: ${TAB_ID}, ${KIND}`)
              return () => { for (const dispose of disposers) dispose() }
            })
          } catch (error) {
            report(`tab body failed: ${error instanceof Error ? error.message : String(error)}`)
            return false
          }
          try {
            ctx.slots.inject('sidebar.right.pane.tab.title', () => {
              const disposers = TAB_KEYS.map(key => ctx.slots.register({
                name: 'sidebar.right.pane.tab.title',
                key,
                locale: NS,
              }, () => h('span', { className: 'pv-root pv-panel__slot-title' }, h(Logo, { size: 16 }), t('title'))))
              report(`tab title ok: ${TAB_ID}, ${KIND}`)
              return () => { for (const dispose of disposers) dispose() }
            })
          } catch (error) {
            report(`tab title failed: ${error instanceof Error ? error.message : String(error)}`)
            return false
          }
          sidebarReady = true
          report('tab: registered')
          return true
        }

        const connect = () => {
          if (!registerSidebar() || !sidebarAvailable(ctx) || launcherInstalled) return
          try { launcherInstalled = installLauncher(ctx, t, availability) }
          catch { availability(false) }
        }
        connect()
        // Wait for late-mounted services on a cold start; the listener is owned
        // by this context and removed with it, with no polling or timers.
        try {
          ctx.on('internal/service', name => {
            if (['layout', 'uiSession', 'uiWorkspace', 'sidebarRightTabs', 'sidebarRight'].includes(name)) connect()
            if (name === 'uiConversation') registerTurnReceipts()
          })
        } catch (error) {
          report(`internal/service listener failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      },
    }
  },
})
