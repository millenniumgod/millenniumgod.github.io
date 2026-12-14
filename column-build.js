/* ============================================================
   column-build.js  —  노무 칼럼 정적 페이지 · 사이트맵 생성기
   ------------------------------------------------------------
   이 파일 하나가 "글 데이터(posts.json) → 정적 HTML / sitemap.xml"
   변환 규칙의 단일 원본입니다.

   · column.html 관리자 에디터(브라우저)가 글을 저장할 때 사용
   · node scripts/build-columns.js 로 전체 페이지를 일괄 생성할 때 사용
   두 경로가 같은 코드를 쓰므로 결과물은 항상 동일합니다.
   ============================================================ */
(function (global) {
  'use strict';

  var SITE        = 'https://laborcnl.com';
  var GA_MEASUREMENT_ID = 'G-VKT1VQYK1P';   /* GA4 측정 ID (analytics.google.com) */
  /* 조회수 카운터(Google Apps Script 웹 앱). 방문 시 op=hit 으로 +1, 관리자 화면만 op=list 로 읽는다. */
  var VIEW_COUNTER_URL = 'https://script.google.com/macros/s/AKfycbxUhJqCquNVqTh7eCMJhUpr7qW9rINEYWtaQbamL4Ypby0epA2zE9yCLDQFbLTfaHpZPw/exec';
  var SITE_NAME   = '노무법인 C&L';
  var AUTHOR_NAME = '이상호';
  var AUTHOR_ROLE = '공인노무사';
  /* posts.json의 author가 이 값이면 사이트 기본 작성자(이상호 공인노무사)로 표시 */
  var ADMIN_AUTHORS = ['관리자', 'admin', 'Admin', 'ADMIN', 'administrator'];
  /* 목록 화면(column.html)의 작성자 열은 글별 author와 무관하게 항상 이 이름으로 표시한다.
     (상세 페이지 /column/post-{n}.html 의 작성자 표기와 본문은 글별 author를 그대로 쓴다.) */
  var LIST_AUTHOR  = '관리자';
  var OG_FALLBACK = SITE + '/og-thumbnail.png';
  var COLUMN_DIR  = 'column';
  var SITEMAP_FILE = 'sitemap.xml';
  var RSS_FILE    = 'rss.xml';
  var RSS_TITLE   = '노무법인 C&L 노무 칼럼';
  var RSS_DESC    = '공인노무사가 직접 쓰는 기업 인사노무·노동법 실무 칼럼';

  /* 사이트맵에 항상 포함하는 고정 페이지 */
  var STATIC_PAGES = [
    { loc: '/',              changefreq: 'monthly', priority: '1.0', lastmod: '2026-12-11' },
    { loc: '/about.html',    changefreq: 'yearly',  priority: '0.7', lastmod: '2026-12-11' },
    { loc: '/director.html', changefreq: 'yearly',  priority: '0.6', lastmod: '2026-12-11' },
    { loc: '/service.html',  changefreq: 'monthly', priority: '0.9', lastmod: '2026-12-11' },
    /* 목록 페이지의 lastmod 는 가장 최근 글 날짜로 자동 계산한다 */
    { loc: '/column.html',   changefreq: 'weekly',  priority: '0.8', lastmod: '' },
    { loc: '/clients.html',  changefreq: 'yearly',  priority: '0.5', lastmod: '2026-12-11' },
    { loc: '/contact.html',  changefreq: 'yearly',  priority: '0.7', lastmod: '2026-12-11' }
  ];

  /* 글 하단 관련 서비스 안내 (카테고리별) */
  var CTA = {
    '노동법 이슈': {
      title: '인사노무 자문 · 노동위원회 대응',
      text: '칼럼에서 다룬 쟁점은 사업장의 사실관계에 따라 결론이 달라질 수 있습니다. 근로계약서, 취업규칙, 징계·해고 절차를 함께 점검하고 싶으시면 문의해 주세요.'
    },
    'HR 실무': {
      title: 'HR 컨설팅 · 인사제도 정비',
      text: '채용·평가·보상·조직문화까지 인사제도 전반을 사업장 규모에 맞게 설계합니다. 필요한 부분만 골라 자문받으실 수 있습니다.'
    },
    '노동위원회': {
      title: '노동위원회 대응 · 부당해고 구제절차',
      text: '구제신청서 작성부터 심문회의 대응까지, 노동위원회 절차 전반을 함께 준비합니다.'
    },
    '임금·퇴직금': {
      title: '임금체계 · 퇴직금 정산 자문',
      text: '통상임금·평균임금 산정, 수당 설계, 퇴직금 정산 등 임금 관련 쟁점을 점검해 드립니다.'
    },
    'ESG': {
      title: 'ESG · 노동 인권 컨설팅',
      text: '공급망 실사, 노동 인권 리스크 점검 등 ESG 대응 체계를 사업장 규모에 맞게 준비합니다.'
    },
    '기타': {
      title: '노무 컨설팅',
      text: '개별 사안에 맞춘 자문이 필요하시면 상담을 신청해 주세요. 공인노무사가 직접 답변드립니다.'
    }
  };

  var SITE_KEYWORDS = '노무법인, 공인노무사, 노동법, 노동위원회, 부당해고, 임금, HR컨설팅, 이상호 노무사';

  /* ────────────────────────── 유틸 ────────────────────────── */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeJson(obj) {
    return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
  }

  function slugify(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  /* 파일명 규칙: 저장된 filename 우선, 없으면 post-{id}[-{slug}].html */
  function filenameFor(post) {
    post = post || {};
    if (post.filename) return String(post.filename).replace(/^\/+/, '');
    var slug = slugify(post.slug);
    return 'post-' + (post.id == null ? '' : post.id) + (slug ? '-' + slug : '') + '.html';
  }

  function columnPath(post) { return COLUMN_DIR + '/' + filenameFor(post); }
  function columnUrl(post)  { return SITE + '/' + columnPath(post); }

  /* 글별 작성자 정보.
     author가 '관리자'거나 비어 있으면 기존과 똑같이 사이트 기본 작성자를 쓰고,
     '배한수 노무사'처럼 구체적 이름이면 그 이름을 메타·JSON-LD·본문 머리에 표시한다. */
  function authorInfo(post) {
    var raw = String((post && post.author) || '').trim();
    if (!raw || ADMIN_AUTHORS.indexOf(raw) !== -1) {
      return {
        name: AUTHOR_NAME,
        jobTitle: AUTHOR_ROLE,
        metaAuthorHtml: AUTHOR_NAME + ' ' + AUTHOR_ROLE,
        ogAuthor: AUTHOR_NAME,
        bylineHtml: SITE_NAME
      };
    }
    var m = /^(.+?)\s+(공인노무사|노무사|변호사|교수|연구위원)$/.exec(raw);
    return {
      name: m ? m[1] : raw,
      jobTitle: m ? m[2] : '',
      metaAuthorHtml: esc(raw),
      ogAuthor: raw,
      bylineHtml: esc(raw)
    };
  }

  /* '2026.12.07' → '2026-12-07' (ISO 8601 date) */
  function dateISO(post) {
    var d = String((post && post.date) || '').trim();
    var m = /^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})$/.exec(d);
    if (m) {
      return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    }
    var t = new Date();
    return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  }

  /* HTML → 평문 */
  function plainText(html) {
    var s = String(html || '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|h[1-6]|li|tr|td|th|table|section|article)>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;|&#160;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(Number(d)); })
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  }

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\s<>《》〈〉\[\](){}"'“”‘’·:：,;.\-–—…!?！？、]/g, '');
  }

  /* 본문 첫머리에 제목이 그대로 반복되면 잘라냄 */
  function stripTitleOnce(text, title) {
    var tn = norm(title);
    if (!tn || tn.length < 5) return text;
    if (norm(text.slice(0, tn.length + 20)).indexOf(tn) !== 0) return text;
    var count = 0, i = 0;
    for (; i < text.length && count < tn.length; i++) { if (norm(text.charAt(i))) count++; }
    return text.slice(i);
  }

  /* 본문 첫머리의 제목 반복 · 꾸밈 기호 · 필자 서명(예: "이경주 책임노무사")을 걷어냄 */
  function cleanLead(text, title) {
    var t = text;
    for (var pass = 0; pass < 4; pass++) {
      var before = t;
      t = stripTitleOnce(t, title)
        .replace(/^[\s?!.?>»》】\]\):：,;·\-–—']+/, '')
        .replace(/^\d{1,2}[.)]\s+/, '')
        .replace(/^[가-힣]{2,4}\s*(?:책임|수석|대표|파트너|선임|전문)\s*노무사\s*/, '')
        .replace(/^(?:책임|수석|대표|파트너|선임|전문)\s*노무사\s*[가-힣]{2,4}\s*/, '')
        .replace(/^[가-힣]{2,4}\s+노무사\s*/, '')
        .trim();
      if (t === before) break;
    }
    return t;
  }

  function splitSentences(text) {
    var out = [], buf = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      buf += ch;
      if ('。？！?!.'.indexOf(ch) > -1) {
        var nxt = text.charAt(i + 1);
        if (nxt === '' || nxt === ' ' || nxt === '\u00a0' || nxt === '"' || nxt === '”' || nxt === ')' || nxt === '」') {
          out.push(buf); buf = '';
        }
      }
    }
    if (buf.trim()) out.push(buf);
    return out.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function truncate(s, max) {
    if (s.length <= max) return s;
    var cut = s.slice(0, max - 1);
    var sp = cut.lastIndexOf(' ');
    if (sp > max * 0.6) cut = cut.slice(0, sp);
    return cut.replace(/[\s,·:;]+$/, '') + '…';
  }

  /* 메타 description: 90~110자 */
  function excerpt(body, title) {
    var text = cleanLead(plainText(body), title);
    var MIN = 90, MAX = 110;
    var sentences = splitSentences(text);
    var out = '';
    for (var i = 0; i < sentences.length && i < 8; i++) {
      var s = sentences[i];
      if (!s) continue;
      if (!out) {
        out = s;
      } else if (out.length + 1 + s.length <= MAX) {
        out += ' ' + s;
      } else if (out.length < MIN) {
        out = truncate(out + ' ' + s, MAX);
        break;
      } else {
        break;
      }
      if (out.length >= MIN) break;
    }
    if (!out) return truncate(text, MAX);
    if (out.length > MAX) out = truncate(out, MAX);
    if (out.length < 40) out = truncate(text, MAX);
    return out.replace(/\s{2,}/g, ' ').replace(/\s+([”’"])/g, '$1').trim();
  }

  /* 본문 이미지·링크 경로를 /column/ 하위에서도 안전한 절대경로로 */
  function bodyForPage(body) {
    var html = String(body || '');
    html = html.replace(
      /(src|href)="https?:\/\/raw\.githubusercontent\.com\/millenniumgod\/millenniumgod\.github\.io\/[^\/"]+\/([^"]+)"/g,
      '$1="/$2"'
    );
    html = html.replace(/(src|href)="(?:\.\.\/|\.\/)?images\//g, '$1="/images/');
    return html;
  }

  /* 대표 이미지 */
  function ogImage(body) {
    var m = /<img[^>]+src="([^"]+)"/i.exec(String(body || ''));
    if (m) {
      var src = m[1];
      var raw = /^https?:\/\/raw\.githubusercontent\.com\/millenniumgod\/millenniumgod\.github\.io\/[^\/]+\/(.+)$/.exec(src);
      if (raw) return SITE + '/' + raw[1];
      if (/^https?:\/\//.test(src)) return src;
      if (/^\/?(?:\.\/)?images\//.test(src)) return SITE + '/' + src.replace(/^\.?\//, '');
    }
    return OG_FALLBACK;
  }

  /* 글 공유 버튼과 출처 표기 안내 */
  function buildShareBlock(post) {
    var url   = columnUrl(post);
    var title = String(post.title || '');
    return '      <section class="article-share" aria-label="글 공유">\n'
      + '        <div class="article-share-btns">\n'
      + '          <button type="button" class="share-btn" id="cnlShareBtn" data-url="' + esc(url) + '" data-title="' + esc(title) + '">공유하기</button>\n'
      + '          <button type="button" class="share-btn" id="cnlCopyBtn" data-url="' + esc(url) + '">링크 복사</button>\n'
      + '        </div>\n'
      + '        <p class="article-share-note" id="cnlShareNote" role="status" aria-live="polite"></p>\n'
      + '      </section>\n'
      + '      <p class="article-copyright">본 칼럼은 출처(노무법인 C&amp;L, https://laborcnl.com)를 명시하시면 자유롭게 퍼가거나 공유하실 수 있습니다.</p>\n\n';
  }

  function buildShareScript(post) {
    var url   = columnUrl(post);
    var title = String(post.title || '');
    return `  <!-- 글 공유 -->
  <script>
  (function () {
    var SHARE_URL = ${JSON.stringify(url)};
    var SHARE_TITLE = ${JSON.stringify(title)};
    var note = document.getElementById('cnlShareNote');
    var copyBtn = document.getElementById('cnlCopyBtn');
    var shareBtn = document.getElementById('cnlShareBtn');
    var timer = null;
    function say(msg) {
      if (!note) return;
      note.textContent = msg;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { note.textContent = ''; }, 4000);
    }
    function legacyCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    function copy() {
      function done(ok) {
        say(ok ? '링크가 복사되었습니다.' : '링크를 복사하지 못했습니다. 주소창의 주소를 복사해 주세요.');
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(SHARE_URL).then(function () { done(true); }, function () { done(legacyCopy(SHARE_URL)); });
      } else {
        done(legacyCopy(SHARE_URL));
      }
    }
    if (copyBtn) copyBtn.addEventListener('click', copy);
    if (shareBtn) shareBtn.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: SHARE_TITLE, text: '노무법인 C&L 칼럼: ' + SHARE_TITLE, url: SHARE_URL }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copy();
        });
      } else {
        copy();
      }
    });
  })();
  </script>`;
  }

  /* 조회수 집계 스크립트. 화면에는 어떤 숫자도 그리지 않고 방문만 카운터로 보낸다.
     같은 탭 세션에서 새로고침해도 한 번만 집계한다(sessionStorage). */
  function buildViewScript(post) {
    var pid = 'post-' + String(post && post.id != null ? post.id : '');
    return `  <!-- 조회수 집계 (화면에 표시하지 않음) -->
  <script>
  (function () {
    var POST_ID = '${pid}';
    var COUNTER = '${VIEW_COUNTER_URL}';
    try {
      if (sessionStorage.getItem('cnl_view_' + POST_ID)) return;
      sessionStorage.setItem('cnl_view_' + POST_ID, '1');
    } catch (e) {}
    var url = COUNTER + '?op=hit&id=' + encodeURIComponent(POST_ID) + '&t=' + Date.now();
    try {
      fetch(url, { mode: 'no-cors', keepalive: true, cache: 'no-store' });
    } catch (e) {
      var im = new Image();
      im.src = url;
    }
  })();
  </script>`;
  }

  function sortDesc(posts) {
    return posts.slice().sort(function (a, b) { return (b.id || 0) - (a.id || 0); });
  }

  function neighbor(post, posts, dir) {
    var list = posts.slice().sort(function (a, b) { return (a.id || 0) - (b.id || 0); });
    var idx = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].id === post.id) { idx = i; break; } }
    if (idx < 0) return null;
    return list[idx + (dir < 0 ? -1 : 1)] || null;
  }

  function relatedPosts(post, posts, n) {
    return sortDesc(posts.filter(function (p) {
      return p.id !== post.id && p.cat === post.cat;
    })).slice(0, n);
  }

  /* ────────────────────────── 공통 마크업 ────────────────────────── */

  var NAV_HEADER = `<header class="nav-header scrolled" id="navbar">
    <div class="nav-inner">
      <a href="/index.html" class="logo">
        <img src="/logo_transparent.png" alt="노무법인 C&amp;L" style="height:44px;width:auto;display:block"/>
      </a>
      <nav class="nav-links">
        <a href="/index.html" class="nav-link">Home</a>
        <div class="nav-dropdown"><a class="nav-link" style="cursor:default">About Us ▾</a><div class="dropdown-menu"><div class="dropdown-menu-inner"><a href="/about.html">법인 소개</a><a href="/director.html">대표자 소개</a></div></div></div>
        <a href="/service.html" class="nav-link">Service</a>
        <a href="/column.html" class="nav-link active">Column</a>
        <a href="/clients.html" class="nav-link">Clients</a>
        <a href="/contact.html" class="nav-link">Contact</a>
        <a href="https://client.laborcnl.com" class="nav-link" target="_blank" rel="noopener">고객사 전용</a>
      </nav>
      <button class="hamburger" id="hamburger"><span></span><span></span><span></span></button>
    </div>
    <div class="mobile-menu" id="mobileMenu">
      <a href="/index.html" class="mob-link">Home</a>
      <a href="/about.html" class="mob-link">About Us — 법인 소개</a><a href="/director.html" class="mob-link">About Us — 대표자 소개</a>
      <a href="/service.html" class="mob-link">Service</a>
      <a href="/column.html" class="mob-link">Column</a>
      <a href="/clients.html" class="mob-link">Clients</a>
      <a href="/contact.html" class="mob-link">Contact</a>
      <a href="https://client.laborcnl.com" class="mob-link" target="_blank" rel="noopener">고객사 전용</a>
    </div>
  </header>`;

  var LEGAL_MODALS = `<div id="privacyModal" style="display:none;position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:99999;align-items:flex-start;justify-content:center;padding:40px 20px;overflow-y:auto">
    <div style="background:#fff;max-width:680px;width:100%;padding:48px 40px;position:relative;margin:auto">
      <button onclick="document.getElementById('privacyModal').style.display='none'" style="position:absolute;top:16px;right:20px;background:none;border:none;font-size:26px;cursor:pointer;color:#9ca3af;line-height:1">×</button>
      <div style="font-size:11px;letter-spacing:.2em;color:#1e4fa0;margin-bottom:10px;text-transform:uppercase">Legal Notice</div>
      <h2 style="font-family:'Cormorant Garamond',serif;font-size:26px;font-weight:500;color:#1a3f7a;margin-bottom:28px;padding-bottom:16px;border-bottom:1px solid rgba(13,27,42,.1)">개인정보처리방침</h2>
      <div style="font-size:14px;color:#374151;line-height:2">
        <p style="margin-bottom:20px">노무법인 C&amp;L(이하 "법인")은 이용자의 개인정보를 소중히 여기며, 「개인정보 보호법」 및 관련 법령을 준수합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">1. 수집하는 개인정보 항목</h4>
        <p style="margin-bottom:16px">성함, 연락처, 이메일 주소, 문의 내용</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">2. 개인정보 수집 및 이용 목적</h4>
        <p style="margin-bottom:16px">상담 문의 접수 및 답변, 서비스 안내</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">3. 개인정보 보유 및 이용 기간</h4>
        <p style="margin-bottom:16px">상담 완료 후 3년간 보관 후 파기. 단, 관련 법령에 따라 보존이 필요한 경우 해당 기간 동안 보관합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">4. 개인정보의 제3자 제공</h4>
        <p style="margin-bottom:16px">법인은 이용자의 동의 없이 개인정보를 제3자에게 제공하지 않습니다. 다만, 법령의 규정에 의한 경우는 예외로 합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">5. 개인정보 파기</h4>
        <p style="margin-bottom:16px">보유 기간 경과 또는 처리 목적 달성 후 지체 없이 해당 개인정보를 파기합니다. 전자적 파일은 복구 불가능한 방법으로 영구 삭제하며, 출력물은 분쇄 또는 소각합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">6. 이용자의 권리</h4>
        <p style="margin-bottom:16px">이용자는 언제든지 개인정보 열람, 수정, 삭제, 처리정지를 요구할 수 있습니다. 관련 문의는 아래 연락처로 해주시기 바랍니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">7. 개인정보 보호책임자</h4>
        <p style="margin-bottom:16px">담당: 노무법인 C&amp;L 대표<br/>이메일: cnlcg@cnlcg.co.kr<br/>전화: 02-2135-9391</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">8. 시행일</h4>
        <p>본 방침은 2024년 1월 1일부터 시행됩니다.</p>
      </div>
      <div style="text-align:right;margin-top:32px">
        <button onclick="document.getElementById('privacyModal').style.display='none'" style="padding:12px 32px;background:#1a3f7a;color:#fff;border:none;font-size:13px;font-weight:700;cursor:pointer;letter-spacing:.08em">확인</button>
      </div>
    </div>
  </div>

  <div id="termsModal" style="display:none;position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:99999;align-items:flex-start;justify-content:center;padding:40px 20px;overflow-y:auto">
    <div style="background:#fff;max-width:680px;width:100%;padding:48px 40px;position:relative;margin:auto">
      <button onclick="document.getElementById('termsModal').style.display='none'" style="position:absolute;top:16px;right:20px;background:none;border:none;font-size:26px;cursor:pointer;color:#9ca3af;line-height:1">×</button>
      <div style="font-size:11px;letter-spacing:.2em;color:#1e4fa0;margin-bottom:10px;text-transform:uppercase">Legal Notice</div>
      <h2 style="font-family:'Cormorant Garamond',serif;font-size:26px;font-weight:500;color:#1a3f7a;margin-bottom:28px;padding-bottom:16px;border-bottom:1px solid rgba(13,27,42,.1)">이용약관</h2>
      <div style="font-size:14px;color:#374151;line-height:2">
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:0 0 8px">제1조 (목적)</h4>
        <p style="margin-bottom:20px">본 약관은 노무법인 C&amp;L(이하 "법인")이 운영하는 웹사이트(laborcnl.com, 이하 "사이트")의 이용에 관한 조건 및 절차, 법인과 이용자 간의 권리·의무 및 책임 사항을 규정함을 목적으로 합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">제2조 (약관의 효력 및 변경)</h4>
        <p style="margin-bottom:20px">본 약관은 사이트에 게시함으로써 효력이 발생합니다. 법인은 합리적인 사유가 있는 경우 약관을 변경할 수 있으며, 변경된 약관은 사이트에 공지합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">제3조 (서비스의 제공)</h4>
        <p style="margin-bottom:20px">법인은 이용자에게 노무·인사·조직 컨설팅 관련 정보 제공 및 상담 문의 접수 서비스를 제공합니다. 서비스는 연중무휴 24시간 제공을 원칙으로 하되, 시스템 점검 등 필요한 경우 일시 중단될 수 있습니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">제4조 (이용자의 의무)</h4>
        <p style="margin-bottom:20px">이용자는 사이트 이용 시 다음 행위를 하여서는 안 됩니다.<br/>① 타인의 정보 도용<br/>② 법인의 저작권 등 지적재산권 침해<br/>③ 사이트 운영을 방해하는 행위<br/>④ 기타 관련 법령에 위반되는 행위</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">제5조 (책임의 한계)</h4>
        <p style="margin-bottom:20px">사이트에 게시된 정보는 일반적인 참고 목적으로 제공되며, 개별 사안에 대한 법률적 조언을 구성하지 않습니다. 구체적인 사안에 대하여는 반드시 전문가의 직접 상담을 받으시기 바랍니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">제6조 (저작권)</h4>
        <p style="margin-bottom:20px">사이트 내 모든 콘텐츠(텍스트, 이미지, 로고 등)의 저작권은 법인에 귀속됩니다. 사전 서면 동의 없이 무단 복제, 배포, 전송을 금지합니다.</p>
        <h4 style="font-size:15px;font-weight:700;color:#1a3f7a;margin:20px 0 8px">제7조 (준거법 및 관할)</h4>
        <p>본 약관은 대한민국 법령에 따라 해석되며, 분쟁 발생 시 서울중앙지방법원을 전속 관할 법원으로 합니다.</p>
      </div>
      <div style="text-align:right;margin-top:32px">
        <button onclick="document.getElementById('termsModal').style.display='none'" style="padding:12px 32px;background:#1a3f7a;color:#fff;border:none;font-size:13px;font-weight:700;cursor:pointer;letter-spacing:.08em">확인</button>
      </div>
    </div>
  </div>`;

  var FOOTER = `<footer class="footer">
    <div class="container">
      <div class="footer-grid" style="grid-template-columns:1.6fr 2fr 1fr 1fr">
        <div class="footer-brand">
          <img src="/logo_white.png" alt="노무법인 C&amp;L" class="footer-logo-img" style="height:40px;width:auto;display:block;margin-bottom:12px"/>
          <p>노동의 가치를 법으로 증명합니다.</p>
          <p class="footer-copy">©2018 노무법인 C&amp;L. ALL RIGHTS RESERVED.</p>
        </div>
        <div class="footer-links">
          <h4>서비스</h4>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 8px">
            <a href="/service.html">인사노무 자문</a>
            <a href="/service.html">노동위원회 대응</a>
            <a href="/service.html">노동청 대응</a>
            <a href="/service.html">HR 컨설팅</a>
            <a href="/service.html">노무 컨설팅</a>
            <a href="/service.html">산업재해보상</a>
            <a href="/service.html">산업안전보건 대응</a>
            <a href="/service.html">ESG 컨설팅</a>
            <a href="/service.html">교육 / 강의</a>
          </div>
        </div>
        <div class="footer-links">
          <h4>정보</h4>
          <a href="/about.html">About Us</a>
          <a href="/column.html">Column</a>
          <a href="/clients.html">Clients</a>
          <a href="/contact.html">Contact</a>
        </div>
        <div class="footer-links">
          <h4>법적 고지</h4>
          <a href="#" onclick="event.preventDefault();var m=document.getElementById('privacyModal');m.style.display='flex'">개인정보처리방침</a>
          <a href="#" onclick="event.preventDefault();var m=document.getElementById('termsModal');m.style.display='flex'">이용약관</a>
        </div>
      </div>
    </div>
  </footer>`;

  var ARTICLE_CSS = `body { background:#f5f0e8; }
    .board-hero { background:#0d1b2a; padding:72px 0 48px; }
    .board-hero .section-label { color:#c9a84c; }
    .board-hero-title { font-family:'Cormorant Garamond',serif; font-size:2.6rem; font-weight:400; color:#fff; margin-top:8px; line-height:1.2; }
    .board-body { max-width:900px; margin:0 auto; padding:40px 32px 80px; }
    .article-crumb { font-size:12px; color:#9ca3af; margin-bottom:16px; }
    .article-crumb a { color:#6b7280; text-decoration:none; }
    .article-crumb a:hover { color:#0d1b2a; }
    .article-crumb span { margin:0 4px; }
    .article-crumb .current { color:#0d1b2a; }
    .post-view-wrap { background:#fff; padding:48px; }
    .pv-cat { font-size:10px; font-weight:700; letter-spacing:.15em; color:#c9a84c; text-transform:uppercase; margin-bottom:10px; }
    .pv-title { font-family:'Cormorant Garamond',serif; font-size:2rem; font-weight:500; color:#0d1b2a; line-height:1.45; margin:0 0 12px; }
    .pv-meta { font-size:13px; color:#9ca3af; margin-bottom:32px; padding-bottom:24px; border-bottom:1px solid rgba(13,27,42,.08); }
    .pv-body { font-size:15px; line-height:2; color:#374151; margin-bottom:40px; overflow-wrap:break-word; }
    .pv-body img { max-width:100%; height:auto; }
    .article-cta { border:1px solid rgba(13,27,42,.1); background:#fafaf4; padding:28px 32px; margin:0 0 40px; }
    .article-cta h2 { font-family:'Noto Serif KR',serif; font-size:16px; font-weight:600; color:#0d1b2a; margin:0 0 8px; }
    .article-cta p { font-size:14px; line-height:1.8; color:#6b7280; margin:0 0 14px; }
    .article-cta a { display:inline-block; font-size:13px; font-weight:600; color:#0d1b2a; text-decoration:none; border-bottom:1px solid #c9a84c; margin-right:18px; padding-bottom:2px; }
    .article-cta a:hover { color:#c9a84c; }
    .article-share { display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px; margin:0 0 12px; }
    .article-share-btns { display:flex; gap:8px; }
    .share-btn { font-size:12px; font-weight:600; color:#374151; background:#fff; border:1px solid rgba(13,27,42,.18); padding:8px 16px; cursor:pointer; transition:color .15s,border-color .15s; }
    .share-btn:hover { color:#0d1b2a; border-color:#0d1b2a; }
    .share-btn:active { background:#f5f0e8; }
    .article-share-note { font-size:12px; color:#6b7280; margin:0; }
    .article-copyright { font-size:12px; line-height:1.8; color:#9ca3af; margin:0 0 32px; padding-bottom:24px; border-bottom:1px solid rgba(13,27,42,.08); }
    .article-related { margin:0 0 36px; }
    .article-related h2 { font-size:12px; font-weight:700; letter-spacing:.12em; color:#9ca3af; text-transform:uppercase; margin:0 0 12px; }
    .article-related ul { list-style:none; margin:0; padding:0; }
    .article-related li { border-bottom:1px solid rgba(13,27,42,.06); }
    .article-related a { display:block; padding:10px 0; font-size:14px; color:#374151; text-decoration:none; }
    .article-related a:hover { color:#c9a84c; }
    .article-nav { display:flex; flex-wrap:wrap; gap:16px; align-items:flex-start; justify-content:space-between; margin-top:32px; padding-top:20px; border-top:1px solid rgba(13,27,42,.08); }
    .pv-back { display:inline-block; font-size:13px; color:#6b7280; text-decoration:none; border-bottom:1px solid #9ca3af; padding-bottom:2px; }
    .pv-back:hover { color:#0d1b2a; border-color:#0d1b2a; }
    .article-pn { display:flex; flex-direction:column; gap:6px; text-align:right; }
    .article-pn a { display:block; font-size:13px; color:#6b7280; text-decoration:none; }
    .article-pn a:hover { color:#0d1b2a; }
    .article-pn span { display:inline-block; font-size:10px; font-weight:700; letter-spacing:.1em; color:#c9a84c; margin-right:6px; text-transform:uppercase; }
    @media(max-width:700px){
      .board-hero { padding:64px 0 32px; }
      .board-hero-title { font-size:1.9rem; }
      .board-body { padding:28px 18px 60px; }
      .post-view-wrap { padding:24px 18px; }
      .pv-title { font-size:1.5rem; }
      .article-pn { text-align:left; width:100%; }
    }`;

  /* ────────────────────────── 생성기 ────────────────────────── */

  function buildColumnHtml(post, allPosts) {
    var posts   = (Array.isArray(allPosts) && allPosts.length) ? allPosts : [post];
    var title   = String(post.title || '');
    var cat     = String(post.cat || '기타');
    var desc    = excerpt(post.body, title);
    var url     = columnUrl(post);
    var img     = ogImage(post.body);
    var iso     = dateISO(post);
    var dateTxt = String(post.date || iso);
    var body    = bodyForPage(post.body);
    var prev    = neighbor(post, posts, -1);
    var next    = neighbor(post, posts, 1);
    var related = relatedPosts(post, posts, 3);
    var cta     = CTA[cat] || CTA['기타'];
    var who     = authorInfo(post);
    var shareHtml = buildShareBlock(post);

    var ldArticle = safeJson({
      '@context': 'https://schema.org',
      '@type': 'Article',
      'mainEntityOfPage': { '@type': 'WebPage', '@id': url },
      'headline': title,
      'description': desc,
      'image': [img],
      'datePublished': iso,
      'dateModified': iso,
      'author': {
        '@type': 'Person',
        'name': who.name,
        'jobTitle': who.jobTitle,
        'worksFor': { '@type': 'Organization', 'name': SITE_NAME }
      },
      'publisher': {
        '@type': 'Organization',
        'name': SITE_NAME,
        'logo': { '@type': 'ImageObject', 'url': SITE + '/logo_transparent.png' }
      },
      'articleSection': cat,
      'inLanguage': 'ko-KR'
    });

    var ldCrumb = safeJson({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': '홈', 'item': SITE + '/' },
        { '@type': 'ListItem', 'position': 2, 'name': '노무 칼럼', 'item': SITE + '/column.html' },
        { '@type': 'ListItem', 'position': 3, 'name': title, 'item': url }
      ]
    });

    var relatedHtml = '';
    if (related.length) {
      relatedHtml = '      <section class="article-related">\n'
        + '        <h2>같은 주제의 칼럼</h2>\n'
        + '        <ul>\n'
        + related.map(function (r) {
            return '          <li><a href="/' + esc(columnPath(r)) + '">' + esc(r.title) + '</a></li>';
          }).join('\n')
        + '\n        </ul>\n'
        + '      </section>\n\n';
    }

    var pnHtml = '';
    if (prev || next) {
      if (prev) pnHtml += '          <a href="/' + esc(columnPath(prev)) + '"><span>Prev</span>' + esc(prev.title) + '</a>';
      if (next) pnHtml += (prev ? '\n' : '') + '          <a href="/' + esc(columnPath(next)) + '"><span>Next</span>' + esc(next.title) + '</a>';
      pnHtml = '        <div class="article-pn">\n' + pnHtml + '\n        </div>\n';
    }

    return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8"/>
  <!-- Google tag (gtag.js) - GA4 -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${GA_MEASUREMENT_ID}');
  </script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${esc(title)} | 노무법인 C&amp;L</title>
  <!-- SEO -->
  <meta name="description" content="${esc(desc)}"/>
  <meta name="keywords" content="${esc(cat)}, ${SITE_KEYWORDS}"/>
  <meta name="author" content="${who.metaAuthorHtml}, ${SITE_NAME}"/>
  <meta name="robots" content="index, follow, max-image-preview:large"/>
  <link rel="canonical" href="${esc(url)}"/>
  <link rel="alternate" type="application/rss+xml" title="${xmlText(RSS_TITLE)}" href="${SITE}/${RSS_FILE}"/>
  <!-- Open Graph -->
  <meta property="og:type" content="article"/>
  <meta property="og:title" content="${esc(title)}"/>
  <meta property="og:description" content="${esc(desc)}"/>
  <meta property="og:url" content="${esc(url)}"/>
  <meta property="og:image" content="${esc(img)}"/>
  <meta property="og:locale" content="ko_KR"/>
  <meta property="og:site_name" content="${SITE_NAME}"/>
  <meta property="article:published_time" content="${iso}"/>
  <meta property="article:section" content="${esc(cat)}"/>
  <meta property="article:author" content="${esc(who.ogAuthor)}"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:title" content="${esc(title)}"/>
  <meta name="twitter:description" content="${esc(desc)}"/>
  <meta name="twitter:image" content="${esc(img)}"/>
  <!-- 구조화 데이터 -->
  <script type="application/ld+json">
${ldArticle}
  </script>
  <script type="application/ld+json">
${ldCrumb}
  </script>
  <link rel="stylesheet" href="/style.css"/>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@300;400;600;700&family=Noto+Sans+KR:wght@300;400;500;700&family=Cormorant+Garamond:ital,wght@0,300;0,500;0,600;1,300;1,500&display=swap" rel="stylesheet">
  <style>
    ${ARTICLE_CSS.replace(/\n\s*/g, '\n    ')}
  </style>
</head>
<body>

  <!-- NAV -->
  ${NAV_HEADER.replace(/\n/g, '\n  ')}

  <!-- 헤더 -->
  <div class="board-hero">
    <div class="container">
      <div class="section-label">Column</div>
      <div class="board-hero-title">노무 칼럼</div>
    </div>
  </div>

  <!-- 본문 -->
  <div class="board-body">
    <nav class="article-crumb" aria-label="현재 위치">
      <a href="/index.html">홈</a><span>›</span><a href="/column.html">노무 칼럼</a><span>›</span><span class="current">${esc(cat)}</span>
    </nav>

    <article class="post-view-wrap">
      <div class="pv-cat">${esc(cat)}</div>
      <h1 class="pv-title">${esc(title)}</h1>
      <div class="pv-meta">${who.bylineHtml} · ${esc(dateTxt)}</div>

      <div class="pv-body">
${body}
      </div>

      <section class="article-cta">
        <h2>${esc(cta.title)}</h2>
        <p>${esc(cta.text)}</p>
        <a href="/service.html">서비스 안내 보기 →</a><a href="/contact.html">상담 문의하기 →</a>
      </section>

${shareHtml}${relatedHtml}      <div class="article-nav">
        <a class="pv-back" href="/column.html">← 목록으로</a>
${pnHtml}      </div>
    </article>
  </div>

  ${LEGAL_MODALS.replace(/\n/g, '\n  ')}

${FOOTER.replace(/\n/g, '\n  ')}

  <script src="/script.js"></script>

${buildShareScript(post)}

${buildViewScript(post)}
</body>
</html>
`;
  }

  function buildSitemap(posts) {
    var lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
    var newest = sortDesc(posts || [])[0];
    STATIC_PAGES.forEach(function (p) {
      var lastmod = p.lastmod;
      if (p.loc === '/column.html' && newest) lastmod = dateISO(newest);
      lines.push('  <url>');
      lines.push('    <loc>' + SITE + p.loc + '</loc>');
      if (lastmod) lines.push('    <lastmod>' + lastmod + '</lastmod>');
      lines.push('    <changefreq>' + p.changefreq + '</changefreq>');
      lines.push('    <priority>' + p.priority + '</priority>');
      lines.push('  </url>');
    });
    sortDesc(posts || []).forEach(function (post) {
      lines.push('  <url>');
      lines.push('    <loc>' + columnUrl(post) + '</loc>');
      lines.push('    <lastmod>' + dateISO(post) + '</lastmod>');
      lines.push('    <changefreq>monthly</changefreq>');
      lines.push('    <priority>0.7</priority>');
      lines.push('  </url>');
    });
    lines.push('</urlset>');
    return lines.join('\n') + '\n';
  }

  function buildPostsJson(posts) {
    return JSON.stringify(posts, null, 2);
  }

  /* ─────────────────────── RSS 2.0 피드 ───────────────────────
     네이버·구글 등 검색엔진이 새 글을 빨리 발견하도록 전체 칼럼을 담은 피드를 만든다.
     글을 저장할 때마다 buildPublishBundle 이 같은 커밋에 rss.xml 을 다시 쓴다. */
  var RSS_DAYS   = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var RSS_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function xmlText(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function pad2(n) { return ('0' + n).slice(-2); }

  /* 글 날짜 → RFC 822 형식 (예: "Mon, 14 Dec 2026 09:00:00 +0900") */
  function rfc822(post) {
    var iso = dateISO(post);
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return '';
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
    return RSS_DAYS[wd] + ', ' + pad2(d) + ' ' + RSS_MONTHS[mo - 1] + ' ' + y
      + ' 09:00:00 +0900';
  }

  /* 피드 본문 요약: 200~300자 */
  function rssDescription(body, title) {
    var text = cleanLead(plainText(body), title);
    var MIN = 200, MAX = 300;
    var sentences = splitSentences(text);
    var out = '';
    for (var i = 0; i < sentences.length; i++) {
      var s = sentences[i];
      if (!s) continue;
      var cand = out ? out + ' ' + s : s;
      if (cand.length > MAX) break;
      out = cand;
    }
    if (!out || out.length < MIN) out = truncate(text, MAX);
    return out.replace(/\s{2,}/g, ' ').trim();
  }

  function buildRss(posts) {
    var list = sortDesc(posts || []);
    var newest = list[0];
    var lines = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      '  <channel>',
      '    <title>' + xmlText(RSS_TITLE) + '</title>',
      '    <link>' + SITE + '/column.html</link>',
      '    <description>' + xmlText(RSS_DESC) + '</description>',
      '    <language>ko</language>'];
    if (newest) lines.push('    <lastBuildDate>' + rfc822(newest) + '</lastBuildDate>');
    lines.push('    <generator>column-build.js</generator>');
    lines.push('    <atom:link href="' + SITE + '/' + RSS_FILE + '" rel="self" type="application/rss+xml"/>');
    list.forEach(function (p) {
      var url = columnUrl(p);
      lines.push('    <item>');
      lines.push('      <title>' + xmlText(p.title) + '</title>');
      lines.push('      <link>' + xmlText(url) + '</link>');
      lines.push('      <guid isPermaLink="true">' + xmlText(url) + '</guid>');
      lines.push('      <pubDate>' + rfc822(p) + '</pubDate>');
      if (p.cat) lines.push('      <category>' + xmlText(p.cat) + '</category>');
      lines.push('      <description>' + xmlText(rssDescription(p.body, p.title)) + '</description>');
      lines.push('    </item>');
    });
    lines.push('  </channel>');
    lines.push('</rss>');
    return lines.join('\n') + '\n';
  }

  /* ────────── 목록 페이지(column.html) 정적 글 목록 ──────────
     목록은 posts.json 을 fetch 해 JavaScript 로 그리는 구조라서, HTML 소스에는
     글 링크가 하나도 없다. 그래서 검색엔진이 칼럼 주소를 발견하지 못한다.
     tbody의 마커 구간에 전체 글 링크를 미리 넣어 두면 크롤러가 그대로 읽는다.
     브라우저에서는 renderList() 가 같은 내용으로 덮어쓰므로 화면과 동작은 같다. */
  var STATIC_ROWS_START = '<!-- STATIC_POST_ROWS:START -->';
  var STATIC_ROWS_END   = '<!-- STATIC_POST_ROWS:END -->';

  function buildStaticRows(posts) {
    var list  = sortDesc(posts || []);
    var total = list.length;
    return list.map(function (p, i) {
      return '<tr><td>' + (total - i) + '</td>'
        + '<td><span class="post-cat-badge">' + esc(p.cat) + '</span>'
        + '<a class="post-title-link" href="/' + columnPath(p) + '">' + esc(p.title) + '</a></td>'
        + '<td>' + esc(LIST_AUTHOR) + '</td>'
        + '<td style="white-space:nowrap">' + esc(p.date) + '</td></tr>';
    }).join('\n');
  }

  /* column.html 원본에서 마커 사이를 새 글 목록으로 교체. 마커가 없으면 null */
  function patchColumnHtml(html, posts) {
    var src = String(html || '');
    var a = src.indexOf(STATIC_ROWS_START);
    var b = src.indexOf(STATIC_ROWS_END);
    if (a < 0 || b < a) return null;
    return src.slice(0, a + STATIC_ROWS_START.length)
      + '\n' + buildStaticRows(posts) + '\n'
      + src.slice(b);
  }

  /* 한 번의 커밋으로 올릴 파일 묶음 만들기 */
  function buildPublishBundle(posts, removedFilename, columnHtmlSource) {
    var list = posts || [];
    var files = {};
    files['posts.json'] = buildPostsJson(list);
    files[SITEMAP_FILE] = buildSitemap(list);
    files[RSS_FILE] = buildRss(list);
    list.forEach(function (p) {
      files[COLUMN_DIR + '/' + filenameFor(p)] = buildColumnHtml(p, list);
    });
    /* 목록 페이지의 정적 글 링크도 같이 갱신 (원본을 못 받았거나 마커가 없으면 생략) */
    if (columnHtmlSource) {
      var patched = patchColumnHtml(columnHtmlSource, list);
      if (patched) files['column.html'] = patched;
    }
    var removals = [];
    if (removedFilename) removals.push(COLUMN_DIR + '/' + String(removedFilename).replace(/^\/+/, ''));
    return { files: files, removals: removals };
  }

  /* GitHub Git Data API — 여러 파일을 단일 커밋으로 반영 */
  async function publishCommit(opts) {
    var o = opts || {};
    var token = o.token;
    if (!token) throw new Error('GitHub Token이 없습니다. 먼저 Token을 등록해주세요.');
    var repo     = o.repo || 'millenniumgod/millenniumgod.github.io';
    var branch   = o.branch || 'main';
    var files    = o.files || {};
    var removals = o.removals || [];
    var message  = o.message || 'Update column posts';
    var onProgress = typeof o.onProgress === 'function' ? o.onProgress : function () {};
    var api = 'https://api.github.com/repos/' + repo + '/git';
    var headers = {
      'Authorization': 'token ' + token,
      'Content-Type': 'application/json',
      'Accept': 'application/vnd.github.v3+json'
    };

    async function call(url, init) {
      var res = await fetch(url, init || { headers: headers });
      if (!res.ok) {
        var msg = '';
        try { var j = await res.json(); msg = (j && j.message) ? j.message : ''; } catch (e) {}
        throw new Error('GitHub API 오류 ' + res.status + (msg ? ' — ' + msg : ''));
      }
      return res.json();
    }

    var paths = Object.keys(files).sort();
    var total = paths.length + 3;
    var done = 0;
    onProgress(0, total, 'GitHub 저장 준비');

    var ref = await call(api + '/ref/heads/' + branch);
    var headSha = ref.object.sha;
    var headCommit = await call(api + '/commits/' + headSha);
    var baseTree = headCommit.tree.sha;

    var tree = [];
    for (var i = 0; i < paths.length; i++) {
      var blob = await call(api + '/blobs', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ content: files[paths[i]], encoding: 'utf-8' })
      });
      tree.push({ path: paths[i], mode: '100644', type: 'blob', sha: blob.sha });
      done += 1;
      onProgress(done, total, '페이지 저장');
    }
    removals.forEach(function (p) {
      tree.push({ path: p, mode: '100644', type: 'blob', sha: null });
    });

    var newTree = await call(api + '/trees', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ base_tree: baseTree, tree: tree })
    });
    done += 1;
    onProgress(done, total, '커밋 생성');

    var commit = await call(api + '/commits', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ message: message, tree: newTree.sha, parents: [headSha] })
    });
    done += 1;
    onProgress(done, total, '커밋 생성');

    if (o.dryRun) return { sha: commit.sha, htmlUrl: commit.html_url, dryRun: true };

    await call(api + '/refs/heads/' + branch, {
      method: 'PATCH',
      headers: headers,
      body: JSON.stringify({ sha: commit.sha, force: false })
    });
    done += 1;
    onProgress(done, total, '반영 완료');

    return { sha: commit.sha, htmlUrl: commit.html_url };
  }

  var api = {
    SITE: SITE,
    SITE_NAME: SITE_NAME,
    COLUMN_DIR: COLUMN_DIR,
    SITEMAP_FILE: SITEMAP_FILE,
    RSS_FILE: RSS_FILE,
    RSS_TITLE: RSS_TITLE,
    STATIC_PAGES: STATIC_PAGES,
    esc: esc,
    plainText: plainText,
    excerpt: excerpt,
    bodyForPage: bodyForPage,
    ogImage: ogImage,
    slugify: slugify,
    filenameFor: filenameFor,
    columnPath: columnPath,
    columnUrl: columnUrl,
    dateISO: dateISO,
    sortDesc: sortDesc,
    relatedPosts: relatedPosts,
    buildColumnHtml: buildColumnHtml,
    buildShareBlock: buildShareBlock,
    buildShareScript: buildShareScript,
    buildViewScript: buildViewScript,
    VIEW_COUNTER_URL: VIEW_COUNTER_URL,
    buildStaticRows: buildStaticRows,
    patchColumnHtml: patchColumnHtml,
    buildSitemap: buildSitemap,
    buildRss: buildRss,
    rfc822: rfc822,
    rssDescription: rssDescription,
    buildPostsJson: buildPostsJson,
    buildPublishBundle: buildPublishBundle,
    publishCommit: publishCommit
  };

  global.ColumnBuild = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
