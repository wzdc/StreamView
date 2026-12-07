// ============ head ============ 

const { ipcMain } = require('electron');
const { drive, config, writeconfig } = require('./config');

// ============ drive ============ 

(function () {

  const fs = require('fs/promises');
  const nodePath = require('path');
  const http = require('http');
  const https = require('https');
  const ftp = require("basic-ftp");
  const { createClient } = require("webdav");
  let Client = { type: "none" };

  // 时间转换
  function formatGmtTimeToLocal(gmtStr) {
    const date = new Date(gmtStr);
    if (isNaN(date.getTime())) return null; // 解析失败

    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const mi = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');

    return `${y}-${m}-${d} ${h}:${mi}:${s}`;
  }

  // 验证输入
  function input_validation(info) {
    let data = {};

    if (info.type == "local") {
      if (!info.path) return [false, '请填写路径'];
      data.path = info.path;
      if(!info.name) info.name = nodePath.basename(info.path);
    } else if (info.type == "ftp") {
      let { host, port, path, user, pass, FTPS } = info;
      if (!host) return [false, '请填写主机'];
      if (!path) path = '/';
      FTPS = parseInt(FTPS);
      if (Number.isNaN(FTPS)) FTPS = 0;
      port = parseInt(port);
      if (Number.isNaN(port)) port = (FTPS === 2) ? 990 : 21;
      else if (port < 0 || port > 65535) return [false, '端口输入有误'];
      data = { host, port, path, user, pass, FTPS };
    } else if (info.type == "webdav") {
      const { url, user, pass } = info;
      if (!url) return [false, '请填写URL'];
      try {
        const u = new URL(url);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
          return [false, '请输入以HTTP(S)开头的URL地址'];
        }
      } catch {
        return [false, 'URL输入有误'];
      }
      data = { url, user, pass };
    } else {
      return [false, '不支持的类型'];
    }

    data.name = info.name || `未命名存储`;
    return [true, data]
  }

  // 销毁客户端
  function Destroy() {
    if (Client.type == "ftp") {
      Client.client.close();
      Client = { type: "none" };
    } else if (Client.type == "webdav") {
      Client.httpAgent.destroy();
      Client.httpsAgent.destroy();
      Client = { type: "none" };
    }
  }

  // 获取存储列表
  ipcMain.handle('/drive/get', (_, id) => {
    if(!id) return { success: true, data: drive.list };
    const info = drive.list.get(id);
    if(info) return { success: true, data: info };
    else return { success: false, data: "存储不存在" };
  });

  // 添加
  ipcMain.handle('/drive/add', (_, req) => {
    try {

      const data = input_validation(req);
      if (!data[0]) return { success: false, data: data[1] };

      drive.id += 1; // 自增ID

      const newShare = {
        ...data[1],
        id: drive.id,
        type: req.type,
      };

      drive.list.set(drive.id, newShare);
      const d = { ...drive };
      d.list = Array.from(drive.list.values());
      writeconfig("drive", d);
      return { success: true, data: newShare };
    } catch (e) {
      return { success: false, data: e.message };
    }
  });

  // 修改
  ipcMain.handle('/drive/edit', (_, req) => {
    try {
      const { id, name } = req;

      if (!id) {
        return { success: false, data: '缺少 id 参数' };
      }

      // 查找要修改的项
      const item = drive.list.get(id);

      if (!item) {
        return { success: false, data: '未找到该存储项' };
      }

      let info = req;
      info.id = item.id;
      info.type = item.type;

      const data = input_validation(info);
      if (!data[0]) return { success: false, data: data[1] };
      const newdata = {...item, ...data[1]};
      drive.list.set(id, newdata);

      // 写回文件
      const d = { ...drive };
      d.list = Array.from(drive.list.values());
      writeconfig("drive", d);

      // 修改成功
      return { success: true, data: newdata };

    } catch (e) {
      return { success: false, data: e.message };
    }
  });

  // 删除
  ipcMain.handle('/drive/delete', (_, id) => {
    try {

      if (!id) {
        return { success: false, data: '缺少 id 参数' };
      }

      // 从列表中移除
      if (!drive.list.delete(id)) {
        return { success: false, data: '未找到该存储项' };
      }

      const d = { ...drive };
      d.list = Array.from(drive.list.values());
      writeconfig("drive", d);
      return {success: true, data: null};

    } catch (e) {
      return { success: false, data: e.message };
    }
  });

  // 列出存储列表
  ipcMain.handle('/drive/list', async (_, req) => {

    try {
      let { id, path } = req;

      if (!id) {
        return { success: false, data: '缺少 id 参数' };
      }

      if (!path) {
        path = '/';
      }

      const item = drive.list.get(id);

      if (!item) {
        return { success: false, data: '未找到该存储项' };
      }

      let list = [];
      if (item.type == "local") {
        Destroy(); // 销毁其他类型的客户端
        const targetDir = nodePath.join(item.path, path);
        const entries = await fs.readdir(targetDir, {
          withFileTypes: true
        });
        for (const entry of entries) {
          const fullPath = nodePath.join(targetDir, entry.name);
          let stat;
          try {
            stat = await fs.stat(fullPath);
          } catch {
            continue;
          }
          list.push({
            path: nodePath.posix.join(path, entry.name),
            name: entry.name,
            isdir: entry.isDirectory(),
            lastmod: formatGmtTimeToLocal(stat.mtime),
            size: stat.size
          });
        }
      } else if (item.type == "ftp") {
        const cfg = [false, true, "implicit"];
        const secure = cfg[item.FTPS] || false;
        const info = {
          host: item.host,
          port: item.port,
          user: item.user,
          password: item.pass,
          secure: secure,
        };

        // 创建 FTP 连接
        if (Client.type != "ftp" || Client.client.closed || Client.key.host != item.host || Client.key.port != item.port
          || Client.key.user != item.user || Client.key.password != item.pass || Client.key.secure != secure) {
          Destroy(); // 销毁其他类型的客户端
          try {
            Client.client = new ftp.Client();
            await Client.client.access(info);
            Client.type = "ftp";
            Client.key = info;
          } catch (err) {
            Client.client.close();
            return { success: false, data: err.message }; // 连接失败
          }
        }

        const InitialPath = nodePath.posix.join(item.path, path); // 初始路径 + 当前访问路径 = 实际需要访问的路径
        await Client.client.cd(InitialPath);
        const directoryContents = await Client.client.list();
        list = directoryContents.map(file => {
          return {
            path: nodePath.posix.join(path, file.name),
            name: file.name,
            isdir: (file.type === 2),
            lastmod: formatGmtTimeToLocal(file.modifiedAt),
            size: file.size
          };
        })
      } else if (item.type === "webdav") {
        if (Client.type != "webdav") {
          Destroy(); // 销毁其他类型的客户端

          // HTTP(S)连接配置
          const agentOptions = {
            keepAlive: true, // 开启keep-alive，持久socket
            keepAliveMsecs: 30000, // TCP保活探测间隔
            maxSockets: 10, // 同域名最大并发连接数
            maxFreeSockets: 5, // 空闲保留socket数量
            timeout: 60000
          };

          // 初始化
          Client.type = "webdav";
          Client.key = [item.url, item.user, item.pass];
          Client.httpAgent = new http.Agent(agentOptions);
          Client.httpsAgent = new https.Agent(agentOptions);

          Client.client = createClient(item.url, {
            authType: "auto",
            username: item.user,
            password: item.pass,
            httpAgent: Client.httpAgent,
            httpsAgent: Client.httpsAgent,
          });
        } else if (Client.key[0] != item.url || Client.key[1] != item.user || Client.key[2] != item.pass) {
          Client.client = createClient(item.url, {
            authType: "auto",
            username: item.user,
            password: item.pass,
            httpAgent: Client.httpAgent,
            httpsAgent: Client.httpsAgent,
          });
          Client.key = [item.url, item.user, item.pass];
        }
        if (Client.controller) Client.controller.abort();
        Client.controller = new AbortController();
        const directoryContents = await Client.client.getDirectoryContents(path, { signal: Client.controller.signal });
        list = directoryContents.map(file => {
          return {
            path: file.filename,
            name: file.basename,
            isdir: (file.type == "directory"),
            lastmod: formatGmtTimeToLocal(file.lastmod),
            size: file.size
          };
        })
      } else {
        return { success: false, data: '不支持的类型' };
      }

      return { success: true, data: list };

    } catch (e) {
      return { success: false, data: e.message };
    }
  });

})();

