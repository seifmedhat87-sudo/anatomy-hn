/* Anatomy platform: question bank engine, search, glossary filter */
(function () {
  'use strict';

  /* ---------------- helpers ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ---------------- question bank ---------------- */
  var BANK = window.BANK || [];
  var state = { pool: [], i: 0, answered: 0, right: 0, mode: 'practice', log: [], ch: 'all' };

  function poolFor(ch, mode) {
    var pool = ch === 'all' ? BANK.slice() : BANK.filter(function (q) { return String(q.ch) === String(ch); });
    if (mode === 'exam') {
      pool = pool.slice();
      for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      pool = pool.slice(0, Math.min(20, pool.length));
    }
    return pool;
  }

  function renderSidebar() {
    var list = $('#chList');
    if (!list) return;
    var counts = {};
    BANK.forEach(function (q) { counts[q.ch] = (counts[q.ch] || 0) + 1; });
    var seen = {};
    var frag = document.createDocumentFragment();
    var all = el('a', state.ch === 'all' ? 'on' : '');
    all.href = '#'; all.innerHTML = '<span>All chapters</span><span class="n">' + BANK.length + '</span>';
    all.addEventListener('click', function (e) { e.preventDefault(); state.ch = 'all'; $('#chSel').value = 'all'; start(); });
    frag.appendChild(all);
    BANK.forEach(function (q) {
      if (seen[q.ch]) return; seen[q.ch] = 1;
      var a = el('a', String(state.ch) === String(q.ch) ? 'on' : '');
      a.href = '#'; a.innerHTML = '<span>' + esc(q.cht) + '</span><span class="n">' + (counts[q.ch] || 0) + '</span>';
      a.addEventListener('click', function (e) { e.preventDefault(); state.ch = q.ch; $('#chSel').value = String(q.ch); start(); });
      frag.appendChild(a);
    });
    list.innerHTML = ''; list.appendChild(frag);
  }

  function updateScore() {
    var s = $('#sScore'), bar = $('#sBar'), note = $('#sNote');
    if (!s) return;
    s.innerHTML = state.right + '<small> / ' + state.answered + '</small>';
    var pct = state.answered ? Math.round(state.right / state.answered * 100) : 0;
    bar.style.width = pct + '%';
    note.textContent = state.answered ? pct + '% right · ' + state.pool.length + ' in this set' : 'No answers yet.';
  }

  function start() {
    var chSel = $('#chSel'), modeSel = $('#modeSel');
    state.ch = chSel ? chSel.value : 'all';
    state.mode = modeSel ? modeSel.value : 'practice';
    state.pool = poolFor(state.ch, state.mode);
    state.i = 0; state.answered = 0; state.right = 0; state.log = [];
    renderSidebar(); updateScore(); renderQ();
  }

  function renderQ() {
    var card = $('#qcard');
    if (!card) return;
    if (!state.pool.length) { card.innerHTML = '<p class="empty">No questions in this selection.</p>'; return; }
    if (state.i >= state.pool.length) return renderDone();
    var q = state.pool[state.i];
    var head = el('div', 'qhead');
    head.innerHTML = '<div class="tags"><span class="tag t">Ch. ' + q.ch + ' · ' + esc(q.cht) + '</span>' +
      (q.topic ? '<span class="tag">' + esc(q.topic) + '</span>' : '') + '</div>' +
      '<div>' + (state.i + 1) + ' of ' + state.pool.length + '</div>';
    var qt = el('p', 'qtext'); qt.innerHTML = esc(q.q);
    var opts = el('div', 'opts');
    var keys = ['A', 'B', 'C', 'D', 'E'];
    q.options.forEach(function (o, idx) {
      var b = el('button', 'opt');
      b.type = 'button';
      b.innerHTML = '<span class="k">' + keys[idx] + '</span><span>' + esc(o) + '</span>';
      b.addEventListener('click', function () { answer(idx, b, opts, q); });
      opts.appendChild(b);
    });
    var fb = el('div', 'fb'); fb.id = 'fb';
    var foot = el('div', 'qfoot');
    foot.innerHTML = '<div class="score" id="qNote"></div><div><button class="btn btn-ghost btn-sm" id="skipBtn">Skip</button> <button class="btn btn-primary btn-sm" id="nextBtn">Next</button></div>';
    card.innerHTML = '';
    card.appendChild(head); card.appendChild(qt); card.appendChild(opts); card.appendChild(fb); card.appendChild(foot);
    $('#nextBtn').addEventListener('click', next);
    $('#skipBtn').addEventListener('click', next);
    updateScore();
  }

  function answer(idx, btn, opts, q) {
    if (btn.classList.contains('done')) return;
    var correct = q.a;
    var fb = $('#fb');
    $$('.opt', opts).forEach(function (o, i) { o.classList.add('done'); if (i === correct) o.classList.add('correct'); });
    var ok = idx === correct;
    if (!ok) btn.classList.add('wrong');
    state.answered++; if (ok) state.right++;
    state.log.push({ q: q, ok: ok, pick: idx });
    fb.className = 'fb show';
    fb.innerHTML = '<div class="why">' + (ok ? 'Correct' : 'Not quite') + '</div>' +
      '<div>' + (q.why ? esc(q.why) : '') + '</div>' +
      '<div class="ref">Source: chapter ' + q.ch + ', ' + esc(q.cht) + ' · <a href="chapters/c' + (q.ch < 10 ? '0' + q.ch : q.ch) + '.html">open the chapter</a></div>';
    updateScore();
  }

  function next() {
    if (state.i < state.pool.length) { state.i++; renderQ(); }
    else renderDone();
  }

  function renderDone() {
    var card = $('#qcard');
    if (!card) return;
    var pct = state.answered ? Math.round(state.right / state.answered * 100) : 0;
    var wrong = state.log.filter(function (l) { return !l.ok; });
    var html = '<div class="qhead"><div class="tags"><span class="tag t">Session finished</span></div></div>' +
      '<p class="qtext">' + state.right + ' of ' + state.answered + ' right (' + pct + '%)</p>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div>';
    if (wrong.length) {
      html += '<div class="fb show"><div class="why">Worth another pass</div><ul style="margin:6px 0 0;padding-inline-start:18px">' +
        wrong.slice(0, 12).map(function (l) { return '<li style="margin:6px 0">' + esc(l.q.q) + ' <span class="muted">→ ' + esc(l.q.options[l.q.a]) + '</span></li>'; }).join('') + '</ul></div>';
    }
    html += '<div class="qfoot"><div class="score">Pick another chapter, or run it again.</div><div><button class="btn btn-primary btn-sm" id="againBtn">Run again</button></div></div>';
    card.innerHTML = html;
    $('#againBtn').addEventListener('click', start);
    updateScore();
  }

  if ($('#qcard')) {
    var pre = new URLSearchParams(location.search).get('ch');
    if (pre && $('#chSel')) $('#chSel').value = pre;
    $('#startBtn').addEventListener('click', start);
    $('#chSel').addEventListener('change', start);
    $('#modeSel').addEventListener('change', start);
    start();
  }

  /* ---------------- search ---------------- */
  var IDX = window.IDX || [];
  function norm(s) { return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function highlight(text, terms) {
    var out = esc(text);
    terms.forEach(function (t) {
      if (t.length < 2) return;
      var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
      out = out.replace(re, '<mark>$1</mark>');
    });
    return out;
  }
  function runSearch() {
    var box = $('#q'), res = $('#results');
    if (!box || !res) return;
    var terms = norm(box.value).split(' ').filter(function (t) { return t.length > 1; });
    if (!terms.length) { res.innerHTML = '<p class="empty">Type a structure, a relation or a term. Every chapter is searched.</p>'; return; }
    var hits = [];
    IDX.forEach(function (row) {
      var hay = norm(row.x + ' ' + row.h + ' ' + row.cht);
      var score = 0, all = true;
      terms.forEach(function (t) {
        var n = hay.split(t).length - 1;
        if (!n) all = false; else score += n * (row.h && norm(row.h).indexOf(t) === 0 ? 3 : 1);
      });
      if (all) hits.push({ row: row, score: score });
    });
    hits.sort(function (a, b) { return b.score - a.score; });
    if (!hits.length) { res.innerHTML = '<p class="empty">Nothing found for “' + esc(box.value) + '”. Try one word from the handout.</p>'; return; }
    var html = hits.slice(0, 60).map(function (h) {
      var r = h.row;
      var snippet = r.x.length > 340 ? r.x.slice(0, 340).replace(/\s+\S*$/, '') + '…' : r.x;
      return '<div class="res"><div class="src">Chapter ' + r.ch + ' · ' + esc(r.cht) + (r.h ? ' · ' + esc(r.h) : '') + '</div>' +
        '<p>' + highlight(snippet, terms) + '</p>' +
        '<p><a href="chapters/c' + (r.ch < 10 ? '0' + r.ch : r.ch) + '.html#' + (r.h ? r.h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '') + '">Open in chapter ' + r.ch + ' →</a></p></div>';
    }).join('');
    res.innerHTML = '<div class="score" style="margin-bottom:4px">' + hits.length + ' passage' + (hits.length === 1 ? '' : 's') + '</div>' + html;
  }
  if ($('#q') && $('#results')) {
    var t = null;
    $('#q').addEventListener('input', function () { clearTimeout(t); t = setTimeout(runSearch, 120); });
    var cb = $('#clearBtn'); if (cb) cb.addEventListener('click', function () { $('#q').value = ''; runSearch(); $('#q').focus(); });
    var qs = new URLSearchParams(location.search).get('q');
    if (qs) { $('#q').value = qs; runSearch(); }
  }

  /* ---------------- glossary filter ---------------- */
  if ($('#gq')) {
    var box = $('#gq');
    box.addEventListener('input', function () {
      var v = norm(box.value);
      $$('.gterm').forEach(function (g) {
        var txt = norm(g.textContent);
        g.classList.toggle('hide', v && txt.indexOf(v) === -1);
      });
      $$('.gletter').forEach(function (L) {
        var next = L.nextElementSibling;
        var any = false;
        if (next && next.classList.contains('gterms')) {
          any = $$('.gterm', next).some(function (g) { return !g.classList.contains('hide'); });
        }
        L.classList.toggle('hide', !any);
        if (next && next.classList.contains('gterms')) next.classList.toggle('hide', !any);
      });
    });
  }
})();
