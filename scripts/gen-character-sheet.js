// ComfyUI API - 生成角色设定图（正确的Z-Image配置）
const http = require('http');

const workflow = {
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
      "text": "Character reference sheet, left half-body portrait + right side three-view (front/side/back) + detail strip. 28-year-old Chinese male, tall and slender, narrow shoulders, black-framed glasses, short black hair slightly messy, wearing dark gray work jacket over white shirt, determined eyes, serious expression. Cinematic lighting, photorealistic, 8K detail.",
      "clip": ["2", 0]
    }
  },
  "5": {
    "class_type": "CLIPTextEncode",
    "inputs": {
      "text": "blurry ugly bad, low quality, deformed, extra fingers, watermark, text",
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
      "seed": 42,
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
      "filename_prefix": "character_sheet",
      "images": ["9", 0]
    }
  }
};

// 提交工作流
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
    console.log('Status:', res.statusCode);
    console.log('Response:', body);
    if (res.statusCode === 200) {
      const r = JSON.parse(body);
      console.log('Prompt ID:', r.prompt_id);
    }
  });
});

req.on('error', (e) => console.error('Error:', e.message));
req.write(data);
req.end();
