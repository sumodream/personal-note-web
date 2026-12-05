/* 灵感工作台剪藏 · 设置面板：只存两个选项（工作台地址、默认系列），随浏览器账号同步 */
const DEFAULT_APP = 'https://sumodream.github.io/personal-note-web/';

const $ = s => document.querySelector(s);
let saveTimer = null, fadeTimer = null;

function showStatus(text, ok) {
  const el = $('#status');
  el.textContent = text;
  el.style.color = ok ? '#2F7D6A' : '#C65A4A';
  el.classList.add('on');
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => { el.classList.remove('on'); }, 1800);
}

function validate(url) {
  const hint = $('#app-hint');
  try {
    const u = new URL(url);
    if (/^https?:$/.test(u.protocol)) {
      hint.textContent = '以后换了域名，只改这里。';
    } else if (u.protocol === 'file:') {
      hint.textContent = '本地文件：需在本扩展的「详情」里勾选「允许访问文件网址」。';
    } else {
      hint.textContent = '地址需要是 http(s):// 或 file:// 开头，否则剪藏时不会跳转。';
    }
    return true;
  } catch (e) {
    hint.textContent = '地址格式不正确，剪藏时不会跳转，请修正。';
    return false;
  }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const appUrl = $('#app').value.trim() || DEFAULT_APP;
    const series = $('#series').value.trim();
    try {
      chrome.storage.sync.set({ appUrl: appUrl, series: series }, () => {
        showStatus('已保存', true);
        validate(appUrl);
      });
    } catch (e) {
      showStatus('保存失败', false);
    }
  }, 250);
}

function load() {
  try {
    chrome.storage.sync.get({ appUrl: DEFAULT_APP, series: '' }, v => {
      $('#app').value = v.appUrl || DEFAULT_APP;
      $('#series').value = v.series || '';
      validate($('#app').value.trim());
    });
  } catch (e) {
    $('#app').value = DEFAULT_APP;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  load();
  $('#app').addEventListener('input', scheduleSave);
  $('#series').addEventListener('input', scheduleSave);
  $('#open').addEventListener('click', () => {
    const url = $('#app').value.trim() || DEFAULT_APP;
    chrome.tabs.create({ url: url });
  });
});
