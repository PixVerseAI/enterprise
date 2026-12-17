"""公开生成场景的共享命令与请求构造；不调用内部工作流接口。"""

import re
from pathlib import Path
from urllib.parse import quote

import click

from .client import APIError
from .protocol import json_object

ID = click.IntRange(1, 2**64 - 1)
SEED = click.IntRange(0, 2147483647)
QUALITIES = ["360p", "540p", "720p", "1080p"]
RATIOS = ["16:9", "9:16", "4:3", "3:4", "1:1", "2:3", "3:2", "21:9"]


def opt(name, **kwargs):
    return ((name,), kwargs)


def options(*specs):
    def decorate(fn):
        for names, kwargs in reversed(specs):
            fn = click.option(*names, **kwargs)(fn)
        return fn

    return decorate


def quality(values=QUALITIES, default="720p"):
    return opt("--quality", type=click.Choice(values), default=default, show_default=True)


def aspect(values=RATIOS, default="16:9"):
    return opt("--aspect-ratio", type=click.Choice(values), default=default, show_default=True)


GENERATION_MODEL = opt(
    "--model", default="v7", show_default=True,
    help="使用 V7 需账号开通权限。沿用 V6 请指定 --model v6，拒绝时不会自动切换模型。",
)


# 按最终模型校验清晰度，不让 Click 在解析 --model 前返回混合候选。
GENERATION_QUALITY = opt("--quality", default="720p", show_default=True,
                         help="V7: 480p, 720p, 1080p, 2k。旧模型: 360p, 540p, 720p, 1080p。")
WATERMARK = opt("--ai-watermark", type=click.Choice(["ai_gen"]), help="仅国内支持 AI 生成水印。")
SOURCE = [opt("--source-video-id", type=ID), opt("--video-media-id", type=ID)]
WEBHOOK = opt("--webhook-id", help="同账号的数字字符串 Webhook ID。")
SEED_OPTION = opt("--seed", type=SEED)
VOICE = [opt("--audio-media-id", type=ID), opt("--tts-speaker-id"), opt("--tts-content"),
         opt("--tts-speed", type=float), opt("--subtitle/--no-subtitle", default=None)]
GENERATION = [
    opt("--prompt", required=True),
    opt("--model", default="v6", show_default=True),
    opt("--duration", type=click.IntRange(1), default=5, show_default=True),
    quality(),
    SEED_OPTION,
    opt("--negative-prompt"),
    opt("--audio/--no-audio", default=None),
    WEBHOOK,
]


def text(value, name, maximum=None, required=True):
    if value is None and not required:
        return
    if (not isinstance(value, str) or (required and not value.strip())
            or maximum is not None and len(value) > maximum):
        raise ValueError(f"{name} 内容为空或超过允许长度 {maximum}。")


def compact(values):
    # False、0 必须保留；未指定的选项不覆盖服务端默认值。
    return {key: value for key, value in values.items() if value is not None}


def source(source_video_id, video_media_id):
    if (source_video_id is None) == (video_media_id is None):
        raise ValueError("--source-video-id 和 --video-media-id 必须且只能提供一个。")
    return compact(dict(source_video_id=source_video_id, video_media_id=video_media_id))


def webhook(value):
    if value is not None and (not value.isascii() or not value.isdecimal() or int(value) < 1):
        raise ValueError("--webhook-id 必须是正整数字符串。")
    return compact({"webhook_id": value})


def voice(audio_media_id, tts_speaker_id, tts_content, tts_speed=None, subtitle=None):
    has_tts = tts_speaker_id is not None or tts_content is not None
    if (audio_media_id is not None) == has_tts:
        raise ValueError("音频 ID 与 TTS 参数组必须且只能选择一种。")
    options = compact({"lip_sync_tts_speed": tts_speed, "subtitle": subtitle})
    if audio_media_id is not None:
        return {"audio_media_id": audio_media_id, **options}
    return {"lip_sync_tts_speaker_id": tts_speaker_id, "lip_sync_tts_content": tts_content,
            **options}


def custom_voice_id(value):
    """只允许自定义音色标识，避免误删系统音色或拼入其他请求路径。"""
    if not isinstance(value, str) or not re.match(r"(?i)^custom_", value):
        raise ValueError("speaker-id 必须是创建响应中的custom_自定义音色ID。")
    return value


