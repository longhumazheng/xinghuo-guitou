# -*- coding: utf-8 -*-
"""把29段分镜视频按集数拼接成完整短剧"""
import os
from moviepy import VideoFileClip, concatenate_videoclips

video_dir = r"C:\Users\zheng\Documents\deepseek-harness\default-workspace\星火归途\videos"

# 按集分组
episodes = {
    "第1集": [f"E01-{i:02d}.mp4" for i in range(1, 11)],
    "第2集": [f"E02-{i:02d}.mp4" for i in range(1, 11)],
    "第3集": [f"E03-{i:02d}.mp4" for i in range(1, 10)],
}

for ep_name, files in episodes.items():
    print(f"\n=== 开始拼接 {ep_name} ===")
    clips = []
    for f in files:
        path = os.path.join(video_dir, f)
        if os.path.exists(path):
            clip = VideoFileClip(path)
            clips.append(clip)
            print(f"  加载: {f} ({clip.duration:.1f}s)")
        else:
            print(f"  ⚠️ 缺失: {f}")

    if not clips:
        print(f"  ❌ {ep_name} 没有可用片段")
        continue

    # 拼接
    print(f"  拼接中...")
    final = concatenate_videoclips(clips, method="compose")

    # 输出
    output_name = f"星火归途-{ep_name}.mp4"
    output_path = os.path.join(video_dir, output_name)
    print(f"  导出: {output_name} ({final.duration:.1f}s)")

    final.write_videofile(
        output_path,
        fps=24,
        codec="libx264",
        audio_codec="aac",
        preset="medium",
        threads=4,
        logger=None
    )

    # 关闭
    for c in clips:
        c.close()
    final.close()

    print(f"  ✅ {ep_name} 完成！")

print("\n=== 全部完成！ ===")
