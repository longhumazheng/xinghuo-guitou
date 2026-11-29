// 批量生成角色和场景设定图
const http = require('http');
const fs = require('fs');
const path = require('path');

const projectDir = 'C:\\Users\\zheng\\Documents\\deepseek-harness\\default-workspace\\星火归途';

// 读取cast.json
const cast = JSON.parse(fs.readFileSync(path.join(projectDir, '星火归途-cast.json'), 'utf8'));
// 读取art.json
const art = JSON.parse(fs.readFileSync(path.join(projectDir, '星火归途-art.json'), 'utf8'));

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
        "text": "blurry ugly bad, low quality, deformed, extra fingers, watermark, text, people, figure, human",
        "clip": ["2", 0]
      }
    },
    "6": {
      "class_type": "EmptyLatentImage",
      "inputs": {
        "width": 1024,
        "height": 1024,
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

  // 角色设定图
  console.log(`=== 角色设定图 (${cast.characters.length}个) ===`);
  for (const char of cast.characters) {
    const prompt = char.image.sheet;
    const prefix = `char_${char.id}_${char.name}`;
    console.log(`  提交 ${char.id} ${char.name}...`);
    try {
      const result = await submitWorkflow(buildWorkflow(prompt, prefix));
      console.log(`    -> prompt_id: ${result.prompt_id}`);
      tasks.push({ id: char.id, name: char.name, type: 'character', prompt_id: result.prompt_id });
    } catch (e) {
      console.log(`    -> 失败: ${e.message}`);
    }
  }

  // 场景设定图
  console.log(`\n=== 场景设定图 (${art.scenes.length}个) ===`);
  for (const scene of art.scenes) {
    const prompt = scene.image.sheet;
    const prefix = `scene_${scene.id}_${scene.name}`;
    console.log(`  提交 ${scene.id} ${scene.name}...`);
    try {
      const result = await submitWorkflow(buildWorkflow(prompt, prefix));
      console.log(`    -> prompt_id: ${result.prompt_id}`);
      tasks.push({ id: scene.id, name: scene.name, type: 'scene', prompt_id: result.prompt_id });
    } catch (e) {
      console.log(`    -> 失败: ${e.message}`);
    }
  }

  // 道具设定图
  if (art.props && art.props.length > 0) {
    console.log(`\n=== 道具设定图 (${art.props.length}个) ===`);
    for (const prop of art.props) {
      const prompt = prop.image.sheet;
      const prefix = `prop_${prop.id}_${prop.name}`;
      console.log(`  提交 ${prop.id} ${prop.name}...`);
      try {
        const result = await submitWorkflow(buildWorkflow(prompt, prefix));
        console.log(`    -> prompt_id: ${result.prompt_id}`);
        tasks.push({ id: prop.id, name: prop.name, type: 'prop', prompt_id: result.prompt_id });
      } catch (e) {
        console.log(`    -> 失败: ${e.message}`);
      }
    }
  }

  console.log(`\n=== 全部提交完成 ===`);
  console.log(`共提交 ${tasks.length} 个任务`);

  // 保存任务列表
  fs.writeFileSync(
    path.join(projectDir, 'generation-tasks.json'),
    JSON.stringify(tasks, null, 2),
    'utf8'
  );
  console.log('任务列表已保存到 generation-tasks.json');
}

main().catch(console.error);
