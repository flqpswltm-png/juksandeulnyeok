/* =====================================================================
   죽산들녘 온라인 스토어 (유한회사 한걸음 농업회사법인) — 정보 수정 파일
   ---------------------------------------------------------------------
   · 메모장(또는 VS Code)으로 열어서 "따옴표 안의 글자"만 바꾸고 저장하세요.
   · 따옴표(" "), 쉼표(,), 중괄호({ })는 지우지 마세요.
   · 가격은 숫자만 씁니다. 예) price: 6000
   · 저장한 뒤 페이지를 새로고침하면 바로 반영됩니다.
   · 가격·배송비를 바꾸면 worker 쪽 catalog.json도 다시 맞춰 배포하세요.
   ===================================================================== */
window.SITE = {

  /* 1) 브랜드 */
  brand: {
    name: "죽산들녘",
    tagline: "김제 죽산 들녘에서 기르고 거둔 콩·팥",
    company: "유한회사 한걸음 농업회사법인"
  },

  /* 2) 연락처 — 비워 두면("") 공개 화면에서는 해당 항목·버튼이 숨겨집니다. */
  contact: {
    phone: "010-3437-1243",
    sms: "010-3437-1243",
    email: "flqpswltm@naver.com",
    landline: "063-548-8003",
    hours: ""
  },

  /* 3) 링크 */
  links: {
    kakaoChannelUrl: ""
  },

  /* 4) 법적 표시(바닥글) */
  legal: {
    ceo: "김광배",
    address: "전북특별자치도 김제시 죽산면 죽산로 153",
    bizNo: "365-81-02883",
    mailOrderNo: "제2026-전북김제-0162호",
    privacyOfficer: "김광배",
    hosting: "GitHub, Inc.",
    effective: "2026-12-31"
  },

  /* 4-1) 배송 */
  shipping: {
    fee: 5000,
    freeOver: null,
    freeKg: 10,
    carrier: "택배",
    shipDays: "2~3"
  },

  /* 4-2) 온라인 결제(포트원 V2) — API Secret은 서버(worker)에만 보관합니다. */
  payment: {
    enabled: true,
    mode: "test",
    storeId: "",
    channelKey: "",
    identityChannelKey: "",
    requireIdentity: true,
    apiBase: ""
  },

  /* 5) 상품 — kg당 가격을 기준으로 용량별 가격을 둡니다.
        soldout: true → 해당 용량 품절
        status: "판매 중" / "품절" */
  products: {
    seoritae: {
      name: "서리태",
      status: "판매 중",
      year: "2026년산",
      origin: "국산(전북 김제시)",
      unit: "6,000원/kg",
      summary: "검은 껍질에 알이 굵은 콩. 밥에 넣으면 구수합니다.",
      href: "product-seoritae.html",
      image: "seoritae",
      options: [
        { weight: "500g", kg: 0.5, price: 3000, soldout: false },
        { weight: "1kg",  kg: 1, price: 6000, soldout: false },
        { weight: "2kg",  kg: 2, price: 12000, soldout: false },
        { weight: "4kg",  kg: 4, price: 24000, soldout: false }
      ]
    },
    baektae: {
      name: "백태(메주콩)",
      status: "판매 중",
      year: "2026년산",
      origin: "국산(전북 김제시)",
      unit: "5,500원/kg",
      summary: "메주·두부·콩국수의 기본이 되는 노란 콩.",
      href: "product-baektae.html",
      image: "baektae",
      options: [
        { weight: "500g", kg: 0.5, price: 2750, soldout: false },
        { weight: "1kg",  kg: 1, price: 5500, soldout: false },
        { weight: "2kg",  kg: 2, price: 11000, soldout: false },
        { weight: "4kg",  kg: 4, price: 22000, soldout: false }
      ]
    },
    yakkong: {
      name: "약콩(쥐눈이콩)",
      status: "판매 중",
      year: "2026년산",
      origin: "국산",
      unit: "9,000원/kg",
      summary: "알이 작고 윤기 나는 검은 콩. 콩밥·콩자반에 잘 맞습니다.",
      href: "product-yakkong.html",
      image: "yakkong",
      options: [
        { weight: "500g", kg: 0.5, price: 4500, soldout: false },
        { weight: "1kg", kg: 1, price: 9000, soldout: false },
        { weight: "2kg", kg: 2, price: 18000, soldout: false },
        { weight: "4kg", kg: 4, price: 36000, soldout: false }
      ]
    },
    pat: {
      name: "팥",
      status: "판매 중",
      year: "2026년산",
      origin: "국산",
      unit: "10,000원/kg",
      summary: "팥밥·팥죽·단팥에 두루 쓰는 붉은 팥.",
      href: "product-pat.html",
      image: "pat",
      options: [
        { weight: "500g", kg: 0.5, price: 5000, soldout: false },
        { weight: "1kg", kg: 1, price: 10000, soldout: false },
        { weight: "2kg", kg: 2, price: 20000, soldout: false },
        { weight: "4kg", kg: 4, price: 40000, soldout: false }
      ]
    }
  },

  showTodo: false
};
