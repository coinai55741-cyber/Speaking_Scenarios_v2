# 重新產生 GenSeki 子集字型（新增罕用字後若顯示成其他字型時執行）
# 需求：pip install fonttools brotli；原始字型用本機安裝的 GenSekiGothic2-R/B.ttc（%LOCALAPPDATA%\Microsoft\Windows\Fonts，--font-number=0 是 TW 版）
# 用法（在 demo_v2 目錄）：
#   python docs/font-subset.py . chars.txt
#   python -m fontTools.subset assets/fonts/GenSekiGothic2TW-R.otf --text-file=chars.txt --flavor=woff2 --layout-features="*" --output-file=assets/fonts/GenSekiGothic2TW-R-subset.woff2
#   （B 粗體同上；完成後複製一份到 chain-quest-prototype/assets/fonts/）

import sys, pathlib
root = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
chars = set(chr(c) for c in range(0x20, 0x7f))
# Big5 level-1 common characters (5401) + symbols
for hi in range(0xA1, 0xC7):
    for lo in list(range(0x40, 0x7F)) + list(range(0xA1, 0xFF)):
        try: chars.add(bytes([hi, lo]).decode('big5'))
        except Exception: pass
chars |= set(chr(c) for c in range(0x3000, 0x3040))  # CJK punctuation
chars |= set(chr(c) for c in range(0x3100, 0x3130))  # bopomofo
chars |= set(chr(c) for c in range(0xFF00, 0xFFF0))  # fullwidth
skip = {'api', 'hf_space_asr', '.git', 'node_modules'}
for p in root.rglob('*'):
    if any(part in skip for part in p.parts) or not p.is_file(): continue
    if p.suffix.lower() not in {'.html', '.js', '.css', '.json', '.csv', '.txt', '.md'}: continue
    if p.stat().st_size > 3_000_000: continue  # skip base64-heavy data blobs
    try: chars |= set(p.read_text('utf-8', errors='ignore'))
    except Exception: pass
chars = {c for c in chars if c.isprintable() or c == ' '}
out.write_text(''.join(sorted(chars)), 'utf-8')
print(len(chars), 'chars')
