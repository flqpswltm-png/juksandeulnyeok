// 죽산들녘 결제 검증 서버 (Cloudflare Worker, 무상태)
//  POST /api/identity/verify   {identityVerificationId}            -> {token}   (다날 본인인증 결과를 포트원에 다시 조회)
//  POST /api/order/prepare     {items,buyer,identityToken}         -> {paymentId,orderName,totalAmount,customData}
//  POST /api/payment/complete  {paymentId}                         -> {status,amount}  (포트원에서 결제 조회 후 금액·상품 대조)
//  POST /api/payment/webhook   포트원 웹훅(서명 검증) -> 같은 검증 후 주문 알림
import catalog from './catalog.json' with { type: 'json' };

const PORTONE = 'https://api.portone.io';
const enc = new TextEncoder();

const json = (env, req, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(env, req) } });
function cors(env, req) {
  const o = req.headers.get('Origin');
  const ok = o && (o === env.ALLOWED_ORIGIN || /^http:\/\/localhost(:\d+)?$/.test(o));
  return { 'Access-Control-Allow-Origin': ok ? o : env.ALLOWED_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
}
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64u = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(secret, data, raw = false) {
  const key = await crypto.subtle.importKey('raw', raw ? secret : enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', key, enc.encode(data));
}
function safeEq(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

async function portone(env, path) {
  const r = await fetch(PORTONE + path, { headers: { Authorization: 'PortOne ' + env.PORTONE_API_SECRET } });
  if (r.status === 404) return null;
  if (!r.ok) throw new HttpError(502, '결제사 조회 실패(' + r.status + ')');
  return r.json();
}
class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }

// 서버가 가진 가격표로 금액 계산 (브라우저가 보낸 금액은 믿지 않음)
function price(items) {
  if (!Array.isArray(items) || !items.length || items.length > 10) throw new HttpError(400, '상품 정보가 올바르지 않습니다');
  let sub = 0, kg = 0; const names = [];
  for (const it of items) {
    const p = catalog.products[it.p]; const o = p && p.options[it.o]; const q = Number(it.q);
    if (!o || p.soldout || o.soldout || !o.price) throw new HttpError(400, '판매하지 않는 상품입니다');
    if (!Number.isInteger(q) || q < 1 || q > 20) throw new HttpError(400, '수량이 올바르지 않습니다');
    sub += o.price * q; kg += (o.kg || 0) * q; names.push(`${p.name} ${o.weight}×${q}`);
  }
  const { fee, freeOver, freeKg } = catalog.shipping;
  if (typeof fee !== 'number') throw new HttpError(409, '배송비가 아직 확정되지 않았습니다');
  const ship = (freeKg && kg >= freeKg) || (freeOver && sub >= freeOver) ? 0 : fee;
  let orderName = names[0] + (names.length > 1 ? ` 외 ${names.length - 1}건` : '');
  return { total: sub + ship, sub, ship, orderName, names };
}

async function identityVerify(env, id) {
  if (!/^[\w-]{8,100}$/.test(id || '')) throw new HttpError(400, '본인인증 번호가 올바르지 않습니다');
  const v = await portone(env, '/identity-verifications/' + encodeURIComponent(id));
  if (!v || v.status !== 'VERIFIED') throw new HttpError(400, '본인인증이 완료되지 않았습니다');
  if (env.PAY_MODE === 'live' && v.channel && v.channel.type !== 'LIVE') throw new HttpError(400, '테스트 채널 인증은 사용할 수 없습니다');
  const exp = Math.floor(Date.now() / 1000) + 30 * 60;
  const body = `${id}.${exp}`;
  return { token: `${body}.${b64u(await hmac(env.TOKEN_SECRET, body))}`, name: v.verifiedCustomer && v.verifiedCustomer.name };
}
async function checkToken(env, tok) {
  const [id, exp, sig] = String(tok || '').split('.');
  if (!id || !exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEq(sig, b64u(await hmac(env.TOKEN_SECRET, `${id}.${exp}`)));
}

async function prepare(env, body) {
  const { total, orderName } = price(body.items);
  const idRequired = env.REQUIRE_IDENTITY !== 'false';
  if (idRequired && !(await checkToken(env, body.identityToken))) throw new HttpError(401, '본인인증이 필요하거나 만료되었습니다');
  const b = body.buyer || {};
  if (!b.name || !/^\d{10,11}$/.test(b.phone || '') || !b.zip || !b.addr1) throw new HttpError(400, '받는 분 정보를 확인해 주세요');
  const rnd = crypto.getRandomValues(new Uint8Array(6)); const paymentId = 'jsd-' + Date.now().toString(36) + '-' + [...rnd].map(x => x.toString(16).padStart(2, '0')).join('');
  const customData = JSON.stringify({ v: 1, items: body.items.map(i => ({ p: i.p, o: i.o, q: i.q })), idt: body.identityToken || '', b: { n: b.name, t: b.phone, z: b.zip, a: (b.addr1 + ' ' + (b.addr2 || '')).slice(0, 120), m: (b.memo || '').slice(0, 60) } });
  return { paymentId, orderName, totalAmount: total, customData };
}

async function complete(env, ctx, paymentId, source) {
  if (!/^jsd-[\w-]{6,60}$/.test(paymentId || '')) throw new HttpError(400, '주문번호가 올바르지 않습니다');
  const pay = await portone(env, '/payments/' + encodeURIComponent(paymentId));
  if (!pay) throw new HttpError(404, '결제 내역이 없습니다');
  if (pay.status !== 'PAID') throw new HttpError(409, '결제가 완료되지 않았습니다(' + pay.status + ')');
  if (env.PAY_MODE === 'live' && pay.channel && pay.channel.type !== 'LIVE') throw new HttpError(400, '테스트 채널 결제는 인정하지 않습니다');
  let cd; try { cd = JSON.parse(pay.customData || '{}'); } catch { throw new HttpError(400, '주문 정보가 올바르지 않습니다'); }
  const exp = price(cd.items);
  if (pay.amount.total !== exp.total || pay.currency !== 'KRW') { throw new HttpError(409, '결제 금액이 주문 금액과 다릅니다'); }
  if (env.REQUIRE_IDENTITY !== 'false' && !(await checkToken(env, cd.idt))) throw new HttpError(401, '본인인증 확인 실패');
  const order = { paymentId, paidAt: pay.paidAt, amount: pay.amount.total, items: exp.names, buyer: cd.b, test: pay.channel && pay.channel.type === 'TEST' };
  let first = true;
  if (env.ORDERS) { first = !(await env.ORDERS.get(paymentId)); if (first) await env.ORDERS.put(paymentId, JSON.stringify(order)); }
  if (first && env.NOTIFY_WEBHOOK_URL) {
    const text = `[죽산들녘 주문${order.test ? '·테스트' : ''}] ${paymentId}\n${order.items.join(', ')}\n${order.amount.toLocaleString('ko-KR')}원\n${cd.b.n} ${cd.b.t}\n(${cd.b.z}) ${cd.b.a}${cd.b.m ? '\n메모: ' + cd.b.m : ''}`;
    ctx.waitUntil(fetch(env.NOTIFY_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, content: text }) }));
  }
  return { status: 'PAID', amount: order.amount };
}

