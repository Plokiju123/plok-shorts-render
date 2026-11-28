"""Music bed + SFX for "Scout, Anjing Pelacak Kucing yang Hilang" (102.72 s, 3082 frames).
Voice: TTS bawaan Aria (BUKAN Kore), natural (never re-timed).
Music target: 50% of voice level (-6 dB) — stems level-checked after mixing (work/levels.txt).
SFX: rekaman Freesound (CC0/CC-BY, lihat work/cues.md) + 2 sintetis (jump thud, low hit).
Peak transient tiap SFX rekaman disejajarkan ke frame kontak (sampel pertama >50% peak).
"""
import numpy as np, subprocess, os

SR = 48000
DUR = 3082 / 30
N = int(DUR * SR)
rng = np.random.default_rng(24)
BASE = os.path.dirname(os.path.abspath(__file__))

def load_mono(path, sr=SR):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def env(n, a=0.005, r=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)

def place(buf, sig, t0, gain=1.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if i < N and j > i:
        buf[i:j] += sig[: j - i] * gain

def transient_offset(sig, frac=0.5):
    """Samples from clip start to first sample above frac*peak (lead-in compensation)."""
    peak = np.max(np.abs(sig))
    if peak <= 0:
        return 0
    idx = np.argmax(np.abs(sig) > frac * peak)
    return idx / SR

def load_clip(name, t_start=None, t_end=None):
    s = load_mono(os.path.join(BASE, "work", "sfx_raw", name))
    if t_start is not None:
        s = s[int(t_start * SR): int(t_end * SR)] if t_end else s[int(t_start * SR):]
    return s

voice = np.zeros(N, np.float32)
v = load_mono(os.path.join(BASE, "voice.wav"))
voice[:min(N, len(v))] = v[:N]

midi = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- music (petikan ceria mayor, BPM 76, C-G-Am-F + pad) ----------------
music = np.zeros(N, np.float32)
BPM = 76; beat = 60 / BPM
prog = [(60, [60, 64, 67]), (55, [55, 59, 62]), (57, [57, 60, 64]), (53, [53, 57, 60])]  # C, G, Am, F
def pluck(f, dur=0.5, bright=0.4):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((bright ** k) * np.sin(2 * np.pi * f * (k + 1) * t) / (k + 1) for k in range(5))
    return (s * env(n, 0.004, dur * 0.4)).astype(np.float32)
def pad(f, dur, gain=0.05):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t)
    e = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.8)
    return (s * e * gain).astype(np.float32)
t = 0.0; bi = 0
while t < DUR - 0.1:
    root, chord = prog[bi % 4]; bi += 1
    for b in range(4):
        for k, note in enumerate(chord):
            place(music, pluck(midi(note), 0.55), t + b * beat + k * 0.06, 0.5)
        place(music, pluck(midi(root - 12), 0.9, 0.3), t + b * beat, 0.55)
    place(music, pad(midi(chord[0]), 4 * beat, 0.05), t)
    t += 4 * beat
# akor akhir mendarat di kata terakhir (f3066 = 102.2 dtk)
place(music, pluck(midi(60), 1.6, 0.3), 102.2, 0.9)
place(music, pluck(midi(64), 1.6, 0.3), 102.2, 0.7)
place(music, pluck(midi(67), 1.6, 0.3), 102.2, 0.7)
# dip musik saat reveal peta (f1909-2000 = 63.6-66.7 dtk): turun ke 40%
i0, i1 = int(63.6 * SR), int(66.7 * SR)
music[i0:i1] *= 0.4

# ---------------- SFX (rekaman + sintetis) ----------------
sfx = np.zeros(N, np.float32)
def place_clip(name, t_contact, gain=1.0, t_start=None, t_end=None):
    s = load_clip(name, t_start, t_end)
    off = transient_offset(s)
    place(sfx, s, t_contact - off, gain)

