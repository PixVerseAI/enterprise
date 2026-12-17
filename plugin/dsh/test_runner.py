"""验证本地运行包的授权边界，所有请求都使用内存传输。"""

import json
from functools import partial
from uuid import uuid4

import httpx
import pytest

from plugin.dsh.runner import DshClient, dispatch


@pytest.mark.parametrize("op", [
    "video_mask", "video_swap", "voice_create", "video_generate", "other",
])
@pytest.mark.parametrize("approved", [False, 1, "true"])
def test_requires_explicit_confirmation(op, approved):
    def reject(*args, **kwargs):
        pytest.fail("client created before confirmation")

    result = dispatch({"operation": op, "confirmed": approved, "apiKey": uuid4().hex,
                       "region": "global", "params": {}}, reject)
    assert not result["ok"]


@pytest.mark.parametrize("op,params,receipt", [
    ("video_quote", {"mode": "mask", "input": {"video_media_id": 1}},
     {"credits": 12, "can_generate": True}),
    ("media_verify_audio", {"audio_media_id": 1}, None),
    ("video_mask", {"video_media_id": 1}, {"keyframe_id": 0, "mask_info": []}),
    ("video_swap", {"video_media_id": 1, "img_id": 2, "keyframe_id": 0, "mask_id": "01"},
     {"video_id": 3}),
])
def test_dispatch(op, params, receipt):
    value = uuid4().hex
    calls = []

    def reply(req):
        calls.append(req)
        assert req.headers["X-Create-From"] == "dsh"
        assert req.headers["PixVerse-Client"] == "dsh-plugin"
        return httpx.Response(200, json={"ErrCode": 0, "Resp": receipt, "ErrMsg": value})

    factory = partial(DshClient, transport=httpx.MockTransport(reply))
    payload = {"operation": op, "confirmed": True, "apiKey": value,
               "region": "global", "params": params}
    assert not dispatch(payload | {"baseUrl": "https://example.org"}, factory)["ok"]
    result = dispatch(payload, factory)
    assert result["ok"] and len(calls) == 1 and value not in json.dumps(result)
    assert result["response"]["Resp"] == receipt
