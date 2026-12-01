#!/usr/bin/env python3
"""把種子單字（JSON 檔）轉成「種子碼」，貼到 B612 設定裡的「貼上種子碼」。

用法：python3 tools/seedcode.py private/seeds/某一批.json
JSON 格式：[[英文, 詞性, 中文, 英文例句, 例句翻譯, 記憶小技巧或 null], ...]
種子是個人的，原始檔放在 private/（不會上傳到 GitHub）。
"""
import base64, json, sys

rows = json.load(open(sys.argv[1], encoding="utf-8"))
for r in rows:
    assert len(r) == 6 and all(isinstance(x, str) for x in r[:5]), r
code = base64.b64encode(json.dumps({"v": 1, "seeds": rows}, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).decode()
print("B612SEED1:" + code)
