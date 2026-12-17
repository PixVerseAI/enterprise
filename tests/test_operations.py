"""只用 MockTransport 验证新增的 CLI 与 DSH 操作。"""

import json
from functools import partial
from uuid import uuid4

import httpx
import pytest

from cli.client import APIError, PlatformClient
from cli.config import Config
from cli.execution import execute_operation
from cli.operations import media_verify_audio, video_mask, video_quote, video_swap
from cli.protocol import InputError

QUOTE = ["--json", "video", "quote", "--mode"]
PRICE = {"ErrCode": 0, "Resp": {"credits": 0, "can_generate": False}}


@pytest.mark.parametrize("region", ["cn", "global"])
@pytest.mark.parametrize("mode", ["t2v", "i2v", "f2v", "fusion"])
def test_basic_quote(invoke, region, mode):
    args = [*QUOTE, mode, "--model", "v6", "--duration", "5", "--quality", "720p", "--no-audio"]
    result, calls = invoke(args, PRICE, region=region)
    assert result.exit_code == 0
    data = json.loads(result.stdout)
    assert data["submission_state"] == "not_applicable" and data["response"] == PRICE
    req, = calls
    assert req.url.path == "/openapi/v2/playground/quote" and req.method == "POST"
    assert req.headers["PixVerse-Client"] == "cli" and "X-Create-From" not in req.headers
    assert json.loads(req.content) == {"mode": mode, "model": "v6", "quality": "720p",
                                       "duration": 5, "generate_audio_switch": False}


@pytest.mark.parametrize("mode", ["extend", "expand", "upscale", "mimic", "sound",
                                  "musicMv", "avatar", "lipsync", "swap", "mask",
                                  "multiTransition"])
def test_extended_quote(invoke, mode):
    fields = {"pricing_preview": {"duration": 5}}
    result, calls = invoke([*QUOTE, mode, "--input", json.dumps(fields)], PRICE)
    assert result.exit_code == 0
    req, = calls
    assert json.loads(req.content) == {"mode": mode, "input": fields}
    assert req.url.path.endswith("/quote")


def test_template_and_v7_video_refs(invoke):
    result, calls = invoke([*QUOTE, "template", "--template-id", "99"], PRICE)
    assert result.exit_code == 0
    assert json.loads(calls[0].content) == {"mode": "template", "template_id": 99}
    result, calls = invoke([*QUOTE, "fusion", "--model", "V7", "--duration", "30",
                            "--quality", "1080p", "--video-ref", '{"video_media_id":7}'], PRICE)
    assert result.exit_code == 0
    request = json.loads(calls[0].content)
    assert request["model"] == "v7" and request["video_references"] == [{"video_media_id": 7}]


@pytest.mark.parametrize("args", [
    ["template"], ["template", "--template-id", "2", "--quality", "720p"],
    ["mask"], ["swap", "--input", "[]"], ["swap", "--input", '{"id":1,"id":2}'],
    ["extend", "--input", '{"n":NaN}'], ["mask", "--input", '{"x":1}', "--duration", "1"],
    ["t2v", "--model", "v7"], ["fusion", "--video-ref", "{}"],
    ["f2v", "--model", "v7", "--quality", "720p", "--duration", "5"],
])
def test_invalid_quote_no_network(invoke, args):
    result, calls = invoke([*QUOTE, *args])
    assert result.exit_code == 2 and not calls
    assert json.loads(result.stderr)["submission_state"] == "not_applicable"


@pytest.mark.parametrize("resp", [{}, {"credits": True, "can_generate": True},
                                  {"credits": -1, "can_generate": False},
                                  {"credits": 1, "can_generate": "false"}])
def test_invalid_quote_receipt(invoke, resp):
    result, calls = invoke([*QUOTE, "template", "--template-id", "1"], {"ErrCode": 0, "Resp": resp})
    assert len(calls) == 1 and result.exit_code == 1
    assert json.loads(result.stderr)["error"]["type"] == "protocol"


def execute(handler, args, transport):
    factory = partial(PlatformClient, transport=httpx.MockTransport(transport))
    return execute_operation(handler, Config("cn", uuid4().hex), args,
                             name=handler.__name__, client_factory=factory)


