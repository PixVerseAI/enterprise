// Translate the previously approved DSH plan into typed Enterprise CLI options.
// Keep the original object intact for history, pricing and preflight fingerprints.
const operations = new Map([
  ['text', 'video_generate'], ['img', 'video_from_image'], ['transition', 'video_f2v'],
  ['fusion', 'video_fusion'], ['extend', 'video_extend'], ['expand', 'video_expand'],
  ['upscale', 'video_upscale'], ['mimic', 'video_mimic'], ['swap', 'video_swap'],
  ['sound_effect', 'video_sound_effect'], ['music_mv_agent', 'agent_mv'],
  ['avatar', 'video_avatar'], ['lip_sync', 'video_lipsync'],
])

const aliases = {
  generate_audio_switch: 'audio', original_sound_switch: 'original_sound',
  lip_sync_tts_speaker_id: 'tts_speaker_id', lip_sync_tts_content: 'tts_content',
  lip_sync_tts_speed: 'tts_speed', caption_switch: 'caption', lip_sync_switch: 'lip_sync',
  image_references: 'image_ref', video_references: 'video_ref', audio_references: 'audio_ref',
}

// Keep preview, preflight, history and the CLI aligned, including old cards.
export function modelOptions(args) {
  const model=String(args.model??'v6').trim().toLowerCase()
  const negative=args.negativePrompt
  return {model,...(!['v7','gaze'].includes(model)&&negative!=null?{negative_prompt:negative}:{})}
}

export function generationOptions(endpoint, payload) {
  const key = /^video\/([a-z_]+)\/generate$/.exec(endpoint)?.[1]
  const operation = payload.template_id === undefined ? operations.get(key) : 'template_generate'
  if (!operation) throw new Error('Unsupported PixVerse operation')
  const params = Object.fromEntries(Object.entries(payload).map(([k, value]) =>
    [Object.hasOwn(aliases, k) ? aliases[k] : k, value]))
  if(params.model!=null){
    params.model=modelOptions(params).model
    if(['v7','gaze'].includes(params.model)){
      delete params.negative_prompt
      delete params.negativePrompt
    }
  }
  if (operation === 'template_generate') {
    params.img_id = params.img_ids ?? (params.img_id === undefined ? [] : [params.img_id])
    delete params.img_ids
  }
  if (operation === 'agent_mv') {
    if (params.mv_agent_type !== 'vibe_mv_v3_custom' ||
        (params.instrumental_switch !== undefined && params.instrumental_switch !== false)) {
      throw new Error('Unsupported MV mode')
    }
    for (const [source, target] of [['image_ref', 'img_id'], ['style_img_references', 'style_img_id']]) {
      const refs = params[source]
      if (refs !== undefined) {
        if (!Array.isArray(refs) || refs.length !== 1 || !refs[0]?.img_id) {
          throw new Error('Invalid MV image reference')
        }
        params[target] = refs[0].img_id
        if (target === 'img_id') params.img_ref_name = refs[0].ref_name
      }
      delete params[source]
    }
    // V3 Custom ignores the legacy instrumental flag.
    delete params.instrumental_switch
    delete params.mv_agent_type
  }
  return { operation, params }
}
