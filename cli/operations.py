"""Enterprise CLI 与插件共用的业务操作，不接收任意 URL 或请求头。"""

from .catalog import protocol_error
from .protocol import InputError
from .workflows import compact, source


def video_quote(client, mode, **fields):
    """仅查询本次参数的费用，不能从预估结果推断生成权限。"""
    if mode == "template":
        if "template_id" not in fields or fields.keys() - {"template_id", "quality", "duration"}:
            raise InputError("模板报价需要 template_id，仅支持附带 quality 和 duration。")
        if ("quality" in fields) != ("duration" in fields):
            raise InputError("模板报价的 quality 与 duration 需同时提供或同时省略。")
    elif mode in ("t2v", "i2v", "f2v", "fusion"):
        if (not {"model", "quality", "duration"} <= fields.keys()
                or "template_id" in fields or "input" in fields):
            raise InputError("基础报价需指定 model、quality、duration，不接受模板或扩展参数。")
        if fields["model"] == "gaze":
            fields["model"] = "v7"
        if fields["model"] == "v7" and mode == "f2v":
            raise InputError("首尾帧报价不支持 V7。")
        if "video_references" in fields and (mode != "fusion" or fields["model"] != "v7"):
            raise InputError("参考视频仅用于 V7 Fusion 报价。")
    elif fields.keys() != {"input"}:
        raise InputError("扩展报价只接受 mode 和非空 input 对象。")
    result = client.request("POST", "/openapi/v2/playground/quote", json={"mode": mode, **fields})
    body = result["response"]["Resp"]
    if (type(body.get("credits")) is not int or body["credits"] < 0
            or type(body.get("can_generate")) is not bool):
        protocol_error(result, "报价响应缺少有效的 credits 或 can_generate。")
    return result


def media_verify_audio(client, audio_media_id):
    """只校验已有音频，不提交 MV。"""
    return client.request("POST", "/openapi/v2/audio/verification",
                          json={"audio_media_id": audio_media_id}, allow_empty_resp=True)


def video_mask(client, source_video_id=None, video_media_id=None, **fields):
    """选遮罩本身可能收费，不自动选择候选或提交 Swap。"""
    payload = {**source(source_video_id, video_media_id), **compact(fields)}
    result = client.request("POST", "/openapi/v2/video/mask/selection", json=payload)
    body = result["response"]["Resp"]
    if (type(body.get("keyframe_id")) is not int or body["keyframe_id"] < 0
            or not isinstance(body.get("mask_info"), list)
            or any(not isinstance(row, dict) or not isinstance(row.get("mask_id"), str)
                   or not row["mask_id"].strip() for row in body["mask_info"])):
        protocol_error(result, "遮罩回执无效，可能已扣费，请核对原请求。")
    return result


def video_swap(client, source_video_id=None, video_media_id=None, quality="540p", **fields):
    """调用方已确认来源、关键帧及遮罩；保留字符串标识与显式零值。"""
    return client.submit("video/swap/generate", {
        **source(source_video_id, video_media_id), "quality": quality, **compact(fields),
    })
