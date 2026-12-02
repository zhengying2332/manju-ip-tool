// ==UserScript==
// @name         漫剧IP查询工具（短剧创作者中心）
// @namespace    manju-ip-tool
// @version      1.6.2
// @description  在短剧创作者中心页面加「IP查询」悬浮按钮（可拖动，位置自动记忆）与查询面板：搜索类型平铺（自动识别/IP名称/作者名/小说ID），支持直接粘贴番茄小说分享文本/链接（短链自动解析，含短篇故事分享），实时显示 潜力IP/精品IP/典藏IP 标签。适配手机浏览器；番茄分享落地页/书籍页注入「查这个IP」按钮，一键跳转查询；结果卡片支持一键收藏/取消收藏；手机端打开番茄落地页可自动跳转查询，打开面板时自动识别剪贴板中的番茄链接并查询；番茄书籍页/阅读页分享弹窗生成链接后自动复制；桌面版网页在手机上整体缩小时，界面按比例放大。申请改编请走官网页面。
// @match        https://www.shortdramas.com/*
// @match        https://changdunovel.com/ug/pages/short-story-share*
// @match        https://fanqienovel.com/page/*
// @updateURL    https://cdn.jsdelivr.net/gh/zhengying2332/manju-ip-tool@main/manju-ip-tool.user.js
// @downloadURL  https://cdn.jsdelivr.net/gh/zhengying2332/manju-ip-tool@main/manju-ip-tool.user.js
// @grant        GM_xmlhttpRequest
// @connect      changdunovel.com
// @connect      *.changdunovel.com
// @connect      fqnovel.com
// @connect      *.fqnovel.com
// @connect      fanqienovel.com
// @connect      *.fanqienovel.com
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  'use strict';
  if (window.__manjuIpToolInjected) return;
  window.__manjuIpToolInjected = true;

  var TIER = { 1: ['典藏IP', '#b26a00', '#fff2d9'], 2: ['精品IP', '#5a3fd4', '#efeaff'], 3: ['潜力IP', '#4e5969', '#f0f1f3'] };
  var GENRE = { 8: '短故事', 0: '网文' };
  var BASE = '/api/origin/cp/playlet/ip/list/v:version/?image_fmt=180x240&op_channel=2&ip_adaptation_type=3&aid=791322';
  var FONT = 'system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
  var big = function (t) { return t.replace(/("(?:ip_book_id|ip_id)"\s*:\s*)"?(\d{15,})"?/g, '$1"$2"'); };
  var mode = 'auto';
  // 页面缩放比例：桌面版网页在手机上被整体缩小显示时 K>1，我们的按钮/面板按同比例放大回去
  var K = 1;
  try { if (window.innerWidth > screen.width) K = Math.min(window.innerWidth / screen.width, 3); } catch (e) {}

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }

  // ---------- 番茄落地页/书籍页：「查这个IP」按钮 + 手机端倒计时自动跳转 ----------
  if (location.hostname !== 'www.shortdramas.com') {
    try {
      var jump = function () {
        location.href = 'https://www.shortdramas.com/#manju_q=' + encodeURIComponent(location.href);
      };
      var jumpBtn = el('button', 'position:fixed;right:16px;bottom:120px;z-index:2147483000;height:40px;padding:0 16px;border:none;border-radius:20px;background:#165dff;color:#fff;font-size:14px;font-family:' + FONT + ';box-shadow:0 4px 14px rgba(22,93,255,.4);cursor:pointer;', '查这个IP ›');
      jumpBtn.onclick = jump;
      document.body.appendChild(jumpBtn);
      if (K > 1) { jumpBtn.style.transform = 'scale(' + K + ')'; jumpBtn.style.transformOrigin = 'bottom right'; }

      // 手机端：3 秒倒计时后自动跳转查询（每标签页只自动跳一次，防止返回键死循环）
      var isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      var jumpedBefore = false;
      try { jumpedBefore = !!sessionStorage.getItem('manju_autojumped'); } catch (e) {}
      if (isMobile && !jumpedBefore) {
        var tipBar = el('div', 'position:fixed;left:10px;right:10px;bottom:170px;z-index:2147483000;background:#1d2129;color:#fff;border-radius:10px;padding:12px 14px;font-size:13px;font-family:' + FONT + ';display:flex;align-items:center;gap:10px;box-shadow:0 4px 14px rgba(0,0,0,.3);');
        var tipTxt = el('span', 'flex:1;', '3 秒后自动跳转到创作者中心查询此IP…');
        var cancelBtn = el('button', 'border:1px solid #fff;background:transparent;color:#fff;border-radius:6px;padding:4px 12px;font-size:13px;flex-shrink:0;cursor:pointer;', '取消');
        var sec = 3;
        var timer = setInterval(function () {
          sec--;
          if (sec <= 0) {
            clearInterval(timer);
            try { sessionStorage.setItem('manju_autojumped', '1'); } catch (e) {}
            jump();
            return;
          }
          tipTxt.textContent = sec + ' 秒后自动跳转到创作者中心查询此IP…';
        }, 1000);
        cancelBtn.onclick = function () {
          clearInterval(timer);
          try { sessionStorage.setItem('manju_autojumped', '1'); } catch (e) {}
          tipBar.remove();
        };
        document.body.appendChild(tipBar);
        if (K > 1) { tipBar.style.transform = 'scale(' + K + ')'; tipBar.style.transformOrigin = 'bottom left'; }
      }
    } catch (e) {}
    return;
  }

  // ---------- UI ----------
  var fab = el('button', 'position:fixed;right:22px;bottom:96px;z-index:2147483000;height:44px;padding:0 20px;border:none;border-radius:22px;background:#165dff;color:#fff;font-size:14px;font-family:' + FONT + ';cursor:grab;box-shadow:0 4px 14px rgba(22,93,255,.4);user-select:none;-webkit-user-select:none;touch-action:none;', 'IP查询');
  fab.title = '点击打开查询面板 · 按住拖动可移动位置';
  if (K > 1) { fab.style.transform = 'scale(' + K + ')'; fab.style.transformOrigin = 'bottom right'; }
  var mask = el('div', 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.25);z-index:2147482998;display:none;');
  var panel = el('div', 'position:fixed;left:50%;top:7%;transform:translateX(-50%);width:920px;max-width:94vw;max-height:86vh;overflow-y:auto;background:#f5f6f8;border-radius:12px;z-index:2147482999;display:none;padding:18px 18px 28px;box-shadow:0 12px 48px rgba(0,0,0,.28);font-family:' + FONT + ';color:#1d2129;');

  var head = el('div', 'display:flex;align-items:center;gap:12px;margin-bottom:14px;');
  head.appendChild(el('b', 'font-size:17px;', '漫剧IP查询工具'));
  head.appendChild(el('span', 'color:#86909c;font-size:12px;flex:1;', '标签实时查询 · 支持粘贴番茄分享链接/短链（含短篇故事）'));
  var closeBtn = el('button', 'border:1px solid #e5e6eb;background:#fff;border-radius:6px;padding:5px 12px;cursor:pointer;font-size:13px;color:#4e5969;', '关闭');
  head.appendChild(closeBtn);
  panel.appendChild(head);

  var bar = el('div', 'display:flex;gap:10px;align-items:center;background:#fff;padding:12px;border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,.06);flex-wrap:wrap;');
  var input = el('input', 'flex:1;min-width:220px;height:38px;border:1px solid #e5e6eb;border-radius:6px;padding:0 12px;font-size:14px;outline:none;');
  input.placeholder = '输入 IP名称 / 作者名 / 小说ID，或粘贴番茄分享链接、分享文本';
  bar.appendChild(input);
  var types = el('div', 'display:flex;gap:6px;flex-wrap:wrap;');
  var typeDefs = [['auto', '自动识别'], ['book_name', 'IP名称'], ['author_name', '作者名'], ['book_id', '小说ID']];
  var typeBtns = [];
  typeDefs.forEach(function (td) {
    var b = el('button', 'height:38px;padding:0 14px;border:1px solid #e5e6eb;background:#fff;border-radius:6px;cursor:pointer;font-size:14px;color:#4e5969;', td[1]);
    b.dataset.t = td[0];
    types.appendChild(b);
    typeBtns.push(b);
  });
  function paintTypes() {
    typeBtns.forEach(function (b) {
      var on = b.dataset.t === mode;
      b.style.background = on ? '#165dff' : '#fff';
      b.style.color = on ? '#fff' : '#4e5969';
      b.style.borderColor = on ? '#165dff' : '#e5e6eb';
    });
  }
  paintTypes();
  bar.appendChild(types);
  var goBtn = el('button', 'height:38px;padding:0 22px;border:none;border-radius:6px;background:#165dff;color:#fff;font-size:14px;cursor:pointer;', '搜索');
  bar.appendChild(goBtn);
  panel.appendChild(bar);

  var status = el('div', 'margin:12px 2px;font-size:13px;color:#86909c;min-height:18px;', '');
  panel.appendChild(status);
  var list = el('div', '', '');
  panel.appendChild(list);

  document.body.appendChild(fab);
  document.body.appendChild(mask);
  document.body.appendChild(panel);

  // 小屏/缩放适配
  if (K > 1) {
    // 桌面版网页在手机上被整体缩小显示：面板按同比例放大回正常可读尺寸
    panel.style.transform = 'scale(' + K + ')';
    panel.style.transformOrigin = 'top left';
    panel.style.left = (window.innerWidth * 0.03) + 'px';
    panel.style.top = (window.innerHeight * 0.04) + 'px';
    panel.style.width = (window.innerWidth * 0.94 / K) + 'px';
    panel.style.maxWidth = 'none';
    panel.style.maxHeight = (window.innerHeight * 0.86 / K) + 'px';
  } else if (window.innerWidth < 640) {
    // 手机原生网页模式：面板近乎全宽、缩小内边距
    panel.style.width = '96vw';
    panel.style.padding = '12px 10px 20px';
    panel.style.top = '4%';
  }

  // ---------- 悬浮按钮拖动（位置记忆） ----------
  var FAB_POS_KEY = 'manju_ip_fab_pos';
  var suppressClick = false;

  function clampFab(x, y) {
    var maxX = Math.max(0, window.innerWidth - fab.offsetWidth * K);
    var maxY = Math.max(0, window.innerHeight - fab.offsetHeight * K);
    return { x: Math.min(Math.max(0, x), maxX), y: Math.min(Math.max(0, y), maxY) };
  }
  function setFabPos(x, y) {
    var p = clampFab(x, y);
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    fab.style.transformOrigin = 'top left';
    fab.style.left = p.x + 'px';
    fab.style.top = p.y + 'px';
    return p;
  }
  // 恢复上次拖到的位置
  try {
    var savedPos = JSON.parse(localStorage.getItem(FAB_POS_KEY) || 'null');
    if (savedPos && isFinite(savedPos.x) && isFinite(savedPos.y)) setFabPos(savedPos.x, savedPos.y);
  } catch (e) {}

  var drag = null;
  fab.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClick = false;
    var r = fab.getBoundingClientRect();
    drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
    try { fab.setPointerCapture(e.pointerId); } catch (err) {}
  });
  fab.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.sx) < 6 && Math.abs(e.clientY - drag.sy) < 6) return; // 6px 内算点击，不算拖动
      drag.moved = true;
      fab.style.cursor = 'grabbing';
      fab.style.opacity = '.85';
    }
    setFabPos(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      var p = setFabPos(e.clientX - drag.dx, e.clientY - drag.dy);
      try { localStorage.setItem(FAB_POS_KEY, JSON.stringify(p)); } catch (err) {}
      suppressClick = true; // 刚拖完，这次松手不要触发打开面板
    }
    drag = null;
    fab.style.cursor = 'grab';
    fab.style.opacity = '1';
  }
  fab.addEventListener('pointerup', endDrag);
  fab.addEventListener('pointercancel', endDrag);
  // 窗口缩放后把按钮钳回可视区内
  window.addEventListener('resize', function () {
    if (fab.style.left) setFabPos(parseFloat(fab.style.left), parseFloat(fab.style.top));
  });

  var lastClipQuery = '';
  async function tryClipboardAutofill() {
    if (input.value.trim()) return;
    try {
      var txt = await navigator.clipboard.readText();
      if (!txt || txt === lastClipQuery) return;
      var pc = parseInput(txt.trim());
      if (pc.link || pc.bid || pc.pid) {
        lastClipQuery = txt;
        input.value = txt.trim();
        search();
      }
    } catch (e) {}
  }
  function openPanel() { mask.style.display = 'block'; panel.style.display = 'block'; input.focus(); tryClipboardAutofill(); }
  function closePanel() { mask.style.display = 'none'; panel.style.display = 'none'; }
  fab.onclick = function () {
    if (suppressClick) { suppressClick = false; return; }
    openPanel();
  };
  closeBtn.onclick = closePanel;
  mask.onclick = closePanel;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });

  types.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    mode = b.dataset.t;
    paintTypes();
  });

  // ---------- 逻辑 ----------
  var fmtWords = function (n) { n = n || 0; return n >= 10000 ? (Math.round(n / 1000) / 10) + ' 万字' : n + ' 字'; };
  var fmtScore = function (s) { var v = parseFloat(s); return v > 0 ? (Math.round(v * 10) / 10) + ' 分' : '暂无评分'; };

  function parseInput(q0) {
    var dec = q0;
    try { dec = decodeURIComponent(q0); } catch (e) {}
    var mPid = dec.match(/post_id=(\d{10,})/) || dec.match(/"post_id"\s*:\s*"?(\d{10,})"?/);
    var mBid = dec.match(/book_id=(\d{10,})/) || dec.match(/"content_id"\s*:\s*"(\d{10,})"/) || dec.match(/\/page\/(\d{10,})/) || q0.match(/^(\d{10,})$/);
    var mTitle = q0.match(/《([^》]+)》/);
    var mLink = dec.match(/https?:\/\/[^\s"'<>()（）【】，。；：！？、「」『』]*(changdunovel|fqnovel|fanqienovel|zlink)[^\s"'<>()（）【】，。；：！？、「」『』]*/);
    return { bid: mBid && mBid[1], pid: mPid && mPid[1], title: mTitle && mTitle[1], link: mLink && mLink[0] };
  }

  function gmGet(url) {
    return new Promise(function (res, rej) {
      if (typeof GM_xmlhttpRequest === 'undefined') return rej(new Error('no-GM'));
      GM_xmlhttpRequest({ method: 'GET', url: url, timeout: 15000, onload: res, onerror: function () { rej(new Error('net')); }, ontimeout: function () { rej(new Error('timeout')); } });
    });
  }

  async function resolveShortLink(link) {
    var r = await gmGet(link);
    var finalUrl = r.finalUrl || link;
    var mP = finalUrl.match(/post_id=(\d{10,})/);
    if (mP) return { id: null, pid: mP[1], finalUrl: finalUrl };
    var m = finalUrl.match(/book_id=(\d{10,})/) || finalUrl.match(/\/page\/(\d{10,})/);
    if (m) return { id: m[1], pid: null, finalUrl: finalUrl };
    var m2 = (r.responseText || '').match(/book_id["'=\s:]+(\d{15,})/);
    if (m2) return { id: m2[1], pid: null, finalUrl: finalUrl };
    return { id: null, pid: null, finalUrl: finalUrl };
  }

  // 短篇故事分享：post_id → 番茄故事详情接口 → 真实 book_id / 书名 / 作者
  async function resolveStory(pid) {
    var u = 'https://changdunovel.com/reading/ugc/postdata/detail/v1/?post_id=' + encodeURIComponent(pid) + '&forum_book_id=0&aid=1967';
    var r = await gmGet(u);
    var raw = String(r.responseText || '');
    var mR = raw.match(/"relate_book_id"\s*:\s*"?(\d{10,})"?/); // 大数ID用正则取，避免 JSON 精度丢失
    var d = null;
    try { d = JSON.parse(raw); } catch (e) {}
    if (d && d.code !== 0) throw new Error(d.message || ('code=' + d.code));
    var x = (d && d.data) || {};
    var title = x.title || '';
    if (!title) {
      var mT = raw.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      if (mT) { try { title = JSON.parse('"' + mT[1] + '"'); } catch (e) {} }
    }
    return {
      pid: pid,
      bookId: (mR && mR[1]) || (x.relate_book_id ? String(x.relate_book_id) : ''),
      title: title,
      author: (x.user_info && x.user_info.user_name) || '',
      words: x.total_word_num || 0
    };
  }

  async function fetchType(param, q, maxPages) {
    var out = { items: [], total: 0 };
    for (var p = 1; p <= maxPages; p++) {
      var u = BASE + '&page_no=' + p + '&page_count=12&' + param + '=' + encodeURIComponent(q);
      var d;
      try {
        var r = await fetch(u, { credentials: 'include' });
        var t = await r.text();
        d = JSON.parse(big(t));
      } catch (e) {
        return { error: '网络或解析错误（登录可能已过期，请重新登录短剧创作者中心）' };
      }
      if (d.code !== 0) return { error: d.message || ('code=' + d.code) };
      out.total = d.data.total;
      var arr = d.data.ip_list || [];
      for (var i = 0; i < arr.length; i++) {
        var x = arr[i];
        out.items.push({
          name: x.ip_name, author: x.author_name,
          book_id: String(x.ip_book_id), ip_id: String(x.ip_id),
          tier: x.ip_tier_level, score: x.book_score, words: x.word_num,
          status: x.creation_status, genre: x.ip_genre,
          cats: (x.category_list || '').split(',').filter(Boolean),
          picked: x.ip_selected_count, shelved: x.ip_shelved_count
        });
      }
      if (!arr.length || arr.length < 12 || out.items.length >= out.total) break;
    }
    return out;
  }

  function renderCard(it) {
    var card = el('div', 'background:#fff;border-radius:10px;padding:14px 16px;margin-bottom:10px;box-shadow:0 1px 3px rgba(0,0,0,.05);');
    var r1 = el('div', 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;');
    r1.appendChild(el('span', 'font-size:15px;font-weight:600;', it.name));
    var t = TIER[it.tier];
    if (t) r1.appendChild(el('span', 'font-size:12px;padding:2px 8px;border-radius:4px;font-weight:600;color:' + t[1] + ';background:' + t[2] + ';', t[0]));
    r1.appendChild(el('span', 'font-size:12px;background:#f2f3f5;color:#4e5969;border-radius:4px;padding:2px 8px;', (GENRE[it.genre] || ('体裁' + it.genre)) + ' · ' + (it.status === 0 ? '已完结' : it.status === 1 ? '连载中' : '状态' + it.status)));
    if (it.via) r1.appendChild(el('span', 'font-size:12px;background:#f2f3f5;color:#4e5969;border-radius:4px;padding:2px 8px;', '命中：' + it.via));
    var openBtn = el('button', 'margin-left:auto;height:26px;padding:0 10px;border:1px solid #165dff;background:#fff;color:#165dff;border-radius:6px;cursor:pointer;font-size:12px;flex-shrink:0;', '在后台打开');
    openBtn.title = '跳转到官网后台，可申请改编';
    openBtn.onclick = function () {
      location.href = 'https://www.shortdramas.com/page/copyright/ip/list?tab=comic_playlet_ip&page_no=1&search_keyword=' + it.book_id + '&search_type=novel_id';
    };
    r1.appendChild(openBtn);
    // 收藏 / 取消收藏（官网同源接口，可逆操作）
    var favBtn = el('button', 'height:26px;padding:0 10px;border:1px solid #ff7d00;background:#fff;color:#ff7d00;border-radius:6px;cursor:pointer;font-size:12px;flex-shrink:0;', '☆ 收藏');
    var favState = false;
    function paintFav() {
      favBtn.textContent = favState ? '★ 已收藏' : '☆ 收藏';
      favBtn.style.background = favState ? '#ff7d00' : '#fff';
      favBtn.style.color = favState ? '#fff' : '#ff7d00';
    }
    favBtn.onclick = async function () {
      if (favBtn.disabled) return;
      favBtn.disabled = true;
      var target = favState ? 0 : 1;
      try {
        var u = '/api/origin/cp/playlet/ip/collect/v:version/?op_channel=2&ip_adaptation_type=3&ip_id=' + encodeURIComponent(it.ip_id) + '&collect_status=' + target;
        var r = await fetch(u, { method: 'POST', credentials: 'include' });
        var d = JSON.parse(await r.text());
        if (d.code === 0) {
          favState = !favState;
          paintFav();
          status.textContent = (favState ? '已收藏' : '已取消收藏') + '：《' + it.name + '》（可在官网「收藏列表」查看）';
        } else {
          status.style.color = '#f53f3f';
          status.textContent = '收藏操作失败：' + (d.message || ('code=' + d.code)) + '（如反复失败请把此提示发给我）';
          setTimeout(function () { status.style.color = '#86909c'; }, 3000);
        }
      } catch (e) {
        status.style.color = '#f53f3f';
        status.textContent = '收藏操作网络错误（登录可能已过期）：' + e;
        setTimeout(function () { status.style.color = '#86909c'; }, 3000);
      } finally {
        favBtn.disabled = false;
      }
    };
    r1.appendChild(favBtn);
    card.appendChild(r1);

    var meta = el('div', 'margin-top:8px;font-size:13px;color:#4e5969;display:flex:gap:14px;flex-wrap:wrap;');
    function addMeta(label, val) {
      var s = el('span', '', '');
      s.appendChild(document.createTextNode(label + '：'));
      var b = el('b', 'font-weight:400;color:#1d2129;', val);
      s.appendChild(b);
      meta.appendChild(s);
      return b;
    }
    addMeta('作者', it.author);
    var bid = addMeta('小说ID', it.book_id);
    bid.style.color = '#165dff';
    bid.style.cursor = 'pointer';
    bid.title = '点击复制';
    bid.onclick = function () {
      try { navigator.clipboard.writeText(it.book_id); } catch (e) {}
      bid.textContent = '已复制 ✓';
      setTimeout(function () { bid.textContent = it.book_id; }, 1200);
    };
    addMeta('评分', fmtScore(it.score));
    addMeta('字数', fmtWords(it.words));
    addMeta('被挑选', (it.picked || 0) + ' 次');
    addMeta('已上架漫剧', (it.shelved || 0) + ' 部');
    card.appendChild(meta);

    if (it.cats && it.cats.length) {
      var cs = el('div', 'margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;');
      it.cats.forEach(function (c) { cs.appendChild(el('span', 'font-size:12px;background:#f2f3f5;color:#4e5969;border-radius:4px;padding:2px 8px;', c)); });
      card.appendChild(cs);
    }
    return card;
  }

  function renderItems(items) { items.forEach(function (it) { list.appendChild(renderCard(it)); }); }
  function renderEmpty(text) { list.appendChild(el('div', 'background:#fff;border-radius:10px;padding:40px;text-align:center;color:#86909c;', text)); }
  function renderNotice(text) { list.appendChild(el('div', 'background:#fff7e8;border:1px solid #ffd591;color:#874d00;padding:14px 16px;border-radius:10px;margin-bottom:10px;font-size:14px;line-height:1.8;word-break:break-all;', text)); }
  function renderSec(text) { list.appendChild(el('div', 'margin:16px 2px 10px;font-size:13px;color:#86909c;', text)); }

  // 短篇故事：先用 post_id 拿故事信息，再按解析出的小说ID（或书名兜底）查IP库
  async function searchStoryByPid(pid, fallbackTitle) {
    status.textContent = '检测到番茄短篇分享（帖子ID：' + pid + '），正在获取故事信息…';
    var st = await resolveStory(pid);
    var t = st.title || fallbackTitle || '';
    var info = '短篇《' + (t || '未知书名') + '》' + (st.author ? ' · 作者 ' + st.author : '') + (st.words ? ' · ' + fmtWords(st.words) : '');
    if (st.bookId) {
      await searchById(st.bookId, t, info + ' · 已解析出小说ID：' + st.bookId);
      return;
    }
    if (!t) {
      status.textContent = '';
      renderNotice('已获取短篇内容（帖子ID：' + pid + '），但该故事未关联书籍且未取到书名，请改用 IP名称/作者名 查询。');
      return;
    }
    status.textContent = info + ' · 该短篇未关联小说ID，改按书名《' + t + '》搜索…';
    var rt = await fetchType('book_name', t, 3);
    if (rt.error) throw rt.error;
    if (!rt.items.length) {
      status.textContent = info + ' · 未关联小说ID，且书名《' + t + '》不在漫剧IP库中';
      renderEmpty('没有找到匹配的IP');
      return;
    }
    status.textContent = info + ' · 未关联小说ID；以下为按书名《' + t + '》找到的相关书籍（可能不是同一本）：';
    renderItems(rt.items);
  }

  async function searchById(id, title, extraNote) {
    status.textContent = (extraNote || '按小说ID精确查询') + '，查询中…';
    var r = await fetchType('book_id', id, 1);
    if (r.error) throw r.error;
    if (!r.items.length) {
      if (title) {
        status.textContent = '该小说ID不在漫剧IP库中，改按书名《' + title + '》搜索…';
        var rn = await fetchType('book_name', title, 3);
        if (!rn.error && rn.items.length) {
          status.textContent = '小说ID ' + id + ' 不在漫剧IP库中（可能未被收录，无法申请改编）；以下为按书名《' + title + '》找到的相关书籍（可能不是同一本）：';
          renderItems(rn.items);
          return;
        }
      }
      status.textContent = '小说ID ' + id + ' 不在漫剧IP库中（可能未被收录，无法申请改编）';
      renderEmpty('该小说不在漫剧IP库中');
      return;
    }
    status.textContent = '按小说ID精确命中 ' + r.items.length + ' 条 · 标签为接口实时数据';
    renderItems(r.items);
  }

  async function search() {
    var q0 = input.value.trim();
    list.innerHTML = '';
    status.style.color = '#86909c';
    if (!q0) { status.style.color = '#f53f3f'; status.textContent = '请输入查询内容'; return; }
    goBtn.disabled = true;
    try {
      var p = parseInput(q0);

      // 0) 短篇故事分享：粘贴的完整链接/文本里带 post_id
      if (p.pid && (mode === 'auto' || mode === 'book_id')) {
        try {
          await searchStoryByPid(p.pid, p.title);
        } catch (e) {
          status.style.color = '#f53f3f';
          status.textContent = '短篇解析失败：' + e;
        }
        return;
      }

      // 1) 已含 book_id 的链接/文本，或纯数字ID
      if (p.bid && (mode === 'auto' || mode === 'book_id')) {
        await searchById(p.bid, p.title, q0 === p.bid ? '' : '已从分享链接/文本中提取小说ID：' + p.bid);
        return;
      }

      // 2) 番茄短链：自动跨域解析
      if (p.link && mode === 'auto') {
        status.textContent = '检测到番茄短链，正在跳转解析…';
        try {
          var rs = await resolveShortLink(p.link);
          if (rs.pid) {
            await searchStoryByPid(rs.pid, p.title);
            return;
          }
          if (rs.id) {
            await searchById(rs.id, p.title, '短链已解析出小说ID：' + rs.id);
            return;
          }
          status.textContent = '';
          renderNotice('短链未能解析出小说ID（落地页：' + rs.finalUrl + '）。请手动打开该短链，复制地址栏完整链接（含 book_id=...）后粘贴重试。');
        } catch (e) {
          status.textContent = '';
          renderNotice('短链解析失败：' + p.link + '。请手动打开该短链，复制跳转后的完整链接（含 book_id=...）粘贴回来重试。');
        }
        return;
      }

      // 3) 《书名》提取
      if (p.title && mode === 'auto' && !/^[\d\s]+$/.test(q0)) {
        status.textContent = '已提取书名《' + p.title + '》，查询中…';
        var rt = await fetchType('book_name', p.title, 3);
        if (rt.error) throw rt.error;
        status.textContent = '按书名《' + p.title + '》查询 · 共 ' + rt.items.length + ' 条 · 标签为接口实时数据';
        if (!rt.items.length) { renderEmpty('没有找到匹配的IP'); return; }
        renderItems(rt.items);
        return;
      }

      // 4) 常规模式
      var m = mode, results = [], note = '';
      if (m === 'auto') m = /^\d{10,}$/.test(q0) ? 'book_id' : 'both';
      if (m === 'book_id') {
        await searchById(q0, null, '');
        return;
      } else if (m ==== 'both') {
        status.textContent = '查询中…';
        var a = await fetchType('book_name', q0, 3);
        var b = await fetchType('author_name', q0, 3);
        if (a.error && b.error) throw a.error;
        var seen = new Map();
        var addAll = function (res, via) {          (res.items || []).forEach(function (it) {
            var k = it.ip_id;
            if (seen.has(k)) { seen.get(k).via += '+' + via; } else { seen.set(k, Object.assign({}, it, { via: via })); }
          });
        };
        addAll(a, '名称');
        addAll(b, '作者');
        results = Array.from(seen.values());
        note = '已同时按 IP名称+作者名 查询';
      } else {
        status.textContent = '查询中…';
        var rr = await fetchType(m, q0, 3);
        if (rr.error) throw rr.error;
        results = rr.items;
        note = m === 'book_name' ? '按IP名称查询' : '按作者名查询';
      }
      status.textContent = note + ' · 共 ' + results.length + ' 条 · 标签为接口实时数据';
      if (!results.length) { renderEmpty('没有找到匹配的IP'); return; }
      renderItems(results);
    } catch (e) {
      status.style.color = '#f53f3f';
      status.textContent = '查询失败：' + e;
    } finally {
      goBtn.disabled = false;
    }
  }

  goBtn.onclick = search;
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') search(); });

  // 从番茄分享页/书籍页跳转进来：自动填充并查询
  try {
    var mh = (location.hash || '').match(/manju_q=([^&]+)/);
    if (mh) {
      var qv = decodeURIComponent(mh[1]);
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e2) {}
      input.value = qv;
      openPanel();
      search();
    }
  } catch (e) {}
})();
