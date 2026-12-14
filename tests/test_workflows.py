import json

import pytest

from cli.config import PRODUCTION_URLS


@pytest.mark.parametrize("region", ["cn", "global"])
@pytest.mark.parametrize("keep", [True, False])
def test_sound_effect_request_and_original_sound(invoke, monkeypatch, region, keep):
    """真实请求构造保留原声开关、零seed和同账号Webhook。"""
    result, requests = invoke(
        [
            "--json",
            "video",
            "sound-effect",
            "--video-media-id",
            "22",
            "--sound-effect-content",
            "rain",
            "--original-sound" if keep else "--no-original-sound",
            "--seed",
            "0",
            "--webhook-id",
            "33",
        ],
        region=region,
    )
    assert result.exit_code == 0, result.output
    assert len(requests) == 1
    assert (
        str(requests[0].url) == PRODUCTION_URLS[region] + "/openapi/v2/video/sound_effect/generate"
    )
    assert json.loads(requests[0].content) == {
        "video_media_id": 22,
        "sound_effect_content": "rain",
        "original_sound_switch": keep,
        "seed": 0,
        "webhook_id": "33",
    }
    assert json.loads(result.stdout)["submission"] == "accepted"


def test_sound_effect_automatic_content_from_generated_video(invoke):
    """自动音效允许省略内容和原声开关，并保持生成视频来源字段。"""
    result, requests = invoke(["video", "sound-effect", "--source-video-id", "21"])
    assert result.exit_code == 0
    assert json.loads(requests[0].content) == {"source_video_id": 21}


@pytest.mark.parametrize(
    "extra",
    [
        [],
        ["--source-video-id", "21", "--video-media-id", "22"],
        ["--source-video-id", "21", "--sound-effect-content", "x" * 2049],
        ["--source-video-id", "21", "--webhook-id", "https://example.com"],
    ],
)
def test_invalid_sound_effect_stops_before_network(invoke, extra):
    """来源冲突和非法内容不进入音效生成请求。"""
    result, requests = invoke(["--json", "video", "sound-effect", *extra])
    assert result.exit_code == 2 and not requests


CASES = [
    (
        [
            "video",
            "f2v",
            "--first-frame-img",
            "11",
            "--last-frame-img",
            "12",
            "--prompt",
            "transition",
        ],
        "video/transition/generate",
        {
            "first_frame_img": 11,
            "last_frame_img": 12,
            "prompt": "transition",
            "model": "v6",
            "duration": 5,
            "quality": "720p",
        },
    ),
    (
        ["video", "fusion", "--img-id", "11", "--img-id", "12", "--prompt", "together"],
        "video/fusion/generate",
        {
            "image_references": [{"img_id": 11}, {"img_id": 12}],
            "prompt": "together",
            "model": "v7",
            "duration": 5,
            "quality": "720p",
            "aspect_ratio": "16:9",
        },
    ),
    (
        [
            "video",
            "fusion",
            "--model",
            "v6",
            "--reference-mode",
            "omni",
            "--video-ref",
            '{"video_media_id":13}',
            "--prompt",
            "motion",
        ],
        "video/fusion/generate",
        {
            "video_references": [{"video_media_id": 13}],
            "reference_mode": "omni",
            "prompt": "motion",
            "model": "v6",
            "quality": "720p",
            "aspect_ratio": "16:9",
        },
    ),
    (
        ["video", "extend", "--source-video-id", "21", "--prompt", "continue"],
        "video/extend/generate",
        {
            "source_video_id": 21,
            "prompt": "continue",
            "model": "v6",
            "duration": 5,
            "quality": "720p",
        },
    ),
    (
        ["video", "expand", "--video-media-id", "22", "--aspect-ratio", "9:16"],
        "video/expand/generate",
        {"video_media_id": 22, "aspect_ratio": "9:16", "quality": "720p"},
    ),
    (
        ["video", "upscale", "--source-video-id", "21", "--seed", "0"],
        "video/upscale/generate",
        {"source_video_id": 21, "seed": 0},
    ),
    (
        ["video", "lipsync", "--source-video-id", "21", "--audio-media-id", "41"],
        "video/lip_sync/generate",
        {"source_video_id": 21, "audio_media_id": 41},
    ),
    (
        [
            "video",
            "lipsync",
            "--video-media-id",
            "22",
            "--tts-speaker-id",
            "Auto",
            "--tts-content",
            "你好",
        ],
        "video/lip_sync/generate",
        {"video_media_id": 22, "lip_sync_tts_speaker_id": "Auto", "lip_sync_tts_content": "你好"},
    ),
    (
        ["video", "avatar", "--img-id", "11", "--audio-media-id", "41"],
        "video/avatar/generate",
        {"img_id": 11, "audio_media_id": 41, "quality": "720p"},
    ),
    (
        [
            "video",
            "mimic",
            "--img-id",
            "11",
            "--source-video-id",
            "21",
            "--post-reference",
            "image",
        ],
        "video/mimic/generate",
        {"img_id": 11, "source_video_id": 21, "quality": "720p", "post_reference": "image"},
    ),
    (
        [
            "agent",
            "mv",
            "--audio-media-id",
            "41",
            "--mv-style",
            "Gothic Halloween",
            "--preserve-outfit",
            "--no-lip-sync",
            "--no-caption",
            "--seed",
            "0",
        ],
        "video/music_mv_agent/generate",
        {
            "mv_agent_type": "vibe_mv_v3_custom",
            "audio_media_id": 41,
            "mv_style": "Gothic Halloween",
            "quality": "720p",
            "aspect_ratio": "16:9",
            "preserve_outfit": True,
            "lip_sync_switch": False,
            "caption_switch": False,
            "seed": 0,
        },
    ),
]


