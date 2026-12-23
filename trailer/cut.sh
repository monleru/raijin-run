#!/bin/bash
# Puts the filmed scenes together.   bash cut.sh <folder with the scenes> <sound.wav> <out.mp4>
# Scenes: name.h264 (4K, straight from the graphics card) or pg-name.mp4 (whole page, display and menus included). Order and in points come from cut.json.
set -e; HERE=$(cd "$(dirname "$0")" && pwd); RAW=$1; WAV=$2; OUT=$3; W=${WORK:-/tmp/raijin-cut}; mkdir -p "$W"
python3 - "$HERE/cut.json" "$RAW" "$W" <<'P'
import json, sys, os, subprocess, concurrent.futures as cf
# punch: the picture starts a little closer and settles within some frames, right on the cut
size = lambda z: 'scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int' if not z else f"scale=w='trunc(960*(1+{z}*exp(-n/4)))*2':h='trunc(540*(1+{z}*exp(-n/4)))*2':eval=frame:flags=lanczos+accurate_rnd+full_chroma_int,crop=1920:1080"
cut, raw, w = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]; jobs, lines = [], []
for s in cut['shots']:
    a, n = s['from'], s['frames']; src = f"{raw}/{s['id']}.h264"; page = not os.path.exists(src); src = f"{raw}/pg-{s['id']}.mp4" if page else src
    out = f"{w}/{s['id']}-{a}-{n}-{s.get('punch', 0)}.mkv"; lines.append(f"file '{out}'"); f = f"trim=start_frame={a}:end_frame={a + n},setpts=PTS-STARTPTS" + ('' if page else ',' + size(s.get('punch', 0))) + f",tpad=stop_mode=clone:stop={max(0, s.get('hold', 0))},{s.get('extra', 'null')},format=yuv420p,setsar=1"
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src): jobs.append(['ffmpeg', '-v', 'error', '-y', *([] if page else ['-f', 'h264', '-framerate', '60']), '-i', src, '-vf', f, '-r', '60', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '6', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out])
black = f"{w}/black-{cut['tail']}.mkv"; lines.append(f"file '{black}'"); jobs.append(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f"color=black:s=1920x1080:r=60,trim=end_frame={cut['tail']},format=yuv420p,setsar=1", '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '6', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', black])
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(lambda j: subprocess.run(j, check=True), jobs))
open(f'{w}/list.txt', 'w').write('\n'.join(lines)); print(len(jobs), 'scenes prepared')
P
LOUD=$(ffmpeg -hide_banner -i "$WAV" -af loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys,re,json; t=sys.stdin.read(); j=json.loads(t[t.rindex('{'):t.rindex('}')+1]); print(f\"measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}\")"); echo "$LOUD"
GAIN=$(echo "$LOUD" | sed 's/measured_I=\([-0-9.]*\).*/\1/' | awk '{printf "%.2f", -14 - $1}')
ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -i "$WAV" -af "volume=${GAIN}dB,alimiter=limit=0.87:attack=2:release=60:level=false" -c:v libx264 -preset ${PRESET:-slow} -crf 14 -maxrate 25M -bufsize 40M -profile:v high -level 4.2 -pix_fmt yuv420p -g 60 -bf 2 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -ar 48000 -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,bit_rate,duration -of csv=p=0 "$OUT"; ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:|LRA:" | tail -3; ls -la "$OUT"
