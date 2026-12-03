const { app, BrowserWindow, ipcMain, dialog, Menu, screen } = require('electron')
const path = require('node:path')
require('./handlers')
let win;

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const createWindow = () => {
    const primaryDisplay = screen.getPrimaryDisplay() // 获取当前屏幕的显示器信息
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize // 获取可用工作区宽高
    const winWidth = Math.floor(screenWidth * 0.75) // 宽占屏幕的 75%，
    const winHeight = Math.floor(screenHeight * 0.85) // 高占屏幕的 85%

    win = new BrowserWindow({
      width: winWidth,
      height: winHeight,
      minWidth: 800,
      minHeight: 600,
      autoHideMenuBar: true,
      icon: path.join(__dirname, '../icon.png'),
      webPreferences: {
        preload: path.join(__dirname, '../preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        devTools: false
      },
    })

    win.loadFile('page/index.html')
  }

  app.on("ready", () => {
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })

    Menu.setApplicationMenu(null)

    win.webContents.on('context-menu', (e, params) => {
      if (!params.isEditable) return // 判断是否为输入框
      const { editFlags } = params // 获取当前编辑区域的操作状态

      const menu = Menu.buildFromTemplate([
        {
          role: 'undo',
          label: '撤销',
          enabled: editFlags.canUndo
        },
        {
          role: 'redo',
          label: '重做',
          enabled: editFlags.canRedo
        },
        { type: 'separator' },
        {
          role: 'cut',
          label: '剪切',
          enabled: editFlags.canCut
        },
        {
          role: 'copy',
          label: '复制',
          enabled: editFlags.canCopy
        },
        {
          role: 'paste',
          label: '粘贴',
          enabled: editFlags.canPaste
        },
        {
          role: 'delete',
          label: '删除',
          enabled: editFlags.canDelete
        },
        { type: 'separator' },
        {
          role: 'selectAll',
          label: '全选',
          enabled: editFlags.canSelectAll
        }
      ])

      menu.popup({
        x: params.x,
        y: params.y,
        frame: params.frame
      })
    })

  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) {
      win.restore()
    }
    win.focus()
  })

  // 选择文件夹
  ipcMain.handle('select-folder', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: '选择文件夹',
      properties: ['openDirectory'], // 只允许选择目录
    });

    if (canceled) {
      return null; // 用户取消了选择
    }
    return filePaths[0]; // 返回选中的文件夹路径
  });
  
  // 选择文件
  ipcMain.handle('select-file', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [
        { name: '应用程序', extensions: ['exe','com'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    })
    if (canceled) return null
    return filePaths[0]
  })
}