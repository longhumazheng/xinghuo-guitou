// 批量生成分镜主图（每段第一个cut）
const http = require('http');
const fs = require('fs');
const path = require('path');

const projectDir = 'C:\\Users\\zheng\\Documents\\deepseek-harness\\default-workspace\\星火归途';

// 读取storyboard
const storyboard = JSON.parse(fs.readFileSync(path.join(projectDir, '星火归途-storyboard-ep01-03.json'), 'utf8'));
// 读取cast
const cast = JSON.parse(fs.readFileSync(path.join(projectDir, '星火归途-cast.json'), 'utf8'));
// 读取art
const art = JSON.parse(fs.readFileSync(path.join(projectDir, '星火归途-art.json'), 'utf8'));

// 建立角色ID到提示词的映射
const charMap = {};
for (const c of cast.characters) {
  charMap[c.id] = c;
}
// 建立场景ID到提示词的映射（场景通过sceneIndex找，这里先简化）

// 构建分镜图提示词
function buildPrompt(segment, firstCut) {
  // 景别映射
  const sizeMap = {
    'extreme-wide': 'extreme wide shot, grand vista',
    'wide': 'wide shot, full body',
    'medium': 'medium shot, upper body',
    'close': 'close-up shot',
    'extreme-close': 'extreme close-up'
  };
  
  // 运镜映射
  const cameraMap = {
    'Push In': 'pushing in',
    'Pull Out': 'pulling out',
    'Static Shot': 'static shot',
    'Tracking Shot': 'tracking shot',
    'Pan Left': 'panning left',
    'Pan Right': 'panning right'
  };

  let prompt = `Cinematic film still, photorealistic, 8K detail. `;
  prompt += sizeMap[firstCut.size] || firstCut.size;
  prompt += `. ${firstCut.frame} `;
  
  // 加上角色信息
  if (firstCut.characters && firstCut.characters.length > 0) {
    for (const charId of firstCut.characters) {
      const c = charMap[charId];
      if (c) {
        prompt += `Character: ${c.persona.age}-year-old ${c.persona.gender === '男' ? 'male' : 'female'} Chinese, ${c.persona.build}. `;
      }
    }
  }
  
  prompt += 'Dramatic lighting, movie composition, high quality.';
  
  return prompt;
}

// 基础工作流模板
function buildWorkflow(promptText, prefix) {
  return {
    "1": {
      "class_type": "UNETLoader",
      "inputs": {
        "unet_name": "z_image_turbo_bf16.safetensors",
        "weight_dtype": "default"
      }
    },
    "2": {
      "class_type": "CLIPLoader",
      "inputs": {
        "clip_name": "qwen_3_4b.safetensors",
        "type": "lumina2",
        "device": "default"
      }
    },
    "3": {
      "class_type": "VAELoader",
      "inputs": {
        "vae_name": "ae.safetensors"
      }
    },
    "4": {
      "class_type": "CLIPTextEncode",
      "inputs": {
        "text": promptText,
        "clip": ["2", 0]
      }
    },
    "5": {
      "class_type": "CLIPTextEncode",
      "inputs": {
        "text": "blurry ugly bad, low quality, deformed, extra fingers, watermark, text, cartoon, anime",
        "clip": ["2", 0]
      }
    },
    "6": {
      "class_type": "EmptyLatentImage",
      "inputs": {
        "width": 1024,
        "height": 576,
        "batch_size": 1
      }
    },
    "8": {
      "class_type": "KSampler",
      "inputs": {
        "seed": Math.floor(Math.random() * 1000000),
        "steps": 9,
        "cfg": 1.0,
        "sampler_name": "euler",
        "scheduler": "simple",
        "denoise": 1.0,
        "model": ["1", 0],
        "positive": ["4", 0],
        "negative": ["5", 0],
        "latent_image": ["6", 0]
      }
    },
    "9": {
      "class_type": "VAEDecode",
      "inputs": {
        "samples": ["8", 0],
        "vae": ["3", 0]
      }
    },
    "10": {
      "class_type": "SaveImage",
      "inputs": {
        "filename_prefix": prefix,
        "images": ["9", 0]
      }
    }
  };
}

// 提交工作流
function submitWorkflow(workflow) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ prompt: workflow });
    const req = http.request({
      hostname: '127.0.0.1',
      port: 8188,
      path: '/prompt',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(body));
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

// 主函数
async function main() {
  const tasks = [];
  let segNum = 0;

  for (const ep of storyboard.episodes) {
    console.log(`\n=== 第${ep.ep}集 (${ep.segments.length}段) ===`);
    for (const seg of ep.segments) {
      segNum++;
      const firstCut = seg.cuts[0];
      const prompt = buildPrompt(seg, firstCut);
      const prefix = `frame_${seg.id}`;
      
      console.log(`  [${segNum}] ${seg.id}: ${firstCut.size} - ${firstCut.frame.substring(0, 30)}...`);
      
      try {
        const result = await submitWorkflow(buildWorkflow(prompt, prefix));
        console.log(`    -> prompt_id: ${result.prompt_id}`);
        tasks.push({
          segmentId: seg.id,
          ep: ep.ep,
          prompt_id: result.prompt_id,
          frame: firstCut.frame
        });
      } catch (e) {
        console.log(`    -> 失败: ${e.message}`);
      }
    }
  }

  console.log(`\n=== 全部提交完成 ===`);
  console.log(`共提交 ${tasks.length} 个分镜图任务`);

  // 保存任务列表
  fs.writeFileSync(
    path.join(projectDir, 'storyframe-tasks.json'),
    JSON.stringify(tasks, null, 2),
    'utf8'
  );
  console.log('任务列表已保存到 storyframe-tasks.json');
}

main().catch(console.error);