def generation(prompt, model, duration, quality, seed, negative_prompt, audio, webhook_id,
               ai_watermark=None):
    return {
        **compact(
            dict(
                prompt=prompt,
                model=model,
                duration=duration,
                quality=quality,
                seed=seed,
                negative_prompt=negative_prompt,
                generate_audio_switch=audio,
                ai_watermark=ai_watermark,
            )
        ),
        **webhook(webhook_id),
    }


def reference(raw, kind):
    item = json_object(raw)
    ids = {
        "image": ("img_id",),
        "video": ("source_video_id", "video_media_id"),
        "audio": ("audio_media_id",),
    }[kind]
    allowed = {*ids, "ref_name"}
    if kind == "image":
        allowed.add("type")
    if not isinstance(item, dict) or not item or set(item) - allowed:
        raise ValueError("引用对象包含不支持的字段。")
    if sum(key in item for key in ids) != 1:
        raise ValueError("每个引用必须包含且仅包含一个正确类型的资源 ID。")
    for key in ids:
        if key in item and (type(item[key]) is not int or not 1 <= item[key] < 2**64):
            raise ValueError("引用资源 ID 必须为正整数，不能是字符串或布尔值。")
    return item


def lyric_timestamp(filename):
    """读取公开歌词对象；顺序、文字及实际音频匹配由 Platform 校验。"""
    return filename if isinstance(filename, dict) else json_object(
        Path(filename).read_text(encoding="utf-8")
    )


