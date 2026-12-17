"""Build only in an isolated test package. Deny all real connections."""

import json
import sys
from secrets import randbelow

import httpx

from plugin.dsh.runner import run


def block_network(event, args):
    if event in ("socket.connect", "socket.getaddrinfo"):
        raise AssertionError("Network disabled")


def reply(self, request):
    request.read()
    assert request.headers["PixVerse-Client"] == "dsh-plugin"
    assert request.headers["X-Create-From"] == "dsh"
    path = request.url.path
    if path.endswith("/balance"):
        body = {"account_id": 12, "credit_package": 321}
    elif path.endswith("/quote"):
        body = {"credits": 5, "can_generate": True}
    elif path.endswith("/verification"):
        body = None
    elif path.endswith("/selection"):
        body = {"keyframe_id": 0, "mask_info": [{"mask_id": "001"}], "credits": 5}
    elif path.endswith("/image/upload"):
        assert b"multipart" in request.headers["content-type"].encode()
        body = {"img_id": 5, "img_url": "https://media.pixverse.ai/test.png"}
    elif path.endswith("/media/upload"):
        body = {"media_id": 6, "media_type": "audio" if b".mp3" in request.content else "video"}
    elif path.endswith("/templates/list"):
        body = {"effect_items": [
            {"template_id": 7, "type": 1, "template_mode": "standard", "effect_type": "1"},
            {"template_id": 8, "type": 1, "template_mode": "workflow",
             "outputs": [{"content_type": "video"}]},
        ]}
    elif path.endswith("/template/generate"):
        body = {"task_id": 51, "credits": 5}
    elif path.endswith("/generate"):
        body = {"video_id": 100 + randbelow(1000000000), "credits": 5}
    elif "/result/" in path:
        body = {"status": 5, "contents": []}
    elif "/tts_speaker" in path:
        body = {"speaker_id": "custom_demo", "data": [], "total": 0}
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
