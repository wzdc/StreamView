const net = require('net');
const { spawn } = require('child_process');
const { config } = require('./config');

// 初始化变量
let option = { track: {} };
let PIPE_PATH, mpvProc, client;
let focusMpv = async () => false;
const responseHandlers = new Map(); // 全局的请求回调映射表：key 是 request_id，value 是 { resolve, reject }

if (process.platform === 'win32') {
    PIPE_PATH = '\\\\.\\pipe\\mpv-ipc';  // Windows 命名管道

    try {
        const koffi = require("koffi");
        const user32 = koffi.load("user32.dll");
        const HWND = koffi.pointer('HWND', koffi.opaque());
        const DWORD = koffi.alias('DWORD', 'uint32_t');

        // 定义 API 原型
        const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(int64_t hwnd, int64_t lParam)');
        const EnumWindows = user32.func("__stdcall", "EnumWindows", "bool", [koffi.pointer(EnumWindowsProc), "int64_t"]);
        const GetWindowThreadProcessId = user32.func('DWORD __stdcall GetWindowThreadProcessId(HWND hWnd, _Out_ DWORD *lpdwProcessId)');
        const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(HWND hWnd)');
        const SetWindowPos = user32.func('bool __stdcall SetWindowPos(HWND hWnd, HWND hWndInsertAfter, int X, int Y, int cx, int cy, uint32 uFlags)');
        const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(HWND hWnd)');
        const ShowWindow = user32.func('bool __stdcall ShowWindow(HWND hWnd, int nCmdShow)');

        /**
         * 根据PID查找可见窗口句柄
         * @param {number} targetPid
         * @returns {Promise<bigint|null>}
         */
        function findHwndByPid(targetPid) {
            return new Promise((resolve) => {
                let foundHwnd = null;
                const cb = koffi.register((hwndNum, lParam) => {
                    const h = koffi.as(hwndNum, HWND);
                    const pidBuf = [0];
                    GetWindowThreadProcessId(h, pidBuf);
                    const pid = pidBuf[0];

                    if (pid === targetPid && IsWindowVisible(h)) {
                        foundHwnd = h;
                        return false; // 找到后停止枚举
                    }
                    return true;
                }, koffi.pointer(EnumWindowsProc));

                EnumWindows(cb, 0n);
                koffi.unregister(cb);
                resolve(foundHwnd);
            });
        }

        focusMpv = async function () {
            if (!mpvProc) return false;
            const hwnd = await findHwndByPid(mpvProc.pid);
            if (!hwnd) return false;
            ShowWindow(hwnd, 9);
            SetWindowPos(hwnd, 0n, 0, 0, 0, 0, 0x0002 | 0x0001)
            SetForegroundWindow(hwnd)
            return true;
        }
    } catch (e) {
        console.error(e);
    }
} else {
    PIPE_PATH = '/tmp/mpv-socket'; //unix socket
}

// 获取状态
function isMpvRunning() {
    return !!(client && !client.destroyed);
}

// 发送 IPC 命令并返回 Promise 以接收响应
function sendCmd(cmd, timeoutMs = 300000) {
    if (!client || client.destroyed) {
        return Promise.reject(new Error('mpv is not connected'));
    }

    return new Promise((resolve, reject) => {
        const requestId = Date.now() + Math.random(); // 确保唯一性

        // 超时设定
        const timer = setTimeout(() => {
            if (responseHandlers.has(requestId)) {
                responseHandlers.delete(requestId);
                reject(new Error(`timeout`));
            }
        }, timeoutMs);
        timer.unref(); // 不让计时器阻止 Node 进程退出

        // 将 resolve/reject/timer 存入 Map
        responseHandlers.set(requestId, { resolve, reject, timer });

        // 发送请求
        const payload = JSON.stringify({ command: cmd, request_id: requestId }) + '\n';
        client.write(payload, (err) => {
            if (err) {
                const handler = responseHandlers.get(requestId);
                if (handler) {
                    clearTimeout(handler.timer);
                    responseHandlers.delete(requestId);
                    reject(err);
                }
            }
        });
    });
}

// 延时
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 启动mpv
function startMpv() {
    if (mpvProc) return Promise.resolve(null);

    return new Promise((resolve) => {
        mpvProc = spawn(config.MPVPath, [
            '--idle=yes',
            `--input-ipc-server=${PIPE_PATH}`,
            '--force-window=yes',
        ], {
            stdio: 'ignore',
        });

        mpvProc.on('error', (err) => {
            mpvProc = null;
            resolve(err.message);
        });

        mpvProc.on('exit', () => {
            mpvProc = null;
            client = null;
        });

        mpvProc.on('spawn', async () => {
            resolve(waitForMpvReady());
        });
    });
}

async function waitForMpvReady() {
    let error = null
    for (let i = 0; i < 5; i++) {
        try {
            await tryConnectMpvIpc();
            return null;
        } catch (err) {
            error = err.message;
        }
        await sleep(300);
    }
    if (mpvProc) mpvProc.kill();
    return error;
}

// 单次连接 Promise
function tryConnectMpvIpc() {
    return new Promise((resolve, reject) => {
        const sock = net.connect(PIPE_PATH);
        sock.on('connect', () => {
            client = sock;
            init();
            sock.on('close', () => {
                if (client === sock) {
                    client = null;
                }

                for (const [requestId, handler] of responseHandlers) {
                    clearTimeout(handler.timer);
                    responseHandlers.delete(requestId);
                    handler.reject(new Error("canceled"));
                }
            });
            resolve(null);
        });
        sock.on('error', (err) => {
            sock.destroy();
            reject(new Error(err.message));
        });
    });
}

// 初始化（mpv就绪后执行）
async function init() {
    let buffer = '';
    client.removeAllListeners('data');
    client.write(JSON.stringify({ command: ["observe_property", 1, "path"] }) + '\n');

    client.on('data', (data) => {
        buffer += data.toString();
        let lines = buffer.split('\n');
        buffer = lines.pop(); // 保留最后一个不完整的行

        for (let line of lines) {
            if (!line.trim()) continue;
            try {
                const msg = JSON.parse(line);

                // 处理命令的响应结果 (包含 request_id)
                if (msg.request_id !== undefined && responseHandlers.has(msg.request_id)) {
                    const { resolve, reject, timer } = responseHandlers.get(msg.request_id);
                    clearTimeout(timer);
                    responseHandlers.delete(msg.request_id);

                    if (msg.error && msg.error !== 'success') {
                        reject(msg.error);
                    } else {
                        resolve(msg.data); // 返回 mpv 响应的数据
                    }
                    continue;
                }

                // 监听主动推送的事件 (如属性变化)
                if (msg.event === 'property-change' && msg.name === 'path') {
                    URIChangeevent(msg.data); // 传入当前资源地址
                }
            } catch (e) {
                // 忽略解析错误或非 JSON 行
            }
        }
    });

    client.on('error', (err) => {
        console.error(err);
    });
}

// 当URI发生变化时执行此事件
function URIChangeevent(uri) {
    if (option.track[uri]) {
        // 加载音频
        if (config.autoaudio) {
            for (const audio of option.track[uri].audio) {
                client.write(JSON.stringify({ command: ['audio-add', audio.url, 'auto'] }) + '\n');
            }
        }

        // 加载字幕
        if (config.autosub) {
            for (const subtitle of option.track[uri].subtitle) {
                client.write(JSON.stringify({ command: ['sub-add', subtitle.url, 'auto'] }) + '\n');
            }
        }
    }
}

module.exports = { startMpv, sendCmd, option, isMpvRunning, focusMpv };