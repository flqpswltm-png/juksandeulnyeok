/* 상품 상세·장바구니 화면 */
(function () {
  var S = window.SITE || {};
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function flash(msg) {
    var el = $('#shop-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'shop-toast';
      el.className = 'shop-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(flash._t);
    flash._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  var buy = $('[data-buy-box]');
  if (buy) {
    var pid = buy.getAttribute('data-buy-box');
    var p = S.products && S.products[pid];
    var sel = $('#opt-select', buy);
    var qty = $('#opt-qty', buy);
    var priceEl = $('#opt-price', buy);
    var stockEl = $('#opt-stock', buy);
    function current() {
      var i = parseInt(sel.value, 10) || 0;
      return p.options[i];
    }
    function sync() {
      var o = current();
      var sold = !o || o.soldout || p.status === '품절';
      priceEl.textContent = o && o.price ? won(o.price) : '';
      stockEl.textContent = sold ? '품절' : '판매 중';
      stockEl.className = 'stock ' + (sold ? 'out' : 'in');
      $$('[data-add], [data-buynow]', buy).forEach(function (b) { b.disabled = sold; });
    }
    if (sel) sel.addEventListener('change', sync);
    sync();
    var addBtn = $('[data-add]', buy);
    var nowBtn = $('[data-buynow]', buy);
    if (addBtn) addBtn.addEventListener('click', function () {
      var i = parseInt(sel.value, 10) || 0;
      var r = JSDCart.add(pid, i, qty.value);
      if (!r.ok) return alert(r.error);
      flash(p.name + ' ' + p.options[i].weight + '을(를) 장바구니에 담았습니다.');
    });
    if (nowBtn) nowBtn.addEventListener('click', function () {
      var i = parseInt(sel.value, 10) || 0;
      var r = JSDCart.add(pid, i, qty.value);
      if (!r.ok) return alert(r.error);
      location.href = 'checkout.html';
    });
  }

  var cartRoot = $('#cart-root');
  if (cartRoot) {
    function renderCart() {
      var t = JSDCart.totals();
      if (!t.rows.length) {
        cartRoot.innerHTML = '<div class="empty-cart"><p>장바구니가 비어 있습니다.</p><a class="btn btn-primary" href="products.html">상품 보러 가기</a></div>';
        return;
      }
      var html = '<table class="cart-table"><thead><tr><th>상품</th><th>용량</th><th>수량</th><th>금액</th><th></th></tr></thead><tbody>';
      t.rows.forEach(function (r) {
        html += '<tr><td><a href="' + r.href + '">' + r.name + '</a></td><td>' + r.weight + '</td>';
        html += '<td><input class="qty-in" type="number" min="1" max="20" value="' + r.qty + '" data-pid="' + r.pid + '" data-oi="' + r.oi + '"></td>';
        html += '<td>' + won(r.line) + '</td>';
        html += '<td><button type="button" class="btn btn-ghost btn-sm" data-del="' + r.pid + '" data-oi="' + r.oi + '">삭제</button></td></tr>';
      });
      html += '</tbody></table>';
      html += '<div class="cart-sum"><p>상품 금액 <b>' + won(t.sub) + '</b></p>';
      html += '<p>배송비 <b>' + (t.fee == null ? '-' : won(t.fee)) + '</b> <span class="muted">합계 ' + t.kg + 'kg' + (t.kg >= 10 ? ' · 무료배송' : ' · 10kg 이상 무료') + '</span></p>';
      html += '<p class="tot">총 결제 금액 <b>' + won(t.total) + '</b></p>';
      html += '<p class="muted small">결제 확인 후 2~3영업일 이내에 김제에서 발송합니다.</p>';
      html += '<div class="btn-row"><a class="btn btn-primary" href="checkout.html">주문·결제하기</a><a class="btn btn-ghost" href="products.html">쇼핑 계속하기</a></div></div>';
      cartRoot.innerHTML = html;
      $$('.qty-in', cartRoot).forEach(function (inp) {
        inp.addEventListener('change', function () {
          JSDCart.setQty(inp.getAttribute('data-pid'), parseInt(inp.getAttribute('data-oi'), 10), inp.value);
          renderCart();
        });
      });
      $$('[data-del]', cartRoot).forEach(function (b) {
        b.addEventListener('click', function () {
          JSDCart.remove(b.getAttribute('data-del'), parseInt(b.getAttribute('data-oi'), 10));
          renderCart();
        });
      });
    }
    renderCart();
    window.addEventListener('jsd-cart', renderCart);
  }
})();
