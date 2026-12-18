// 포트폴리오 프로젝트 목록. 이 배열만 수정하면 홈 카드와 상세 페이지에 반영됩니다.
// 아래 항목은 예시입니다. 실제 프로젝트로 바꿔 주세요.

export type Project = {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  period: string;
  role: string;
  problem: string;
  approach: string[];
  result: string[];
  links?: { label: string; href: string }[];
};

export const projects: Project[] = [
  {
    slug: "customer-segmentation",
    title: "고객 세그먼트 분석 파이프라인",
    summary: "구매 이력으로 RFM 세그먼트를 자동 산출하고 마케팅 타깃 리스트를 만드는 Python 파이프라인.",
    tags: ["Python", "pandas", "데이터 분석"],
    period: "2026",
    role: "분석 설계 · 개발",
    problem: "캠페인마다 타깃 고객을 수작업으로 뽑아 시간이 오래 걸리고 기준이 매번 달랐습니다.",
    approach: [
      "구매 데이터를 정제해 RFM(최근성·빈도·금액) 지표를 계산",
      "세그먼트 규칙을 코드로 고정해 누가 돌려도 같은 결과가 나오게 구성",
      "세그먼트별 리스트와 요약 리포트를 자동 생성",
    ],
    result: ["타깃 추출 시간 단축", "세그먼트 기준 표준화"],
  },
  {
    slug: "campaign-roi-dashboard",
    title: "캠페인 ROI 대시보드",
    summary: "바이브코딩으로 하루 만에 만든 캠페인 성과·ROI 비교 대시보드.",
    tags: ["바이브코딩", "Next.js", "데이터 시각화"],
    period: "2026",
    role: "기획 · 개발",
    problem: "캠페인 성과가 여러 스프레드시트에 흩어져 있어 한눈에 비교하기 어려웠습니다.",
    approach: [
      "AI와 대화하며 화면 구성과 지표 정의를 빠르게 반복",
      "채널별 비용·전환·ROI를 한 화면에서 비교하도록 설계",
      "필터로 기간과 채널을 바꿔 볼 수 있게 구현",
    ],
    result: ["보고 준비 시간 단축", "채널별 예산 배분 근거 확보"],
  },
  {
    slug: "agentic-report-automation",
    title: "에이전틱 리포트 자동화",
    summary: "AI 에이전트가 데이터를 읽고 주간 마케팅 리포트 초안을 작성하는 워크플로.",
    tags: ["에이전틱코딩", "Claude Code", "자동화"],
    period: "2026",
    role: "워크플로 설계 · 개발",
    problem: "매주 같은 형식의 리포트를 손으로 쓰는 데 반나절이 들었습니다.",
    approach: [
      "데이터 수집 → 지표 계산 → 요약 작성 단계를 에이전트 작업으로 분리",
      "각 단계 결과를 검증하는 체크 포인트 추가",
      "최종 초안을 사람이 검토·수정하는 흐름으로 마무리",
    ],
    result: ["리포트 작성 시간 단축", "보고 형식 일관성 향상"],
  },
  {
    slug: "habit-tracker-swiftui",
    title: "습관 트래커 iOS 앱",
    summary: "SwiftUI로 만든 개인 습관 기록 앱. 기록 데이터를 차트로 보여줍니다.",
    tags: ["SwiftUI", "iOS", "Swift Charts"],
    period: "2026",
    role: "디자인 · 개발",
    problem: "습관을 꾸준히 기록하고 변화를 눈으로 확인할 간단한 도구가 필요했습니다.",
    approach: [
      "SwiftUI 선언형 UI로 기록 화면을 단순하게 구성",
      "기록 데이터를 주·월 단위 차트로 시각화",
      "알림으로 기록을 잊지 않도록 지원",
    ],
    result: ["직접 매일 사용하는 앱 완성", "SwiftUI 설계 패턴 정리"],
  },
];

export function getProject(slug: string) {
  return projects.find((p) => p.slug === slug);
}