def register_workflows(root, video, media, action):
    @video.command("sound-effect")
    @options(
        *SOURCE,
        opt("--sound-effect-content"),
        opt("--original-sound/--no-original-sound", default=None),
        SEED_OPTION,
        WEBHOOK,
    )
    @action
    def sound_effect(
        client,
        source_video_id,
        video_media_id,
        sound_effect_content,
        original_sound,
        seed,
        webhook_id,
    ):
        """给已有视频生成音效，可显式保留或关闭原声。"""
        text(sound_effect_content, "sound-effect-content", maximum=2048, required=False)
        return client.submit(
            "video/sound_effect/generate",
            {
                **source(source_video_id, video_media_id),
                **compact(
                    dict(
                        sound_effect_content=sound_effect_content,
                        original_sound_switch=original_sound,
                        seed=seed,
                    )
                ),
                **webhook(webhook_id),
            },
        )

    @video.command("f2v")
    @options(
        *GENERATION,
        WATERMARK,
        opt("--first-frame-img", required=True, type=ID),
        opt("--last-frame-img", required=True, type=ID),
    )
    @action
    def f2v(client, first_frame_img, last_frame_img, **kwargs):
        """首尾帧生成：两张已上传图片之间生成视频。"""
        return client.submit(
            "video/transition/generate",
            {
                **generation(**kwargs),
                "first_frame_img": first_frame_img,
                "last_frame_img": last_frame_img,
            },
        )

    @video.command("fusion")
    @options(
        opt("--prompt", help="V7 纯音频参考可省略提示词。"),
        GENERATION_MODEL,
        GENERATION_QUALITY,
        WATERMARK,
        SEED_OPTION,
        opt("--negative-prompt"),
        opt("--audio/--no-audio", default=None),
        WEBHOOK,
        opt("--duration", type=click.IntRange(0), default=None, help="V7 为 3–60 秒，默认 5 秒。"),
        aspect(RATIOS + ["auto"]),
        opt("--img-id", type=ID, multiple=True),
        opt(
            "--image-ref",
            multiple=True,
            help='重复传 JSON 对象，如 {"img_id":123,"ref_name":"dog"}。',
        ),
        opt("--video-ref", multiple=True, help="重复传 JSON 视频引用对象。"),
        opt("--audio-ref", multiple=True, help='V7 音频引用，如 {"audio_media_id":123}。'),
        opt("--reference-mode", type=click.Choice(["omni"]), help="V7 请省略此项。"),
    )
    @action
    def fusion(client, img_id, image_ref, video_ref, audio_ref, reference_mode,
               aspect_ratio, **kwargs):
        """V7: combine images, video and audio (3–60s). For V6 Omni pass --model v6.
        For a role-specific request, give each referenced asset a ref_name with
        --image-ref, --audio-ref or --video-ref. V7 accepts punctuation after @name.
        For older models use a space or prompt end.
        For example, use --prompt '@person wears @jacket and walks along @trail'
        """
        if img_id and image_ref:
            raise ValueError("--img-id 和 --image-ref 不可同时使用。")
        images = [reference(raw, "image") for raw in image_ref] or [{"img_id": i} for i in img_id]
        videos = [reference(raw, "video") for raw in video_ref]
        audios = [reference(raw, "audio") for raw in audio_ref]
        if kwargs["model"] in ("v7", "gaze") and kwargs["duration"] is None:
            kwargs["duration"] = 5
        return client.submit(
            "video/fusion/generate",
            {
                **generation(**kwargs),
                "aspect_ratio": aspect_ratio,
                **compact(
                    {
                        "image_references": images or None,
                        "video_references": videos or None,
                        "audio_references": audios or None,
                        "reference_mode": reference_mode,
                    }
                ),
            },
        )

    @video.command("extend")
    @options(*GENERATION, *SOURCE)
    @action
    def extend(client, source_video_id, video_media_id, **kwargs):
        """延长源视频时间。"""
        return client.submit(
            "video/extend/generate",
            {**source(source_video_id, video_media_id), **generation(**kwargs)},
        )

    @video.command("expand")
    @options(
        *SOURCE,
        opt("--aspect-ratio", required=True, help="目标画幅，包括接口支持的自定义比例。"),
        quality(["720p", "1080p"]),
    )
    @action
    def expand(client, source_video_id, video_media_id, aspect_ratio, quality):
        """扩展画面边界；独立于视频延长。"""
        return client.submit(
            "video/expand/generate",
            {
                **source(source_video_id, video_media_id),
                "aspect_ratio": aspect_ratio,
                "quality": quality,
            },
        )

    @video.command("upscale")
    @options(*SOURCE, SEED_OPTION, WEBHOOK)
    @action
    def upscale(client, source_video_id, video_media_id, seed, webhook_id):
        """视频超分。"""
        return client.submit(
            "video/upscale/generate",
            {
                **source(source_video_id, video_media_id),
                **compact({"seed": seed}),
                **webhook(webhook_id),
            },
        )

    @video.command("lipsync")
    @options(*SOURCE, *VOICE, WEBHOOK)
    @action
    def lipsync(client, source_video_id, video_media_id, webhook_id, **kwargs):
        """源视频配音频或TTS对口型。"""
        return client.submit(
            "video/lip_sync/generate",
            {**source(source_video_id, video_media_id), **voice(**kwargs), **webhook(webhook_id)},
        )

    @video.command("avatar")
    @options(
        opt("--img-id", required=True, type=ID),
        *VOICE,
        quality(),
        opt("--prompt"),
        WEBHOOK,
    )
    @action
    def avatar(client, img_id, quality, prompt, webhook_id, **kwargs):
        """图片数字人：图片配音频或TTS。"""
        return client.submit(
            "video/avatar/generate",
            {
                "img_id": img_id,
                "quality": quality,
                **compact({"prompt": prompt}),
                **voice(**kwargs),
                **webhook(webhook_id),
            },
        )

    @video.command("mimic")
    @options(
        *SOURCE,
        opt("--img-id", required=True, type=ID),
        quality(QUALITIES[:3]),
        opt("--post-reference", type=click.Choice(["image", "video"])),
        WEBHOOK,
    )
    @action
    def mimic(client, source_video_id, video_media_id, img_id, quality, post_reference, webhook_id):
        """图片主体模仿视频动作；post-reference 控制姿态参考。"""
        return client.submit(
            "video/mimic/generate",
            {
                **source(source_video_id, video_media_id),
                "img_id": img_id,
                "quality": quality,
                **compact({"post_reference": post_reference}),
                **webhook(webhook_id),
            },
        )

    @root.group("voice")
    def voice_group():
        """系统/自定义音色查询，以及自定义音色创建和删除。"""

    @voice_group.command("list")
    @options(
        opt("--page", type=click.IntRange(1), default=1),
        opt("--page-size", type=click.Choice(["10", "20", "50", "100"]), default="20"),
        (("--type", "speaker_type"), {"type": click.Choice(["system", "custom", "all"]),
                                    "default": "all"}),
        opt("--scene", type=click.Choice(["avatar", "lip_sync"])),
    )
    @action
    def voice_list(client, page, page_size, speaker_type, scene):
        """默认查询系统及自定义音色，每页20条；不自动翻页。"""
        return client.request(
            "GET",
            "/openapi/v2/video/tts_speaker",
            params={
                "page_num": page,
                "page_size": page_size,
                **compact({"speaker_type": speaker_type, "scene": scene}),
            },
        )

    @voice_group.command("create")
    @options(opt("--name", required=True), opt("--audio-media-id", type=ID, required=True))
    @action
    def voice_create(client, name, audio_media_id):
        """由同账号上传音频创建自定义音色；音频最长30秒由服务端校验。"""
        text(name, "name", maximum=128)
        result = client.request(
            "POST",
            "/openapi/v2/video/tts_speaker",
            json={"name": name, "audio_media_id": audio_media_id},
        )
        try:
            speaker_id = result["response"]["Resp"].get("speaker_id")
            if not isinstance(speaker_id, str) or not speaker_id.strip():
                raise ValueError("缺少音色 ID。")
            result["speaker_id"] = speaker_id
        except ValueError:
            raise APIError(
                "protocol",
                "创建响应缺少有效自定义speaker_id，请核查列表后再决定是否重试。",
                trace_id=result["trace_id"],
                http_status=result["http_status"],
                response=result["response"],
            ) from None
        return result

    @voice_group.command("delete")
    @options(opt("--speaker-id", required=True))
    @action
    def voice_delete(client, speaker_id):
        """仅删除明确指定的自定义音色；保持服务端空Resp协议。"""
        speaker_id = custom_voice_id(speaker_id)
        encoded = quote(speaker_id, safe="").replace(".", "%2E")
        return client.request(
            "DELETE", f"/openapi/v2/video/tts_speaker/{encoded}",
            allow_empty_resp=True
        )

    register_agents(root, action)