@pytest.mark.parametrize("region", ["cn", "global"])
@pytest.mark.parametrize("args,path,payload", CASES, ids=[str(i) for i in range(len(CASES))])
def test_generation_contract(region, args, path, payload, invoke, monkeypatch):
    result, requests = invoke(["--json", *args], region=region)
    assert result.exit_code == 0, result.output
    assert len(requests) == 1
    assert requests[0].method == "POST"
    assert str(requests[0].url) == PRODUCTION_URLS[region] + "/openapi/v2/" + path
    assert requests[0].headers["API-KEY"] == "synthetic-test-key"
    assert json.loads(requests[0].content) == payload
    output = json.loads(result.stdout)
    assert output["submission"] == "accepted"
    assert output["region"] == region


@pytest.mark.parametrize("region", ["cn", "global"])
@pytest.mark.parametrize(
    "args,method,path",
    [
        (["voice", "list"], "GET", "/video/tts_speaker?page_num=1&page_size=20&speaker_type=all"),
    ],
)
def test_support_routes(region, args, method, path, invoke, monkeypatch):
    result, requests = invoke(["--json", *args], {"ErrCode": 0, "Resp": {}}, region=region)
    assert result.exit_code == 0, result.output
    assert len(requests) == 1 and requests[0].method == method
    assert str(requests[0].url) == PRODUCTION_URLS[region] + "/openapi/v2" + path
    assert "submission" not in json.loads(result.stdout)


@pytest.mark.parametrize(
    "command,extra",
    [
        ("extend", ["--prompt", "continue"]),
        ("expand", ["--aspect-ratio", "1:1"]),
        ("upscale", []),
        ("lipsync", ["--audio-media-id", "41"]),
        ("mimic", ["--img-id", "11"]),
    ],
)
@pytest.mark.parametrize("sources", [[], ["--source-video-id", "21", "--video-media-id", "22"]])
def test_video_source_exclusivity(command, extra, sources, invoke):
    result, requests = invoke(["--json", "video", command, *extra, *sources])
    assert result.exit_code == 2 and not requests
    assert json.loads(result.stderr)["error"]["type"] == "validation"


@pytest.mark.parametrize(
    "command,base",
    [
        ("lipsync", ["--source-video-id", "21"]),
        ("avatar", ["--img-id", "11"]),
    ],
)
@pytest.mark.parametrize(
    "audio",
    [
        [],
        ["--tts-speaker-id", "Auto"],
        ["--tts-content", "hello"],
        ["--audio-media-id", "41", "--tts-speaker-id", "Auto", "--tts-content", "hello"],
    ],
)
def test_voice_exclusivity(command, base, audio, invoke):
    result, requests = invoke(["--json", "video", command, *base, *audio])
    assert result.exit_code == 2 and not requests


