"""Build only in an isolated test package. Deny all real connections."""

import json
import re
import sys
import tempfile
from pathlib import Path
from secrets import randbelow

import httpx

from plugin.dsh.runner import run


def block_network(event, args):
    if event in ("socket.connect", "socket.getaddrinfo"):
        raise AssertionError("Network disabled")


# 保留真实 CLI 参数校验，仅替换远端响应。
def reply(self, request):
    request.read()
    assert request.headers["PixVerse-Client"] == "dsh-plugin"
    assert request.headers["X-Create-From"] == "dsh"
    path = request.url.path
    if path.endswith("/balance"):
        body = {"account_id": 12, "credit_package": 321}
    elif path.endswith("/quote"):
        data = json.loads(request.content)
        if data.get("model") == "v7" and data.get("duration") == 57:
            raise httpx.ReadTimeout("quote unavailable", request=request)
        if data.get("model") == "v7" and data.get("duration") == 11:
            assert data["video_references"] == [{"video_media_id": 6, "ref_name": "move"}]
        if refs := data.get("video_references"):
            assert all(ref["video_media_id"] == 6 and ref["ref_name"] for ref in refs)
            assert "audio_references" not in data
        if "/avatar/" in path and "audio_media_id" not in data:
            speech = data["lip_sync_tts_content"]
            assert speech == speech.strip() and 30 <= len(speech) <= 200
        if data.get("template_id") == 13 and data.get("duration") != 13:
            return httpx.Response(200, json={
                "ErrCode": 400017,
                "ErrMsg": "Field 'duration' must match a supported request duration.",
                "Error": {"Type": "FIELD_VALUE_INVALID", "Message": "Contact support."},
            })
        body = {"credits": 5, "can_generate": True}
    elif path.endswith("/verification"):
        body = None
    elif path.endswith("/selection"):
        body = {"keyframe_id": 0, "mask_info": [{"mask_id": "001",
                "mask_url": "https://media.pixverse.ai/candidate.png"}], "credits": 5}
    elif path.endswith("/image/upload"):
        assert b"multipart" in request.headers["content-type"].encode()
        body = {"img_id": 5, "img_url": "https://media.pixverse.ai/test.png"}
    elif path.endswith("/media/upload"):
        audio = any(suffix in request.content for suffix in (b'.mp3', b'.wav', b'.m4a'))
        body = {"media_id": 6, "media_type": "audio" if audio else "video"}
    elif path.endswith("/templates/list"):
        body = {"effect_items": [
            {"template_id": 7, "type": 1, "template_mode": "standard", "effect_type": "1",
             "effect_length": [5]},
            {"template_id": 13, "type": 1, "template_mode": "standard", "effect_type": "1",
             "effect_length": [13]},
            {"template_id": 8, "type": 1, "template_mode": "workflow",
             "outputs": [{"content_type": "video"}]},
        ]}
    elif path.endswith("/template/generate"):
        if json.loads(request.content)["inputs"][0].get("img_id") == 777:
            return httpx.Response(200, json={"ErrCode": 400012, "ErrMsg": "invalid account"})
        body = {"task_id": 51, "credits": 5}
    elif path.endswith("/generate"):
        data = json.loads(request.content)
        if data.get("prompt", "").startswith("@hero"):
            assert data["image_references"] == [{"img_id": 5, "ref_name": "hero"}]
            assert data["video_references"] == [{"video_media_id": 6, "ref_name": "move"}]
            assert data["audio_references"] == [{"audio_media_id": 6, "ref_name": "sound"}]
        marker = data.get("prompt") or ""
        if data.get("model") == "v7":
            assert "negative_prompt" not in data
        if marker == "fixture-project":
            assert data["model"] == "v7" and data["quality"] == "1080p"
            assert data["generate_audio_switch"] is True
        if marker == "fixture-v6":
            assert data["model"] == "v6" and data["negative_prompt"] == "blur"
        if re.fullmatch(r"fixture-capacity-[0-9a-f-]{36}", marker):
            try:
                (Path(tempfile.gettempdir()) / marker).touch(exist_ok=False)
            except FileExistsError:
                pass
            else:
                return httpx.Response(200, json={"ErrCode": 500044, "ErrMsg": "limit"})
        if data.get("prompt") == "fixture-limit":
            return httpx.Response(200, json={"ErrCode": 500044, "ErrMsg": "limit"})
        if data.get("prompt") == "fixture-timeout":
            raise httpx.ReadTimeout("timeout", request=request)
        if "/extend/" in path:
            assert "motion_mode" not in data
        body = {"video_id": 100 + randbelow(1000000000), "credits": 5}
    elif "/result/" in path:
        body = {"status": 5, "contents": []}
        if path.endswith("/51"):
            body["credits"] = 470
        elif path.endswith("/52"):
            body["credits"] = 0
    elif "/tts_speaker" in path:
        # A duplicated name across pages must not be selectable even with different IDs.
        rows = [
            {"speaker_id": "voice_1", "name": "Sia", "speaker_type": "system"},
            {"speaker_id": "voice_2", "name": "Duplicate", "speaker_type": "system"},
            {"speaker_id": "voice_3", "name": " Duplicate ", "speaker_type": "custom"},
            {"speaker_id": "voice_4", "name": "Other", "speaker_type": "system"},
        ]
        second = request.url.params.get("page_num") == "2"
        body = {"speaker_id": "custom_demo", "total": 4, "data": rows[2:] if second else rows[:2]}
    else:
        raise AssertionError("Unexpected operation")
    return httpx.Response(200, json={"ErrCode": 0, "Resp": body})


if __name__ == "__main__":
    sys.addaudithook(block_network)
    httpx.HTTPTransport.handle_request = reply
    if sys.argv[1:] == ["--offline-fixture"]:
        print("offline-fixture")
    else:
        print(json.dumps(run()))
