#!/usr/bin/env bash
# Encode frame 5fps -> MP4 5fps + audio mix + subtitle bakar, lalu QA.
# bash finish5.sh "Scout-Anjing-Pelacak-Kucing-5fps-VM-26Nov"
# Susun ulang frame sampel (f0000, f0006, f0012, ...) jadi urutan frames5/f0000..f0513.jpg,
# encode pada 5 fps, subtitle.ass dibakar (ass filter, fontconfig VM).
set -e; T="${1:-short-5fps}"; LIST="${2:-frames-5fps.txt}"; F="out/${T// /-}.mp4"
mkdir -p frames5 out
i=0; missing=0
for f in $(tr ',' ' ' < "$LIST"); do
  src=$(printf "frames/f%04d.jpg" "$f"); dst=$(printf "frames5/f%04d.jpg" "$i")
  if [ ! -f "$src" ]; then echo "HILANG: $src"; missing=1; else cp "$src" "$dst"; fi
  i=$((i+1))
done
if [ "$missing" = "1" ]; then echo "Ada frame yang belum ter-render. Jalankan dulu perintah render 5fps sampai lengkap."; exit 1; fi
echo "Frame lengkap: $i frame di frames5/"
ffmpeg -v error -y -i mix_raw.wav -af "loudnorm=I=-14:TP=-1.5:LRA=7" -ar 48000 -ac 2 mix.wav
ffmpeg -v error -y -framerate 5 -i frames5/f%04d.jpg -i mix.wav -map 0:v:0 -map 1:a:0 -vf "ass=subtitle.ass" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate -of compact "$F"
echo "--- QA (empty = no black/frozen spans)"; ffmpeg -i "$F" -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|black_start" || true
ffmpeg -i "$F" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1
ffmpeg -v error -y -i "$F" -vf "fps=1,scale=180:-1,tile=10x4" -frames:v 1 out/qa_sheet.jpg; echo "$F"
