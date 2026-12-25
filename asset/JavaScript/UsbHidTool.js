// ============================================================
//  UsbHidTool.html 页面脚本
//  主题切换由 theme.js 提供，语言切换由 i18n.js 提供
// ============================================================

window.I18N_STRINGS = {
    'usbhid.back':           { zh: '← 返回工具箱', en: '← Back to Toolbox' },
    'usbhid.title':          { zh: 'WebUSB / WebHID 调试助手', en: 'WebUSB / WebHID Debugger' },
    'usbhid.langTitle':      { zh: '切换语言 / Switch Language', en: 'Switch Language / 切换语言' },
    'usbhid.themeTitle':     { zh: '切换主题', en: 'Toggle Theme' },
    'usbhid.tabHid':         { zh: 'WebHID 调试', en: 'WebHID' },
    'usbhid.tabUsb':         { zh: 'WebUSB 调试', en: 'WebUSB' },
    'usbhid.disconnected':   { zh: '未连接', en: 'Disconnected' },
    'usbhid.connected':      { zh: '已连接', en: 'Connected' },
    'usbhid.disconnect':     { zh: '断开', en: 'Disconnect' },
    'usbhid.vid':            { zh: 'VID (Hex, 可选)', en: 'VID (Hex, optional)' },
    'usbhid.pid':            { zh: 'PID (Hex, 可选)', en: 'PID (Hex, optional)' },
    'usbhid.sendPanel':      { zh: '数据发送', en: 'Transmit' },
    'usbhid.send':           { zh: '发送', en: 'Send' },
    'usbhid.logPanel':       { zh: '通信日志', en: 'Communication Log' },
    'usbhid.clear':          { zh: '清空', en: 'Clear' },
    'usbhid.hid.conn':       { zh: 'HID 设备连接', en: 'HID Connection' },
    'usbhid.hid.connect':    { zh: '连接 HID 设备', en: 'Connect HID Device' },
    'usbhid.hid.desc':       { zh: '设备与报告描述符摘要', en: 'Device & Report Descriptor' },
    'usbhid.hid.idleHint':   { zh: '尚未连接设备。点击上方按钮选择自定义 HID 设备（系统键盘/鼠标会被浏览器安全策略拦截）。', en: 'No device connected. Click above to pick a custom HID device (system keyboards/mice are blocked by browser security).' },
    'usbhid.hid.reportType': { zh: '报告类型', en: 'Report Type' },
    'usbhid.hid.readFeature':{ zh: '读取 Feature', en: 'Read Feature' },
    'usbhid.hid.dataPh':     { zh: 'HEX 示例：AA 55 01 02 03 04（留空则发 0 字节）', en: 'HEX example: AA 55 01 02 03 04 (empty sends 0 bytes)' },
    'usbhid.usb.conn':       { zh: 'USB 设备连接', en: 'USB Connection' },
    'usbhid.usb.connect':    { zh: '连接 USB 设备', en: 'Connect USB Device' },
    'usbhid.usb.iface':      { zh: 'Interface 编号', en: 'Interface' },
    'usbhid.usb.claim':      { zh: '声明接口', en: 'Claim Interface' },
    'usbhid.usb.desc':       { zh: '设备与端点信息', en: 'Device & Endpoints' },
    'usbhid.usb.idleHint':   { zh: '尚未连接设备。Windows 下若设备被系统串口/HID 驱动占用，WebUSB 无法 claimInterface，需使用 WinUSB 驱动（如 Zadig）或固件提供独立 Vendor 接口。', en: 'No device connected. On Windows, devices bound to system CDC/HID drivers cannot be claimed via WebUSB without a WinUSB driver (e.g. Zadig) or dedicated Vendor interface.' },
    'usbhid.usb.epPanel':    { zh: 'Bulk / Interrupt 端点收发', en: 'Bulk / Interrupt Endpoints' },
    'usbhid.usb.outEp':      { zh: 'OUT 端点', en: 'OUT Endpoint' },
    'usbhid.usb.inEp':       { zh: 'IN 端点', en: 'IN Endpoint' },
    'usbhid.usb.readLen':    { zh: '读取长度', en: 'Read Len' },
    'usbhid.usb.sendOut':    { zh: '发送到 OUT', en: 'Send OUT' },
    'usbhid.usb.readOnce':   { zh: '单次读取 IN', en: 'Read IN Once' },
    'usbhid.usb.startPoll':  { zh: '开始持续轮询 IN', en: 'Start Polling IN' },
    'usbhid.usb.stopPoll':   { zh: '停止轮询 IN', en: 'Stop Polling IN' },
    'usbhid.usb.ctrlTitle':  { zh: 'Control Transfer（控制传输调试）', en: 'Control Transfer' },
    'usbhid.usb.dir':        { zh: '方向', en: 'Direction' },
    'usbhid.usb.inLen':      { zh: 'IN 长度', en: 'IN Length' },
    'usbhid.usb.ctrlExec':   { zh: '执行控制传输', en: 'Execute Control Transfer' }
};

