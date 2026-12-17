const ASSET_ORIGIN = 'https://media.pixverse.ai'
const GENERATION = Object.freeze({ model: 'v6', quality: '720p', duration: 8, generateAudio: false })

const asset = (role, label, path) => Object.freeze({ role, label, url: ASSET_ORIGIN + path })
const CORRIDOR_MASK_REFERENCE = Object.freeze({
  ...asset('historical_mask', 'Historical mask preview', '/openapi%2F707a0935-683e-4fcb-a349-fc2d805926db_f7b8f400dd1270edce434f329fe0b9c0_auto.png'),
  mediaType: 'image',
})
const sourceVideo = (role, label, path, duration = 8.041667) => Object.freeze({
  ...asset(role, label, path),
  mediaType: 'video',
  idField: 'video_media_id',
  duration,
})
const sourceImage = (role, label, path) => Object.freeze({
  ...asset(role, label, path),
  mediaType: 'image',
  idField: 'img_id',
})

function scenarioRecipe(caseId, capability, mode, params, payload, promptField, materials, constraints = {}) {
  return Object.freeze({
    caseId, capability, mode, promptField, ...constraints,
    params: Object.freeze(params),
    payload: Object.freeze(payload),
    materials: Object.freeze(materials),
  })
}

// Pin the exact published CDN objects as well as their order and roles. The
// bundled catalog is checked before the control is advertised or executed.
const RECIPES = new Map([
  ['SC-01', Object.freeze({
    caseId: 'SC-01',
    capability: 'T2V',
    mode: 'text',
    originalModel: 'v6-max',
    promptField: 'prompt',
    params: Object.freeze({ ...GENERATION, aspectRatio: '16:9' }),
    materials: Object.freeze([]),
  })],
  ['SC-02', Object.freeze({
    caseId: 'SC-02',
    capability: 'I2V',
    mode: 'image',
    originalModel: 'v6-max',
    promptField: 'prompt',
    params: GENERATION,
    materials: Object.freeze([
      sourceImage('source_image', 'Camp image', '/openapi%2Fdb61b438-68d5-4740-a409-61c4a48e0c5e_747fd35610f63e434951214e17b21177_auto.png'),
    ]),
  })],
  ['SC-03', Object.freeze({
    caseId: 'SC-03',
    capability: 'F2V',
    mode: 'first_last',
    params: GENERATION,
    materials: Object.freeze([
      asset('first_frame', 'First frame', '/openapi%2F8184b180-1982-4959-8bf2-e1b9668105ae_69ff311e7e4434e235b82c3188352583_auto.png'),
      asset('last_frame', 'Last frame', '/openapi%2Fc95566eb-33d8-4899-b494-7853702e0b9b_e9053a0618d0cb2e05bc4814df754409_auto.png'),
    ]),
  })],
  ['SC-04', Object.freeze({
    caseId: 'SC-04',
    capability: 'Fusion',
    mode: 'fusion',
    params: Object.freeze({ ...GENERATION, aspectRatio: '16:9' }),
    materials: Object.freeze([
      asset('person', 'Person reference: person', '/openapi%2F0f159618-0097-421b-aaed-29592ceb050d_17fa6bd96bc37909ec2b1d15b592de61_auto.png'),
      asset('item', 'Jacket reference: item', '/openapi%2F45956e7e-015a-4957-8aa5-279f1c8eaa1d_7b01f4de536ea2f2ff2127e55588c48d_auto.png'),
      asset('place', 'Location reference: place', '/openapi%2Fd1b1acd6-f407-468b-aa99-82fe4decbaab_494ee7d153c9b61818af5c119a892762_auto.png'),
    ]),
  })],
  ['SC-05', scenarioRecipe('SC-05', 'Extend', 'extend',
    { model: 'v6', quality: '720p', duration: 5, generateAudio: false },
    {
      model: 'v6',
      quality: '720p',
      duration: 5,
      motion_mode: 'normal',
      generate_audio_switch: false,
      negative_prompt: 'extra fingers, fused hands, floating hands, broken cup, extra cups, warped rim, reversed wheel, jump cut, text, logos',
    },
    'prompt',
    [sourceVideo('source_video', 'Pottery source video', '/openapi%2F1de3d5fb-6a9b-4a46-bd70-4ecf46b699af.mp4')],
  )],
  ['SC-06', scenarioRecipe('SC-06', 'Expand', 'expand',
    { quality: '720p', aspectRatio: '16:9' },
    { quality: '720p', aspect_ratio: '16:9' },
    null,
    [sourceVideo('source_video', 'Portrait coastline video', '/openapi%2Ff5b4dea6-c0fc-4d62-9c6e-9bd4687ed149.mp4')],
  )],
  ['SC-08', scenarioRecipe('SC-08', 'Upscale', 'upscale', {}, {}, null,
    [sourceVideo('source_video', 'Restyled animation', '/openapi%2F8b34fc5d-24c6-4430-a3cc-e5af132c21e2.mp4')],
  )],
  ['SC-09', scenarioRecipe('SC-09', 'SoundEffect', 'sound', {},
    { original_sound_switch: false },
    'sound_effect_content',
    [sourceVideo('source_video', 'Silent rain-window video', '/openapi%2F149ff957-70bb-4549-be32-7f4df892e8f0.mp4')],
  )],
  ['SC-12', scenarioRecipe('SC-12', 'Mimic', 'mimic',
    { quality: '720p' }, { quality: '720p' },
    null,
    [
      sourceImage('target_image', 'Target character', '/openapi%2F0825d910-3ae6-4f48-a871-0c92f069f806_46ed42e912199da640160b154340d39b_auto.png'),
      sourceVideo('motion_video', 'Dance motion reference', '/openapi%2Fc3275115-309e-4bab-a1a2-f8e632428fab.mp4'),
    ],
  )],
  ['SC-13', scenarioRecipe('SC-13', '口型同步/视频数字人', 'lipsync', {}, {},
    'lip_sync_tts_content',
    [sourceVideo('source_video', 'Presenter source video', '/openapi%2F5292d2e6-20fc-4cbb-a407-d86920620374.mp4', 15.041667)],
    { speaker: 'Lyan', speakerScene: 'lip_sync' },
  )],
  ['SC-14', scenarioRecipe('SC-14', '图片数字人', 'avatar',
    { quality: '720p' },
    {
      quality: '720p',
      prompt: 'The presenter looks into the camera and speaks naturally with a welcoming expression, gentle small nods, natural blinks and restrained gestures; keep her face unobstructed and preserve the original person, clothing and background.',
    },
    'lip_sync_tts_content',
    [sourceImage('presenter_image', 'Presenter image', '/openapi%2F97428e1f-8bb7-4796-adc0-52b502630d28_eb4efbb4ec17f473072afd67e124734e_auto.png')],
    { speaker: 'Jessica Anne Bogart', speakerScene: 'avatar', qualityFromOutput: true },
  )],
  ['SC-15', scenarioRecipe('SC-15', 'Swap', 'swap',
    { quality: '720p' }, { quality: '720p' },
    null,
    [
      sourceVideo('source_video', 'Corridor source video', '/openapi%2F225a364e-2f68-436a-a7b2-cd7f09caaa01.mp4'),
      sourceImage('replacement_image', 'Replacement character', '/openapi%2Fdac6d26d-023b-41b8-97e8-387c10918137_72f4a17fd5d2e87c014727dd535570b9_auto.png'),
      CORRIDOR_MASK_REFERENCE,
    ],
    { keyframeSelector: 1, maskReference: CORRIDOR_MASK_REFERENCE.url },
  )],
  ['SC-16', scenarioRecipe('SC-16', 'Agent', 'musicMv',
    { quality: '720p', aspectRatio: '9:16' },
    {
      mv_agent_type: 'vibe_mv_v3_custom',
      mv_style: 'Midnight Haunts',
      music_style: '',
      lyric_text: 'Little ghosts in moonlit streets\nDancing on their silent feet\nMidnight haunts are here to play\nLaugh and chase the dark away',
      lip_sync_switch: true,
      preserve_outfit: true,
      caption_switch: false,
      instrumental_switch: false,
      quality: '720p',
      aspect_ratio: '9:16',
    },
    'mv_prompt',
    [
      sourceImage('character_image', 'Character reference', '/openapi%2Fc40a2ad3-97c6-4077-aa49-9545a1576105_5c06cd2cbbeb139efcb7ff5ab24e0068_auto.png'),
      Object.freeze({
        ...asset('music_audio', 'Music clip', '/openapi%2F8aa72df8-0fb5-4a95-9a48-09bfd9671a65.mp3'),
        mediaType: 'audio',
        idField: 'audio_media_id',
        duration: 40,
      }),
    ],
  )],
])

