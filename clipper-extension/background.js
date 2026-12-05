/* 灵感工作台剪藏 · 后台脚本（Manifest V3）
 *
 * 它只做一件事：把「当前页标题 / 网址 / 选中文字」拼成参数，在新标签页打开工作台。
 * 插件不保存笔记、不持有 GitHub Token、不注入网页 —— 写入与云同步全部由工作台页面自己完成。
 *
 * 工作台侧约定的参数（与 灵感工作台.html 的 parseClip / clipFromSearch 对应）：
 *   clip=1            必带，标记这是一次剪藏
 *   kind=note|later   存为笔记 / 存为待看
 *   title=            文章标题（留空时工作台取正文首段）
 *   url=              来源网址
 *   text=             选中文字（笔记正文 / 待看备注）
 *   series=           默认系列，可用系列 id 或系列名称
 *   trunc=1           表示内容过长已被截断
 */
const DEFAULT_APP = 'https://sumodream.github.io/personal-note-web/';
const MAX_TEXT = 6000;   // 与工作台的 CLIP_MAX 保持一致
const MAX_TITLE = 140;   // 与工作台的 CLIP_TITLE_MAX（编辑器标题上限）保持一致

function cut(str, max) {
  const a = Array.from(String(str || '').trim());
  return { text: a.slice(0, max).join(''), cut: a.length > max };
}

function getCfg() {
  return new Promise(resolve => {
    try {
      chrome.storage.sync.get({ appUrl: DEFAULT_APP, series: '' }, v => {
        const appUrl = String(v.appUrl || '').trim() || DEFAULT_APP;
        resolve({ appUrl: appUrl, series: String(v.series || '').trim() });
      });
    } catch (e) {
      resolve({ appUrl: DEFAULT_APP, series: '' });
    }
  });
}

/* 纯函数：根据右键点击信息拼出工作台地址。拿不到可用的 http(s) 地址时返回 null。 */
function buildClipUrl(cfg, kind, info, tab) {
  const pageUrl = info.pageUrl || (tab && tab.url) || '';
  const pageTitle = (tab && tab.title) || '';
  const sel = info.selectionText || '';
  let url, title, text;
  if (kind === 'later') {
    url = info.linkUrl || pageUrl;
    title = info.linkText || pageTitle;
    text = sel;
  } else {
    url = pageUrl;
    title = pageTitle;
    text = sel;
  }
  // chrome:// 、扩展页、应用商店等受限页面拿不到可用地址，宁可不剪也不能存一个空壳
  if (!/^https?:\/\//i.test(url)) return null;
  let u;
  try { u = new URL(cfg.appUrl); } catch (e) { return null; }   // 工作台地址填错时不跳转，只闪图标
  if (!/^(https?|file):$/.test(u.protocol)) return null;
  const t = cut(title, MAX_TITLE);
  const x = cut(text, MAX_TEXT);
  u.search = '';   // 用户填的工作台地址若自带参数或锚点，这里不沿用
  u.hash = '';
  u.searchParams.set('clip', '1');
  u.searchParams.set('kind', kind);
  if (t.text) u.searchParams.set('title', t.text);
  u.searchParams.set('url', url);
  if (x.text) u.searchParams.set('text', x.text);
  if (cfg.series) u.searchParams.set('series', cfg.series);
  if (x.cut || t.cut) u.searchParams.set('trunc', '1');
  return u.href;
}

function flashBadge() {
  try {
    chrome.action.setBadgeBackgroundColor({ color: '#C65A4A' });
    chrome.action.setBadgeText({ text: '!' });
    setTimeout(() => { try { chrome.action.setBadgeText({ text: '' }); } catch (e) {} }, 4000);
  } catch (e) {}
}

function createMenus() {
  chrome.contextMenus.create({
    id: 'clip-note',
    title: '剪藏到灵感工作台：笔记',
    contexts: ['page', 'selection']
  });
  chrome.contextMenus.create({
    id: 'clip-later',
    title: '剪藏到灵感工作台：待看',
    contexts: ['page', 'link']
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => { createMenus(); });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const kind = info.menuItemId === 'clip-later' ? 'later' : 'note';
  const cfg = await getCfg();
  let href = null;
  try { href = buildClipUrl(cfg, kind, info, tab); } catch (e) { href = null; }
  if (!href) { flashBadge(); return; }
  const props = { url: href, active: true };
  if (tab && typeof tab.index === 'number') props.index = tab.index + 1;
  if (tab && tab.id) props.openerTabId = tab.id;
  try {
    chrome.tabs.create(props);
  } catch (e) {
    // 个别情况下 openerTabId/index 约束会抛错，退回最朴素的开法
    try { chrome.tabs.create({ url: href, active: true }); } catch (e2) { flashBadge(); }
  }
});