// ============ player ============ 

const { startMpv, sendCmd , option, focusMpv } = require('./mpv');

// 播放文件
ipcMain.handle('/player/play', async (_, req) => {
    try {
        const startres = await startMpv();
        if (startres) return {success: false, data: startres};
        option.track = req.track; // 设置轨道
        await sendCmd(["stop"]); // 停止播放
        focusMpv(); // 窗口位于前台显示
        await sendCmd(["loadlist", `memory://${req.data}`, "append"]); // 加载播放列表
        await sendCmd(['playlist-play-index', req.select]); // 从指定文件开始播放
        return {success: true, data: null};
    } catch (err) {
        return {success: false, data: err.message};
    }
});

// 添加文件到V/A/S轨道
ipcMain.handle('/player/input-file', async (_, req) => {
    try {
        if (!option.MpvRunning || await sendCmd(["get_property", "idle-active"])) {
          return {success: false, data: '未在播放'};
        } 
        const { type, file } = req;
        if (type == "video" || type == "image") {
            await sendCmd(['video-add', file, 'select']);
        } else if (type == "audio") {
            await sendCmd(['audio-add', file, 'select']);
        } else if (type == "subtitle") {
            await sendCmd(['sub-add', file, 'select']);
        } else {
            return {success: false, data: '不支持的类型'};
        }
        return {success: true, data: null};
    } catch (err) {
        return {success: false, data: err.message};
    }
})

// 添加文件到播放队列
ipcMain.handle('/player/add-file', async (_, req) => {
    try {
        const startres = await startMpv();
        if(startres) return {success: false, data: startres};
        option.track[req.file] = req.track;
        await sendCmd(["loadlist", `memory://#EXTM3U\n#EXTINF:-1,${req.name}\n${req.file}`, "append"]);
        return {success: true, data: null};
    } catch (err) {
        return {success: false, data: err.message};
    }
})

// ============ config ============ 

// 获取设置
ipcMain.handle('/config/get', () => {
    return {success: true, data: config};
});

// 保存设置
ipcMain.handle('/config/save', (_, req) => {
  try{
    Object.assign(config, req);
    writeconfig("config", config);
    return {success: true, error: null, data: config};
  } catch (err) {
    return {success: false, error:  err.message, data: config};
  }
});