(function () {
    'use strict';

    function t(key, fallback) {
        return (window.I18N && window.I18N.t(key)) || fallback || key;
    }

    // ===== 环境检测 =====
    const envBanner = document.getElementById('envBanner');
    function checkEnv() {
        const isEn = window.I18N && window.I18N.getLang() === 'en';
        const warnings = [];
        if (!window.isSecureContext) {
            warnings.push(isEn
                ? 'Not a secure context (HTTPS / localhost required for WebUSB & WebHID).'
                : '当前非安全上下文（非 HTTPS / localhost），浏览器会禁用 WebUSB 与 WebHID API。请通过 HTTPS 或本地服务器访问。');
        }
        if (!('hid' in navigator)) {
            warnings.push(isEn ? 'WebHID API not supported (use desktop Chrome / Edge).' : '当前浏览器不支持 WebHID API（建议使用桌面版 Chrome / Edge）。');
        }
        if (!('usb' in navigator)) {
            warnings.push(isEn ? 'WebUSB API not supported (use Chrome / Edge).' : '当前浏览器不支持 WebUSB API（建议使用 Chrome / Edge）。');
        }
        if (warnings.length) {
            envBanner.textContent = '⚠️ ' + warnings.join(' | ');
            envBanner.classList.add('show');
        } else {
            envBanner.classList.remove('show');
        }
    }

    // ===== Tab 切换 =====
    document.querySelectorAll('.mode-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.mode-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('pane-' + btn.dataset.tab).classList.add('active');
        });
    });

    // ===== 通用工具 =====
    function nowStr() {
        const d = new Date();
        return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
    }
    function bytesToHex(u8) {
        return Array.from(u8).map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
    }
    function bytesToAscii(u8) {
        return Array.from(u8).map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
    }
    function parseInputBytes(str, mode) {
        if (!str.trim()) return new Uint8Array(0);
        if (mode === 'ascii') return new TextEncoder().encode(str);
        const tokens = str.replace(/0x/gi, '').replace(/[,;\r\n]+/g, ' ').trim().split(/\s+/).filter(Boolean);
        const out = new Uint8Array(tokens.length);
        for (let i = 0; i < tokens.length; i++) {
            const v = parseInt(tokens[i], 16);
            if (isNaN(v) || v < 0 || v > 255) throw new Error('Invalid HEX byte: ' + tokens[i]);
            out[i] = v;
        }
        return out;
    }
    function appendLog(container, type, msg) {
        const div = document.createElement('div');
        div.className = 'log-line';
        const cls = type === 'RX' ? 'badge-rx' : type === 'TX' ? 'badge-tx' : type === 'ERR' ? 'badge-err' : 'badge-info';
        div.innerHTML = `<span class="log-time">[${nowStr()}]</span><span class="badge ${cls}">${type}</span><span></span>`;
        div.lastChild.textContent = msg;
        container.appendChild(div);
        if (container.children.length > 500) container.removeChild(container.firstChild);
        container.scrollTop = container.scrollHeight;
    }

    // ==========================================================
    //  WebHID
    // ==========================================================
    let hidDevice = null, hidTx = 0, hidRx = 0;
    const hidLog = document.getElementById('hidLog');
    const hidStatus = document.getElementById('hidStatus');
    const hidInfo = document.getElementById('hidInfo');
    const hidConnectBtn = document.getElementById('hidConnectBtn');
    const hidDisconnectBtn = document.getElementById('hidDisconnectBtn');
    const hidSendBtn = document.getElementById('hidSendBtn');
    const hidReadFeatureBtn = document.getElementById('hidReadFeatureBtn');

    function setHidConnected(on) {
        hidStatus.classList.toggle('connected', on);
        hidStatus.textContent = t(on ? 'usbhid.connected' : 'usbhid.disconnected');
        hidDisconnectBtn.disabled = !on;
        hidSendBtn.disabled = !on;
        hidReadFeatureBtn.disabled = !on;
    }

    function onHidInputReport(ev) {
        const u8 = new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength);
        hidRx += u8.length;
        document.getElementById('hidRxCnt').textContent = hidRx;
        const rid = '0x' + ev.reportId.toString(16).toUpperCase().padStart(2, '0');
        appendLog(hidLog, 'RX', `ReportID=${rid} (${u8.length}B) | HEX: ${bytesToHex(u8)} | ASCII: ${bytesToAscii(u8)}`);
    }

    hidConnectBtn.addEventListener('click', async () => {
        if (!('hid' in navigator)) return appendLog(hidLog, 'ERR', 'WebHID API not supported');
        try {
            const filters = [];
            const vidStr = document.getElementById('hidVid').value.trim();
            const pidStr = document.getElementById('hidPid').value.trim();
            if (vidStr || pidStr) {
                const f = {};
                if (vidStr) f.vendorId = parseInt(vidStr, 16);
                if (pidStr) f.productId = parseInt(pidStr, 16);
                filters.push(f);
            }
            const devices = await navigator.hid.requestDevice({ filters });
            if (!devices.length) return;
            if (hidDevice && hidDevice.opened) await hidDevice.close();
            hidDevice = devices[0];
            if (!hidDevice.opened) await hidDevice.open();
            hidDevice.addEventListener('inputreport', onHidInputReport);
            setHidConnected(true);

            const vid = '0x' + hidDevice.vendorId.toString(16).toUpperCase().padStart(4, '0');
            const pid = '0x' + hidDevice.productId.toString(16).toUpperCase().padStart(4, '0');
            let summary = `Name: ${hidDevice.productName || '(Unnamed)'}\nVID: ${vid}   PID: ${pid}\nCollections (${hidDevice.collections.length}):\n`;
            hidDevice.collections.forEach((c, i) => {
                const inIds = (c.inputReports || []).map(r => '0x' + r.reportId.toString(16).toUpperCase()).join(', ') || '-';
                const outIds = (c.outputReports || []).map(r => '0x' + r.reportId.toString(16).toUpperCase()).join(', ') || '-';
                const featIds = (c.featureReports || []).map(r => '0x' + r.reportId.toString(16).toUpperCase()).join(', ') || '-';
                summary += `  [${i}] UsagePage=0x${c.usagePage.toString(16).toUpperCase()} Usage=0x${c.usage.toString(16).toUpperCase()}\n      IN: ${inIds} | OUT: ${outIds} | FEAT: ${featIds}\n`;
            });
            hidInfo.textContent = summary;
            appendLog(hidLog, 'INFO', `Connected HID: ${hidDevice.productName || 'Device'} (${vid}:${pid})`);
        } catch (e) {
            appendLog(hidLog, 'ERR', 'Connect failed: ' + e.message);
        }
    });

    hidDisconnectBtn.addEventListener('click', async () => {
        if (!hidDevice) return;
        try {
            hidDevice.removeEventListener('inputreport', onHidInputReport);
            if (hidDevice.opened) await hidDevice.close();
            appendLog(hidLog, 'INFO', 'HID disconnected');
        } catch (e) {
            appendLog(hidLog, 'ERR', 'Disconnect error: ' + e.message);
        } finally {
            hidDevice = null;
            setHidConnected(false);
        }
    });

    hidSendBtn.addEventListener('click', async () => {
        if (!hidDevice || !hidDevice.opened) return;
        try {
            const reportId = parseInt(document.getElementById('hidReportId').value.trim() || '0', 16);
            const fmt = document.querySelector('input[name="hidFmt"]:checked').value;
            const data = parseInputBytes(document.getElementById('hidSendData').value, fmt);
            const type = document.getElementById('hidReportType').value;
            if (type === 'feature') await hidDevice.sendFeatureReport(reportId, data);
            else await hidDevice.sendReport(reportId, data);
            hidTx += data.length;
            document.getElementById('hidTxCnt').textContent = hidTx;
            appendLog(hidLog, 'TX', `${type.toUpperCase()} ReportID=0x${reportId.toString(16).toUpperCase().padStart(2, '0')} (${data.length}B) | ${bytesToHex(data)}`);
        } catch (e) {
            appendLog(hidLog, 'ERR', 'Send failed: ' + e.message);
        }
    });

    hidReadFeatureBtn.addEventListener('click', async () => {
        if (!hidDevice || !hidDevice.opened) return;
        try {
            const reportId = parseInt(document.getElementById('hidReportId').value.trim() || '0', 16);
            const dv = await hidDevice.receiveFeatureReport(reportId);
            const u8 = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
            hidRx += u8.length;
            document.getElementById('hidRxCnt').textContent = hidRx;
            appendLog(hidLog, 'RX', `FEATURE ReportID=0x${reportId.toString(16).toUpperCase().padStart(2, '0')} (${u8.length}B) | ${bytesToHex(u8)}`);
        } catch (e) {
            appendLog(hidLog, 'ERR', 'Read feature failed: ' + e.message);
        }
    });

    document.getElementById('hidClearBtn').addEventListener('click', () => {
        hidLog.innerHTML = '';
        hidTx = 0; hidRx = 0;
        document.getElementById('hidTxCnt').textContent = '0';
        document.getElementById('hidRxCnt').textContent = '0';
    });

    // ==========================================================
    //  WebUSB
    // ==========================================================
    let usbDevice = null, usbPolling = false, usbTx = 0, usbRx = 0;
    const usbLog = document.getElementById('usbLog');
    const usbStatus = document.getElementById('usbStatus');
    const usbInfo = document.getElementById('usbInfo');
    const usbConnectBtn = document.getElementById('usbConnectBtn');
    const usbDisconnectBtn = document.getElementById('usbDisconnectBtn');
    const usbInterfaceSelect = document.getElementById('usbInterfaceSelect');
    const usbClaimBtn = document.getElementById('usbClaimBtn');
    const usbOutEp = document.getElementById('usbOutEp');
    const usbInEp = document.getElementById('usbInEp');
    const usbSendBtn = document.getElementById('usbSendBtn');
    const usbReadOnceBtn = document.getElementById('usbReadOnceBtn');
    const usbPollBtn = document.getElementById('usbPollBtn');
    const usbCtrlBtn = document.getElementById('usbCtrlBtn');

    function setUsbConnected(on) {
        usbStatus.classList.toggle('connected', on);
        usbStatus.textContent = t(on ? 'usbhid.connected' : 'usbhid.disconnected');
        usbDisconnectBtn.disabled = !on;
        usbInterfaceSelect.disabled = !on;
        usbClaimBtn.disabled = !on;
        usbCtrlBtn.disabled = !on;
        if (!on) {
            usbPolling = false;
            usbPollBtn.textContent = t('usbhid.usb.startPoll');
            usbOutEp.disabled = true; usbOutEp.innerHTML = '';
            usbInEp.disabled = true; usbInEp.innerHTML = '';
            usbSendBtn.disabled = true;
            usbReadOnceBtn.disabled = true;
            usbPollBtn.disabled = true;
        }
    }

    usbConnectBtn.addEventListener('click', async () => {
        if (!('usb' in navigator)) return appendLog(usbLog, 'ERR', 'WebUSB API not supported');
        try {
            const filters = [];
            const vidStr = document.getElementById('usbVid').value.trim();
            const pidStr = document.getElementById('usbPid').value.trim();
            if (vidStr || pidStr) {
                const f = {};
                if (vidStr) f.vendorId = parseInt(vidStr, 16);
                if (pidStr) f.productId = parseInt(pidStr, 16);
                filters.push(f);
            }
            usbDevice = await navigator.usb.requestDevice({ filters });
            await usbDevice.open();
            if (usbDevice.configuration === null && usbDevice.configurations.length > 0) {
                await usbDevice.selectConfiguration(usbDevice.configurations[0].configurationValue);
            }
            setUsbConnected(true);

            const vid = '0x' + usbDevice.vendorId.toString(16).toUpperCase().padStart(4, '0');
            const pid = '0x' + usbDevice.productId.toString(16).toUpperCase().padStart(4, '0');
            let info = `Product: ${usbDevice.productName || '(Unnamed)'}\nManufacturer: ${usbDevice.manufacturerName || '-'}\nSerial: ${usbDevice.serialNumber || '-'}\nVID: ${vid}   PID: ${pid}\n`;

            usbInterfaceSelect.innerHTML = '';
            const ifaces = usbDevice.configuration ? usbDevice.configuration.interfaces : [];
            ifaces.forEach(iface => {
                const alt = iface.alternate || iface.alternates[0];
                const opt = document.createElement('option');
                opt.value = iface.interfaceNumber;
                opt.textContent = `Interface #${iface.interfaceNumber} (Class 0x${alt.interfaceClass.toString(16).toUpperCase()})`;
                usbInterfaceSelect.appendChild(opt);
                info += `\nInterface #${iface.interfaceNumber} (Class=0x${alt.interfaceClass.toString(16).toUpperCase()}):\n`;
                alt.endpoints.forEach(ep => {
                    info += `  EP ${ep.endpointNumber} [${ep.direction.toUpperCase()} / ${ep.type}] MaxPkt=${ep.packetSize}\n`;
                });
            });
            usbInfo.textContent = info;
            appendLog(usbLog, 'INFO', `Opened USB: ${usbDevice.productName || vid + ':' + pid}`);
        } catch (e) {
            appendLog(usbLog, 'ERR', 'Connect failed: ' + e.message);
        }
    });

    usbClaimBtn.addEventListener('click', async () => {
        if (!usbDevice) return;
        try {
            const ifaceNum = parseInt(usbInterfaceSelect.value, 10);
            await usbDevice.claimInterface(ifaceNum);
            const iface = usbDevice.configuration.interfaces.find(i => i.interfaceNumber === ifaceNum);
            const alt = iface.alternate || iface.alternates[0];
            usbOutEp.innerHTML = '';
            usbInEp.innerHTML = '';
            alt.endpoints.forEach(ep => {
                const opt = document.createElement('option');
                opt.value = ep.endpointNumber;
                opt.textContent = `EP ${ep.endpointNumber} (${ep.type}, ${ep.packetSize}B)`;
                if (ep.direction === 'out') usbOutEp.appendChild(opt);
                else usbInEp.appendChild(opt);
            });
            usbOutEp.disabled = usbOutEp.options.length === 0;
            usbInEp.disabled = usbInEp.options.length === 0;
            usbSendBtn.disabled = usbOutEp.disabled;
            usbReadOnceBtn.disabled = usbInEp.disabled;
            usbPollBtn.disabled = usbInEp.disabled;
            appendLog(usbLog, 'INFO', `Claimed Interface #${ifaceNum}`);
        } catch (e) {
            appendLog(usbLog, 'ERR', 'Claim failed: ' + e.message);
        }
    });

    usbSendBtn.addEventListener('click', async () => {
        if (!usbDevice || usbOutEp.disabled) return;
        try {
            const ep = parseInt(usbOutEp.value, 10);
            const fmt = document.querySelector('input[name="usbFmt"]:checked').value;
            const data = parseInputBytes(document.getElementById('usbSendData').value, fmt);
            const res = await usbDevice.transferOut(ep, data);
            usbTx += res.bytesWritten;
            document.getElementById('usbTxCnt').textContent = usbTx;
            appendLog(usbLog, 'TX', `EP${ep} OUT (${res.bytesWritten}B, ${res.status}) | ${bytesToHex(data)}`);
        } catch (e) {
            appendLog(usbLog, 'ERR', 'Send failed: ' + e.message);
        }
    });

    async function readUsbOnce() {
        if (!usbDevice || usbInEp.disabled) return;
        const ep = parseInt(usbInEp.value, 10);
        const len = Math.max(1, parseInt(document.getElementById('usbReadLen').value, 10) || 64);
        const res = await usbDevice.transferIn(ep, len);
        if (res.data && res.data.byteLength > 0) {
            const u8 = new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength);
            usbRx += u8.length;
            document.getElementById('usbRxCnt').textContent = usbRx;
            appendLog(usbLog, 'RX', `EP${ep} IN (${u8.length}B) | HEX: ${bytesToHex(u8)} | ASCII: ${bytesToAscii(u8)}`);
        } else {
            appendLog(usbLog, 'INFO', `EP${ep} IN empty (${res.status})`);
        }
    }

    usbReadOnceBtn.addEventListener('click', async () => {
        try { await readUsbOnce(); } catch (e) { appendLog(usbLog, 'ERR', 'Read failed: ' + e.message); }
    });

    usbPollBtn.addEventListener('click', async () => {
        if (usbPolling) {
            usbPolling = false;
            usbPollBtn.textContent = t('usbhid.usb.startPoll');
            return;
        }
        usbPolling = true;
        usbPollBtn.textContent = t('usbhid.usb.stopPoll');
        while (usbPolling && usbDevice && usbDevice.opened) {
            try {
                await readUsbOnce();
            } catch (e) {
                if (usbPolling) appendLog(usbLog, 'ERR', 'Poll stopped: ' + e.message);
                usbPolling = false;
                usbPollBtn.textContent = t('usbhid.usb.startPoll');
                break;
            }
        }
    });

    usbCtrlBtn.addEventListener('click', async () => {
        if (!usbDevice) return;
        try {
            const dir = document.getElementById('ctrlDir').value;
            const setup = {
                requestType: document.getElementById('ctrlType').value,
                recipient: document.getElementById('ctrlRecip').value,
                request: parseInt(document.getElementById('ctrlReq').value || '0', 16),
                value: parseInt(document.getElementById('ctrlVal').value || '0', 16),
                index: parseInt(document.getElementById('ctrlIdx').value || '0', 16)
            };
            if (dir === 'in') {
                const len = parseInt(document.getElementById('ctrlLen').value || '0', 10);
                const res = await usbDevice.controlTransferIn(setup, len);
                const u8 = res.data ? new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength) : new Uint8Array(0);
                usbRx += u8.length;
                document.getElementById('usbRxCnt').textContent = usbRx;
                appendLog(usbLog, 'RX', `CTRL IN (${u8.length}B, ${res.status}) | ${bytesToHex(u8)}`);
            } else {
                const data = parseInputBytes(document.getElementById('ctrlData').value, 'hex');
                const res = await usbDevice.controlTransferOut(setup, data);
                usbTx += res.bytesWritten;
                document.getElementById('usbTxCnt').textContent = usbTx;
                appendLog(usbLog, 'TX', `CTRL OUT (${res.bytesWritten}B, ${res.status}) | ${bytesToHex(data)}`);
            }
        } catch (e) {
            appendLog(usbLog, 'ERR', 'Control transfer failed: ' + e.message);
        }
    });

    usbDisconnectBtn.addEventListener('click', async () => {
        if (!usbDevice) return;
        usbPolling = false;
        try {
            if (usbDevice.opened) await usbDevice.close();
            appendLog(usbLog, 'INFO', 'USB disconnected');
        } catch (e) {
            appendLog(usbLog, 'ERR', 'Disconnect error: ' + e.message);
        } finally {
            usbDevice = null;
            setUsbConnected(false);
        }
    });

    document.getElementById('usbClearBtn').addEventListener('click', () => {
        usbLog.innerHTML = '';
        usbTx = 0; usbRx = 0;
        document.getElementById('usbTxCnt').textContent = '0';
        document.getElementById('usbRxCnt').textContent = '0';
    });

    document.addEventListener('languagechange', () => {
        checkEnv();
        setHidConnected(!!(hidDevice && hidDevice.opened));
        setUsbConnected(!!(usbDevice && usbDevice.opened));
        if (usbPolling) usbPollBtn.textContent = t('usbhid.usb.stopPoll');
    });

    checkEnv();
})();