@pytest.mark.parametrize(
    "args",
    [
        ["video", "fusion", "--prompt", "x"],
        ["video", "fusion", "--prompt", "x", "--image-ref", '{"img_id":"11"}'],
        ["video", "fusion", "--prompt", "x", "--image-ref", '{"img_id":true}'],
        ["video", "fusion", "--prompt", "x", "--image-ref", '{"img_id":11,"account_id":12}'],
        ["video", "fusion", "--prompt", "x", "--image-ref", "[]"],
        [
            "video",
            "fusion",
            "--prompt",
            "x",
            "--video-ref",
            '{"source_video_id":21,"video_media_id":22}',
        ],
        ["video", "upscale", "--source-video-id", "21", "--webhook-id", "url"],
        ["agent", "mv", "--audio-media-id", "41", "--mv-style", "Custom"],
        [
            "agent",
            "mv",
            "--audio-media-id",
            "41",
            "--mv-style",
            "Cinematic",
            "--style-img-id",
            "11",
        ],
    ],
)
def test_invalid_combinations_never_reach_api(args, invoke):
    result, requests = invoke(["--json", *args])
    assert result.exit_code == 2 and not requests, result.output


def test_mv_custom_two_references_and_no_implicit_verification(invoke, tmp_path):
    lyrics = tmp_path / "lyrics.json"
    lyrics.write_text(json.dumps({"words": [{"start": 0, "end": 0.5, "word": "Hello"}]}))
    result, requests = invoke(
        [
            "agent",
            "mv",
            "--audio-media-id",
            "41",
            "--img-id",
            "11",
            "--style-img-id",
            "12",
            "--mv-style",
            "Custom",
            "--lyric-timestamp-file",
            str(lyrics),
            "--lyric-text",
            "timestamp takes priority",
            "--preserve-outfit",
            "--lip-sync",
        ]
    )
    assert result.exit_code == 0, result.output
    assert len(requests) == 1
    payload = json.loads(requests[0].content)
    assert payload["image_references"] == [{"img_id": 11}]
    assert payload["style_img_references"] == [{"img_id": 12}]
    assert payload["lyric_timestamp"]["words"][0]["word"] == "Hello"
    assert payload["mv_agent_type"] == "vibe_mv_v3_custom" and payload["preserve_outfit"] is True


@pytest.mark.parametrize(
    "words",
    [
        [],
        [{"start": -1, "end": 1, "word": "a"}],
        [{"start": True, "end": 1, "word": "a"}],
        [{"start": 0, "end": float("nan"), "word": "a"}],
    ],
)
def test_bad_lyric_timestamps_fail_locally(words, invoke, tmp_path):
    path = tmp_path / "lyrics.json"
    path.write_text(json.dumps({"words": words}))
    result, requests = invoke(
        ["--json", "agent", "mv", "--audio-media-id", "41", "--lyric-timestamp-file", str(path)]
    )
    assert result.exit_code == 2 and not requests


@pytest.mark.parametrize(
    "status,normalized,exit_code",
    [
        ("running", "generating", 0),
        ("pending", "generating", 0),
        ("succeeded", "completed", 0),
        ("failed", "failed", 1),
        ("cancelled", "failed", 1),
        ("new-future-state", "unknown", 0),
    ],
)
def test_workflow_status_and_final_output(status, normalized, exit_code, invoke):
    result, _ = invoke(
        ["--json", "video", "get", "--id", "123"],
        {
            "ErrCode": 0,
            "Resp": {
                "video_id": 123,
                "status": status,
                "output": {"video": "https://example.com/final.mp4"},
            },
        },
    )
    assert result.exit_code == exit_code, result.output
    data = json.loads(result.stdout)
    assert data["task_status"] == normalized
    assert data["output_url"] == (
        "https://example.com/final.mp4" if status == "succeeded" else None
    )
    assert data["output_url_verified"] is False


def test_mv_submits_without_separate_audio_verification(invoke):
    submitted, requests = invoke(["agent", "mv", "--audio-media-id", "41"])
    assert submitted.exit_code == 0 and len(requests) == 1
    assert json.loads(requests[0].content)["mv_agent_type"] == "vibe_mv_v3_custom"
