// ============================================================
//  AudioDebugTool.html 页面脚本
//  主题切换由 theme.js 提供，语言切换由 i18n.js 提供
//  功能：本地音频播放 · 实时变速/变调 · 波形/FFT频谱 · 单片机蜂鸣器 C 数组提取与方波试听
// ============================================================

window.I18N_STRINGS = {
    'audio.back':          { zh: '← 返回工具箱', en: '← Back to Toolbox' },
    'audio.title':         { zh: '音频调试与蜂鸣器转码助手', en: 'Audio Debugger & MCU Buzzer Converter' },
    'audio.langTitle':     { zh: '切换语言 / Switch Language', en: 'Switch Language / 切换语言' },
    'audio.themeTitle':    { zh: '切换主题', en: 'Toggle Theme' },
    'audio.playerTitle':   { zh: '音频播放 · 变速 / 变调调试', en: 'Player · Speed & Pitch Control' },
    'audio.loadDemo':      { zh: '载入示例旋律', en: 'Load Demo Melody' },
    'audio.dropHint':      { zh: '点击选择或拖入本地音频（MP3 / WAV / OGG / FLAC）', en: 'Click or drop audio file here (MP3 / WAV / OGG / FLAC)' },
    'audio.noFile':        { zh: '尚未载入音频。可拖入音频文件，或点右上角「载入示例旋律」直接体验。', en: 'No audio loaded. Drop a file or click "Load Demo Melody" to try.' },
    'audio.play':          { zh: '▶ 播放', en: '▶ Play' },
    'audio.pause':         { zh: '⏸ 暂停', en: '⏸ Pause' },
    'audio.stop':          { zh: '⏹ 停止', en: '⏹ Stop' },
    'audio.loop':          { zh: '循环播放', en: 'Loop' },
    'audio.speed':         { zh: '播放速度', en: 'Speed' },
    'audio.pitch':         { zh: '变调 (半音)', en: 'Pitch (semitones)' },
    'audio.volume':        { zh: '输出音量', en: 'Volume' },
    'audio.resetParam':    { zh: '重置速度与音调', en: 'Reset Speed & Pitch' },
    'audio.clickWaveHint': { zh: '点击上方波形图可跳转进度', en: 'Click waveform to seek' },
    'audio.mcuTitle':      { zh: '单片机蜂鸣器 C 数组提取', en: 'MCU Buzzer C Array Extractor' },
    'audio.frameMs':       { zh: '分帧步长 (ms)', en: 'Frame Step (ms)' },
    'audio.gate':          { zh: '静音门限 (RMS)', en: 'Silence Gate (RMS)' },
    'audio.maxNotes':      { zh: '最大音符数', en: 'Max Notes' },
    'audio.outFmt':        { zh: '导出代码格式', en: 'Output Format' },
    'audio.varName':       { zh: '数组变量名', en: 'Variable Name' },
    'audio.quantize':      { zh: '量化到标准十二平均律音符', en: 'Quantize to 12-TET Notes' },
    'audio.merge':         { zh: '合并连续相同频率', en: 'Merge Adjacent Same-Freq' },
    'audio.extract':       { zh: '⚙ 提取蜂鸣器数组', en: '⚙ Extract C Array' },
    'audio.previewBuzzer': { zh: '🔊 蜂鸣器方波试听', en: '🔊 Square-Wave Preview' },
    'audio.stopBuzzer':    { zh: '⏹ 停止试听', en: '⏹ Stop Preview' },
    'audio.copy':          { zh: '📋 复制 C 代码', en: '📋 Copy C Code' },
    'audio.downloadH':     { zh: '⬇ 下载 .h 头文件', en: '⬇ Download .h' },
    'audio.tipMcu':        { zh: '提示：单音/钢琴/MIDI 类旋律提取效果最佳', en: 'Tip: Works best on monophonic / piano / MIDI-style melodies' },
    'audio.tabAudio':      { zh: '🎵 音频变速 / 提取', en: '🎵 Audio / Extract' },
    'audio.tabJianpu':     { zh: '🎼 现场简谱谱曲', en: '🎼 Jianpu Composer' },
    'audio.jpTitle':       { zh: '对着简谱直接点按 / 输入', en: 'Click Keys or Type Jianpu' },
    'audio.jpBpm':         { zh: '速度 (BPM)', en: 'Tempo (BPM)' },
    'audio.jpKey':         { zh: '调号 (1 = ?)', en: 'Key (1 = ?)' },
    'audio.jpOct':         { zh: '按键八度', en: 'Keypad Octave' },
    'audio.jpConvert':     { zh: '⚙ 生成蜂鸣器 C 数组（同步到右侧）', en: '⚙ Generate MCU C Array →' },
    'audio.jpSyntax':      { zh: '语法：空格分隔，1-7 为音符，0 休止，\' 高音，, 低音，# 升半音，/2 半拍，. 附点，- 延音一拍。', en: 'Syntax: space-separated 1-7, 0=rest, \'=high, ,=low, #=sharp, /2=half beat, .=dot, -=hold 1 beat.' }
};

