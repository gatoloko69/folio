// el motor de documentos se carga desde la propia carpeta de Folio, nunca de Internet
window.SUPERDOC_ENGINE_CDN_BASE_URL = '../node_modules/@superdoc/docx-engine'
if (location.search === '?print') document.documentElement.classList.add('print')
