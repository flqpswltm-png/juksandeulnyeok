# 결제 검증 서버 (Cloudflare Worker)

정적 홈페이지(GitHub Pages)는 서버가 없어서 결제 위·변조를 막을 수 없습니다. 이 워커가 포트원 API Secret을 보관하고
(1) 가격표로 금액 계산 → (2) 결제 후 포트원에서 결제 건을 **다시 조회**해 금액·상품·상태를 대조 → (3) 주문 알림을 보냅니다.
무료(Workers Free, 하루 10만 요청), 한국 서울 PoP 있음, 서버 관리 없음.

## 이사님이 준비할 것 (비밀값은 채팅·코드에 적지 말고 직접 입력)
| 값 | 어디서 | 어디에 넣나 |
|---|---|---|
| Store ID | 포트원 콘솔 > 결제 연동 > 연동 정보 > 식별코드·API Keys | `assets/js/data.js` payment.storeId |
| 결제 채널 키(테스트→실연동) | 포트원 콘솔 > 연동 정보 > 채널 관리 | payment.channelKey |
| 본인인증(다날) 채널 키 | 같은 곳 | payment.identityChannelKey |
| V2 API Secret | 같은 곳 > V2 API | `wrangler secret put PORTONE_API_SECRET` |
| 웹훅 시크릿 | 포트원 콘솔 > 웹훅 | `wrangler secret put PORTONE_WEBHOOK_SECRET` |
| 임의 문자열 32자+ | 직접 | `wrangler secret put TOKEN_SECRET` |
| (선택) 주문 알림 Slack/Discord 웹훅 URL | 직접 | `wrangler secret put NOTIFY_WEBHOOK_URL` |

## 배포
```
cd worker && npm i && npx wrangler login   # 무료 Cloudflare 계정
npx wrangler secret put PORTONE_API_SECRET  # (위 비밀값 4~5개)
npm run deploy                              # 가격·배송비(data.js)를 catalog.json으로 동기화 후 배포
```
나온 주소(`https://jsd-pay.<계정>.workers.dev`)를 data.js `payment.apiBase`에 넣고, 포트원 콘솔 웹훅 URL을 `<주소>/api/payment/webhook`으로 등록합니다.
**가격·배송비를 바꾸면 `npm run deploy`를 다시 실행**해야 서버 가격표가 바뀝니다.
실결제 전환: wrangler.toml `PAY_MODE="live"`, data.js `mode:"live"`, 라이브 채널 키로 교체(live에서는 테스트 채널 결제를 거부).