def register_agents(root, action):
    @root.group()
    def agent():
        """音乐视频生成。"""

    @agent.command("mv")
    @options(
        opt("--audio-media-id", type=ID, required=True),
        opt("--img-id", type=ID),
        opt("--style-img-id", type=ID),
        opt("--img-ref-name"),
        quality(["720p", "1080p"]),
        aspect(RATIOS[:5]),
        opt("--mv-style", help="可用风格由服务端模板校验，支持Custom、auto等。"),
        opt("--music-style"),
        opt("--mv-prompt"),
        opt("--lyric-text"),
        opt("--lyric-timestamp-file", type=click.Path()),
        opt("--caption/--no-caption", default=None),
        opt("--lip-sync/--no-lip-sync", default=None),
        opt("--preserve-outfit/--no-preserve-outfit", default=None),
        SEED_OPTION,
        WEBHOOK,
    )
    @action
    def mv(
        client,
        audio_media_id,
        img_id,
        style_img_id,
        img_ref_name,
        quality,
        aspect_ratio,
        mv_style,
        music_style,
        mv_prompt,
        lyric_text,
        lyric_timestamp_file,
        caption,
        lip_sync,
        preserve_outfit,
        seed,
        webhook_id,
    ):
        """统一V3 MV：固定vibe_mv_v3_custom，由服务端异步校验音频。"""
        for name, value in [
            ("mv-style", mv_style),
            ("music-style", music_style),
            ("mv-prompt", mv_prompt),
            ("lyric-text", lyric_text),
        ]:
            text(value, name, required=False)
        custom = mv_style is not None and mv_style.strip().lower() == "custom"
        if custom and img_id is None and style_img_id is None:
            raise ValueError("Custom风格至少需要角色图或风格图。")
        if style_img_id is not None and not custom:
            raise ValueError("style-img-id 仅可用于 mv-style=Custom。")
        if img_ref_name is not None and img_id is None:
            raise ValueError("--img-ref-name 需要同时指定 --img-id。")
        character = compact({"img_id": img_id, "ref_name": img_ref_name})
        lyric = lyric_timestamp(lyric_timestamp_file) if lyric_timestamp_file else None
        return client.submit(
            "video/music_mv_agent/generate",
            {
                "mv_agent_type": "vibe_mv_v3_custom",
                "audio_media_id": audio_media_id,
                "quality": quality,
                "aspect_ratio": aspect_ratio,
                **compact(
                    dict(
                        image_references=[character] if img_id else None,
                        style_img_references=[{"img_id": style_img_id}] if style_img_id else None,
                        mv_style=mv_style,
                        music_style=music_style,
                        mv_prompt=mv_prompt,
                        lyric_text=lyric_text,
                        lyric_timestamp=lyric,
                        caption_switch=caption,
                        lip_sync_switch=lip_sync,
                        preserve_outfit=preserve_outfit,
                        seed=seed,
                    )
                ),
                **webhook(webhook_id),
            },
        )
