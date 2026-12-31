/* 죽산들녘 장바구니 — 브라우저에만 저장합니다. */
(function (w) {
  var KEY = 'jsd-cart-v1';
  var MAX_LINES = 10;
  var MAX_QTY = 20;

  function read() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }
  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    w.dispatchEvent(new CustomEvent('jsd-cart'));
  }
  function keyOf(pid, oi) { return pid + ':' + oi; }

  function normalize(items) {
    var S = w.SITE || {}, out = [];
    items.forEach(function (it) {
      var p = S.products && S.products[it.pid];
      var o = p && p.options && p.options[it.oi];
      var q = Math.max(1, Math.min(MAX_QTY, parseInt(it.qty, 10) || 1));
      if (!p || !o || p.status === '품절' || o.soldout || !o.price) return;
      out.push({ pid: it.pid, oi: it.oi, qty: q });
    });
    return out.slice(0, MAX_LINES);
  }

  function items() { return normalize(read()); }

  function add(pid, oi, qty) {
    var list = items();
    var found = list.filter(function (it) { return it.pid === pid && it.oi === oi; })[0];
    qty = Math.max(1, Math.min(MAX_QTY, parseInt(qty, 10) || 1));
    if (found) found.qty = Math.min(MAX_QTY, found.qty + qty);
    else {
      if (list.length >= MAX_LINES) return { ok: false, error: '한 주문에 담을 수 있는 상품은 최대 ' + MAX_LINES + '줄입니다.' };
      list.push({ pid: pid, oi: oi, qty: qty });
    }
    write(list);
    return { ok: true };
  }

  function setQty(pid, oi, qty) {
    qty = parseInt(qty, 10) || 0;
    var list = items().filter(function (it) {
      if (it.pid === pid && it.oi === oi) {
        if (qty < 1) return false;
        it.qty = Math.min(MAX_QTY, qty);
      }
      return true;
    });
    write(list);
  }

  function remove(pid, oi) {
    write(items().filter(function (it) { return !(it.pid === pid && it.oi === oi); }));
  }

  function clear() { write([]); }

  function detail() {
    var S = w.SITE || {};
    return items().map(function (it) {
      var p = S.products[it.pid], o = p.options[it.oi];
      return {
        pid: it.pid, oi: it.oi, qty: it.qty,
        name: p.name, weight: o.weight, kg: o.kg || 0, price: o.price,
        line: o.price * it.qty, href: p.href
      };
    });
  }

  function totals() {
    var S = w.SITE || {}, SH = S.shipping || {};
    var rows = detail();
    var sub = rows.reduce(function (a, r) { return a + r.line; }, 0);
    var kg = rows.reduce(function (a, r) { return a + r.kg * r.qty; }, 0);
    var fee = null;
    if (typeof SH.fee === 'number') {
      fee = (SH.freeKg && kg >= SH.freeKg) || (SH.freeOver && sub >= SH.freeOver) ? 0 : SH.fee;
    }
    return { rows: rows, sub: sub, kg: kg, fee: fee, total: sub + (fee || 0), count: rows.reduce(function (a, r) { return a + r.qty; }, 0) };
  }

  w.JSDCart = { items: items, add: add, setQty: setQty, remove: remove, clear: clear, detail: detail, totals: totals, keyOf: keyOf };
})(window);
