// assets/js/data.js 의 가격·배송비를 읽어 worker/src/catalog.json 으로 만듭니다. (가격의 원본은 data.js 하나)
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../../assets/js/data.js', import.meta.url), 'utf8');
const ctx = { window: {} }; vm.runInNewContext(src, ctx);
const S = ctx.window.SITE;
const products = {};
for (const [id, p] of Object.entries(S.products)) {
  products[id] = { name: p.name, soldout: p.status === '품절',
    options: p.options.map(o => ({ weight: o.weight, kg: o.kg || 0, price: o.price, soldout: !!o.soldout })) };
}
const out = { products, shipping: { fee: S.shipping.fee, freeOver: S.shipping.freeOver, freeKg: S.shipping.freeKg || null } };
writeFileSync(new URL('../src/catalog.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log('catalog.json 갱신:', Object.keys(products).length, '개 상품');