(function () {
    'use strict';

    let audioCtx = null;
    let audioBuffer = null;
    let sourceNode = null;
    let gainNode = null;
    let analyserNode = null;

    let isPlaying = false;
    let pauseOffset = 0;
    let playStartCtxTime = 0;
    let rafId = null;

    let extractedNotes = [];
    let buzzerTimers = [];
    let buzzerOsc = null;
    let buzzerGain = null;

    // DOM
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('audioFileInput');
    const fileMeta = document.getElementById('fileMeta');
    const loadDemoBtn = document.getElementById('loadDemoBtn');
    const waveCanvas = document.getElementById('waveCanvas');
    const specCanvas = document.getElementById('specCanvas');
    const playBtn = document.getElementById('playBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const stopBtn = document.getElementById('stopBtn');
    const loopChk = document.getElementById('loopChk');
    const timeLabel = document.getElementById('timeLabel');
    const speedRange = document.getElementById('speedRange');
    const speedVal = document.getElementById('speedVal');
    const pitchRange = document.getElementById('pitchRange');
    const pitchVal = document.getElementById('pitchVal');
    const volRange = document.getElementById('volRange');
    const volVal = document.getElementById('volVal');
    const resetParamBtn = document.getElementById('resetParamBtn');

    const extractBtn = document.getElementById('extractBtn');
    const previewBuzzerBtn = document.getElementById('previewBuzzerBtn');
    const stopBuzzerBtn = document.getElementById('stopBuzzerBtn');
    const codeOutput = document.getElementById('codeOutput');
    const copyCodeBtn = document.getElementById('copyCodeBtn');
    const downloadHeaderBtn = document.getElementById('downloadHeaderBtn');
    const noteStats = document.getElementById('noteStats');
    const toastEl = document.getElementById('toast');

    function ensureCtx() {
        if (!audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AC();
        }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
    }

    let toastTimer = null;
    function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
    }

    function fmtTime(sec) {
        sec = Math.max(0, sec || 0);
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    function getCurrentPos() {
        if (!audioBuffer) return 0;
        if (!isPlaying) return pauseOffset;
        const rate = parseFloat(speedRange.value) || 1;
        const elapsed = (audioCtx.currentTime - playStartCtxTime) * rate;
        let pos = pauseOffset + elapsed;
        if (loopChk.checked && audioBuffer.duration > 0) pos = pos % audioBuffer.duration;
        return Math.min(pos, audioBuffer.duration);
    }

    // ===== 波形与实时频谱绘制 =====
    let cachedPeaks = null;
    function buildPeaks(buf, width) {
        const ch = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(ch.length / width));
        const peaks = new Float32Array(width);
        for (let i = 0; i < width; i++) {
            let max = 0;
            const start = i * step;
            const end = Math.min(ch.length, start + step);
            for (let j = start; j < end; j++) {
                const a = Math.abs(ch[j]);
                if (a > max) max = a;
            }
            peaks[i] = max;
        }
        return peaks;
    }

    function drawWaveform(progress) {
        const ctx = waveCanvas.getContext('2d');
        const w = waveCanvas.width, h = waveCanvas.height;
        ctx.fillStyle = '#090c10';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(148,163,184,0.2)';
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

        if (!cachedPeaks) return;
        const splitX = Math.floor(progress * w);
        for (let x = 0; x < w; x++) {
            const amp = cachedPeaks[x] * (h * 0.44);
            ctx.fillStyle = x <= splitX ? '#3b82f6' : '#475569';
            ctx.fillRect(x, h / 2 - amp, 1, Math.max(1, amp * 2));
        }
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(splitX, 0, 2, h);
    }

    function drawSpectrum() {
        const ctx = specCanvas.getContext('2d');
        const w = specCanvas.width, h = specCanvas.height;
        ctx.fillStyle = '#090c10';
        ctx.fillRect(0, 0, w, h);
        if (!analyserNode || !isPlaying) return;
        const bins = analyserNode.frequencyBinCount;
        const data = new Uint8Array(bins);
        analyserNode.getByteFrequencyData(data);
        const bars = 64;
        const barW = w / bars;
        for (let i = 0; i < bars; i++) {
            const idx = Math.floor(i * (bins * 0.6) / bars);
            const v = data[idx] / 255;
            const bh = v * (h - 6);
            ctx.fillStyle = `hsl(${200 + v * 60}, 85%, 58%)`;
            ctx.fillRect(i * barW + 1, h - bh, Math.max(1, barW - 2), bh);
        }
    }

    function animLoop() {
        if (!audioBuffer) return;
        const pos = getCurrentPos();
        drawWaveform(audioBuffer.duration > 0 ? pos / audioBuffer.duration : 0);
        drawSpectrum();
        timeLabel.textContent = `${fmtTime(pos)} / ${fmtTime(audioBuffer.duration)}`;
        if (isPlaying) rafId = requestAnimationFrame(animLoop);
    }

    // ===== 播放控制 =====
    function stopSourceOnly() {
        if (sourceNode) {
            sourceNode.onended = null;
            try { sourceNode.stop(); } catch (e) {}
            try { sourceNode.disconnect(); } catch (e) {}
            sourceNode = null;
        }
    }

    function startPlay(offsetSec) {
        if (!audioBuffer) return;
        const ctx = ensureCtx();
        stopSourceOnly();
        sourceNode = ctx.createBufferSource();
        sourceNode.buffer = audioBuffer;
        sourceNode.loop = loopChk.checked;
        sourceNode.playbackRate.value = parseFloat(speedRange.value) || 1;
        sourceNode.detune.value = (parseInt(pitchRange.value, 10) || 0) * 100;

        gainNode = ctx.createGain();
        gainNode.gain.value = parseFloat(volRange.value);

        analyserNode = ctx.createAnalyser();
        analyserNode.fftSize = 512;

        sourceNode.connect(analyserNode);
        analyserNode.connect(gainNode);
        gainNode.connect(ctx.destination);

        pauseOffset = Math.max(0, Math.min(offsetSec, audioBuffer.duration));
        playStartCtxTime = ctx.currentTime;
        sourceNode.start(0, pauseOffset);
        isPlaying = true;
        playBtn.disabled = true;
        pauseBtn.disabled = false;
        stopBtn.disabled = false;

        sourceNode.onended = () => {
            if (!isPlaying) return;
            if (!loopChk.checked) {
                isPlaying = false;
                pauseOffset = 0;
                playBtn.disabled = false;
                pauseBtn.disabled = true;
                drawWaveform(0);
                drawSpectrum();
                timeLabel.textContent = `00:00 / ${fmtTime(audioBuffer.duration)}`;
            }
        };
        cancelAnimationFrame(rafId);
        animLoop();
    }

    playBtn.addEventListener('click', () => startPlay(pauseOffset));
    pauseBtn.addEventListener('click', () => {
        if (!isPlaying) return;
        pauseOffset = getCurrentPos();
        isPlaying = false;
        stopSourceOnly();
        playBtn.disabled = false;
        pauseBtn.disabled = true;
        cancelAnimationFrame(rafId);
        drawWaveform(audioBuffer.duration > 0 ? pauseOffset / audioBuffer.duration : 0);
        drawSpectrum();
    });
    stopBtn.addEventListener('click', () => {
        isPlaying = false;
        pauseOffset = 0;
        stopSourceOnly();
        playBtn.disabled = !audioBuffer;
        pauseBtn.disabled = true;
        stopBtn.disabled = !audioBuffer;
        cancelAnimationFrame(rafId);
        drawWaveform(0);
        drawSpectrum();
        if (audioBuffer) timeLabel.textContent = `00:00 / ${fmtTime(audioBuffer.duration)}`;
    });

    waveCanvas.addEventListener('click', (e) => {
        if (!audioBuffer) return;
        const rect = waveCanvas.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const target = ratio * audioBuffer.duration;
        if (isPlaying) startPlay(target);
        else {
            pauseOffset = target;
            drawWaveform(ratio);
            timeLabel.textContent = `${fmtTime(target)} / ${fmtTime(audioBuffer.duration)}`;
        }
    });

    speedRange.addEventListener('input', () => {
        const v = parseFloat(speedRange.value);
        speedVal.textContent = v.toFixed(2) + 'x';
        if (sourceNode && isPlaying) {
            pauseOffset = getCurrentPos();
            playStartCtxTime = audioCtx.currentTime;
            sourceNode.playbackRate.value = v;
        }
    });
    pitchRange.addEventListener('input', () => {
        const st = parseInt(pitchRange.value, 10);
        pitchVal.textContent = (st > 0 ? '+' : '') + st + ' st';
        if (sourceNode) sourceNode.detune.value = st * 100;
    });
    volRange.addEventListener('input', () => {
        const v = parseFloat(volRange.value);
        volVal.textContent = Math.round(v * 100) + '%';
        if (gainNode) gainNode.gain.value = v;
    });
    loopChk.addEventListener('change', () => {
        if (sourceNode) sourceNode.loop = loopChk.checked;
    });
    resetParamBtn.addEventListener('click', () => {
        speedRange.value = '1.0'; speedVal.textContent = '1.00x';
        pitchRange.value = '0'; pitchVal.textContent = '0 st';
        volRange.value = '0.8'; volVal.textContent = '80%';
        if (sourceNode) {
            sourceNode.playbackRate.value = 1.0;
            sourceNode.detune.value = 0;
        }
        if (gainNode) gainNode.gain.value = 0.8;
    });

    // ===== 载入音频与内置示例 =====
    function onBufferLoaded(buf, name) {
        stopBtn.click();
        stopBuzzerPreview();
        audioBuffer = buf;
        cachedPeaks = buildPeaks(buf, waveCanvas.width);
        fileMeta.textContent = `${name} | ${buf.sampleRate} Hz | ${buf.numberOfChannels} ch | ${buf.duration.toFixed(2)} s`;
        playBtn.disabled = false;
        stopBtn.disabled = false;
        extractBtn.disabled = false;
        drawWaveform(0);
        drawSpectrum();
        timeLabel.textContent = `00:00 / ${fmtTime(buf.duration)}`;
        runExtract();
    }

    async function handleFile(file) {
        if (!file) return;
        try {
            const ctx = ensureCtx();
            const arr = await file.arrayBuffer();
            const buf = await ctx.decodeAudioData(arr);
            onBufferLoaded(buf, file.name);
        } catch (e) {
            showToast('音频解码失败: ' + e.message);
        }
    }

    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); fileInput.value = ''; });
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });

    // 生成内置示例旋律（小星星片段，便于零素材直接验证）
    loadDemoBtn.addEventListener('click', () => {
        const ctx = ensureCtx();
        const sr = 22050;
        const notes = [
            [523.25, 0.32], [523.25, 0.32], [783.99, 0.32], [783.99, 0.32],
            [880.00, 0.32], [880.00, 0.32], [783.99, 0.64],
            [698.46, 0.32], [698.46, 0.32], [659.25, 0.32], [659.25, 0.32],
            [587.33, 0.32], [587.33, 0.32], [523.25, 0.64]
        ];
        const totalSec = notes.reduce((s, n) => s + n[1], 0);
        const buf = ctx.createBuffer(1, Math.ceil(totalSec * sr), sr);
        const ch = buf.getChannelData(0);
        let offset = 0;
        notes.forEach(([freq, dur]) => {
            const len = Math.floor(dur * sr);
            for (let i = 0; i < len && offset + i < ch.length; i++) {
                const t = i / sr;
                const env = Math.min(1, i / 200) * Math.min(1, (len - i) / 400);
                ch[offset + i] = 0.45 * env * (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t));
            }
            offset += len;
        });
        onBufferLoaded(buf, 'Demo_TwinkleStar.wav');
    });

    // ==========================================================
    //  音频主频提取（带通滤波 + YIN 基频估计 + 中值平滑）→ 单片机蜂鸣器 C 数组
    // ==========================================================
    function applyBiquad(input, sampleRate, type, freq, Q) {
        const w0 = 2 * Math.PI * freq / sampleRate;
        const cosw0 = Math.cos(w0), sinw0 = Math.sin(w0);
        const alpha = sinw0 / (2 * Q);
        let b0, b1, b2, a0, a1, a2;
        if (type === 'highpass') {
            b0 = (1 + cosw0) / 2; b1 = -(1 + cosw0); b2 = (1 + cosw0) / 2;
            a0 = 1 + alpha; a1 = -2 * cosw0; a2 = 1 - alpha;
        } else { // lowpass
            b0 = (1 - cosw0) / 2; b1 = 1 - cosw0; b2 = (1 - cosw0) / 2;
            a0 = 1 + alpha; a1 = -2 * cosw0; a2 = 1 - alpha;
        }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
        const out = new Float32Array(input.length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < input.length; i++) {
            const x0 = input[i];
            const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            out[i] = y0;
            x2 = x1; x1 = x0; y2 = y1; y1 = y0;
        }
        return out;
    }

    // YIN 归一化累积均值差分法：比普通自相关更能抵抗八度跳变
    function estimatePitchYIN(frame, sampleRate, minFreq, maxFreq, rmsGate) {
        let sumSq = 0;
        for (let i = 0; i < frame.length; i++) sumSq += frame[i] * frame[i];
        if (Math.sqrt(sumSq / frame.length) < rmsGate) return 0;

        const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
        const maxLag = Math.min(Math.floor(frame.length / 2), Math.floor(sampleRate / minFreq));
        if (maxLag <= minLag) return 0;

        const cmnd = new Float32Array(maxLag + 1);
        cmnd[0] = 1;
        let runningSum = 0;
        for (let tau = 1; tau <= maxLag; tau++) {
            let diff = 0;
            const limit = frame.length - tau;
            for (let i = 0; i < limit; i++) {
                const d = frame[i] - frame[i + tau];
                diff += d * d;
            }
            runningSum += diff;
            cmnd[tau] = runningSum > 1e-9 ? (diff * tau) / runningSum : 1;
        }

        // 寻找第一个低于阈值的局部极小值
        const threshold = 0.22;
        let bestTau = -1;
        for (let tau = minLag; tau <= maxLag; tau++) {
            if (cmnd[tau] < threshold) {
                while (tau + 1 <= maxLag && cmnd[tau + 1] < cmnd[tau]) tau++;
                bestTau = tau;
                break;
            }
        }
        if (bestTau < 0) {
            let minVal = 0.45;
            for (let tau = minLag; tau <= maxLag; tau++) {
                if (cmnd[tau] < minVal) { minVal = cmnd[tau]; bestTau = tau; }
            }
        }
        if (bestTau < 0) return 0;
        return sampleRate / bestTau;
    }

    function quantizeTo12TET(freq) {
        if (freq <= 0) return 0;
        const midi = Math.round(69 + 12 * Math.log2(freq / 440));
        return Math.round(440 * Math.pow(2, (midi - 69) / 12));
    }

    function medianSmooth(arr, win) {
        const half = Math.floor(win / 2);
        const out = arr.slice();
        for (let i = 0; i < arr.length; i++) {
            const sub = [];
            for (let j = Math.max(0, i - half); j <= Math.min(arr.length - 1, i + half); j++) {
                sub.push(arr[j]);
            }
            sub.sort((a, b) => a - b);
            out[i] = sub[Math.floor(sub.length / 2)];
        }
        return out;
    }

    function formatCArray(notes) {
        const fmt = document.getElementById('codeFormat').value;
        const varName = (document.getElementById('varName').value.trim() || 'melody_notes').replace(/[^a-zA-Z0-9_]/g, '_');
        const speed = parseFloat(speedRange.value) || 1;
        const pitchSt = parseInt(pitchRange.value, 10) || 0;
        const header = `// Generated by Yu_ToolBox AudioDebugTool\n// Notes: ${notes.length} | Speed: ${speed.toFixed(2)}x | Pitch shift: ${pitchSt} st\n// Frequency = 0 means silence (rest)\n#include <stdint.h>\n\n`;

        if (fmt === 'dual') {
            const freqs = notes.map(n => String(n.freq).padStart(4, ' '));
            const durs = notes.map(n => String(n.ms).padStart(4, ' '));
            let fLines = [], dLines = [];
            for (let i = 0; i < freqs.length; i += 10) {
                fLines.push('    ' + freqs.slice(i, i + 10).join(', '));
                dLines.push('    ' + durs.slice(i, i + 10).join(', '));
            }
            return header +
                `#define ${varName.toUpperCase()}_LEN ${notes.length}\n\n` +
                `const uint16_t ${varName}_freq[${notes.length}] = {\n${fLines.join(',\n')}\n};\n\n` +
                `const uint16_t ${varName}_ms[${notes.length}] = {\n${dLines.join(',\n')}\n};\n`;
        }

        if (fmt === 'arduino') {
            const pairs = notes.map(n => `{${n.freq}, ${n.ms}}`);
            let lines = [];
            for (let i = 0; i < pairs.length; i += 6) lines.push('    ' + pairs.slice(i, i + 6).join(', '));
            return header +
                `#define BUZZER_PIN 8\n` +
                `const uint16_t ${varName}[][2] = {\n${lines.join(',\n')}\n};\n\n` +
                `void playMelody() {\n` +
                `    const int len = sizeof(${varName}) / sizeof(${varName}[0]);\n` +
                `    for (int i = 0; i < len; i++) {\n` +
                `        if (${varName}[i][0] > 0) tone(BUZZER_PIN, ${varName}[i][0], ${varName}[i][1]);\n` +
                `        else noTone(BUZZER_PIN);\n` +
                `        delay(${varName}[i][1]);\n` +
                `    }\n` +
                `    noTone(BUZZER_PIN);\n` +
                `}\n`;
        }

        // Default: C struct array
        const items = notes.map(n => `{${String(n.freq).padStart(4, ' ')}, ${String(n.ms).padStart(4, ' ')}}`);
        let lines = [];
        for (let i = 0; i < items.length; i += 5) lines.push('    ' + items.slice(i, i + 5).join(', '));
        return header +
            `typedef struct {\n    uint16_t freq; // Hz (0 = rest)\n    uint16_t ms;   // duration in ms\n} BuzzerNote_t;\n\n` +
            `#define ${varName.toUpperCase()}_LEN ${notes.length}\n\n` +
            `const BuzzerNote_t ${varName}[${notes.length}] = {\n${lines.join(',\n')}\n};\n`;
    }

    function runExtract() {
        if (!audioBuffer) return;
        const frameMs = Math.max(20, parseInt(document.getElementById('frameMs').value, 10) || 80);
        const gate = Math.max(0.001, parseFloat(document.getElementById('noiseGate').value) || 0.02);
        const maxNotes = Math.max(16, parseInt(document.getElementById('maxNotes').value, 10) || 256);
        const quantize = document.getElementById('quantizeChk').checked;
        const merge = document.getElementById('mergeChk').checked;

        const speed = parseFloat(speedRange.value) || 1;
        const pitchRatio = Math.pow(2, (parseInt(pitchRange.value, 10) || 0) / 12);

        const sr = audioBuffer.sampleRate;
        // 从当前波形进度（pauseOffset）开始提取，方便直接定位到副歌
        const startSample = Math.min(audioBuffer.length - 1, Math.max(0, Math.floor(getCurrentPos() * sr)));
        const maxAnalyzeSamples = Math.min(audioBuffer.length - startSample, Math.floor(sr * 60)); // 最多单次分析 60 秒
        const mono = new Float32Array(maxAnalyzeSamples);
        for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
            const data = audioBuffer.getChannelData(c);
            for (let i = 0; i < maxAnalyzeSamples; i++) mono[i] += data[startSample + i] / audioBuffer.numberOfChannels;
        }

        // 300Hz - 1600Hz 带通滤波：滤除底鼓、贝斯与高频镲片，突出人声/主旋律
        const filtered = applyBiquad(applyBiquad(mono, sr, 'highpass', 280, 0.707), sr, 'lowpass', 1600, 0.707);

        const stepSamples = Math.max(512, Math.floor((frameMs / 1000) * sr));
        const outFrameMs = Math.max(10, Math.round(frameMs / speed));
        const frameFreqs = [];

        for (let pos = 0; pos + stepSamples <= filtered.length; pos += stepSamples) {
            const slice = filtered.subarray(pos, pos + stepSamples);
            let f = estimatePitchYIN(slice, sr, 240, 1500, gate);
            if (f > 0) {
                f = f * pitchRatio;
                f = quantize ? quantizeTo12TET(f) : Math.round(f);
            }
            frameFreqs.push(f);
            if (frameFreqs.length > maxNotes * 4) break;
        }

        // 3 帧中值平滑：消除单帧毛刺与八度误跳
        const smoothed = medianSmooth(frameFreqs, 3);
        const rawNotes = [];
        for (let i = 0; i < smoothed.length; i++) {
            const f = smoothed[i];
            if (merge && rawNotes.length > 0 && rawNotes[rawNotes.length - 1].freq === f) {
                rawNotes[rawNotes.length - 1].ms += outFrameMs;
            } else {
                rawNotes.push({ freq: f, ms: outFrameMs });
            }
            if (rawNotes.length >= maxNotes) break;
        }

        // 去掉首尾纯静音
        while (rawNotes.length && rawNotes[0].freq === 0) rawNotes.shift();
        while (rawNotes.length && rawNotes[rawNotes.length - 1].freq === 0) rawNotes.pop();

        extractedNotes = rawNotes;
        const totalMs = extractedNotes.reduce((s, n) => s + n.ms, 0);
        noteStats.textContent = `${extractedNotes.length} notes · ${(totalMs / 1000).toFixed(1)}s`;
        codeOutput.value = extractedNotes.length ? formatCArray(extractedNotes) : '// 未检测到有效音符，请尝试调低「静音门限 (RMS)」后重新提取。';
        const hasNotes = extractedNotes.length > 0;
        previewBuzzerBtn.disabled = !hasNotes;
        copyCodeBtn.disabled = !hasNotes;
        downloadHeaderBtn.disabled = !hasNotes;
    }

    extractBtn.addEventListener('click', runExtract);
    document.getElementById('codeFormat').addEventListener('change', () => {
        if (extractedNotes.length) codeOutput.value = formatCArray(extractedNotes);
    });
    document.getElementById('varName').addEventListener('input', () => {
        if (extractedNotes.length) codeOutput.value = formatCArray(extractedNotes);
    });

    // ===== 蜂鸣器方波试听 =====
    function stopBuzzerPreview() {
        buzzerTimers.forEach(clearTimeout);
        buzzerTimers = [];
        if (buzzerOsc) {
            try { buzzerOsc.stop(); } catch (e) {}
            try { buzzerOsc.disconnect(); } catch (e) {}
            buzzerOsc = null;
        }
        if (buzzerGain) {
            try { buzzerGain.disconnect(); } catch (e) {}
            buzzerGain = null;
        }
        stopBuzzerBtn.disabled = true;
        previewBuzzerBtn.disabled = extractedNotes.length === 0;
    }

    previewBuzzerBtn.addEventListener('click', () => {
        if (!extractedNotes.length) return;
        stopBtn.click();
        stopBuzzerPreview();
        const ctx = ensureCtx();
        buzzerOsc = ctx.createOscillator();
        buzzerOsc.type = 'square';
        buzzerGain = ctx.createGain();
        buzzerGain.gain.value = 0;
        buzzerOsc.connect(buzzerGain);
        buzzerGain.connect(ctx.destination);
        buzzerOsc.start();

        previewBuzzerBtn.disabled = true;
        stopBuzzerBtn.disabled = false;

        let tCursor = ctx.currentTime + 0.02;
        const vol = Math.min(0.25, (parseFloat(volRange.value) || 0.8) * 0.18);
        extractedNotes.forEach(n => {
            if (n.freq > 0) {
                buzzerOsc.frequency.setValueAtTime(n.freq, tCursor);
                buzzerGain.gain.setValueAtTime(vol, tCursor);
                buzzerGain.gain.setValueAtTime(0, tCursor + Math.max(0.005, n.ms / 1000 - 0.008));
            } else {
                buzzerGain.gain.setValueAtTime(0, tCursor);
            }
            tCursor += n.ms / 1000;
        });

        const totalMs = Math.ceil((tCursor - ctx.currentTime) * 1000) + 60;
        buzzerTimers.push(setTimeout(() => stopBuzzerPreview(), totalMs));
    });

    stopBuzzerBtn.addEventListener('click', stopBuzzerPreview);

    // ===== 复制与下载 .h =====
    copyCodeBtn.addEventListener('click', async () => {
        if (!codeOutput.value) return;
        try {
            await navigator.clipboard.writeText(codeOutput.value);
            showToast('已复制 C 代码到剪贴板');
        } catch (e) {
            codeOutput.select();
            document.execCommand('copy');
            showToast('已复制 C 代码');
        }
    });

    downloadHeaderBtn.addEventListener('click', () => {
        if (!codeOutput.value) return;
        const varName = (document.getElementById('varName').value.trim() || 'melody_notes').replace(/[^a-zA-Z0-9_]/g, '_');
        const guard = varName.toUpperCase() + '_H';
        const content = `#ifndef ${guard}\n#define ${guard}\n\n${codeOutput.value}\n#endif // ${guard}\n`;
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = varName + '.h';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });


    // ==========================================================
    //  左侧双标签切换 + 现场简谱谱曲转 C 数组
    // ==========================================================
    document.querySelectorAll('.left-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.left-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.left-pane').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.dataset.leftTab === 'jianpu' ? 'leftPaneJianpu' : 'leftPaneAudio';
            document.getElementById(target).classList.add('active');
        });
    });

    const jpInput = document.getElementById('jpInput');
    const jpBpm = document.getElementById('jpBpm');
    const jpKey = document.getElementById('jpKey');
    const jpOctave = document.getElementById('jpOctave');
    const jpDemoSelect = document.getElementById('jpDemoSelect');
    const jpConvertBtn = document.getElementById('jpConvertBtn');
    const jpUndoBtn = document.getElementById('jpUndoBtn');
    const jpClearBtn = document.getElementById('jpClearBtn');

    const SCALE_SEMITONES = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
    const JP_DEMOS = {
        twinkle: "1 1 5 5 6 6 5 -\n4 4 3 3 2 2 1 -\n5 5 4 4 3 3 2 -\n5 5 4 4 3 3 2 -\n1 1 5 5 6 6 5 -\n4 4 3 3 2 2 1 -",
        tiger:   "1 2 3 1 1 2 3 1\n3 4 5 - 3 4 5 -\n5/2 6/2 5/2 4/2 3 1 5/2 6/2 5/2 4/2 3 1\n2 5, 1 - 2 5, 1 -",
        ode:     "3 3 4 5 5 4 3 2\n1 1 2 3 3. 2/2 2 -\n3 3 4 5 5 4 3 2\n1 1 2 3 2. 1/2 1 -"
    };

    function playSingleTone(freq, ms) {
        if (!freq || freq <= 0) return;
        const ctx = ensureCtx();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        const vol = Math.min(0.22, (parseFloat(volRange.value) || 0.8) * 0.16);
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.setValueAtTime(0, ctx.currentTime + ms / 1000);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + ms / 1000 + 0.02);
    }

    function jianpuTokenToFreq(token, keyOffset) {
        const m = token.match(/^([#b]?)([0-7])([#b]?)([',]*)/);
        if (!m) return null;
        const deg = parseInt(m[2], 10);
        if (deg === 0) return 0;
        let semi = SCALE_SEMITONES[deg] + keyOffset;
        const acc = m[1] || m[3];
        if (acc === '#') semi += 1;
        else if (acc === 'b') semi -= 1;
        const octStr = m[4] || '';
        for (let i = 0; i < octStr.length; i++) {
            if (octStr[i] === "'") semi += 12;
            else if (octStr[i] === ',') semi -= 12;
        }
        // 中音 C4 = MIDI 60
        const midi = 60 + semi;
        return Math.round(440 * Math.pow(2, (midi - 69) / 12));
    }

    function parseJianpu(text, bpm, keyOffset) {
        const beatMs = Math.round(60000 / Math.max(40, Math.min(240, bpm || 120)));
        const tokens = text.replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean);
        const notes = [];
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (tok === '-') {
                if (notes.length > 0) notes[notes.length - 1].ms += beatMs;
                continue;
            }
            const freq = jianpuTokenToFreq(tok, keyOffset);
            if (freq === null) continue;
            let mult = 1;
            const divM = tok.match(/\/(\d+)/);
            if (divM) mult /= parseInt(divM[1], 10) || 1;
            const mulM = tok.match(/\*(\d+)/);
            if (mulM) mult *= parseInt(mulM[1], 10) || 1;
            if (tok.includes('.')) mult *= 1.5;
            notes.push({ freq, ms: Math.max(20, Math.round(beatMs * mult)) });
        }
        return notes;
    }

    function convertJianpuToOutput() {
        const bpm = parseInt(jpBpm.value, 10) || 120;
        const keyOffset = parseInt(jpKey.value, 10) || 0;
        const notes = parseJianpu(jpInput.value, bpm, keyOffset);
        extractedNotes = notes;
        const totalMs = notes.reduce((s, n) => s + n.ms, 0);
        noteStats.textContent = `${notes.length} notes · ${(totalMs / 1000).toFixed(1)}s`;
        codeOutput.value = notes.length
            ? formatCArray(notes)
            : '// 简谱为空或格式无法识别，请输入 1-7 或 0（空格分隔）';
        const hasNotes = notes.length > 0;
        previewBuzzerBtn.disabled = !hasNotes;
        copyCodeBtn.disabled = !hasNotes;
        downloadHeaderBtn.disabled = !hasNotes;
    }

    document.getElementById('jpKeypad').addEventListener('click', (e) => {
        const btn = e.target.closest('.jp-key');
        if (!btn) return;
        const deg = btn.dataset.note;
        const oct = parseInt(jpOctave.value, 10) || 0;
        let tok = deg;
        if (deg !== '0') {
            if (oct > 0) tok += "'";
            else if (oct < 0) tok += ',';
        }
        const cur = jpInput.value.trimEnd();
        jpInput.value = cur ? (cur + ' ' + tok) : tok;
        const f = jianpuTokenToFreq(tok, parseInt(jpKey.value, 10) || 0);
        if (f > 0) playSingleTone(f, 180);
    });

    document.querySelectorAll('.jp-mod-btn[data-mod]').forEach(btn => {
        btn.addEventListener('click', () => {
            const mod = btn.dataset.mod;
            jpInput.value = jpInput.value.trimEnd() + mod;
            jpInput.focus();
        });
    });

    jpUndoBtn.addEventListener('click', () => {
        const parts = jpInput.value.trim().split(/\s+/).filter(Boolean);
        parts.pop();
        jpInput.value = parts.join(' ');
    });

    jpClearBtn.addEventListener('click', () => {
        jpInput.value = '';
        jpInput.focus();
    });

    jpDemoSelect.addEventListener('change', () => {
        const key = jpDemoSelect.value;
        if (key && JP_DEMOS[key]) {
            jpInput.value = JP_DEMOS[key];
            convertJianpuToOutput();
        }
        jpDemoSelect.value = '';
    });

    jpConvertBtn.addEventListener('click', () => {
        convertJianpuToOutput();
        showToast('已生成简谱蜂鸣器 C 数组，可点击右侧方波试听');
    });

    drawWaveform(0);
    drawSpectrum();
})();
