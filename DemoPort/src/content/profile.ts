export const profile = {
  name: "Monica",
  title: "마케팅 고객데이터 분석 전문가",
  tagline: "고객 데이터로 인사이트를 찾고, AI와 함께 그 인사이트를 제품으로 만듭니다.",
  email: "oukeunjin82@gmail.com",
  about: [
    "마케팅 현장에서 고객 데이터를 분석하며 세그먼트, 리텐션, 캠페인 성과를 숫자로 설명해 왔습니다.",
    "분석에서 멈추지 않고 직접 도구를 만들기 위해 개발을 시작했고, 지금은 바이브코딩과 에이전틱코딩으로 아이디어를 빠르게 동작하는 제품으로 옮깁니다.",
    "Python으로 데이터를 다루고, SwiftUI로 사용자가 손에 쥐는 앱을 만듭니다.",
  ],
  highlights: [
    { value: "Data", label: "고객 세그먼트 · 리텐션 · ROI 분석" },
    { value: "AI", label: "바이브코딩 · 에이전틱코딩" },
    { value: "Build", label: "Python 자동화 · SwiftUI 앱" },
  ],
} as const;

export type Skill = {
  name: string;
  summary: string;
  points: string[];
  icon: "sparkles" | "bot" | "code" | "smartphone";
};

export const skills: Skill[] = [
  {
    name: "바이브코딩",
    icon: "sparkles",
    summary: "AI와 대화하며 아이디어를 몇 시간 만에 동작하는 프로토타입으로 만듭니다.",
    points: ["빠른 프로토타이핑", "프롬프트 설계", "반복 개선"],
  },
  {
    name: "에이전틱코딩",
    icon: "bot",
    summary: "Claude Code 같은 AI 에이전트에게 여러 단계의 개발 작업을 맡기고 검증합니다.",
    points: ["멀티스텝 자동화", "에이전트 워크플로", "코드 리뷰·검증"],
  },
  {
    name: "Python",
    icon: "code",
    summary: "고객 데이터를 정제·분석·시각화하고, 반복 업무를 자동화합니다.",
    points: ["pandas · 통계 분석", "데이터 시각화", "파이프라인 · 자동화"],
  },
  {
    name: "SwiftUI",
    icon: "smartphone",
    summary: "선언형 UI로 깔끔하고 직관적인 iOS 앱을 만듭니다.",
    points: ["iOS 앱 개발", "선언형 UI 설계", "데이터 연동"],
  },
];