// Standard Webhooks 서명 검증 (포트원 V2 웹훅)
async function webhook(env, ctx, req) {
  const body = await req.text();
  const id = req.headers.get('webhook-id'), ts = req.headers.get('webhook-timestamp'), sigs = req.headers.get('webhook-signature') || '';
  if (!id || !ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) throw new HttpError(400, 'bad webhook');
  const key = Uint8Array.from(atob(env.PORTONE_WEBHOOK_SECRET.replace(/^whsec_/, '')), c => c.charCodeAt(0));
  const expect = b64(await hmac(key, `${id}.${ts}.${body}`, true));
  if (!sigs.split(' ').some(s => safeEq(s.replace(/^v1,/, ''), expect))) throw new HttpError(400, 'bad signature');
  const ev = JSON.parse(body);
  if (ev.data && ev.data.paymentId && /Paid/.test(ev.type || '')) await complete(env, ctx, ev.data.paymentId, 'webhook').catch(() => {});
  return { ok: true };
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, req) });
    try {
      if (req.method !== 'POST') return json(env, req, { ok: true, service: 'jsd-pay', mode: env.PAY_MODE });
      if (url.pathname === '/api/payment/webhook') return json(env, req, await webhook(env, ctx, req));
      const o = req.headers.get('Origin');
      if (o && o !== env.ALLOWED_ORIGIN && !/^http:\/\/localhost/.test(o)) throw new HttpError(403, 'origin');
      const body = await req.json().catch(() => ({}));
      if (url.pathname === '/api/identity/verify') return json(env, req, await identityVerify(env, body.identityVerificationId));
      if (url.pathname === '/api/order/prepare') return json(env, req, await prepare(env, body));
      if (url.pathname === '/api/payment/complete') return json(env, req, await complete(env, ctx, body.paymentId));
      return json(env, req, { error: 'not found' }, 404);
    } catch (e) {
      return json(env, req, { error: e instanceof HttpError ? e.message : '서버 오류' }, e instanceof HttpError ? e.status : 500);
    }
  }
};