@pytest.mark.parametrize("args,receipt,expected", [
    (["media", "verify-audio", "--audio-media-id", "3"], None, {"audio_media_id": 3}),
    (["video", "mask", "--video-media-id", "4", "--keyframe-id", "0"],
     {"keyframe_id": 0, "mask_info": [{"mask_id": "001"}]},
     {"video_media_id": 4, "keyframe_id": 0}),
    (["video", "swap", "--video-media-id", "4", "--mask-id", "001", "--keyframe-id", "0",
      "--img-id", "5", "--seed", "0"], {"video_id": 90},
     {"video_media_id": 4, "mask_id": "001", "keyframe_id": 0, "img_id": 5,
      "quality": "540p", "seed": 0}),
    (["video", "lipsync", "--video-media-id", "4", "--tts-speaker-id", "auto",
      "--tts-content", "Hello", "--tts-speed", "1.2", "--no-subtitle"], {"video_id": 90},
     {"video_media_id": 4, "lip_sync_tts_speaker_id": "auto", "lip_sync_tts_content": "Hello",
      "lip_sync_tts_speed": 1.2, "subtitle": False}),
    (["agent", "mv", "--audio-media-id", "4", "--img-id", "5", "--img-ref-name", "Singer"],
     {"video_id": 90}, {"audio_media_id": 4, "image_references": [{"img_id": 5,
     "ref_name": "Singer"}], "quality": "720p", "aspect_ratio": "16:9",
     "mv_agent_type": "vibe_mv_v3_custom"}),
])
def test_new_terminal_operations(invoke, args, receipt, expected):
    result, requests = invoke(["--json", *args], {"ErrCode": 0, "Resp": receipt})
    assert result.exit_code == 0, result.output
    request, = requests
    assert json.loads(request.content) == expected


SWAP = {"source_video_id": 12, "img_id": 4, "keyframe_id": 0, "mask_id": "0007", "seed": 0}


@pytest.mark.parametrize("handler,args,path,resp,state", [
    (media_verify_audio, {"audio_media_id": 7}, "audio/verification", {}, "not_applicable"),
    (video_mask, {"video_media_id": 17, "keyframe_id": 0}, "video/mask/selection",
     {"keyframe_id": 0, "mask_info": [{"mask_id": "0007"}], "credits": 2}, "accepted"),
    (video_swap, SWAP, "video/swap/generate", {"video_id": 88}, "accepted"),
    (video_quote, {"mode": "mask", "input": {"video_media_id": 1}},
     "playground/quote", PRICE["Resp"], "not_applicable"),
])
def test_shared_operation(handler, args, path, resp, state):
    calls = []

    def reply(req):
        calls.append(req)
        return httpx.Response(200, json={"ErrCode": 0, "Resp": resp})

    result = execute(handler, args, reply)
    req, = calls
    assert req.url.path == "/openapi/v2/" + path and req.method == "POST"
    assert "X-Create-From" not in req.headers and req.headers["PixVerse-Client"] == "cli"
    expected = args | {"quality": "540p"} if handler == video_swap else args
    assert json.loads(req.content) == expected
    assert result["submission_state"] == state and result["response"]["Resp"] == resp


@pytest.mark.parametrize("handler,args", [
    (media_verify_audio, {"audio_media_id": True}), (video_mask, {}),
    (video_mask, {"source_video_id": 1, "video_media_id": 2}),
    (video_mask, {"source_video_id": 1, "keyframe_id": -1}),
    (video_swap, SWAP | {"mask_id": 7}), (video_swap, SWAP | {"mask_id": " "}),
    (video_swap, SWAP | {"video_media_id": 2}), (video_swap, SWAP | {"img_id": 0}),
])
def test_invalid_internal(handler, args):
    with pytest.raises(InputError):
        execute(handler, args, lambda req: pytest.fail("unexpected request"))


@pytest.mark.parametrize("handler,args", [(video_mask, {"video_media_id": 2}), (video_swap, SWAP)])
@pytest.mark.parametrize("timeout", [True, False])
def test_writes_are_not_retried(handler, args, timeout):
    calls = []

    def reply(req):
        calls.append(req)
        if timeout:
            raise httpx.ReadTimeout("offline")
        return httpx.Response(200, json={"ErrCode": 0, "Resp": {}})

    with pytest.raises(APIError) as exc:
        execute(handler, args, reply)
    assert exc.value.submission_state == "unknown" and len(calls) == 1
