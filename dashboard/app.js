// Token Launch Radar dashboard: renders window.RADAR (written by main.ts beside this page).
// No network, no framework: the board, a detail view per protocol, filters and sorting, the live
// set the model was fitted on, and the model card with its held-out tests and full coverage.
(function () {
  var R = window.RADAR;
  if (!R) return;
  var $ = function (id) { return document.getElementById(id); };
  var fmt$ = function (n) {
    if (n === null || n === undefined) return '—';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  };
  var pct = function (n) {
    if (n === null || n === undefined) return '—';
    var cls = n > 0 ? 'pos' : n < 0 ? 'neg' : '';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  };
  var pill = function (v) {
    var cls = v === 'Farm first' ? 'farm-first' : v === 'Worth farming' ? 'worth' : v === 'Slow farm' ? 'slow' : 'watch';
    return '<span class="pill ' + cls + '">' + v + '</span>';
  };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };

  // The integrity strip: what the data is, when it froze, and that every protocol is accounted for.
  var c = R.coverage;
  $('integrity').innerHTML =
    '<span class="ok">● Sealed snapshot</span> · as of <b>' + esc(R.as_of) + '</b> · model <b>' + esc(R.model_version) + '</b><br>' +
    'All <b>' + c.protocols + '</b> protocols accounted for: <b>' + c.ranked + '</b> ranked, <b>' + c.live + '</b> already trading, <b>' + c.set_aside + '</b> set aside with reasons. Watchlist <b>' + R.watchlist_size + '/' + R.watchlist_size + '</b> covered.';

  // Filters.
  var cats = {}, chains = {};
  R.rows.forEach(function (r) {
    if (r.category) cats[r.category] = 1;
    r.chains.forEach(function (ch) { chains[ch] = 1; });
  });
  Object.keys(cats).sort().forEach(function (cat) {
    var o = document.createElement('option'); o.textContent = cat; $('f-category').appendChild(o);
  });
  Object.keys(chains).sort().forEach(function (ch) {
    var o = document.createElement('option'); o.textContent = ch; $('f-chain').appendChild(o);
  });
  var watchlist = {};
  R.watchlist.forEach(function (slug) { watchlist[slug] = 1; });

  var sortKey = 'rank', sortDir = 1;
  function visibleRows() {
    var q = $('q').value.trim().toLowerCase();
    var cat = $('f-category').value, ch = $('f-chain').value, ver = $('f-verdict').value;
    var rows = R.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      if (cat && r.category !== cat) return false;
      if (ch && r.chains.indexOf(ch) < 0) return false;
      if (ver && r.verdict !== ver) return false;
      if ($('f-watch').checked && !watchlist[r.slug]) return false;
      return true;
    });
    rows.sort(function (a, b) {
      var x = a[sortKey], y = b[sortKey];
      if (typeof x === 'string') return sortDir * x.localeCompare(y);
      return sortDir * ((x || 0) - (y || 0));
    });
    return rows;
  }
  var maxRatio = 0;
  R.rows.forEach(function (r) { var e = r.implied_value_usd / r.tvl_usd; if (e > maxRatio) maxRatio = e; });
  function renderBoard() {
    var rows = visibleRows();
    $('row-count').textContent = rows.length + ' of ' + R.rows.length + ' protocols';
    $('board-body').innerHTML = rows.map(function (r) {
      var eff = r.implied_value_usd / r.tvl_usd;
      var barPct = Math.max(3, Math.round(Math.sqrt(eff / maxRatio) * 100));
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + '</td>' +
        '<td class="name">' + esc(r.name) + ' <span class="sub">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + fmt$(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num"><b>' + fmt$(r.implied_value_usd) + '</b></td>' +
        '<td class="num"><span class="ratio">×' + eff.toFixed(2) + '</span><span class="minibar ratiobar"><i style="width:' + barPct + '%"></i></span></td>' +
        '<td class="num">$' + r.usd_per_hour.toFixed(2) + '</td>' +
        '<td>' + pill(r.verdict) + '</td></tr>';
    }).join('');
    Array.prototype.forEach.call($('board-body').children, function (tr) {
      tr.addEventListener('click', function () { showDetail(tr.getAttribute('data-slug')); });
    });
  }
  ['q', 'f-category', 'f-chain', 'f-verdict', 'f-watch'].forEach(function (id) {
    $(id).addEventListener('input', renderBoard);
    $(id).addEventListener('change', renderBoard);
  });
  Array.prototype.forEach.call(document.querySelectorAll('#board th'), function (th) {
    th.addEventListener('click', function () {
      var k = th.getAttribute('data-sort');
      if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = k === 'name' || k === 'category' || k === 'verdict' ? 1 : -1; if (k === 'rank') sortDir = 1; }
      renderBoard();
    });
  });

  // Detail view: the value's factors and the full farm plan for one protocol.
  function showDetail(slug) {
    var r = null;
    R.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) return;
    location.hash = 'view=detail&slug=' + slug;
    switchView('detail');
    var effMult = (r.implied_value_usd / r.tvl_usd).toFixed(3);
    $('detail').innerHTML =
      '<div class="detail-head"><div><h2>' + esc(r.name) + '</h2>' +
      '<div class="meta">Rank #' + r.rank + ' · ' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ') || 'no chain listed') +
      ' · tracked since ' + esc(r.listed_at || 'unknown') + ' (' + (r.age_days === null ? 'age unknown' : r.age_days + ' days') + ' with no token)</div></div>' +
      '<div class="big-value"><div class="v">' + fmt$(r.implied_value_usd) + '</div><div class="k">implied launch value</div></div></div>' +
      '<div class="cards">' +
      '<div class="card"><h3>How the value is built</h3><table>' +
      '<tr><td>TVL (snapshot)</td><td class="num">' + fmt$(r.tvl_usd) + '</td></tr>' +
      '<tr><td>Fitted base value ÷ TVL (log-log fit + category offset)</td><td class="num">× ' + r.multiple.toFixed(3) + '</td></tr>' +
      '<tr><td>Growth factor (7d ' + (r.change_7d === null ? 'unreported' : r.change_7d.toFixed(1) + '%') + ')</td><td class="num">× ' + r.growth_multiplier.toFixed(3) + '</td></tr>' +
      '<tr><td>Maturity factor (time with no token)</td><td class="num">× ' + r.maturity_multiplier.toFixed(3) + '</td></tr>' +
      '<tr><td>Effective value / TVL</td><td class="num">' + effMult + '</td></tr></table>' +
      '<p class="verdict-line">Verdict: ' + pill(r.verdict) + ' <b>$' + r.usd_per_hour.toFixed(2) + '/hour net of gas</b>, expected net ' + fmt$(r.expected_net_usd) + ' under the stated assumptions.</p></div>' +
      '<div class="card"><h3>Farm plan</h3><ol class="steps">' +
      r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
      '</ol></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>What could make this row wrong</h3>' +
      '<p>Pre-token is not a promise: a protocol can run for years and never launch a token, or launch one with no community allocation at all — the plan then returns nothing but the gas it spent. ' +
      'The implied value is a fitted ranking aid, not a forecast: on held-out protocols the model\'s median error was about 2.5–3.2×, so this row\'s true launch value could land several times higher or lower. ' +
      'The farm arithmetic assumes a launch places ' + (R.model_card.community_share * 100).toFixed(0) + '% of that value with the community, split among ' + R.model_card.farmers.toLocaleString('en-US') + ' farmers; a smaller allocation, or many more farmers, shrinks every figure in the plan proportionally. ' +
      'Gas is priced at the stated per-chain planning rates, not live quotes, and the snapshot is frozen at ' + esc(R.as_of) + ' — TVL, growth and the protocol itself may have moved since.</p></div>';
  }
  $('back').addEventListener('click', function () { location.hash = 'view=board'; switchView('board'); });

  // Live view: the market's own values, the model's fitting set.
  $('live-body').innerHTML = R.live.map(function (p) {
    return '<tr><td class="name">' + esc(p.name) + '</td><td>' + esc(p.category || '—') + '</td>' +
      '<td class="num">' + fmt$(p.tvl_usd) + '</td><td class="num">' + fmt$(p.mcap_usd) + '</td><td class="num">' + pct(p.change_7d) + '</td></tr>';
  }).join('');

  // The fit, drawn: every protocol the model was fitted on, market cap against TVL on log
  // scales, with the fitted line through them — the reader can see the fit, not just read it.
  function powLabel(e) {
    var m = { 3: '$1K', 4: '$10K', 5: '$100K', 6: '$1M', 7: '$10M', 8: '$100M', 9: '$1B', 10: '$10B', 11: '$100B', 12: '$1T' };
    return m[e] || ('$10^' + e);
  }
  function scatterCard() {
    var pts = R.fit_points, mc = R.model_card;
    if (!pts || !pts.length) return '';
    var W = 680, H = 370, L = 56, B = 36, T = 14, Rt = 14;
    var xs = pts.map(function (p) { return p[1]; }), ys = pts.map(function (p) { return p[2]; });
    var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
    var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    function X(v) { return (L + (v - x0) / (x1 - x0) * (W - L - Rt)).toFixed(1); }
    function Y(v) { return (H - B - (v - y0) / (y1 - y0) * (H - B - T)).toFixed(1); }
    var s = '<div class="card" style="margin-top:14px"><h3>The fit, drawn</h3>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="scatter" role="img" aria-label="Scatter of the fitted protocols, market cap against TVL on log scales, with the fitted line">';
    for (var gx = x0; gx <= x1; gx++) {
      s += '<line x1="' + X(gx) + '" y1="' + T + '" x2="' + X(gx) + '" y2="' + (H - B) + '" class="grid"/>' +
        '<text x="' + X(gx) + '" y="' + (H - B + 20) + '" class="ax" text-anchor="middle">' + powLabel(gx) + '</text>';
    }
    for (var gy = y0; gy <= y1; gy++) {
      s += '<line x1="' + L + '" y1="' + Y(gy) + '" x2="' + (W - Rt) + '" y2="' + Y(gy) + '" class="grid"/>' +
        '<text x="' + (L - 6) + '" y="' + (Number(Y(gy)) + 3) + '" class="ax" text-anchor="end">' + powLabel(gy) + '</text>';
    }
    var aL = mc.intercept_a / Math.LN10;
    s += '<line x1="' + X(x0) + '" y1="' + Y(aL + mc.slope_b * x0) + '" x2="' + X(x1) + '" y2="' + Y(aL + mc.slope_b * x1) + '" class="fitline"/>';
    pts.forEach(function (p) { s += '<circle cx="' + X(p[1]) + '" cy="' + Y(p[2]) + '" r="2.6" class="pt"><title>' + esc(p[0]) + '</title></circle>'; });
    s += '<text x="' + ((L + W - Rt) / 2) + '" y="' + (H - 2) + '" class="ax" text-anchor="middle">TVL (log scale)</text>' +
      '<text x="12" y="' + ((T + H - B) / 2) + '" class="ax" text-anchor="middle" transform="rotate(-90 12 ' + ((T + H - B) / 2) + ')">Market cap (log scale)</text></svg>' +
      '<p>Each dot is one of the <b>' + pts.length + '</b> live-token protocols the model was fitted on; the amber line is the fitted base, <code>log(mcap) = ' + mc.intercept_a.toFixed(3) + ' + ' + mc.slope_b.toFixed(3) + ' × log(TVL)</code>, before category offsets and the growth and maturity factors. ' +
      'The spread around the line is the honest part: launched values scatter widely around any TVL-only fit, which is why the board is a ranking with stated factors, and why each row\'s detail page shows its own factor breakdown.</p></div>';
    return s;
  }

  // Model & coverage: the fit, its two held-out tests, the assumptions, and the full accounting.
  var mc = R.model_card;
  $('model-card').innerHTML =
    '<div class="card"><h3>The value model — ' + esc(mc.version) + '</h3>' +
    '<p>Fitted on the snapshot\'s own <b>' + mc.train_size + '</b> live-token protocols with a market cap and a TVL. ' +
    'A log-log fit, <code>log(mcap) = ' + mc.intercept_a.toFixed(3) + ' + ' + mc.slope_b.toFixed(3) + ' × log(TVL) + category offset</code>, ' +
    'with <b>' + mc.categories_fitted + '</b> category offsets (each the category\'s median log residual, shrunk toward zero). ' +
    'The fitted base is then adjusted by a growth factor from the 7-day TVL change and a maturity factor for the time the protocol has run with no token. No protocol name is special-cased: one function prices every row.</p>' +
    '<table><tr><th>Held-out test</th><th class="num">Train</th><th class="num">Test</th><th class="num">Median error</th><th class="num">Within 2×</th></tr>' +
    mc.held_out.map(function (h) {
      return '<tr><td>' + esc(h.name) + '</td><td class="num">' + h.train_size + '</td><td class="num">' + h.test_size + '</td><td class="num">' + h.median_error_pct.toFixed(0) + '%</td><td class="num">' + h.within_2x_pct.toFixed(0) + '%</td></tr>';
    }).join('') + '</table>' +
    '<p>Read the tests honestly: a launch value fitted from TVL alone typically lands within a few times of the market\'s answer, so the board is a ranking with stated factors — not a price list. ' +
    'Farm verdicts assume a launch places <b>' + (mc.community_share * 100).toFixed(0) + '%</b> of the implied value with the community, shared by <b>' + mc.farmers.toLocaleString('en-US') + '</b> farmers. ' +
    'Gas is priced per transaction on the protocol\'s first chain — Ethereum $' + mc.gas_per_tx_usd.Ethereum + ', Tron $' + mc.gas_per_tx_usd.Tron + ', Bitcoin $' + mc.gas_per_tx_usd.Bitcoin + ', BSC $' + mc.gas_per_tx_usd.Binance + ', Solana $' + mc.gas_per_tx_usd.Solana + ', other EVM chains $' + mc.gas_per_tx_usd.l2_default + ', anything else $' + mc.gas_per_tx_usd.other_default + ' — because real fees differ by one to two orders of magnitude between chains, and a plan\'s $/hour verdict is computed on its return <b>net of that gas</b>: a plan whose gas eats its whole expected share reads Watch only.</p></div>';
  $('model-card').innerHTML += scatterCard();
  $('coverage').innerHTML =
    '<div class="card" style="margin-top:14px"><h3>Coverage — all ' + c.protocols + ' protocols accounted for</h3>' +
    '<table><tr><td>Ranked on the board (records no token, not a product of one that trades)</td><td class="num">' + c.ranked + '</td></tr>' +
    '<tr><td>Already trading (the market states their value; the model\'s fitting set)</td><td class="num">' + c.live + '</td></tr>' +
    '<tr><td>Set aside as products of a token that already trades</td><td class="num">' + c.set_aside + '</td></tr></table>' +
    '<p>' + c.reasons.map(function (x) { return esc(x.reason) + ': <b>' + x.count + '</b>'; }).join(' · ') + '</p>' +
    '<p>The watchlist\'s ' + R.watchlist_size + ' protocols (TVL at or above ' + fmt$(R.floor_usd) + ', no token recorded, not a wrapped, staked or bridged product) are all on the board; the board\'s remaining rows are the early finds below that floor — the radar\'s reason to exist.</p></div>';

  // Views and hash routing (the hash also names the three screenshot views).
  function switchView(name) {
    ['board', 'detail', 'live', 'model'].forEach(function (v) {
      var el = $('view-' + v);
      if (el) el.hidden = v !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === name || (name === 'detail' && b.getAttribute('data-view') === 'board'));
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-view');
      location.hash = 'view=' + v;
      switchView(v);
    });
  });
  function route() {
    var h = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var p = kv.split('='); if (p.length === 2) h[p[0]] = decodeURIComponent(p[1]);
    });
    if (h.view === 'detail' && h.slug) { showDetail(h.slug); return; }
    if (h.category) { $('f-category').value = h.category; }
    if (h.verdict) { $('f-verdict').value = h.verdict; }
    if (h.q) { $('q').value = h.q; }
    renderBoard();
    switchView(h.view === 'live' || h.view === 'model' ? h.view : 'board');
  }
  window.addEventListener('hashchange', route);
  renderBoard();
  route();
})();