# sniff: latihan f850 (28.3 dtk, 1 dtk) + alas tidur f1290 (43.0 dtk, 2 dtk)
place_clip("sniff.mp3", 28.3, 0.9, 0.0, 1.0)
place_clip("sniff.mp3", 43.0, 1.0, 0.0, 2.0)
# bark tunggal: ide_muncul f1380 (46.0) + selebrasi f2550 (85.0)
place_clip("bark.mp3", 46.0, 1.0)
place_clip("bark.mp3", 85.0, 1.0)
# langkah lari f1470-1700 (49.0-56.7 dtk), tiap 0.7 dtk
tt = 49.0
while tt < 56.7:
    place_clip("steps.mp3", tt, 0.8)
    tt += 0.7
# jump thud sintetis f1470 (49.0 dtk): sine drop + noise
n = int(0.25 * SR); t = np.arange(n) / SR
thud = np.sin(2 * np.pi * (120 - 280 * t) * t) * np.exp(-t / 0.07)
thud += rng.normal(0, 0.3, n) * np.exp(-t / 0.03)
place(sfx, thud.astype(np.float32), 49.0, 0.9)
# kereta lewat f1540-1584 (51.3-52.8 dtk): potongan tengah klip (6-8 dtk)
place_clip("train.mp3", 51.3, 0.7, 6.0, 8.0)
# air kanal f1585 (52.8 dtk): 1.5 dtk pertama
place_clip("splash.mp3", 52.8, 0.9, 0.0, 1.5)
# bell: jejak menyala f1909 (63.6) + medali f2550 (85.0)
place_clip("bell.mp3", 63.6, 1.0)
place_clip("bell.mp3", 85.0, 0.9)
# low hit sintetis pivot "Ternyata" f1924 (64.1 dtk)
n = int(0.6 * SR); t = np.arange(n) / SR
hit = np.sin(2 * np.pi * 60 * t) * np.exp(-t / 0.18)
hit += rng.normal(0, 0.15, n) * np.exp(-t / 0.05)
place(sfx, hit.astype(np.float32), 64.1, 1.0)
# sorak medali f2507 (83.6 dtk)
place_clip("cheer.mp3", 83.6, 0.9)
# squeak mainan f2733 (91.1 dtk): 1.5 dtk pertama
place_clip("squeak.mp3", 91.1, 0.9, 0.0, 1.5)

# ---------------- mix + level lock (musik/SFX = 50% VO = -6 dB) ----------------
def rms(x):
    return float(np.sqrt(np.mean(x ** 2))) if len(x) else 0.0
vr = rms(voice[voice != 0]) if np.any(voice != 0) else rms(voice)
mr = rms(music); sr_ = rms(sfx)
target = 0.5 * vr
cur = np.sqrt(mr ** 2 + sr_ ** 2)
g = target / cur if cur > 0 else 0.0
music *= g; sfx *= g
mix = voice + music + sfx
peak = float(np.max(np.abs(mix)))
if peak > 0.99:
    mix *= 0.99 / peak
    peak = 0.99
stereo = np.stack([mix, mix], axis=1).astype(np.float32)
with open(os.path.join(BASE, "mix_raw.wav"), "wb") as fh:
    import wave
    w = wave.open(fh, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    pcm = np.clip(stereo, -1, 1)
    w.writeframes((pcm * 32767).astype(np.int16).tobytes()); w.close()
with open(os.path.join(BASE, "work", "levels.txt"), "w") as fh:
    fh.write(f"voice RMS (speech): {vr:.4f}\n")
    fh.write(f"music RMS pre-gain: {mr:.4f} | sfx RMS pre-gain: {sr_:.4f}\n")
    fh.write(f"music+sfx gain applied: {g:.3f} (target 50% VO = -6 dB)\n")
    fh.write(f"music RMS post-gain: {rms(music):.4f} | sfx RMS post-gain: {rms(sfx):.4f}\n")
    fh.write(f"mix peak: {peak:.3f} | duration: {DUR:.2f} s | frames30: 3082\n")
print(f"mix_raw.wav done | voiceRMS={vr:.4f} gain={g:.3f} peak={peak:.3f}")
