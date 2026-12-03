/* 죽산들녘 주문·결제 — 포트원 V2 브라우저 SDK + 결제 검증 서버(worker/) 연동.
   설정은 assets/js/data.js 의 payment / shipping / products 에서 합니다. 키가 비어 있으면 결제 버튼은 켜지지 않습니다. */
(function () {
  var S = window.SITE || {}, P = S.payment || {}, SH = S.shipping || {};
  var $ = function (s) { return document.querySelector(s); };
  var form = $('#co-form'), statusEl = $('#co-status');
  var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
  var API = (P.apiBase || '').replace(/\/$/, '');
  var KEY = 'jsd-co-v1';

  // 판매 가능한 옵션 목록 (가격이 정해진 것만)
  var opts = [];
  Object.keys(S.products || {}).forEach(function (pid) {
    var p = S.products[pid];
    (p.options || []).forEach(function (o, i) {
      if (o.price && !o.soldout && p.status !== '품절') opts.push({ pid: pid, oi: i, name: p.name, weight: o.weight, kg: o.kg || 0, price: o.price });
    });
  });

  var ready = true, why = [];
  if (!opts.length) { ready = false; why.push('상품 가격이 아직 확정되지 않았습니다'); }
  if (typeof SH.fee !== 'number') { ready = false; why.push('배송비가 확정되지 않았습니다'); }
  if (!P.enabled) { ready = false; why.push('온라인 결제는 결제대행사 심사가 끝난 뒤 열립니다'); }
  if (P.enabled && (!P.storeId || !P.channelKey || !API)) { ready = false; why.push('결제 설정(storeId·channelKey·apiBase)이 비어 있습니다'); }
  if (P.enabled && P.requireIdentity && !P.identityChannelKey) { ready = false; why.push('본인인증 채널 키가 비어 있습니다'); }

  if (ready) {
    statusEl.className = 'honest';
    statusEl.textContent = P.mode === 'live' ? '상품·수량·배송지를 입력하고 결제해 주세요.' : '테스트 결제 모드입니다. 실제 결제는 되지 않습니다.';
  } else {
    statusEl.textContent = '지금은 결제할 수 없습니다. ' + why.join(' · ') + '. 주문은 전화·문자로 문의해 주세요.';
  }

  // ---- 상품 줄
  var itemsEl = $('#co-items');
  function optLabel(o) { return o.name + ' ' + o.weight + ' · ' + won(o.price); }
  function addRow(sel, qty) {
    var d = document.createElement('div'); d.className = 'co-item';
    var s = '<label>상품<select class="co-sel">' + opts.map(function (o, i) { return '<option value="' + i + '">' + optLabel(o) + '</option>'; }).join('') + '</select></label>';
    s += '<span></span><label>수량<input class="co-qty" type="number" min="1" max="20" value="' + (qty || 1) + '"></label>';
    s += '<button type="button" class="btn btn-ghost co-del" aria-label="삭제">삭제</button>';
    d.innerHTML = s; itemsEl.appendChild(d);
    if (sel != null) d.querySelector('.co-sel').value = sel;
    d.querySelector('.co-del').onclick = function () { if (itemsEl.children.length > 1) { d.remove(); calc(); } };
    d.querySelectorAll('select,input').forEach(function (e) { e.addEventListener('input', calc); });
  }
  function items() {
    return Array.prototype.map.call(itemsEl.children, function (d) {
      var o = opts[+d.querySelector('.co-sel').value]; var q = Math.max(1, Math.min(20, parseInt(d.querySelector('.co-qty').value, 10) || 1));
      return o ? { p: o.pid, o: o.oi, q: q, o_: o } : null;
    }).filter(Boolean);
  }
  function shipFee(sub, kg) { if (typeof SH.fee !== 'number') return null; if (SH.freeKg && kg >= SH.freeKg) return 0; return (SH.freeOver && sub >= SH.freeOver) ? 0 : SH.fee; }
  function calc() {
    var its = items(), sub = its.reduce(function (a, i) { return a + i.o_.price * i.q; }, 0), kg = its.reduce(function (a, i) { return a + (i.o_.kg || 0) * i.q; }, 0), f = shipFee(sub, kg);
    $('#co-sub').textContent = opts.length ? won(sub) : '-';
    $('#co-ship').textContent = f == null ? '확정 전' : won(f);
    $('#co-total').textContent = (opts.length && f != null) ? won(sub + f) : '-';
    return { sub: sub, fee: f, total: sub + (f || 0), its: its };
  }
  if (opts.length) { addRow(); $('#co-add').onclick = function () { addRow(); calc(); }; } else { $('#co-add').hidden = true; itemsEl.innerHTML = '<p class="muted">판매 중인 상품(가격 확정분)이 아직 없습니다.</p>'; }
  calc();

  // ---- 주소 검색
  $('#co-zip').onclick = function () {
    if (!window.daum || !daum.Postcode) { alert('주소 검색을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
    new daum.Postcode({ oncomplete: function (d) { form.zip.value = d.zonecode; form.addr1.value = d.roadAddress || d.address; form.addr2.focus(); } }).open();
  };

  // ---- 본인인증
  var idvBtn = $('#co-idv'), idvState = $('#co-idv-state'), idvToken = null;
  function uid(p) { return p + '-' + (crypto.randomUUID ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2))); }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ('서버 오류 ' + r.status)); return j; }); });
  }
  function phoneDigits() { return (form.phone.value || '').replace(/\D/g, ''); }
  function setIdv(tok) { idvToken = tok; idvState.textContent = tok ? '✔ 본인인증이 완료되었습니다.' : ''; }
  if (ready && P.requireIdentity) {
    idvBtn.hidden = false;
    idvBtn.onclick = function () {
      if (!form.name.value.trim() || phoneDigits().length < 10) { alert('받는 분 이름과 휴대전화를 먼저 입력해 주세요.'); return; }
      var id = uid('idv');
      sessionStorage.setItem(KEY, JSON.stringify(snapshot()));
      PortOne.requestIdentityVerification({
        storeId: P.storeId, channelKey: P.identityChannelKey, identityVerificationId: id,
        customer: { fullName: form.name.value.trim(), phoneNumber: phoneDigits() },
        bypass: { danal: { CPTITLE: 'juksandeulnyeok.com' } },
        redirectUrl: location.origin + location.pathname + '?idv=1'
      }).then(function (res) {
        if (res && res.code !== undefined) { alert(res.message || '본인인증에 실패했습니다.'); return; }
        return verifyIdv(id);
      });
    };
  }
  function verifyIdv(id) {
    return post('/api/identity/verify', { identityVerificationId: id }).then(function (j) { setIdv(j.token); })
      .catch(function (e) { alert('본인인증 확인 실패: ' + e.message); });
  }
  function snapshot() {
    var o = {}; ['name', 'phone', 'email', 'zip', 'addr1', 'addr2', 'memo'].forEach(function (k) { o[k] = form[k].value; });
    o.items = items().map(function (i) { return { s: opts.indexOf(i.o_), q: i.q }; }); return o;
  }
  function restore() {
    try { var o = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (!o) return;
      ['name', 'phone', 'email', 'zip', 'addr1', 'addr2', 'memo'].forEach(function (k) { form[k].value = o[k] || ''; });
      if (o.items && o.items.length && opts.length) { itemsEl.innerHTML = ''; o.items.forEach(function (i) { if (opts[i.s]) addRow(i.s, i.q); }); if (!itemsEl.children.length) addRow(); calc(); }
    } catch (e) {}
  }

  // ---- 결제
  var pay = $('#co-pay');
  if (!ready) { pay.disabled = true; pay.textContent = '결제 준비 중'; idvBtn.hidden = true; }
  function done(html) { form.hidden = true; var d = $('#co-done'); d.hidden = false; d.innerHTML = html; sessionStorage.removeItem(KEY); window.scrollTo(0, 0); }
  function complete(paymentId) {
    statusEl.textContent = '결제 내역을 확인하는 중입니다…';
    return post('/api/payment/complete', { paymentId: paymentId }).then(function (j) {
      statusEl.hidden = true;
      done('<h3>주문이 접수되었습니다</h3><p>주문번호 <b>' + paymentId + '</b><br>결제 금액 ' + won(j.amount) + '<br>출고되면 입력하신 휴대전화로 안내해 드립니다. 문의: <span data-bind="contact.phone"></span></p>');
      var b = document.querySelector('#co-done [data-bind]'); if (b && S.contact) b.textContent = S.contact.landline || S.contact.phone || '';
    }).catch(function (e) { statusEl.className = 'warn'; statusEl.textContent = '결제 확인에 실패했습니다: ' + e.message + ' (결제가 되었다면 곧 확인해 연락드리며, 급하면 전화 주세요.) 주문번호 ' + paymentId; });
  }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!ready) return;
    var c = calc();
    if (!c.its.length) return alert('상품을 선택해 주세요.');
    if (!form.name.value.trim()) return alert('받는 분 이름을 입력해 주세요.');
    if (phoneDigits().length < 10) return alert('휴대전화 번호를 확인해 주세요.');
    if (!form.zip.value || !form.addr1.value) return alert('주소를 검색해 입력해 주세요.');
    if (!form.a1.checked || !form.a2.checked || !form.a3.checked) return alert('필수 약관에 모두 동의해 주세요.');
    if (P.requireIdentity && !idvToken) return alert('먼저 휴대폰 본인인증을 해 주세요.');
    pay.disabled = true;
    var buyer = { name: form.name.value.trim(), phone: phoneDigits(), email: form.email.value.trim(), zip: form.zip.value, addr1: form.addr1.value, addr2: form.addr2.value.trim(), memo: form.memo.value.trim() };
    post('/api/order/prepare', { items: c.its.map(function (i) { return { p: i.p, o: i.o, q: i.q }; }), buyer: buyer, identityToken: idvToken })
      .then(function (o) {
        sessionStorage.setItem(KEY + '-pid', o.paymentId);
        return PortOne.requestPayment({
          storeId: P.storeId, channelKey: P.channelKey, paymentId: o.paymentId, orderName: o.orderName,
          totalAmount: o.totalAmount, currency: 'CURRENCY_KRW', payMethod: 'CARD', productType: 'PRODUCT_TYPE_REAL',
          customer: { fullName: buyer.name, phoneNumber: buyer.phone, email: buyer.email || undefined, address: { country: 'KR', addressLine1: buyer.addr1, addressLine2: buyer.addr2 || ' ', zipcode: buyer.zip } },
          customData: o.customData, redirectUrl: location.origin + location.pathname + '?pay=1'
        }).then(function (res) {
          if (res && res.code !== undefined) { alert(res.message || '결제가 취소되었거나 실패했습니다.'); pay.disabled = false; return; }
          return complete(o.paymentId);
        });
      }).catch(function (e) { alert('주문 처리 실패: ' + e.message); pay.disabled = false; });
  });

  // ---- 모바일 redirect 복귀
  var q = new URLSearchParams(location.search);
  if (ready) {
    restore();
    if (q.get('idv') && q.get('identityVerificationId') && !q.get('code')) verifyIdv(q.get('identityVerificationId'));
    else if (q.get('code') && (q.get('idv') || q.get('pay'))) { statusEl.className = 'warn'; statusEl.textContent = q.get('message') || '진행이 취소되었거나 실패했습니다.'; }
    if (q.get('pay') && q.get('paymentId') && !q.get('code')) complete(q.get('paymentId'));
  }
})();
