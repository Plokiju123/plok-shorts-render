"""Build subtitle.ass (burned-in, Arial Bold 54) from work/phrases.json + work/words.json.
Rules (same as Rusa): max ~30 chars/line, max 2 lines per dialogue; long phrases
split into 2 dialogue events at a word boundary, split time taken from word timings.
Format line = full 23-field V4+ header (lesson 12 Okt: truncated Format breaks libass)."""
import json

phrases = json.load(open("work/phrases.json"))["phrases"]
words = json.load(open("work/words.json"))

# word index per phrase (phrases are in order, words are in order)
wi = 0
events = []  # (start, end, [line1, line2])

def fmt(t):
    h = int(t // 3600); m = int((t % 3600) // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def wrap(text, maxlen=34):
    """Greedy word wrap into lines <= maxlen chars (34 ~ muat 1000px di 54pt)."""
    lines, cur = [], ""
    for w in text.split():
        trial = (cur + " " + w).strip()
        if len(trial) <= maxlen:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines

for ph in phrases:
    text, s, e = ph["text"], ph["s"], ph["e"]
    # collect words of this phrase (match by order)
    pw = []
    while wi < len(words) and words[wi]["s"] < e + 0.01:
        pw.append(words[wi]); wi += 1
    lines = wrap(text)
    if len(lines) <= 2:
        events.append((s, e, lines))
    else:
        # split into 2 events: pick the cut that keeps both parts <= 2 lines
        # AND maximizes the shortest line (no orphan words like "apel" alone).
        n = len(pw)
        best = None  # (min_line_len, -dist_to_half, cut)
        for cut in range(1, n):
            part1 = " ".join(w["w"] for w in pw[:cut])
            part2 = " ".join(w["w"] for w in pw[cut:])
            l1, l2 = wrap(part1), wrap(part2)
            if len(l1) <= 2 and len(l2) <= 2:
                minlen = min(len(x) for x in l1 + l2)
                cand = (minlen, -abs(cut - n / 2), cut)
                if best is None or cand > best:
                    best = cand
        if best is None:  # fallback: split by character half at a space
            mid = len(text) // 2
            sp = text.rfind(" ", 0, mid + 15)
            part1, part2 = text[:sp], text[sp + 1:]
            tmid = s + (e - s) * (len(part1) / len(text))
            events.append((s, tmid, wrap(part1)))
            events.append((tmid + 0.05, e, wrap(part2)))
        else:
            cut = best[2]
            tmid = pw[cut - 1]["e"]
            part1 = " ".join(w["w"] for w in pw[:cut])
            part2 = " ".join(w["w"] for w in pw[cut:])
            events.append((s, tmid, wrap(part1)))
            events.append((tmid + 0.05, e, wrap(part2)))

header = """[Script Info]
Title: Anak yang Dicap Durhaka
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,54,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,2,0,2,40,40,150,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text

"""
out = [header]
for s, e, lines in events:
    out.append(f"Dialogue: 0,{fmt(s)},{fmt(e)},Default,,0,0,0,,{'\\N'.join(lines)}\n\n")
open("subtitle.ass", "w").write("".join(out))
print(f"events: {len(events)}")
for s, e, lines in events:
    print(f"{fmt(s)}-{fmt(e)}: {' / '.join(lines)}")
