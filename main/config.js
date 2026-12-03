const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const userData = getDataDir();
const dataPath = path.join(userData, "data");
app.setPath("userData", userData);
console.log("数据目录",dataPath);

const defaultConfig = {
    "MPVPath":"mpv",
    "videoExts": ["mkv", "mp4", "m4v", "avi", "mov", "m3u8", "wmv", "flv", "webm", "ts", "m2ts", "mts", "mpg",
                 "mpeg", "vob", "rmvb", "rm", "3gp", "ogv", "asf", "divx", "f4v", "m2v", "mxf", "iso"],
    "imageExts": ["jpg", "jpeg", "png", "gif", "bmp", "webp", "avif"],
    "audioExts": ["mp3", "flac", "aac", "m4a", "wav", "ogg", "oga", "opus", "wma", "ape", "dts", "ac3", "mka", "alac"],
    "subtitleExts": ["srt", "ass", "ssa", "sub", "idx", "sup", "vtt", "smi", "sami", "mks", "pgs", "rt", "lrc",
                   "sbv", "scc", "srv3", "utf", "utf8", "ytt", "txt"],
    "ShowAllFiles": false,
    "autosub": true,
    "autoaudio":false,
    "sort":{"field":"name","order":"asc"}
};
const config = readconfig("config", defaultConfig);

const defaultdrive = {
  list: [],
  id: 0
};
const drive = readconfig("drive", defaultdrive);
drive.list = new Map(drive.list.map(item => [item.id, item]));

// 读取
function readconfig(name, original) {
    let result;
    const configPath = path.join(dataPath, name + '.json');
    try {
      if (!fs.existsSync(configPath)) {
        writeconfig(name, original);
        result = original;
      } else {
        const userConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        result = { ...original, ...userConfig };
      }
    } catch (err) {
      console.error('读取/解析配置失败，使用默认配置', err.message);
      result = original;
    }
    return result;
}

// 写入
function writeconfig(name, newConfig) {
  const configPath = path.join(dataPath, name + '.json');
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = configPath + '.tmp';
  const fd = fs.openSync(tmpPath, 'w');
  fs.writeFileSync(fd, JSON.stringify(newConfig), 'utf8');
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  fs.renameSync(tmpPath, configPath);
}

// 获取数据目录
function getDataDir() {

  // 开发版
  if (!app.isPackaged) {
    return path.join(app.getAppPath(), "files");
  }
  
  // 便携版
  const pkg = require("../package.json");
  if (pkg.isPortable) {
    return path.join(path.dirname(app.getPath("exe")), "files");
  }
  
  // 单应用版
  if (process.platform === "win32") {
    if (process.env.PORTABLE_EXECUTABLE_DIR) {
      return path.join(process.env.PORTABLE_EXECUTABLE_DIR, "files");
    }
  } else if (process.platform === "linux") {
    if (process.env.APPIMAGE) {
      return path.join(path.dirname(process.argv[0]), "files");
    }
  }

  // 安装版
  return app.getPath("userData");
}

module.exports = { config, drive, writeconfig};