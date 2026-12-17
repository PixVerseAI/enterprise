"""DSH 的一次性 stdin 入口。只复用 CLI 的指定操作，不读取用户全局配置。"""

import json
import math
import sys
from io import BytesIO

from cli.cli import bind_operation, main
from cli.client import APIError, PlatformClient, redact
from cli.config import Config, ConfigurationError
from cli.execution import READ_ONLY, execute_operation, failure_context
from cli.protocol import SCHEMAS, InputError, json_object

# 仅允许已接入宿主的业务操作，未来新增 CLI 命令不会自动授权。
OPERATIONS = frozenset({
    "account_balance", "image_upload", "media_upload", "media_verify_audio",
    "video_generate", "video_from_image", "video_f2v", "video_fusion", "video_get",
    "video_quote", "video_extend", "video_expand", "video_upscale", "video_mimic",
    "video_sound_effect", "video_mask", "video_swap", "video_lipsync", "video_avatar",
    "template_list", "template_generate", "template_get", "agent_mv",
    "voice_list", "voice_create", "voice_delete",
})
NON_BILLABLE = READ_ONLY | {"media_upload", "image_upload", "voice_delete"}
assert OPERATIONS <= SCHEMAS.keys()


class DshClient(PlatformClient):
    client_name = "dsh-plugin"
    create_from = "dsh"


def dispatch(data, client_factory=DshClient):
    name = data.get("operation")
    if not isinstance(name, str) or name not in OPERATIONS:
        return {"ok": False, "error": {"type": "unsupported_operation"}}
    try:
        if data.keys() - {"operation", "region", "apiKey", "params", "confirmed", "timeoutMs"}:
            raise InputError("不接受额外的调用配置。")
        if name not in NON_BILLABLE and data.get("confirmed") is not True:
            raise InputError("调用方必须先完成付费确认。")
        if not isinstance(data.get("params"), dict) or not isinstance(data.get("apiKey"), str):
            raise InputError("缺少调用参数或本地认证配置。")
        if not isinstance(data.get("region"), str):
            raise InputError("请选择有效地域。")
        config = Config(data["region"], data["apiKey"])
        timeout = data.get("timeoutMs", 120000)
        if (type(timeout) not in (float, int) or not 0 < timeout <= 3600000
                or not math.isfinite(timeout)):
            raise InputError("请求超时范围无效。")
        handler, params = bind_operation(name, data["params"])
        if params.get("lyric_timestamp_file") is not None:
            raise InputError("宿主不支持读取歌词文件。")
        result = execute_operation(
            handler, config, params, name=name, timeout=timeout / 1000,
            client_factory=client_factory,
        )
        return {"ok": True, **redact(result, config.api_key)}
    except APIError as exc:
        return {"ok": False, "error": redact(exc.as_dict(), config.api_key)}
    except InputError as exc:
        return {"ok": False, "error": {**failure_context(name), **exc.detail}}
    except (ConfigurationError, TypeError, ValueError):
        return {"ok": False, "error": {"type": "validation", **failure_context(name)}}


def run():
    try:
        raw = sys.stdin.buffer.readline(1048577)
        if len(raw) > 1048576:
            raise ValueError
        payload = json_object(raw.decode("utf-8"))
        # 首行是小型控制消息。创作卡的临时素材随后以原始字节传输，避免写盘。
        if "attachment" in payload:
            ext = payload.pop("attachment")
            kind = payload.get("operation")
            limits = {"image_upload": 20, "media_upload": 80}
            if (kind not in limits or payload.get("params") != {}
                    or ext not in ("png", "jpg", "webp", "mp4", "mov", "mp3", "wav", "m4a")):
                raise ValueError
            limit = limits[kind] * 1048576
            content = sys.stdin.buffer.read(limit + 1)
            if not 0 < len(content) <= limit:
                raise ValueError
            stream = BytesIO(content)
            stream.name = "input." + ext
            payload["params"]["file"] = stream
        elif sys.stdin.buffer.read(1):
            raise ValueError
    except (ValueError, RecursionError, TypeError):
        return {"ok": False, "error": {"type": "invalid_request"}}
    return dispatch(payload)


if __name__ == "__main__":
    if sys.argv[1:] == ["--dsh"]:
        print(json.dumps(run(), ensure_ascii=True, allow_nan=False))
    else:
        main()
