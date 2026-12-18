const products = `${import.meta.env.BASE_URL}products/`

export const content = {
  brand: '마네 쇼핑',
  header: {
    profile: '마네킹 화면으로 이동',
    cart: '장바구니',
    menuOpen: '메뉴 열기',
    menuClose: '메뉴 닫기',
  },
  nav: [
    { label: '첫 화면', href: '#hero' },
    { label: '상품 범위', href: '#range' },
    { label: '상의', href: '#tops' },
    { label: '하의', href: '#bottoms' },
    { label: '신발', href: '#shoes' },
    { label: '상품 디테일', href: '#detail' },
    { label: '착장 미리보기', href: '#preview' },
    { label: '모델 설정', href: '#model' },
    { label: '이용 범위', href: '#scope' },
    { label: '조합 확인', href: '#combination' },
  ],
  hero: {
    image: `${products}hero.webp`,
    eyebrow: '마네 쇼핑',
    title: '고른 옷을,\n마네킹에 입혀 보세요',
    description:
      '실제 매장처럼 진열된 옷과 신발을 둘러보고, 고른 상품을 마네킹에 입혀 색과 조합을 먼저 확인해 보세요.',
    cta: '상품 구경하기',
    visualLabel: '상품을 고르고 마네킹에 입히는 과정',
  },
  range: {
    eyebrow: '상품 범위',
    title: '한 화면에서 고르고, 바로 입혀 보세요',
    description:
      '상의·하의·신발을 독립적으로 고르면 마네킹 착장에 바로 반영됩니다.',
    categories: [
      {
        title: '상의',
        description: '흰색 반팔 티셔츠를 살펴보세요.',
        href: '#tops',
        action: '상의 구경하기',
      },
      {
        title: '하의',
        description: '워싱이 들어간 청바지를 살펴보세요.',
        href: '#bottoms',
        action: '하의 구경하기',
      },
      {
        title: '신발',
        description: '갈색 구두를 살펴보세요.',
        href: '#shoes',
        action: '신발 구경하기',
      },
    ],
  },
  categories: {
    tops: {
      eyebrow: '상의',
      title: '반팔 티셔츠',
      description: '앞면과 뒷면을 확인하고 마네킹에 입혀 보세요.',
      display: '행거 진열',
    },
    bottoms: {
      eyebrow: '하의',
      title: '바지',
      description: '앞면과 뒷면을 확인하고 마네킹에 입혀 보세요.',
      display: '행거 진열',
    },
    shoes: {
      eyebrow: '신발',
      title: '신발',
      description: '앞면과 뒷면을 확인하고 마네킹에 신겨 보세요.',
      display: '신발장 진열',
    },
  },
  products: {
    tops: [
      {
        id: 'white-tee',
        name: '흰색 반팔 티셔츠',
        category: 'tops',
        frontImage: `${products}white-tee-front.webp`,
        backImage: `${products}white-tee-back.webp`,
      },
    ],
    bottoms: [
      {
        id: 'denim-pants',
        name: '청바지',
        category: 'bottoms',
        frontImage: `${products}denim-pants-front.webp`,
        backImage: `${products}denim-pants-back.webp`,
      },
    ],
    shoes: [
      {
        id: 'brown-shoes',
        name: '갈색 구두',
        category: 'shoes',
        frontImage: `${products}brown-shoes-front.webp`,
        backImage: `${products}brown-shoes-back.webp`,
      },
    ],
  },
  detail: {
    eyebrow: '상품 디테일',
    title: '앞과 뒤를 나란히 확인하세요',
    description:
      '상품을 선택하면 앞면과 뒷면 렌더를 함께 보여줍니다. 장바구니에 담아 착장 조합을 이어갈 수 있습니다.',
    emptyTitle: '상품을 선택해 주세요',
    emptyDescription: '상의·하의·신발 목록에서 상품을 선택하면 여기에서 앞뒤를 확인할 수 있습니다.',
    front: '앞면',
    back: '뒷면',
    add: '장바구니 담기',
    added: '장바구니에 담김',
    close: '상품 상세 닫기',
  },
  preview: {
    eyebrow: '착장 미리보기',
    title: '마네킹에 입혀진 모습을 확인하세요',
    description:
      '선택한 상의·하의·신발이 각각 적용됩니다. 전면과 후면을 바꿔 가며 확인하세요.',
    empty: '상품을 선택하면 착장이 적용됩니다',
    front: '전면',
    back: '후면',
    left: '왼쪽 회전',
    right: '오른쪽 회전',
    reset: '정면 초기화',
    dragHint: '드래그하여 회전',
  },
  model: {
    eyebrow: '모델 설정',
    title: '모델과 키를 고르세요',
    description:
      '남성형·여성형 중 선택하고 키를 조절하면 착장 미리보기에 반영됩니다.',
    genderLabel: '모델',
    male: '남성형',
    female: '여성형',
    heightLabel: '키',
    heightUnit: 'cm',
    heightRange: '키 슬라이더',
    heightInput: '키 입력',
    presets: [150, 175, 190],
  },
  scope: {
    eyebrow: '이용 범위 안내',
    title: '시각적 코디 확인을 위한 미리보기',
    description:
      '마네킹과 의상은 성별 모델 및 키에 맞춘 시각적 미리보기입니다. 실제 사이즈·착용감 측정이나 물리 기반 천 시뮬레이션은 제공하지 않습니다.',
    points: [
      '실제 매장 조명과 기준 크기 안에서 상품을 비교합니다.',
      '상의·하의·신발을 독립적으로 조합합니다.',
      '실제 핏·사이즈 정확도를 보장하지 않습니다.',
    ],
  },
  combination: {
    eyebrow: '조합 확인',
    title: '담은 상품으로 조합을 이어보세요',
    description:
      '장바구니에는 같은 상품을 한 번만 담습니다. 필요 없는 상품은 삭제하고 마네킹에서 착장을 이어볼 수 있습니다.',
    empty: '아직 담은 상품이 없습니다.',
    remove: '삭제',
    previewCta: '마네킹에서 이어 보기',
    cartCount: '담은 상품',
  },
  footer: {
    brand: '마네 쇼핑',
    text: '색과 조합을 먼저 확인하는 시각적 코디 미리보기',
  },
  aria: {
    profile: '마네킹 화면으로 이동',
    cart: '장바구니 섹션으로 이동',
    openMenu: '메뉴 열기',
    closeMenu: '메뉴 닫기',
    product: '상품 상세 열기',
    decreaseRotation: '왼쪽으로 회전',
    increaseRotation: '오른쪽으로 회전',
    resetRotation: '정면으로 초기화',
    remove: '상품 삭제',
  },
}
