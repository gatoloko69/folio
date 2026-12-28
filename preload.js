const { webFrame, contextBridge, ipcRenderer, webUtils } = require('electron')
const call = async (ch, ...a) => { const r = await ipcRenderer.invoke(ch, ...a); if (r?.error) return { __error: r.error }; return r?.ok }
contextBridge.exposeInMainWorld('folio', { call, // corrector ortográfico de Windows
  spell: process.platform === 'win32' ? words => words.filter(w => webFrame.isWordMisspelled(w)).map(w => [w, webFrame.getWordSuggestions(w).slice(0, 5)]) : null, pathOf: f => webUtils.getPathForFile(f), on: (ch, fn) => { if (['open-files', 'closing', 'ocr', 'modulo'].includes(ch)) ipcRenderer.on(ch, (_, v) => fn(v)) } })
