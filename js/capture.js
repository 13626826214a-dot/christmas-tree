/**
 * 把当前画面导出成一张可以直接发出去的图片。
 *
 * 用户把自己的照片挂上树之后，最自然的下一步就是截图分享 —— 与其让他们
 * 用系统截图拍到一堆按钮，不如直接给一张干净的、带标题的成品图。
 */
import { composer, renderer } from './scene.js';
import { STATE } from './config.js';

/** 导出图上的标题行：买家在定制面板里填的名字/祝福语，没填就用通用款。 */
function exportTitle() {
    const { names, blessing } = STATE.custom;
    if (names && blessing) return `${blessing} · ${names}`;
    if (names) return `Merry Christmas · ${names}`;
    if (blessing) return blessing;
    return 'Merry Christmas';
}
const WATERMARK = 'github.com/Timo8848/gesture-Christmas_tree-3d_with_photo';

/**
 * @returns {Promise<boolean>} 是否成功触发保存
 */
export async function saveImage() {
    const gl = renderer.domElement;

    // WebGL 默认会在合成后清空绘制缓冲，所以必须在同一个任务里先重绘再取像素
    composer.render();

    const canvas = document.createElement('canvas');
    canvas.width = gl.width;
    canvas.height = gl.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(gl, 0, 0);
    drawTitle(ctx, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;

    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `christmas-tree-${stamp}.png`;

    // iOS / 微信内置浏览器不能走下载、也不能靠 window.open：
    // window.open 必须在点击的同步执行里调用，隔了一个 await 就会被当弹窗拦截，
    // 于是旧版在 iPhone 上点保存必报失败；微信 webview 连 blob 下载都不支持。
    // 这类环境统一改成全屏展示成品图、长按保存 —— 所有移动端 webview 都吃这套。
    if (prefersOverlaySave()) {
        showSaveOverlay(url);
        return true;
    }

    clickDownload(url, filename);

    // 给浏览器一点时间读完 blob 再释放
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
}

function prefersOverlaySave() {
    return isIOS() || /MicroMessenger/i.test(navigator.userAgent);
}

function showSaveOverlay(url) {
    document.getElementById('save-overlay')?.remove();

    const wrap = document.createElement('div');
    wrap.id = 'save-overlay';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;box-sizing:border-box;';

    const img = document.createElement('img');
    img.src = url;
    img.alt = '圣诞树成品图';
    img.style.cssText = 'max-width:100%;max-height:82vh;object-fit:contain;box-shadow:0 8px 40px rgba(0,0,0,0.6);';

    const tip = document.createElement('div');
    tip.textContent = '长按图片保存到相册 · 点击任意处关闭';
    tip.style.cssText = 'color:#d4af37;font-size:14px;letter-spacing:1px;text-align:center;';

    wrap.append(img, tip);
    wrap.addEventListener('click', () => {
        wrap.remove();
        URL.revokeObjectURL(url);
    });
    document.body.appendChild(wrap);
}

function clickDownload(url, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    return true;
}

function isIOS() {
    // iPadOS 13 起 userAgent 伪装成 Mac，得靠触摸点数量再确认一次
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function drawTitle(ctx, width, height) {
    const scale = width / 1600;

    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(252, 238, 167, 0.5)';
    ctx.shadowBlur = 40 * scale;

    const size = Math.round(52 * scale);
    ctx.font = `400 ${size}px Cinzel, "Times New Roman", serif`;
    ctx.letterSpacing = `${Math.round(6 * scale)}px`;

    const gradient = ctx.createLinearGradient(0, 60 * scale, 0, 60 * scale + size);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#eebb66');
    ctx.fillStyle = gradient;
    ctx.fillText(exportTitle(), width / 2, (60 + 52) * scale);

    ctx.shadowBlur = 0;
    ctx.letterSpacing = '0px';
    ctx.font = `400 ${Math.round(14 * scale)}px ui-monospace, Menlo, monospace`;
    ctx.fillStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.textAlign = 'right';
    ctx.fillText(WATERMARK, width - 28 * scale, height - 24 * scale);
}
