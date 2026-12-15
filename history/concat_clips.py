# 애니메이션 컷들을 나레이션 타이밍에 맞춰 이어 붙여 바탕 영상(source.mp4)을 만듭니다.
# 사용법: python3 -I history/concat_clips.py 컷폴더 나레이션.mp3 history/폴더   (폴더의 reel.json에서 scenes[].at, narration_end, tail을 읽음)
import sys, json, glob, subprocess
clips_dir, audio, O = sys.argv[1:4]
d = json.load(open(O + '/reel.json', encoding='utf8'))
clips = sorted(glob.glob(clips_dir + '/*.mp4'))
B = [s['at'] for s in d['scenes']]; END = d['narration_end'] + d.get('tail', 0); F = 0.4
n = len(clips); assert n == len(B), (n, len(B))
cmd = ['ffmpeg', '-y', '-loglevel', 'error']
for c in clips: cmd += ['-i', c]
cmd += ['-i', audio]
fc = []
for i in range(n):
    L = (B[i+1] if i < n-1 else END) - B[i] + (F/2 if i in (0, n-1) else F)
    slow = max(1.0, L / 9.9)  # 컷(10초)보다 길게 써야 하면 그만큼 느리게
    fc.append(f"[{i}:v]setpts={slow:.4f}*PTS,fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,trim=duration={L:.3f},setpts=PTS-STARTPTS,format=yuv420p[c{i}]")
prev = 'c0'
for k in range(1, n):
    fc.append(f"[{prev}][c{k}]xfade=transition=fade:duration={F}:offset={B[k]-F/2:.3f}[x{k}]"); prev = f'x{k}'
fc.append(f"[{n}:a]apad,atrim=duration={END:.3f}[a]")
cmd += ['-filter_complex', ';'.join(fc), '-map', f'[{prev}]', '-map', '[a]', '-t', f'{END:.3f}', '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', '-c:a', 'aac', '-b:a', '192k', O + '/source.mp4']
subprocess.run(cmd, check=True)
