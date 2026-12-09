(function () {
  'use strict';

  /* ============ 状态 ============ */
  const state = {
    active: null,
    path: '/',
    config: {},
    extToType: {},
    playlist: {},
  };

  let ctxShareId = null;
  let editShareId = null;

  const $ = (id) => document.getElementById(id);

  /* ============ 工具 ============ */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  // 反索引
  function reverseIndex(arr) {
    const result = {};
    for (const category in arr) {
      const extensions = arr[category];
      for (let i = 0; i < extensions.length; i++) {
        const ext = extensions[i];
        result[ext] = category;
      }
    }
    return result;
  }

  /* ============ 文件列表右键菜单 ============ */
  function initContextMenu() {
    let activeEl = null; // 记录当前右键点击的文件/文件夹信息
    let menu = document.getElementById('customContextMenu');
    menu = document.createElement('div');
    menu.id = 'customContextMenu';
    menu.className = 'custom-context-menu';
    document.body.appendChild(menu);

    const fileListEl = $('fileList');
    fileListEl.addEventListener('contextmenu', (e) => {
      const row = e.target.closest('.file-row');
      if (!row || row.classList.contains('hidden')) return;

      // 阻止浏览器默认右键菜单
      e.preventDefault();

      // 清除同级其他行的选中状态
      if (activeEl) activeEl.classList.remove('selected');
      // 给当前行添加选中状态
      row.classList.add('selected');

      // 提取当前行的数据
      activeEl = row;
      const type = row.dataset.type;

      // 动态生成菜单项
      let menuHtml = '';
      if (["video", "audio", "image"].includes(type)) {
        menuHtml += `<div class="context-menu-item" data-action="input-file"><svg t="1794136797745" class="icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1705" width="16" height="16"><path d="M746.666667 469.333333H554.666667V213.333333l42.666666 42.666667 51.2 51.2L746.666667 213.333333l59.733333 59.733334-98.133333 98.133333 21.333333 21.333333 38.4 34.133334 42.666667 42.666666h-64zM512 213.333333v85.333334H298.666667v426.666666h426.666666v-213.333333h85.333334v298.666667H213.333333V213.333333h298.666667z" fill="#444444" p-id="1706"></path></svg> 加载文件…</div>`;
        menuHtml += `<div class="context-menu-item" data-action="add-file"><svg height="24" viewBox="0 0 24 24" width="24" class="icon" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><path d="M3 16v-2h7v2zm0-4v-2h11v2zm0-4V6h11v2zm13 12v-4h-4v-2h4v-4h2v4h4v2h-4v4z" fill="#444444"></path></svg> 添加到播放队列</div>`;
      } else if (type == "subtitle") {
        menuHtml += `<div class="context-menu-item" data-action="input-file"><svg t="1794136797745" class="icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1705" width="16" height="16"><path d="M746.666667 469.333333H554.666667V213.333333l42.666666 42.666667 51.2 51.2L746.666667 213.333333l59.733333 59.733334-98.133333 98.133333 21.333333 21.333333 38.4 34.133334 42.666667 42.666666h-64zM512 213.333333v85.333334H298.666667v426.666666h426.666666v-213.333333h85.333334v298.666667H213.333333V213.333333h298.666667z" fill="#444444" p-id="1706"></path></svg> 加载文件…</div>`;
      }
      menuHtml += `<div class="context-menu-item" data-action="copy-name"><svg t="1794838917303" class="icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="2339" width="16" height="16"><path d="M761.088 715.3152a38.7072 38.7072 0 0 1 0-77.4144 37.4272 37.4272 0 0 0 37.4272-37.4272V265.0112a37.4272 37.4272 0 0 0-37.4272-37.4272H425.6256a37.4272 37.4272 0 0 0-37.4272 37.4272 38.7072 38.7072 0 1 1-77.4144 0 115.0976 115.0976 0 0 1 114.8416-114.8416h335.4624a115.0976 115.0976 0 0 1 114.8416 114.8416v335.4624a115.0976 115.0976 0 0 1-114.8416 114.8416z" p-id="2340"></path><path d="M589.4656 883.0976H268.1856a121.1392 121.1392 0 0 1-121.2928-121.2928v-322.56a121.1392 121.1392 0 0 1 121.2928-121.344h321.28a121.1392 121.1392 0 0 1 121.2928 121.2928v322.56c1.28 67.1232-54.1696 121.344-121.2928 121.344zM268.1856 395.3152a43.52 43.52 0 0 0-43.8784 43.8784v322.56a43.52 43.52 0 0 0 43.8784 43.8784h321.28a43.52 43.52 0 0 0 43.8784-43.8784v-322.56a43.52 43.52 0 0 0-43.8784-43.8784z" p-id="2341"></path></svg> 复制文件名</div>`;
      menu.innerHTML = menuHtml;

      // 计算菜单显示位置
      const { clientX: mouseX, clientY: mouseY } = e;
      menu.style.display = 'block';

      const menuWidth = menu.offsetWidth;
      const menuHeight = menu.offsetHeight;
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;

      let left = mouseX;
      let top = mouseY;

      if (mouseX + menuWidth > windowWidth) {
        left = windowWidth - menuWidth - 10;
      }
      if (mouseY + menuHeight > windowHeight) {
        top = windowHeight - menuHeight - 10;
      }

      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
    });

    // 点击菜单项的处理逻辑
    menu.addEventListener('click', (e) => {
      const item = e.target.closest('.context-menu-item');
      if (!item || !activeEl) return;

      const action = item.dataset.action;
      hideContextMenu();

      if (action === 'copy-name') {
        navigator.clipboard.writeText(activeEl.dataset.name).then(() => {
          toast('已复制文件名到剪贴板');
        }).catch(() => {
          toast('复制失败');
        });
      } else if (action == "input-file") {
        let url;
        const shareinfo = state.active;
        const [idx] = JSON.parse(activeEl.dataset.idx);
        const data = state.lastEntries[idx];
        if (shareinfo.type == "local") {
          url = shareinfo.uri + data.path;
        } else {
          url = shareinfo.uri + encodeURIComponent(data.path).replace(/%2F/g, '/');
        }
        window.api.player.inputfile({
          type: activeEl.dataset.type,
          name: data.name,
          file: url
        }).then(res => {
          if (!res.success) {
            showDialog({ content: res.data });
          }
        })
          .catch(e => {
            showDialog({ content: e.message });
          });
      } else if (action == "add-file") {
        const shareinfo = state.active;
        const [idx] = JSON.parse(activeEl.dataset.idx);
        const data = state.lastEntries[idx];
        let url;
        let track = {};
        if (shareinfo.type == "local") {
          url = shareinfo.uri + data.path; // 本地视频直接拼接路径
        } else {
          const uri = shareinfo.uri; // 获取uri
          const name = activeEl.dataset.name; // 获取文件名
          const type = activeEl.dataset.type; // 获取文件类型
          url = uri + encodeURIComponent(data.path).replace(/%2F/g, '/'); // 网络视频拼接url
          if (state.playlist[type]?.track[url]) { // 如果已经生成过播放列表
            track = state.playlist[type].track[url]; // 获取播放列表里的轨道
          } else { // 如果没有生成播放列表
            const files = {
              video: [{ name, basename: data.basename, path: data.path }], // 主要媒体列表
              audio: state.playlist.media.audio, // 匹配音频列表 格式同上
              subtitle: state.playlist.media.subtitle // 匹配字幕列表 格式同上
            };
            if (type == "audio") files.audio = []; // 如果是音频文件就不生成音频轨
            track = CreatePlaylist(files, uri).track[url]; // 生成单个媒体的轨道信息
          }
        }
        window.api.player.addfile({
          type: activeEl.dataset.type,
          name: activeEl.dataset.name,
          track: track,
          file: url
        }).then(res => {
          if (!res.success) {
            showDialog({ content: res.data });
          }
        })
          .catch(e => {
            showDialog({ content: e.message });
          });
      }
    });

    // 隐藏右键菜单并清除所有文件的选中状态
    function hideContextMenu() {
      if (menu) menu.style.display = 'none';
      if (activeEl) activeEl.classList.remove('selected');
    }

    document.addEventListener('click', hideContextMenu);
    document.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.file-row')) hideContextMenu();
    });
    document.addEventListener('scroll', hideContextMenu, true);
    window.addEventListener('blur', hideContextMenu);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideContextMenu();
    });
  }

  /* ============ 文件列表渲染 ============ */
  const TYPE_LABEL = {
    directory: '文件夹',
    audio: '音频',
    video: '视频',
    image: '图片',
    subtitle: '字幕',
    file: '文件'
  };



  function typeIcon(type) {
    const t = type.toLowerCase();
    const iconSVG = {
      directory: '<svg t="1794581034572" class="file-icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1518" id="mx_n_1794581034577" width="32" height="32"><path d="M810.8 256.2H503.4L466 162.8c-6-15-20.5-24.8-36.6-24.8H219.7c-65.3 0-118.2 52.9-118.2 118.2V532c0 5.2 2.1 10.2 5.8 13.9 3.7 3.7 8.7 5.8 13.9 5.8h788.1c5.2 0 10.2-2.1 13.9-5.8s5.8-8.7 5.8-13.9V374.4c0-65.3-52.9-118.2-118.2-118.2z m22.2 164c0 30.2-24.7 54.8-54.8 54.8H247.8c-30.2 0-54.8-24.7-54.8-54.8v-32.3c0-30.2 24.7-54.8 54.8-54.8h530.3c30.2 0 54.8 24.7 54.8 54.8v32.3h0.1z" fill="#FEC833" p-id="1519"></path><path d="M180.3 410.4h669.9c20.9 0 40.9 8.3 55.7 23.1 14.8 14.8 23.1 34.8 23.1 55.7V765c0 65.3-52.9 118.2-118.2 118.2H219.7c-65.3 0-118.2-52.9-118.2-118.2V489.2c0-43.5 35.3-78.8 78.8-78.8z" fill="#FAB007" p-id="1520"></path></svg>',
      audio: '<svg t="1794581116153" class="file-icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="2053" width="200" height="200"><path d="M555.5 683.1c0 0.1 0 0.3-0.1 0.4 0-0.1 0-0.2 0.1-0.4z" fill="#41CC8B" p-id="2054"></path><path d="M837.9 341.1L614.4 117.7c-9.5-9.5-22.3-14.7-35.7-14.7H304.4c-73.5 0-133.2 59.6-133.2 133.2v551.4c0 35.3 14 69.2 39 94.2s58.8 39 94.2 39h415.2c35.3 0 69.2-14 94.2-39s39-58.8 39-94.2V376.9c-0.2-13.4-5.5-26.2-14.9-35.8z m-249 150.7c-29.3 19.9-69.3-1.4-69.3-1.4s37.6 176.3 35.8 192.7c0.1-0.6 0.3-1.4 0.3 0.3 0 42.3-35.8 78.4-79 78.4-43.1 0-78-36-78-78.3s35.2-78.3 78.3-78.3c15.3 0 32.8 6.1 41.3 15.4l-38.7-143.2s-16-65.9 39.8-56.3c39.4 6.8 28.8 34.2 98.8 11.5 2.5-0.7 4.4 36.2-29.3 59.2z" fill="#41CC8B" p-id="2055"></path><path d="M837.6 340.1L614.2 116.7c-7.1-7-16.1-11.7-25.9-13.5-1.4-0.2-2.9 0.2-4 1.1-1.1 1-1.7 2.3-1.7 3.8v108c0 41.3 16.5 81 45.7 110.2 29.3 29.2 69 45.5 110.3 45.4h108c1.5 0 2.9-0.6 3.8-1.7 1-1.1 1.4-2.6 1.3-4-2-9.8-6.9-18.8-14.1-25.9z" fill="#05B25F" p-id="2056"></path><path d="M743.7 346.9h99.5c-1.6-2.4-3.5-4.7-5.5-6.7L614.2 116.7c-2.1-2.1-4.3-3.9-6.7-5.5v99.5c0 75.2 60.9 136.2 136.2 136.2z" fill="#B0F9D7" p-id="2057"></path></svg>',
      video: '<svg t="1794581138109" class="file-icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="2227" width="200" height="200"><path d="M837.9 341.1L614.4 117.7c-9.5-9.5-22.3-14.7-35.7-14.7H304.4c-73.5 0-133.2 59.6-133.2 133.2v551.4c0 35.3 14 69.2 39 94.2s58.8 39 94.2 39h415.2c35.3 0 69.2-14 94.2-39s39-58.8 39-94.2V376.9c-0.2-13.4-5.5-26.2-14.9-35.8zM512.3 767.9c-97.5 0-176.6-79.1-176.6-176.6s79.1-176.6 176.6-176.6 176.6 79.1 176.6 176.6-79.1 176.6-176.6 176.6z" fill="#3F70FF" p-id="2228"></path><path d="M583.9 584c-8.2-5-105-64.1-109.9-67.1-2.5-1.6-5.8-1.6-8.3-0.1-2.6 1.5-4 4.4-3.8 7.4v134.5c-0.2 2.9 1.2 5.7 3.7 7.3 2.5 1.5 5.7 1.6 8.2 0 7-4.3 104.2-63.6 110.1-67.4 2.5-1.6 4-4.3 4-7.3s-1.5-5.8-4-7.3z" fill="#3F70FF" p-id="2229"></path><path d="M837.6 340.1L614.2 116.7c-7.1-7-16.1-11.7-25.9-13.5-1.4-0.2-2.9 0.2-4 1.1-1.1 1-1.7 2.3-1.7 3.8v108c0 41.3 16.5 81 45.7 110.2 29.3 29.2 69 45.5 110.3 45.4h108c1.5 0 2.9-0.6 3.8-1.7 1-1.1 1.4-2.6 1.3-4-2-9.8-6.9-18.8-14.1-25.9z" fill="#2A58D8" p-id="2230"></path><path d="M743.7 346.9h99.5c-1.6-2.4-3.5-4.7-5.5-6.7L614.2 116.7c-2.1-2.1-4.3-3.9-6.7-5.5v99.5c0 75.2 60.9 136.2 136.2 136.2z" fill="#C6E1FF" p-id="2231"></path></svg>',
      image: '<svg t="1794581072865" class="file-icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1710" width="200" height="200"><path d="M646.9 462.1h-261c-7.5 0-13.5 6-13.5 13.5v166.5c13.5-18 34.5-42 49.5-45 37.5-4.5 70.5 22.5 94.5 24 31.5 0 57-66 85.5-66 19.5 0 45 16.5 58.5 27V475.6c0-7.5-6-13.5-13.5-13.5z m-168 96.1c-9 7.5-19.5 12-30 12-12 0-22.5-4.5-30-12s-12-19.5-12-30 4.5-22.5 12-30 18-12 30-12c10.5 0 21 4.5 30 12 7.5 7.5 12 19.5 12 30s-4.5 22.5-12 30z" fill="#715AFF" p-id="1711"></path><path d="M837.9 341.1L614.4 117.7c-9.5-9.5-22.3-14.7-35.7-14.7H304.4c-73.5 0-133.2 59.6-133.2 133.2v551.4c0 35.3 14 69.2 39 94.2s58.8 39 94.2 39h415.2c35.3 0 69.2-14 94.2-39s39-58.8 39-94.2V376.9c-0.2-13.4-5.5-26.2-14.9-35.8zM681.5 715.7c0 15-12 27-27 27H378.4c-15 0-27-12-27-27V469.6c0-15 12-27 27-27h276.1c15 0 27 12 27 27v246.1z" fill="#715AFF" p-id="1712"></path><path d="M837.6 340.1L614.2 116.7c-7.1-7-16.1-11.7-25.9-13.5-1.4-0.2-2.9 0.2-4 1.1-1.1 1-1.7 2.3-1.7 3.8v108c0 41.3 16.5 81 45.7 110.2 29.3 29.2 69 45.5 110.3 45.4h108c1.5 0 2.9-0.6 3.8-1.7 1-1.1 1.4-2.6 1.3-4-2-9.8-6.9-18.8-14.1-25.9z" fill="#6048EF" p-id="1713"></path><path d="M743.7 346.9h99.5c-1.6-2.4-3.5-4.7-5.5-6.7L614.2 116.7c-2.1-2.1-4.3-3.9-6.7-5.5v99.5c0 75.2 60.9 136.2 136.2 136.2z" fill="#C4BFF7" p-id="1714"></path></svg>',
      file: '<svg t="1794581093697" class="file-icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1882" width="200" height="200"><path d="M837.9 341.1L614.4 117.7c-9.5-9.5-22.3-14.7-35.7-14.7H304.4c-73.5 0-133.2 59.6-133.2 133.2v551.4c0 35.3 14 69.2 39 94.2s58.8 39 94.2 39h415.2c35.3 0 69.2-14 94.2-39s39-58.8 39-94.2V376.9c-0.2-13.4-5.5-26.2-14.9-35.8zM468.6 715.7H363.5c-19.4 0-35.1-15.7-35.1-35 0-19.4 15.7-35 35.1-35h105.1c18.8 0.7 33.7 16.2 33.7 35s-14.9 34.3-33.7 35z m206.6-192.2c-6.6 11-18.6 17.6-31.5 17.1H363.5c-19.4 0-35.1-15.7-35.1-35s15.7-35 35.1-35h280.2c12.8-0.5 24.9 6.1 31.5 17.1 6.6 11 6.6 24.7 0 35.8z" fill="#9B42F8" p-id="1883"></path><path d="M837.6 340.1L614.2 116.7c-7.1-7-16.1-11.7-25.9-13.5-1.4-0.2-2.9 0.2-4 1.1-1.1 1-1.7 2.3-1.7 3.8v108c0 41.3 16.5 81 45.7 110.2 29.3 29.2 69 45.5 110.3 45.4h108c1.5 0 2.9-0.6 3.8-1.7 1-1.1 1.4-2.6 1.3-4-2-9.8-6.9-18.8-14.1-25.9z" fill="#862CE7" p-id="1884"></path><path d="M743.7 346.9h99.5c-1.6-2.4-3.5-4.7-5.5-6.7L614.2 116.7c-2.1-2.1-4.3-3.9-6.7-5.5v99.5c0 75.2 60.9 136.2 136.2 136.2z" fill="#D2B0F7" p-id="1885"></path></svg>'
    }
    return iconSVG[t] || iconSVG.file;
  }

  function formatSize(bytes) {
    if (bytes == null || isNaN(bytes)) return '—';
    if (bytes < 1024) return bytes + ' B';
    const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
    let n = bytes, i = -1;
    do { n /= 1024; i++; } while (n >= 1024 && i < units.length - 1);
    return (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ' + units[i];
  }

  function getExt(name) {
    const parts = name.split(".");
    if (parts.length >= 2) return parts.pop().toLowerCase();
    else return null;
  }

  // 生成播放列表（网络共享）
  function CreatePlaylist(files, uri) {
    const result = {};
    let m3ulist = "#EXTM3U";

    for (const data of files.video) {
      const videourl = uri + encodeURIComponent(data.path).replace(/%2F/g, '/');
      m3ulist += `\n#EXTINF:-1,${data.name}\n${videourl}`;

      const audioList = [];
      for (const audioTrack of files.audio) {
        if (audioTrack.name.startsWith(data.basename)) {
          const edl = (audioTrack.ext != "mka") ? getedl(audioTrack.basename) : "";
          audioList.push(edl + uri + encodeURIComponent(audioTrack.path).replace(/%2F/g, '/'));
        }
      }

      const subList = [];
      for (const subTrack of files.subtitle) {
        if (subTrack.name.startsWith(data.basename)) {
          const edl = (subTrack.ext != "mks") ? getedl(subTrack.basename) : "";
          subList.push(edl + uri + encodeURIComponent(subTrack.path).replace(/%2F/g, '/'));
        }
      }

      result[videourl] = {
        audio: audioList,
        subtitle: subList
      };
    }

    function getedl(name) {
      if (!name || name.length < 2) {
        return "";
      }
    
      const HEARING_IMPAIRED_SUFFIXES = new Set(["sdh", "hi", "cc"]);
      const DIRECT_FLAG_TAGS = new Set(["forced", "default"]);
    
      function isAsciiAlpha(ch) {
        return (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z");
      }
    
      function normalizeFlagTag(rawTag) {
        const tag = rawTag.toLowerCase();
        if (HEARING_IMPAIRED_SUFFIXES.has(tag)) {
          return "hearing_impaired";
        }
        if (DIRECT_FLAG_TAGS.has(tag)) {
          return tag;
        }
        return null;
      }
      
      function end(lang, flags) {
        let edl = "";
        
        if(flags.length !== 0) {
          edl += ",flags=" + flags.join("+");
        }
        
        if(lang) {
          edl += ",lang=" + lang;
        }
        
        return edl ? `edl://!no_clip;!track_meta${edl};` : "";
      }
    
      const flags = [];
      let langLength = 0;
      let i = name.length - 1;
      let suffixesLength = 0;
    
      let delimiter = ".";
      if (name[i] === ")") {
        delimiter = "(";
        i--;
      }
      if (i >= 0 && name[i] === "]") {
        delimiter = "[";
        i--;
      }
    
      while (true) {
        while (i >= 0 && isAsciiAlpha(name[i])) {
          langLength++;
          i--;
        }
        
        if (i >= 0 && langLength >= 2 && name[i] === delimiter) {
          const rawTag = name.slice(i + 1, i + 1 + langLength);
          const normalizedFlag = normalizeFlagTag(rawTag);
          
          if (normalizedFlag !== null) {
            if (!flags.includes(normalizedFlag)) {
              flags.push(normalizedFlag);
            }
            langLength = 0;
            i -= delimiter !== "." ? 2 : 1;
            continue;
          }
        }
    
        if (
          langLength < suffixesLength + 1 ||
          langLength > suffixesLength + 8
        ) {
          return end("", flags);
        }
    
        if (i >= 0 && name[i] === "-") {
          langLength++;
          i--;
          suffixesLength = langLength;
        } else {
          break;
        }
      }
    
      if (
        langLength < suffixesLength + 2 ||
        langLength > suffixesLength + 3 ||
        i <= 0 ||
        name[i] !== delimiter
      ) {
        return end("", flags);
      }
    
      const lang = name.slice(i + 1, i + 1 + langLength);
      return end(lang, flags);
    }
    

    return { track: result, data: m3ulist };
  }

  // 生成播放列表（本地目录）
  function LocalPlaylist(files, uri) {
    let m3ulist = "#EXTM3U";
    for (const data of files) {
      m3ulist += `\n${uri + data.path}`;
    }
    return { track: {}, data: m3ulist };
  }

  function SortFiles(entries) {
    if (!entries || !entries.length) {
      return [];
    }

    // 排序逻辑：文件夹优先 -> 仅当按名称排序时启用（数字->英文->其他）分类 -> 字段排序
    return entries.slice().sort((a, b) => {
      const da = a.isdir;
      const db = b.isdir;

      // 文件夹永远排在最前面
      if (da !== db) return da ? -1 : 1;

      const field = state.config.sort.field;
      const order = state.config.sort.order === 'asc' ? 1 : -1;

      // 排序
      // 主权重：1=符号 -> 2=数字 -> 3=字母
      // 次权重（仅字母）：1=英文 -> 2=中文 -> 3=其他文字
      let res = 0;

      if (field === 'name') {
        const getCharWeight = (ch) => {
          if (!ch) return [3, 3];
          const code = ch.codePointAt(0);

          const isDigit = code >= 0x30 && code <= 0x39;
          const isLatin =
            (code >= 0x41 && code <= 0x5A) ||
            (code >= 0x61 && code <= 0x7A) ||
            (code >= 0xC0 && code <= 0x24F);
          const isCJK =
            (code >= 0x4E00 && code <= 0x9FFF) ||
            (code >= 0x3400 && code <= 0x4DBF) ||
            (code >= 0xF900 && code <= 0xFAFF) ||
            (code >= 0x20000 && code <= 0x2A6DF);

          if (isDigit) return [2, 0];
          if (isLatin) return [3, 1];
          if (isCJK) return [3, 2];
          if (/^\p{L}/u.test(ch)) return [3, 3];
          return [1, 0]; // 符号
        };

        // 获取整个字符串的首字符权重（用于大类先行比较）
        const getFirstWeight = (name) => {
          if (!name) return [3, 3];
          const ch = Array.from(name)[0];
          return getCharWeight(ch);
        };

        const strA = String(a.name || '');
        const strB = String(b.name || '');
        const [pa, sa] = getFirstWeight(strA);
        const [pb, sb] = getFirstWeight(strB);

        // 先按首字符大类排序（保留你原有大类规则）
        if (pa !== pb) return (pa - pb) * order;
        if (sa !== sb) return (sa - sb) * order;

        // ===== 大类相同：逐字符完整比对（核心改动）=====
        const arrA = Array.from(strA);
        const arrB = Array.from(strB);
        const minLen = Math.min(arrA.length, arrB.length);
        for (let i = 0; i < minLen; i++) {
          const chA = arrA[i];
          const chB = arrB[i];
          const [p1, s1] = getCharWeight(chA);
          const [p2, s2] = getCharWeight(chB);
          if (p1 !== p2) return (p1 - p2) * order;
          if (s1 !== s2) return (s1 - s2) * order;

          // 拉丁字母：先按大小写折叠比较，使 A/a、B/b 同级
          if (s1 === 1 && s2 === 1) {
            const foldedA = chA.toLowerCase().codePointAt(0);
            const foldedB = chB.toLowerCase().codePointAt(0);
            if (foldedA !== foldedB) return (foldedA - foldedB) * order;

            // 折叠后相同（如 A vs a），用原始码点兜底，保证排序稳定
            const cpA = chA.codePointAt(0);
            const cpB = chB.codePointAt(0);
            if (cpA !== cpB) return (cpA - cpB) * order;
            continue;
          }

          // 其它类别仍按 unicode 码点兜底
          const cp1 = chA.codePointAt(0);
          const cp2 = chB.codePointAt(0);
          if (cp1 !== cp2) return (cp1 - cp2) * order;
        }
        // 前缀全部相同，则短的排在前面
        if (arrA.length !== arrB.length) {
          return (arrA.length - arrB.length) * order;
        }

        // 全字符相同（仅大小写差异）时兜底，避免返回 0 引起排序不稳定
        return (strA < strB ? -1 : strA > strB ? 1 : 0) * order;
      } else if (field === 'size') {
        const sa = Number(a.size) || 0;
        const sb = Number(b.size) || 0;
        res = sa - sb;
      } else if (field === 'lastmod') {
        const ta = a.lastmod || '';
        const tb = b.lastmod || '';
        res = ta.localeCompare(tb);
      } else {
        const na = String(a.name || '');
        const nb = String(b.name || '');
        res = na.localeCompare(nb, 'zh-CN', { numeric: true });
      }

      return res * order;
    });
  }

  function renderFilesHtml(list) {
    if (!list || !list.length) {
      return emptyStateHtml('', '这个文件夹是空的', '');
    }

    // 根据当前升降序直接输出对应箭头符号
    const getSortArrow = (field) => {
      if (state.config.sort.field === field) {
        return state.config.sort.order === 'asc' ? '▲' : '▼';
      }
      return ''; // 默认
    };

    let html = '<div class="file-head">' +
      '<div class="col-head"><span class="sortable" data-sort="name">名称 <span class="sort-icon">' + getSortArrow('name') + '</span></span></div>' +
      '<div class="col-head col-size"><span class="sortable" data-sort="size">大小 <span class="sort-icon">' + getSortArrow('size') + '</span></span></div>' +
      '<div class="col-head col-time"><span class="sortable" data-sort="lastmod">修改时间 <span class="sort-icon">' + getSortArrow('lastmod') + '</span></span></div>' +
      '<div class="col-head col-type"><span>类型</span></div>' +
      '</div>' +
      '<div class="file-head-divider"></div>' +
      '<div class="file-body">';

    let medialist = { video: [], audio: [], image: [], subtitle: [] };

    list.forEach((e, i) => {
      let isDir;
      let type;
      let idx = [i, -1];
      if (e.isdir) {
        isDir = 1;
        type = "directory";
      } else {
        isDir = 0;
        e.ext = getExt(e.name);
        if (e.ext) e.basename = e.name.slice(0, e.name.length - e.ext.length - 1);
        type = state.extToType[e.ext] ?? "file";
        if (Array.isArray(medialist[type])) {
          medialist[type].push(e);
          idx[1] = medialist[type].length - 1;
        }
      }

      // 过滤掉非媒体文件
      if (!state.config.ShowAllFiles && !isDir && type !== 'video' && type !== 'audio') {
        return;
      }

      const displayName = escapeHtml(e.name);

      html +=
        '<div class="file-row"' +
        ' data-idx="' + JSON.stringify(idx) + '"' +
        ' data-type="' + type + '"' +
        ' data-name="' + displayName + '">' +
        '<div class="col-name">' +
        '<span class="file-icon">' + typeIcon(type) + '</span>' +
        '<span class="fname" title="' + displayName + '">' + displayName + '</span>' +
        '</div>' +
        '<div class="col-size">' + (e.size <= 0 ? '—' : formatSize(e.size)) + '</div>' +
        '<div class="col-time">' + (e.lastmod || '—') + '</div>' +
        '<div class="col-type">' + (TYPE_LABEL[type] || '其他') + '</div>' +
        '</div>';
    });

    html += '</div>';
    state.playlist.media = medialist;
    return html;
  }

  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function normalizePath(p) {
    if (!p) return '/';
    if (!p.startsWith('/')) p = '/' + p;
    if (!p.endsWith('/')) p += '/';
    return p.replace(/\/+/g, '/');
  }

  function GenerateURI(item) {
    if (item.type == "local") {
      return item.path.replace(/\/+$/, "");
    }

    const user = item.user ? encodeURIComponent(item.user) : "";
    const pass = item.pass ? encodeURIComponent(item.pass) : "";
    const auth = (user || pass) ? `${user}:${pass}@` : "";

    if (item.type == "webdav") {
      const url = new URL(item.url);
      const protocol = url.protocol + "//";
      return protocol + auth + url.href.slice(protocol.length).replace(/\/+$/, "");
    } else if (item.type == "ftp") {
      const protocol = (item.FTPS == 2) ? "ftps" : "ftp";
      const path = item.path ? encodeURIComponent(item.path).replace(/%2F/g, '/').replace(/\/+$/, "") : "";
      return `${protocol}://${auth}${item.host}:${item.port}${path}`;
    } else {
      return "";
    }
  }

  function emptyStateHtml(icon, title, desc) {
    return '<div class="empty-state">' +
      '<div class="big-icon">' + icon + '</div>' +
      '<div class="title">' + escapeHtml(title) + '</div>' +
      (desc ? '<div class="desc">' + escapeHtml(desc) + '</div>' : '') +
      '</div>';
  }

  /* ============ 过滤文件(搜索) ============ */
  function applyFilters(searchQuery) {
    const box = $('fileList');
    if (!box) return;

    const q = (searchQuery || '').trim().toLowerCase();
    let visible = 0;
    //let hasRow = false;

    box.querySelectorAll('.file-row').forEach((row) => {
      //hasRow = true;
      const name = row.dataset.name || '';
      const matchSearch = !q || name.toLowerCase().includes(q);
      row.classList.toggle('hidden', !matchSearch);
      if (matchSearch) visible++;
    });

    const old = box.querySelector('.search-empty');
    if (old) old.remove();

    /*if (q && hasRow && visible === 0) {
      const el = document.createElement('div');
      el.className = 'search-empty empty-state';
      el.innerHTML =
        '<div class="big-icon">🔍</div>' +
        '<div class="title">没有匹配的文件</div>' +
        '<div class="desc">试试其他关键词</div>';
      box.appendChild(el);
    }*/
  }

  /* ============ 存储列表 ============ */
  async function loadShares() {
    try {
      const res = await window.api.drive.get();
      if (!res.success) throw new Error(res.data);
      state.path = '/';
      renderSidebar(res.data);
      if (res.data.size > 0) {
        selectShare($("storageList").children[0]);
      } else {
        renderBreadcrumb();
        loadFiles();
      }
      renderBreadcrumb();
    } catch (e) {
      state.active = null;
      state.path = '/';
      renderSidebar();
      renderBreadcrumb();
      loadFiles();
      toast('加载失败：' + e.message);
    }
  }

  /* ============ 文件列表 ============ */
  let latestToken = 0;

  async function loadFiles() {
    const token = ++latestToken;
    const share = state.active;
    const box = $('fileList');
    state.playlist = {};
    state.lastEntries = [];

    toggleSearch(false); // 关闭搜素
    $('refreshBtn').disabled = true; // 禁用刷新

    if (!share) {
      box.innerHTML = emptyStateHtml('', '还没有选择存储', '在左侧选择一个文件源以浏览文件');
      return;
    }

    box.innerHTML = emptyStateHtml('<svg class="loader" viewBox="0 0 50 50" role="progressbar" aria-label="加载中"><circle class="arc" cx="25" cy="25" r="20"></circle></svg>', '', '');

    try {
      const res = await window.api.drive.list({ id: share.id, path: state.path });
      if (token !== latestToken) return;
      if (!res.success) throw new Error(res.data);
      state.lastEntries = SortFiles(res.data);
      const FilesHtml = renderFilesHtml(state.lastEntries);
      box.innerHTML = FilesHtml;
      applyFilters();
      $('refreshBtn').disabled = false;
    } catch (e) {
      if (token !== latestToken) return;
      box.innerHTML = emptyStateHtml('', '加载失败', e.message);
      $('refreshBtn').disabled = false;
    }
  }

  /* ============ 侧边栏 ============ */
  function renderSidebar(data = new Map()) {
    const list = $('storageList');
    const length = (Number($('storageCount').textContent) || 0) + data.size;
    $('storageCount').textContent = length;

    if (!length) {
      list.innerHTML = '';
      const hint = document.createElement('div');
      hint.className = 'side-empty';
      hint.textContent = '暂无文件源';
      list.appendChild(hint);
      return;
    } else if (list.querySelector('.side-empty')) {
      list.innerHTML = "";
    }

    const typeName = {
      local: "本地目录",
      webdav: "WebDAV"
    }

    const typeIcon = {
      local: '<svg t="1795698908100" style="width:24px;height:24px;flex-shrink:0;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="9884" width="200" height="200"><path d="M918.673 883H104.327C82.578 883 65 867.368 65 848.027V276.973C65 257.632 82.578 242 104.327 242h814.346C940.422 242 958 257.632 958 276.973v571.054C958 867.28 940.323 883 918.673 883z" fill="#FFE9B4" p-id="9885"></path><path d="M512 411H65V210.37C65 188.597 82.598 171 104.371 171h305.92c17.4 0 32.71 11.334 37.681 28.036L512 411z" fill="#FFB02C" p-id="9886"></path><path d="M918.673 883H104.327C82.578 883 65 865.42 65 843.668V335.332C65 313.58 82.578 296 104.327 296h814.346C940.422 296 958 313.58 958 335.332v508.336C958 865.32 940.323 883 918.673 883z" fill="#FFCA28" p-id="9887"></path></svg>',
      ftp: '<svg t="1795698683514" style="width:32px;height:32px;flex-shrink:0;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="5300" width="256" height="256"><path d="M512 512m-512 0a512 512 0 1 0 1024 0 512 512 0 1 0-1024 0Z" fill="#E9F4FF" p-id="5301"></path><path d="M153.6 691.2h716.8v51.2H153.6zM486.4 307.2h51.2v358.4h-51.2zM665.6 307.2h51.2v358.4h-51.2z" fill="#040405" p-id="5302"></path><path d="M153.6 307.2h51.2v358.4H153.6z" fill="#2394FB" p-id="5303"></path><path d="M153.6 307.2h204.8v51.2H153.6zM153.6 460.8h204.8v51.2H153.6z" fill="#2394FB" p-id="5304"></path><path d="M384 307.2h256v51.2H384zM665.6 307.2h153.6v51.2h-153.6zM665.6 460.8h153.6v51.2h-153.6zM819.2 358.4h51.2v102.4h-51.2z" fill="#040405" p-id="5305"></path></svg>',
      webdav: '<svg t="1795699042855" style="width:24px;height:24px;flex-shrink:0;" viewBox="0 0 2047 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="10973" width="200" height="200"><path d="M1177.976137 55.446757a115.879194 115.879194 0 0 1 0-55.092375H885.403287a86.660609 86.660609 0 0 1 7.850594 55.092375c0 23.634712-252.877592 968.580886-252.877592 968.580886h197.591718l55.285874-204.557737h268.882853l47.379995 204.557737h268.85521c7.933523-0.138215-300.395802-945.112032-300.395802-968.580886z m-260.976972 614.143142l110.709964-322.86951 102.887014 322.86951zM1201.610849 0.160882h300.534016l165.99584 693.036085s181.779957-614.253714 189.602908-637.75021a121.131352 121.131352 0 0 0-23.662355-55.285875h213.514049a500.116025 500.116025 0 0 0-15.701188 55.285875c0 15.784117-253.071093 779.669051-253.071093 779.669051a390.871136 390.871136 0 0 0-23.745283 94.428275 248.786437 248.786437 0 0 0 31.540592 86.660609h-268.882853v-55.202946c0-15.867046-276.76109-882.113778-284.722256-905.74849A87.766326 87.766326 0 0 0 1201.610849 0.160882z" p-id="10974"></path><path d="M608.780412 0.105596H237.093475a145.540066 145.540066 0 0 1 0 62.970612C229.187595 94.8103 86.881752 732.643439 31.595878 961.057031A132.105598 132.105598 0 0 1 0 1023.861785h411.022837c260.921687 0 498.070447-330.637175 498.070448-685.074919S577.04632 0.105596 608.780412 0.105596z m-197.757575 874.152612h-118.505273l181.862886-724.244962h78.892944c23.772926 0 134.482891 7.822951 134.48289 220.39714s-158.089959 503.847821-276.733447 503.847822z" p-id="10975"></path></svg>'
    }

    data.forEach((s) => {
      const item = document.createElement('div');
      item.className = 'storage-item';
      item.dataset.id = s.id;

      const icon = document.createElement('div');
      icon.className = 'storage-icon';
      icon.innerHTML = typeIcon[s.type] || '<svg t="1793827909941" class="icon" viewBox="0 0 1025 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="9979" width="200" height="200"><path d="M513.408067 728.120814c-144.342167 0.013303-288.686381 0.024559-433.031619-0.01228-10.458168 0-20.961362 0.287548-31.360179-0.57612-30.949834-2.563377-44.9998-20.583763-37.663733-50.352704C59.771196 480.751361 108.633969 284.440692 157.267522 88.075788c7.25932-29.309478 28.763033-35.28762 54.985202-35.244641 115.057249 0.196474 230.114498 0.079818 345.168677 0.079818 83.677627-0.00614 167.357301-0.178055 251.034929 0.079817 43.108734 0.128936 51.836495 7.309462 62.386761 49.378519 47.151809 188.027022 94.301571 376.05302 141.330583 564.110741 11.129456 44.497358-2.360763 61.433042-50.042643 61.525138-149.572275 0.275269-299.14762 0.097214-448.722964 0.115634z m3.97349-205.281976c66.905672 0 133.842043 1.171683 200.710876-0.434905 40.143199-0.968046 77.040476-28.659679 83.804517-59.851013 7.2409-33.386321-9.48296-58.924923-36.032586-73.690179-35.974258-20.001503-63.9473-42.688156-88.411432-78.674693-40.371395-59.37313-150.725539-65.418811-210.610321-19.425383-17.207883 13.213927-32.972906 20.995131-55.350522 22.919967-16.426078 1.416253-31.690706 16.548875-47.425031 25.654235-9.595523 5.549378-18.548411 14.642459-28.738473 16.310445-37.930815 6.186897-73.671759 16.212208-100.259248 45.95045-30.112771 33.681033-27.076628 73.438446 11.883631 95.536699 24.416037 13.845305 54.301635 22.993644 82.290027 24.594092 62.529 3.581565 125.404901 1.123588 188.138562 1.110285zM512.311084 767.596818c150.586369 0 301.176832-0.062422 451.767295 0.035816 44.377631 0.024559 60.141632 15.421194 60.976648 59.998369 0.548491 29.272639 0.968046 58.600536-0.171916 87.836335-1.474581 37.899093-19.119415 55.423176-57.113674 55.466155-303.270512 0.313131-606.538977 0.313131-909.80642 0.013303-39.251901-0.036839-56.883431-18.554551-57.625327-58.079674-0.527002-28.223752-0.345877-56.473086-0.058328-84.701954 0.457417-44.614014 16.190718-60.494672 60.265452-60.531511 150.588416-0.1054 301.178878-0.036839 451.76627-0.036839z m-5.5811 126.654355c72.203318 0 144.409705 0.141216 216.613023-0.122796 13.915913-0.049119 33.77927 3.819994 30.72573-18.59753-0.957813-7.032146-19.425383-16.591854-29.941879-16.665531a28941.440077 28941.440077 0 0 0-439.490715 0.030699c-10.221785 0.073678-20.359659 11.141736-30.535396 17.094296 9.911724 6.08866 19.722141 17.242675 29.757685 17.445289 74.265276 1.496071 148.577623 0.809434 222.871552 0.815573z m409.550881 20.750562c22.822753 0.319271 43.302139-19.027317 43.317488-40.916817 0.01535-22.491202-19.575808-41.872583-42.372978-41.076452-24.646281 0.858552-38.849742 14.439845-41.084639 38.592893-2.085494 22.539297 17.864844 43.087245 40.140129 43.400376z m-777.871815-40.819603c0.055258-24.32394-17.057457-41.848023-40.910677-41.093848-24.64935 0.778734-38.70955 14.422449-40.830859 38.451677-1.995443 22.600696 17.923172 43.424935 39.705225 43.730903 22.985458 0.330527 41.984123-18.248583 42.036311-41.088732z" fill="#1296db" p-id="9980"></path></svg>';

      const info = document.createElement('div');
      info.className = 'storage-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'storage-name';
      nameEl.textContent = s.name;
      info.appendChild(nameEl);

      const urlEl = document.createElement('div');
      urlEl.className = 'storage-url';
      urlEl.textContent = typeName[s.type] || s.type.toUpperCase();
      info.appendChild(urlEl);

      item.appendChild(icon);
      item.appendChild(info);

      item.addEventListener('click', () => selectShare(item));
      item.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        showCtxMenu(e.clientX, e.clientY, item);
      });

      list.appendChild(item);
    });
  }

  /* ============ 面包屑 ============ */
  function renderBreadcrumb() {
    const bc = $('breadcrumb');
    bc.innerHTML = '';
    const share = state.active;

    if (!share) {
      const span = document.createElement('span');
      span.className = 'crumb current';
      span.textContent = '未选择存储';
      bc.appendChild(span);
      //scrollBreadcrumbToEnd();
      return;
    }

    const segs = state.path.split('/').filter(Boolean);

    const root = document.createElement('span');
    root.className = 'crumb home' + (segs.length === 0 ? ' current' : '');
    root.textContent = share.name;
    if (segs.length !== 0) {
      root.addEventListener('click', () => navigate('/'));
    }
    bc.appendChild(root);

    segs.forEach((seg, i) => {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '/';
      bc.appendChild(sep);

      const isLast = i === segs.length - 1;
      const c = document.createElement('span');
      c.className = 'crumb' + (isLast ? ' current' : '');
      c.textContent = seg;

      if (!isLast) {
        const target = '/' + segs.slice(0, i + 1).join('/') + '/';
        c.addEventListener('click', () => navigate(target));
      }
      bc.appendChild(c);
    });

    // 渲染完成后自动滚动到最右端（当前目录位置）
    // scrollBreadcrumbToEnd();
  }

  /* 把面包屑滚动到最右侧 */
  function scrollBreadcrumbToEnd() {
    const bc = $('breadcrumb');
    if (!bc) return;
    // 同步设置一次，再在下一帧设置一次，兼容“刚插入 DOM 时宽度尚未计算完”的情况
    bc.scrollLeft = bc.scrollWidth;
    requestAnimationFrame(() => {
      bc.scrollLeft = bc.scrollWidth;
    });
  }

  /* ============ 选择 / 导航 ============ */
  let selectShareelement = null;
  async function selectShare(ement) {
    const id = Number(ement.dataset.id);
    if (!id || ement === selectShareelement) return;
    const res = await window.api.drive.get(id);
    if (!res.success) {
      showDialog({ content: res.data });
      return;
    }
    if (selectShareelement !== null) {
      selectShareelement.className = "storage-item";
    }
    selectShareelement = ement;
    ement.className = "storage-item active";
    state.path = '/';
    state.active = {
      id: res.data.id,
      name: res.data.name,
      type: res.data.type,
      uri: GenerateURI(res.data),
    };
    renderBreadcrumb();
    loadFiles();
  }

  function navigate(path) {
    state.path = normalizePath(path);
    renderBreadcrumb();
    loadFiles();
  }

  /* ============ 文件列表事件委托 ============ */
  function bindFileListEvents() {
    const fileListEl = $('fileList');
    let MediaList;

    fileListEl.addEventListener('click', (e) => {
      // 表头排序点击处理
      const sortableHead = e.target.closest('.sortable');
      if (sortableHead) {
        const field = sortableHead.dataset.sort;
        if (state.config.sort.field === field) {
          // 再次点击同一列切换升序/降序
          state.config.sort.order = state.config.sort.order === 'asc' ? 'desc' : 'asc';
        } else {
          // 切换新的排序列，默认升序
          state.config.sort.field = field;
          state.config.sort.order = 'asc';
        }

        window.api.config.save({ sort: state.config.sort }); // 保存排序设置

        // 清空播放列表
        for (const key of ['video', 'audio', 'image']) {
          const item = state.playlist[key];
          if (item) state.playlist[key] = { track: item.track };
        }

        state.lastEntries = SortFiles(state.lastEntries);
        fileListEl.innerHTML = renderFilesHtml(state.lastEntries);
        if ($('searchInput')) applyFilters($('searchInput').value);
        return;
      }

      // 文件行点击处理
      const row = e.target.closest('.file-row');
      if (!row) return;
      if (row.classList.contains('hidden')) return;

      const type = row.dataset.type;
      const name = row.dataset.name;
      const [idx, midx] = JSON.parse(row.dataset.idx);
      const data = state.lastEntries[idx];

      if (data.isdir) {
        if (data.path) {
          navigate(data.path);
        } else {
          const base = state.path === '/' ? '' : state.path.replace(/\/+$/, '');
          navigate(base + '/' + name + '/');
        }
      } else if (["video", "audio", "image"].includes(type)) {
        toast('开始播放：「' + data.name + '」');

        // 创建播放列表
        if (!state.playlist[type]) {
          const share = state.active;
          if (share.type == "local") {
            state.playlist[type] = LocalPlaylist(state.playlist.media[type], share.uri);
          } else {
            const files = {
              video: () => state.playlist.media,
              audio: () => ({
                video: state.playlist.media.audio,
                audio: [],
                subtitle: state.playlist.media.subtitle,
              }),
              image: () => ({
                video: state.playlist.media.image,
                audio: state.playlist.media.audio,
                subtitle: state.playlist.media.subtitle,
              }),
            };
            state.playlist[type] = CreatePlaylist(files[type](), share.uri);
          }
        } else if (!state.playlist[type].data) {
          let newlist;
          const share = state.active;
          if (share.type == "local") {
            newlist = LocalPlaylist(state.playlist.media[type], share.uri);
          } else {
            const files = {
              video: state.playlist.media[type], // 对更改排序后的媒体文件重新创建播放列表
              audio: [], // 不重新匹配外挂音频
              subtitle: [] // 不重新匹配外挂字幕
            };
            newlist = CreatePlaylist(files, share.uri);
          }
          Object.assign(state.playlist[type], { data: newlist.data });
        }

        const playlist = {
          select: midx,
          track: state.playlist[type].track,
          data: state.playlist[type].data,
        }
        window.api.player.play(playlist).then(res => {
          if (!res.success) {
            showDialog({ content: res.data });
          }
        })
          .catch(e => {
            showDialog({ content: e.message });
          });
      }
    });
  }

  /* ============ 搜索 ============ */
  function toggleSearch(show) {
    const box = $('searchBox');
    const btn = $('searchBtn');

    if (show) {
      box.classList.add('show');
      btn.style.display = 'none';
      $('searchInput').focus();
    } else {
      box.classList.remove('show');
      btn.style.display = '';
      $('searchInput').value = '';
      applyFilters();
    }
  }


  /* ============ 文件源右键菜单 ============ */

  function showCtxMenu(x, y, element) {
    const menu = $('ctxMenu');

    // 如果之前有选中的项，先清除它的高亮
    if (ctxShareId) {
      ctxShareId.classList.remove('selected');
    }

    ctxShareId = element;
    element.classList.add('selected');

    menu.style.left = '0px';
    menu.style.top = '0px';
    menu.classList.add('show');

    const rect = menu.getBoundingClientRect();
    let left = x, top = y;
    if (left + rect.width > window.innerWidth - 8) left = window.innerWidth - rect.width - 8;
    if (top + rect.height > window.innerHeight - 8) top = window.innerHeight - rect.height - 8;
    if (left < 4) left = 4;
    if (top < 4) top = 4;

    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  function hideCtxMenu() {
    $('ctxMenu').classList.remove('show');

    if (ctxShareId) {
      ctxShareId.classList.remove('selected');
      ctxShareId = null;
    }
  }

  /* ============ 添加存储 ============ */
  function openAddModal() {
    editShareId = null;
    $('DriveType').value = "local";
    $('DriveName').value = '';
    $('DriveHost').value = '';
    $('DrivePort').value = '';
    $('DrivePath').value = '';
    $('DriveUrl').value = '';
    $('DriveUser').value = '';
    $('DrivePass').value = '';
    $('DriveFTPS').value = '0';
    $('DriveModalTitle').textContent = '添加文件源';
    $('saveDrive').textContent = '添加';
    $('DriveType').parentElement.style.display = '';
    applyDriveFields($('DriveType').value);
    openModal('DriveModal');
    setTimeout(() => $('DriveName').focus(), 50);
  }

  async function submitAdd() {

    const payload = {
      name: $('DriveName').value.trim(),
      host: $('DriveHost').value,
      port: $('DrivePort').value,
      path: $('DrivePath').value,
      url: $('DriveUrl').value,
      user: $('DriveUser').value,
      pass: $('DrivePass').value,
      FTPS: Number($('DriveFTPS').value),
      type: $('DriveType').value
    };

    try {
      const res = await window.api.drive.add(payload);

      if (!res.success) {
        throw new Error(res.data || "添加失败");
      }

      closeModal('DriveModal');
      renderSidebar(new Map([[res.data.id, res.data]]));
      toast('已添加「' + res.data.name + '」');
      let count = Number($('storageCount').textContent);
      count = count ? count - 1 : 0;
      selectShare($("storageList").children[count]);
    } catch (e) {
      toast(e.message);
    }
  }

  /* ============ 编辑存储 ============ */
  async function openEdit(element) {
    const id = Number(element.dataset.id);
    const response = await window.api.drive.get(id);
    if (!response.success) return;
    const s = response.data;
    editShareId = { data: s, element };
    $('DriveName').value = s.name;
    $('DriveHost').value = s.host || '';
    $('DrivePort').value = s.port || '';
    $('DrivePath').value = s.path || '';
    $('DriveUrl').value = s.url || '';
    $('DriveUser').value = s.user || '';
    $('DrivePass').value = s.pass || '';
    $('DriveFTPS').value = s.FTPS || '0';
    $('DriveModalTitle').textContent = '编辑文件源';
    $('saveDrive').textContent = '保存';
    $('DriveType').parentElement.style.display = 'none';
    applyDriveFields(s.type);
    openModal('DriveModal');
    setTimeout(() => {
      const input = $('DriveName');
      const len = input.value.length;
      input.focus();
      input.setSelectionRange(len, len);
    }, 50);
  }

  async function submitEdit() {
    const s = editShareId.data;
    if (!s) {
      closeModal('DriveModal');
      editShareId = null;
      return;
    }

    const updatedData = {
      id: s.id,
      name: $('DriveName').value.trim(),
      host: $('DriveHost').value,
      port: $('DrivePort').value,
      url: $('DriveUrl').value,
      path: $('DrivePath').value,
      user: $('DriveUser').value,
      pass: $('DrivePass').value,
      FTPS: Number($('DriveFTPS').value),
    };

    try {
      const response = await window.api.drive.edit(updatedData);

      if (!response.success) {
        toast(response.data || '修改失败');
        return;
      }

      // 后端修改成功，更新前端内存数据
      editShareId.element.querySelector('.storage-name').textContent = response.data.name;

      // 刷新
      if (editShareId.element === selectShareelement) {
        state.path = '/';
        state.active = {
          id: response.data.id,
          name: response.data.name,
          type: response.data.type,
          uri: GenerateURI(response.data),
        };
        loadFiles();
        renderBreadcrumb();
      }

      editShareId = null;
      closeModal('DriveModal');

    } catch (e) {
      toast(e.message);
    }
  }

  /* ============ 删除存储 ============ */
  async function deleteShare(element) {
    const id = Number(element.dataset.id);
    const name = element.querySelector('.storage-name').textContent;
    const confirmed = await showDialog({
      title: '删除',
      content: '确定要删除「' + name + '」吗？',
      showCancel: true,
      force: false
    });

    if (!confirmed) return;

    try {
      const response = await window.api.drive.del(id);
      if (!response.success) {
        showDialog({ content: response.data || '删除失败' });
        return;
      }
      element.remove();
      toast('已删除「' + name + '」');
      let count = Number($('storageCount').textContent);
      count = count ? count - 1 : 0;
      $('storageCount').textContent = count;

      if (element === selectShareelement) {
        state.active = null;
        if (count) {
          selectShare($("storageList").children[0]);
        } else {
          state.path = '/';
          selectShareelement = null;
          loadFiles();
          renderSidebar();
          renderBreadcrumb();
        }
      }
    } catch (e) {
      showDialog({ content: e.message });
    }
  }

  /* ============ 设置 ============ */

  function openSettings() {
    $('MPVPath').value = state.config.MPVPath;
    $('ShowAllFiles').checked = state.config.ShowAllFiles;
    $('autosub').checked = state.config.autosub;
    $('autoaudio').checked = state.config.autoaudio;
    openModal('settingsModal');
  }

  function closeSettings() {
    closeModal('settingsModal');
  }

  async function saveConfig() {
    try {
      const updatedData = {
        MPVPath: $('MPVPath').value,
        ShowAllFiles: $('ShowAllFiles').checked,
        autosub: $('autosub').checked,
        autoaudio: $('autoaudio').checked,
      }

      const config = state.config; // 原始设置
      const response = await window.api.config.save(updatedData);
      if (!response.success) {
        showDialog({ title: "保存失败", content: `设置保存失败，此设置仅临时生效！\n${response.error}` });
      } else {
        toast("保存成功");
      }

      closeSettings();
      state.config = response.data;
      if (updatedData.ShowAllFiles != config.ShowAllFiles && state.lastEntries?.length > 0) {
        $('fileList').innerHTML = renderFilesHtml(state.lastEntries);
      }
    } catch (e) {
      showDialog({ content: e.message });
    }
  }

  async function loadConfig() {
    try {
      const res = await window.api.config.get();
      if (!res.success) throw new Error(res.data);
      state.config = res.data;
      const extension = {
        video: state.config.videoExts,
        image: state.config.imageExts,
        audio: state.config.audioExts,
        subtitle: state.config.subtitleExts
      };
      state.extToType = reverseIndex(extension);
    } catch (e) {
      console.error('加载配置失败', e);
    }
  }

  /* ============ 弹窗 ============ */
  /**
   * 显示通用弹窗
   * @param {Object} options 配置项
   * @param {string} [options.title='提示'] 弹窗标题
   * @param {string} [options.content=''] 弹窗提示正文
   * @param {boolean} [options.showCancel=false] 是否显示取消按钮
   * @param {boolean} [options.force=false] 是否强制（只能点击确认，点击遮罩、X号或按ESC无法关闭）
   * @returns {Promise<boolean>} 用户点击确定返回 true，点击取消/关闭返回 false
   */
  function showDialog(options = {}) {
    const {
      title = '提示',
      content = '',
      showCancel = false,
      force = false
    } = options;

    return new Promise((resolve) => {
      const modalMask = $('dialogModal');
      if (!modalMask) {
        console.error('找不到 #dialogModal 元素');
        resolve(false);
        return;
      }

      // 设置标题、内容
      const h3El = modalMask.querySelector('h3');
      const descEl = modalMask.querySelector('.desc');
      const cancelBtn = $('canceldialog');
      const confirmBtn = $('Confirmdialog');
      const closeBtn = modalMask.querySelector('.modal-close');

      if (h3El) h3El.textContent = title;
      if (descEl) descEl.textContent = content;

      // 控制取消按钮的显隐
      if (cancelBtn) {
        cancelBtn.style.display = showCancel ? 'inline-block' : 'none';
      }

      // 显示弹窗
      modalMask.classList.add('show');

      // 清理旧的事件监听（防止多次绑定重复触发）
      const newConfirmBtn = confirmBtn.cloneNode(true);
      const newCancelBtn = cancelBtn.cloneNode(true);
      const newCloseBtn = closeBtn.cloneNode(true);
      confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
      cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
      closeBtn.parentNode.replaceChild(newCloseBtn, closeBtn);

      let isResolved = false;

      const cleanup = (result) => {
        if (isResolved) return;
        isResolved = true;
        modalMask.classList.remove('show');
        // 移除全局监听
        document.removeEventListener('keydown', handleKeyDown);
        modalMask.removeEventListener('mousedown', handleMaskClick);
        resolve(result);
      };

      // 绑定按钮事件
      newConfirmBtn.addEventListener('click', () => cleanup(true));
      newCancelBtn.addEventListener('click', () => cleanup(false));
      newCloseBtn.addEventListener('click', () => {
        if (!force) cleanup(false);
      });

      // 点击遮罩关闭
      const handleMaskClick = (e) => {
        if (e.target === modalMask && !force) {
          cleanup(false);
        }
      };
      modalMask.addEventListener('mousedown', handleMaskClick);

      // ESC 键关闭
      const handleKeyDown = (e) => {
        if (e.key === 'Escape' && !force) {
          e.stopPropagation();
          cleanup(false);
        }
      };
      document.addEventListener('keydown', handleKeyDown);
    });
  }

  function openModal(id) { $(id).classList.add('show'); }
  function closeModal(id) { $(id).classList.remove('show'); }

  /* ============ 事件绑定 ============ */
  function bindEvents() {
    // 添加存储
    $('addBtn').addEventListener('click', openAddModal);
    $('saveDrive').addEventListener('click', () => {
      if (editShareId) {
        submitEdit();
      } else {
        submitAdd();
      }
    });
    $('cancelDrive').addEventListener('click', () => {
      editShareId = null;
      closeModal('DriveModal');
    });
    /*['DriveName', 'DriveUrl', 'DriveUser', 'DrivePass'].forEach((id) => {
      $(id).addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            if(editShareId) {
                submitEdit();
            } else {
                submitAdd();
            }
        }
      });
    });*/

    // 搜索
    $('searchBtn').addEventListener('click', () => toggleSearch(true));
    $('searchClear').addEventListener('click', () => toggleSearch(false));
    $('searchInput').addEventListener('input', (e) => {
      applyFilters(e.target.value);
    });
    $('searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        toggleSearch(false);
      }
    });

    // 刷新
    $('refreshBtn').addEventListener('click', async () => {
      //await loadShares();
      await loadFiles();
    });

    // 设置
    $('settingsBtn').addEventListener('click', openSettings);
    $('saveSettings').addEventListener('click', saveConfig);
    $('cancelSettings').addEventListener('click', closeSettings);
    $('MPVPath').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveConfig();
    });

    // 右键菜单
    $('ctxEdit').addEventListener('click', (e) => {
      e.stopPropagation();
      const element = ctxShareId;
      hideCtxMenu();
      openEdit(element);
    });

    $('ctxDelete').addEventListener('click', (e) => {
      e.stopPropagation();
      const element = ctxShareId;
      hideCtxMenu();
      deleteShare(element);
    });

    document.addEventListener('click', hideCtxMenu);
    document.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.storage-item')) hideCtxMenu();
    });
    window.addEventListener('scroll', hideCtxMenu, true);
    window.addEventListener('resize', hideCtxMenu);

    document.querySelectorAll('.modal-mask').forEach((mask) => {
      // 阻止滚轮穿透到后面的列表
      mask.addEventListener('wheel', (e) => {
        e.stopPropagation();
        const body = mask.querySelector('.modal-body');
        const insideScrollableBody = body && body.contains(e.target) && body.scrollHeight > body.clientHeight;
        if (!insideScrollableBody) {
          e.preventDefault();
        }
      }, { passive: false });

      // 点击遮罩关闭弹窗
      mask.addEventListener('mousedown', (e) => {
        if (e.target === mask) {
          if (mask.id === 'DriveModal') return;
          mask.classList.remove('show');
        }
      });
    });

    // 全局 ESC
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if ($('searchBox').classList.contains('show')) {
          toggleSearch(false);
          return;
        }
        hideCtxMenu();
        document.querySelectorAll('.modal-mask.show').forEach((m) => {
          if (m.id === 'dialogModal') return;
          m.classList.remove('show');
        })
      }
    });

    // 文件列表事件委托
    bindFileListEvents();

    // 弹窗右上角 ✕ 关闭按钮
    document.querySelectorAll('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mask = btn.closest('.modal-mask');
        if (!mask) return;
        if (mask.id === 'DriveModal') editShareId = null;
        mask.classList.remove('show');
      });
    });

    // 选择框切换逻辑
    $('DriveType').addEventListener('change', function (e) {
      applyDriveFields(e.target.value);
    });
    $('DriveFTPS').addEventListener('change', function (e) {
      if ($("DriveType").value != "ftp") return;
      if (e.target.value == 2) {
        $("DrivePort").placeholder = "990";
      } else {
        $("DrivePort").placeholder = "21";
      }
    });

    // 选择文件夹按钮点击事件
    $('selectFolderBtn').addEventListener('click', async function () {
      $('selectFolderBtn').disabled = true;
      const folderPath = await window.api.selectFolder();
      if (folderPath) $('DrivePath').value = folderPath;
      $('selectFolderBtn').disabled = false;
    });

    // 选择文件按钮点击事件
    $('selectFileBtn').addEventListener('click', async function () {
      $('selectFileBtn').disabled = true;
      const filePath = await window.api.selectFile();
      if (filePath) $('MPVPath').value = filePath;
      $('selectFileBtn').disabled = false;
    });
  }

  /* ============ 深色模式初始化 ============ */
  function initSystemThemeSync() {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    function applyTheme(isDark) {
      const root = document.documentElement;
      if (isDark) {
        root.setAttribute('data-theme', 'dark');
      } else {
        root.removeAttribute('data-theme');
      }
    }


    applyTheme(mediaQuery.matches); // 页面加载时根据当前系统设置初始化
    mediaQuery.addEventListener('change', (e) => {
      applyTheme(e.matches); // 实时监听系统主题切换事件（当用户在操作系统中更改深色/浅色模式时触发）
    });
  }

  /* ============ 选择框切换显示逻辑 ============ */
  function applyDriveFields(type) {
    const FIELDS_BY_TYPE = {
      local: ["DrivePath"],
      ftp: ["DriveHost", "DrivePort", "DrivePath", "DriveUser", 'DrivePass', 'DriveFTPS'],
      webdav: ['DriveUrl', 'DriveUser', 'DrivePass'],
    };
    const ALL = ["DriveHost", "DrivePort", 'DriveUrl', 'DrivePath', 'DriveUser', 'DrivePass', "DriveFTPS"];
    var visible = FIELDS_BY_TYPE[type] || [];

    $("DriveName").placeholder = "";
    $("DrivePort").placeholder = "";
    $("DrivePath").placeholder = "";
    $('selectFolderBtn').disabled = true;
    $('selectFolderBtn').style.display = 'none';
    if (type == "ftp") {
      $("DrivePort").placeholder = ($("DriveFTPS").value == 2) ? 990 : 21;
      $("DrivePath").placeholder = "/";
    } else if (type == "local") {
      $('selectFolderBtn').disabled = false;
      $('selectFolderBtn').style.display = '';
    }

    ALL.forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      var wrap = input.closest('.field') || input.parentElement;
      var show = visible.indexOf(id) !== -1;
      if (wrap) {
        wrap.style.display = show ? '' : 'none';
        wrap.hidden = false;
      }
      input.disabled = !show;
    });

  }

  /* ============ 启动 ============ */

  (async function boot() {
    try {
      bindEvents();
      initContextMenu();
      initSystemThemeSync();
      await loadConfig();
      await loadShares();
      console.log('[app] 已启动');
    } catch (e) {
      console.error('[app] 启动失败：', e);
      const box = document.getElementById('fileList');
      if (box) {
        box.innerHTML = emptyStateHtml('', '启动失败', e.message);
      }
    }
  })();
})();