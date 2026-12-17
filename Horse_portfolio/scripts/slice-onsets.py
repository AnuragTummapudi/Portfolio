"""Cut individual hoof/foot strikes out of a recording, so each footfall can play its own sample.
Usage: python3 scripts/slice-onsets.py <in.wav> <out-prefix> <max-slices> [min-gap-seconds]
Writes <out-prefix>-N.mp3 (mono, 96 kbps) with a short fade in/out, strongest strikes first."""
import subprocess, sys, array

src, prefix, count = sys.argv[1], sys.argv[2], int(sys.argv[3])
min_gap = float(sys.argv[4]) if len(sys.argv) > 4 else 0.22

rate = 44100
# decode any input format to 16-bit mono PCM through ffmpeg
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(rate), '-f', 's16le', '-'], capture_output=True, check=True).stdout
mono = array.array('h', raw)

hop = rate // 100  # 10 ms frames
energy = [sum(abs(x) for x in mono[i:i + hop]) / hop for i in range(0, len(mono) - hop, hop)]
# onset strength: rise in energy over the previous 30 ms
flux = [max(0.0, energy[i] - max(energy[max(0, i - 3):i] or [0])) for i in range(len(energy))]
threshold = sorted(flux)[int(len(flux) * 0.97)]
peaks, last = [], -1e9
for i, f in enumerate(flux):
    t = i * hop / rate
    if f >= threshold and t - last >= min_gap and 0.05 < t < len(mono) / rate - 0.4:
        peaks.append((f, t)); last = t
peaks.sort(reverse=True)
chosen = sorted(t for _, t in peaks[:count])
assert chosen, 'no strikes found'
for n, t in enumerate(chosen):
    out = f'{prefix}-{n}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, t - 0.015):.3f}', '-t', '0.34', '-i', src,
                    '-af', 'afade=t=in:d=0.004,afade=t=out:st=0.22:d=0.12,loudnorm=I=-18:TP=-2,alimiter=limit=0.8:level=false',
                    '-ac', '1', '-ar', '44100', '-b:a', '96k', out], check=True)
    print(out, f'{t:.2f}s')
