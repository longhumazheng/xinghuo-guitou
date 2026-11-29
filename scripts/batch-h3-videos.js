// 批量提交H3图生视频任务
const http = require('http');
const fs = require('fs');

// 读取分镜数据
const storyboard = JSON.parse(fs.readFileSync('C:\\Users\\zheng\\Documents\\deepseek-harness\\default-workspace\\星火归途\\星火归途-storyboard-ep01-03.json', 'utf8'));

// 收集所有段
const segments = [];
for (const ep of storyboard.episodes) {
    for (const seg of ep.segments) {
        segments.push({
            id: seg.id,
            prompt: seg.h3Prompt
        });
    }
}

console.log(`共 ${segments.length} 段视频`);
console.log(`跳过 E01-01（已完成），提交剩下 ${segments.length - 1} 段`);

// 构建工作流
function buildWorkflow(segId, prompt) {
    return {
        "1": {
            "class_type": "UNETLoader",
            "inputs": {
                "unet_name": "minimax_h3_fl2va_pruned_int8_convrot.safetensors",
                "weight_dtype": "default"
            }
        },
        "2": {
            "class_type": "CLIPLoader",
            "inputs": {
                "clip_name": "qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",
                "type": "minimax",
                "device": "default"
            }
        },
        "3": {
            "class_type": "VAELoader",
            "inputs": {
                "vae_name": "minimax_h3_video_vae_int8_convrot.safetensors"
            }
        },
        "4": {
            "class_type": "VAELoader",
            "inputs": {
                "vae_name": "minimax_h3_audio_vae_fp32.safetensors"
            }
        },
        "5": {
            "class_type": "LoadImage",
            "inputs": {
                "image": `frame_${segId}.png`
            }
        },
        "6": {
            "class_type": "MiniMaxH3ImageToVideo",
            "inputs": {
                "clip": ["2", 0],
                "vae": ["3", 0],
                "first_frame": ["5", 0],
                "prompt": prompt,
                "width": 1344,
                "height": 768,
                "length": 73
            }
        },
        "7": {
            "class_type": "RandomNoise",
            "inputs": {
                "noise_seed": Math.floor(Math.random() * 1000000)
            }
        },
        "8": {
            "class_type": "BasicGuider",
            "inputs": {
                "model": ["1", 0],
                "conditioning": ["6", 0]
            }
        },
        "9": {
            "class_type": "KSamplerSelect",
            "inputs": {
                "sampler_name": "res_multistep"
            }
        },
        "10": {
            "class_type": "BasicScheduler",
            "inputs": {
                "model": ["1", 0],
                "scheduler": "simple",
                "steps": 20,
                "denoise": 1.0
            }
        },
        "11": {
            "class_type": "SamplerCustomAdvanced",
            "inputs": {
                "noise": ["7", 0],
                "guider": ["8", 0],
                "sampler": ["9", 0],
                "sigmas": ["10", 0],
                "latent_image": ["6", 1]
            }
        },
        "12": {
            "class_type": "VAEDecode",
            "inputs": {
                "samples": ["11", 0],
                "vae": ["3", 0]
            }
        },
        "13": {
            "class_type": "VAEDecodeAudio",
            "inputs": {
                "samples": ["11", 0],
                "vae": ["4", 0]
            }
        },
        "14": {
            "class_type": "CreateVideo",
            "inputs": {
                "images": ["12", 0],
                "audio": ["13", 0],
                "fps": 24
            }
        },
        "15": {
            "class_type": "SaveVideo",
            "inputs": {
                "video": ["14", 0],
                "filename_prefix": `h3_${segId}`,
                "format": "auto"
            }
        }
    };
}

// 提交任务
async function submitTask(seg) {
    return new Promise((resolve, reject) => {
        const workflow = buildWorkflow(seg.id, seg.prompt);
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
                try {
                    const result = JSON.parse(body);
                    resolve({ segId: seg.id, promptId: result.prompt_id, error: null });
                } catch (e) {
                    resolve({ segId: seg.id, promptId: null, error: body });
                }
            });
        });

        req.on('error', (e) => reject(e));
        req.write(data);
        req.end();
    });
}

// 主函数
async function main() {
    const results = [];

    // 跳过E01-01（已完成）
    const toSubmit = segments.filter(s => s.id !== 'E01-01');

    console.log(`开始批量提交 ${toSubmit.length} 个任务...\n`);

    for (const seg of toSubmit) {
        try {
            const result = await submitTask(seg);
            if (result.error) {
                console.log(`❌ ${seg.id}: 提交失败 - ${result.error}`);
            } else {
                console.log(`✅ ${seg.id}: 已提交 (prompt_id: ${result.promptId})`);
            }
            results.push(result);
        } catch (e) {
            console.log(`❌ ${seg.id}: ${e.message}`);
            results.push({ segId: seg.id, promptId: null, error: e.message });
        }

        // 间隔1秒，避免太快
        await new Promise(r => setTimeout(r, 1000));
    }

    console.log(`\n=== 提交完成 ===`);
    console.log(`成功: ${results.filter(r => r.promptId).length}`);
    console.log(`失败: ${results.filter(r => !r.promptId).length}`);

    // 保存任务列表
    fs.writeFileSync(
        'C:\\Users\\zheng\\Documents\\deepseek-harness\\default-workspace\\星火归途\\h3-tasks.json',
        JSON.stringify(results, null, 2)
    );
    console.log(`任务列表已保存到 h3-tasks.json`);
}

main().catch(console.error);