export const RECREATE_CASE_IDS = Object.freeze([...RECIPES.keys()])

export function getRecreateRecipe(caseId) {
  return RECIPES.get(caseId)
}

export function recreateShowcaseMetadata(item) {
  const recipe = getRecreateRecipe(item?.id)
  if (recipe === undefined || item.capability !== recipe.capability || !Array.isArray(item.inputs)) return undefined
  const saved = item.recorded_platform_parameters
  const fixedFields = recipe.payload ?? {
    model: recipe.originalModel ?? recipe.params.model,
    quality: recipe.params.quality,
    duration: recipe.params.duration,
    generate_audio_switch: recipe.params.generateAudio,
    ...(recipe.params.aspectRatio === undefined ? {} : { aspect_ratio: recipe.params.aspectRatio }),
  }
  const matchesParams = Object.entries(fixedFields).every(([key, value]) => {
    if (key === 'quality' && saved?.quality === undefined && recipe.qualityFromOutput) {
      return item.output?.width === 1280 && item.output?.height === 720 && value === '720p'
    }
    return saved?.[key] === value
  })
  if (!matchesParams) return undefined
  const draftText = recipe.promptField ? saved?.[recipe.promptField] : undefined
  if (recipe.promptField && (typeof draftText !== 'string' || !draftText.trim()
    || (!recipe.speaker && draftText !== item.prompt))) return undefined
  if (item.inputs.length !== recipe.materials.length) return undefined
  const sameMaterials = recipe.materials.every(({ label, url, mediaType, duration }, index) => {
    const input = item.inputs[index]
    return input?.type === (mediaType ?? 'image') && input.label === label && input.url === url
      && (duration === undefined || input.duration_seconds === duration)
  })
  if (!sameMaterials) return undefined
  return {
    caseId: recipe.caseId,
    mode: recipe.mode,
    params: recipe.params,
    ...(recipe.promptField === undefined ? {} : { promptField: recipe.promptField }),
    ...(recipe.originalModel === undefined ? {} : { originalModel: recipe.originalModel }),
    ...(recipe.speaker === undefined ? {} : { draftText, voice: recipe.speaker }),
    ...(recipe.qualityFromOutput ? { qualityFromOutput: true } : {}),
    ...(recipe.mode === 'musicMv' ? { style: recipe.payload.mv_style } : {}),
    materials: recipe.materials.map(({ role, mediaType }) => ({
      role,
      ...(mediaType === undefined ? {} : { mediaType }),
    })),
  }
}
