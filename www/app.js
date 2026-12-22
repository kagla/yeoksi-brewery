// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();


// 맥주 고르기와 3D 양조장. 글자를 먼저 보여준 뒤에 3D를 불러오고, 문제가 생기면 사진으로 바꾼다.
(function () {
  // 사진 번호마다 탭에 보일 색, 거품 색, 쓴맛과 바디감(5점). 이름, 설명, 도수는 차림표에서 읽는다.
  var LOOK = { 1: ['#f5b32a', '#fff8e8', 1, 3], 2: ['#f0a010', '#fffdf6', 3, 1], 3: ['#e07a12', '#fff3dc', 4, 3], 4: ['#a83210', '#f8e4c8', 2, 4], 5: ['#2a100a', '#d9ae7a', 4, 5], 6: ['#dfeee6', '#dfeee6', 1, 1] };
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); }, canvas = $('cv'), form = $('form'), message = form.elements.message, scene = null, n = 2, filled = '';
  function row(i) { return document.querySelector('#menu [data-n="' + i + '"]'); }
  function dots(box, v) { box.textContent = ''; for (var i = 0; i < 5; i++) { var d = document.createElement('i'); if (i < v) d.className = 'on'; box.appendChild(d); } box.setAttribute('aria-label', '5점 가운데 ' + v + '점'); box.setAttribute('role', 'img'); }
  function info(i) { var r = row(i), t = r.querySelector('.d').textContent, m = t.match(/^\s*(\d+(?:\.\d+)?%)(?:, (\S+?))?\.\s*/); return { name: r.querySelector('b').textContent, text: m ? t.slice(m[0].length) : t, abv: m ? m[1] : '' }; }
  function choose(i) {
    n = i; var x = info(i); $('nm').textContent = x.name; $('tx').textContent = x.text; $('ab').textContent = x.abv || '차림표를 봐 주세요'; dots($('bt'), LOOK[i][2]); dots($('bd'), LOOK[i][3]);
    $('taps').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.n) === i)); });
    if (scene) scene.serve(i, x.name);
    if (message.value && message.value === filled) fill(form.elements.kind.value);
  }
  // 차림표가 바뀐 뒤에 부른다. 고른 맥주가 빠졌으면 남은 것 가운데 첫 번째를 따른다.
  window.refreshTaps = function () {
    var box = $('taps'), first = 0; box.textContent = '';
    for (var i = 1; i <= 6; i++) if (row(i)) (function (i) {
      var b = document.createElement('button'), x = info(i), c = document.createElement('i'), t = document.createElement('b'), s = document.createElement('small'); first = first || i;
      b.type = 'button'; b.dataset.n = i; c.style.setProperty('--c', LOOK[i][0]); c.style.setProperty('--f', LOOK[i][1]); t.textContent = x.name; s.textContent = x.abv; b.append(c, t, s); b.addEventListener('click', function () { choose(i); }); box.appendChild(b);
    })(i);
    document.querySelector('.now').hidden = document.querySelector('.taps').hidden = !first; if (first) choose(row(n) ? n : first);
  };
  function fill(kind) {
    var tour = kind === '양조장 구경', x = row(n) ? info(n).name : '';
    message.value = filled = (tour ? '원하는 토요일 날짜: ' : '날짜와 시간: ') + '\n인원: ' + (tour || !x ? '' : '\n마셔 보고 싶은 것: ' + x); message.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function check() { var m = message.value.match(/^(원하는 토요일 날짜|날짜와 시간):[ \t]*$/m); message.setCustomValidity(m ? m[1] + '을 적어 주세요.'.replace('을', m[1].slice(-2) === '날짜' ? '를' : '을') : /^인원:[ \t]*$/m.test(message.value) ? '인원을 적어 주세요.' : ''); }
  message.addEventListener('input', check); form.addEventListener('reset', function () { setTimeout(function () { filled = ''; check(); }); });
  message.addEventListener('focus', function () { if (!message.value && form.elements.kind.value !== '그 밖의 문의') fill(form.elements.kind.value); });
  form.elements.kind.addEventListener('change', function () { if (!message.value || message.value === filled) { if (this.value === '그 밖의 문의') { message.value = filled = ''; check(); } else fill(this.value); } });
  document.querySelectorAll('[data-kind]').forEach(function (b) { b.addEventListener('click', function () { form.elements.kind.value = b.dataset.kind; if (!message.value || message.value === filled) fill(b.dataset.kind); $('ask').scrollIntoView(); }); });
  window.refreshTaps();
  function flat() { scene = null; root.classList.remove('d3'); }
  if (!root.classList.contains('d3')) return;
  function load() {
    var words = document.getElementById('menu').textContent + '느린탱크맥아123456', font = document.fonts ? Promise.race([document.fonts.load('700 40px Sunflower', words).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { return all[0].start(canvas, { sign: '느린탱크', still: matchMedia('(prefers-reduced-motion: reduce)').matches, onLost: flat }); }).then(function (s) { scene = s; window.refreshTaps(); canvas.classList.add('on'); }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 메뉴와 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  // 사진 번호 1~5는 위쪽 맥주 목록에, 나머지는 아래에 분류별로 나온다. 번호가 있으면 첫 화면의 탭과 이어진다.
  function drawMenu(items) {
    var beers = document.getElementById('beers'), side = document.getElementById('side'), lists = {}; beers.textContent = side.textContent = '';
    items.forEach(function (item) {
      var price = item.soldout ? '품절' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price, box = beers;
      if (!(item.photo >= 1 && item.photo <= 5)) { var key = '$' + item.group; if (!lists[key]) { var part = add(side, 'div'); if (item.group) add(part, 'h3', item.group); lists[key] = add(part, 'ul'); } box = lists[key]; }
      var li = add(box, 'li'); if (item.photo) li.dataset.n = item.photo; add(li, 'b', item.name); add(li, 'span', item.text, 'd'); add(li, 'span', price, 'p');
    });
    window.refreshTaps();
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
