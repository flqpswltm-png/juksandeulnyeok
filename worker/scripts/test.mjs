// 가격 계산·토큰 서명 로컬 시험 (포트원 호출 없음). catalog.json이 비어 있으면(가격 null) 판매 거부가 정상.
import worker from '../src/index.js';
const env = { ALLOWED_ORIGIN: 'https://juksandeulnyeok.com', TOKEN_SECRET: 'x'.repeat(32), PAY_MODE: 'test', REQUIRE_IDENTITY: 'false' };
const r = await worker.fetch(new Request('https://x/api/order/prepare', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: env.ALLOWED_ORIGIN }, body: JSON.stringify({ items: [{ p: 'seoritae', o: 1, q: 2 }], buyer: { name: '홍길동', phone: '01012345678', zip: '54000', addr1: '전북 김제시' } }) }), env, { waitUntil() {} });
console.log(r.status, await r.text());
