import OpenAI from "openai";
import type { Config } from "@netlify/functions";

const ranges = {
  science: "중학교 1학년 2학기 천재교과서 과학 1 임성숙. 시험 범위는 Ⅳ 물질의 상태 변화, Ⅴ 힘의 작용, Ⅵ 기체의 성질, Ⅶ 태양계 중 1. 태양계의 구성원까지다. Ⅶ의 지구와 달의 운동은 제외한다. 주요 교과서 용어: 확산, 증발, 물질의 세 가지 상태, 입자 모형, 상태 변화와 열에너지, 여러 가지 힘, 중력, 탄성력, 마찰력, 부력, 알짜힘, 힘과 운동 상태, 기체의 압력과 부피, 기체의 온도와 부피, 보일 법칙, 샤를 법칙, 태양계 구성 천체, 행성 분류, 태양 활동, 천체 관측.",
  social: "중학교 1학년 2학기 비상교육 사회 ① 강창숙 2022 개정. 시험 범위는 Ⅸ 민주주의와 시민, Ⅹ 정치과정과 시민 참여, Ⅺ 일상생활과 법 중 3. 재판의 의미와 공정한 재판의 3-(2) 공정한 재판을 위한 제도까지다. Ⅻ 인권과 기본권은 시험 범위가 아니므로 절대 출제하지 않는다. 교과서 핵심 용어와 표현을 사용한다."
} as const;

const unitRules = {
  science: "단원별 출제 비율을 균형 있게 하고, 개념 확인·입자 모형·실험 설계·표/그래프 해석·생활 적용·원인 추론을 섞는다. 기체와 힘 단원도 빠뜨리지 않는다. 열의 단원(Ⅲ), 지구와 달의 운동(Ⅶ-2), 다른 학년 내용은 출제하지 않는다.",
  social: "Ⅸ 민주주의와 시민, Ⅹ 정치과정과 시민 참여, Ⅺ 일상생활과 법의 3-(2) 공정한 재판을 위한 제도까지를 고르게 출제한다. Ⅸ에서는 민주주의의 원리·정치 형태·시민의 역할, Ⅹ에서는 선거·정치 주체·정치 과정·지방 자치와 주민 참여, Ⅺ에서는 법의 의미·목적·종류·재판의 종류·공정한 재판 제도를 다룬다. Ⅺ-3-(2) 뒤의 모든 내용과 Ⅻ 인권과 기본권은 절대 출제하지 않는다. 단원별 문항 수를 균형 있게 유지하고, 같은 용어 정의만 반복하지 말고 사례 판단·자료 분석·제도 비교·순서 배열·주장 평가를 다양하게 섞는다."
} as const;

export default async (request: Request) => {
  const body = await request.json().catch(() => null) as { subject?: keyof typeof ranges; level?: number } | null;
  if (!body?.subject || !(body.subject in ranges) || ![1, 2, 3].includes(Number(body.level))) {
    return Response.json({ error: "과목과 레벨을 확인해 주세요." }, { status: 400 });
  }

  const client = new OpenAI();
  const prompt = `너는 한국 중학교 1학년 교과서 기반 내신 문제 출제자다. 아래 범위와 금지 사항을 엄격하게 지켜라.\n\n[정확한 범위]\n${ranges[body.subject]}\n\n[출제 규칙]\n${unitRules[body.subject]}\n난이도 ${body.level}/3에 맞는 4지선다 객관식 20문제를 JSON 배열로 작성한다. 난이도 구분은 반드시 다음과 같이 뚜렷해야 한다: 레벨 1은 교과서 핵심 용어·정의·대표 사례를 한 단계로 판단하는 기본 문제다. 레벨 2는 비슷한 개념을 구별하거나 조건 2개, 짧은 자료, 일상 사례를 연결해 판단해야 하는 살짝 헷갈리는 응용 문제다. 레벨 3은 표·그래프·실험 결과·복합 사례에서 핵심 정보를 골라 2~3단계로 추론하거나 여러 교과 개념을 연결해야 하는 어려운 심화 문제다. 레벨 3은 레벨 1·2의 단순한 표현 바꾸기가 되어서는 안 된다. 단, 모든 문제는 중학교 1~2학년 수준의 교과서 범위 안에서 해결 가능해야 하며 고등학교 개념, 고등 수학 공식, 대학 수준 용어, 시험 범위 밖 단원은 절대 포함하지 않는다. 어려움은 낯선 전문 지식이 아니라 조건 해석과 개념 적용의 깊이로 높인다. 한 세트 안에서 같은 개념이나 질문 틀을 반복하지 않는다. 문제 유형은 개념 확인, 사례 분석, 표·그래프 해석, 실험·탐구 설계, 원인 추론, 개념 비교를 다양하게 섞는다. 모든 문항은 topic, unit, kind, question, choices(정확히 4개), answer, explanation을 가진다. 정답은 choices 중 정확히 하나여야 한다. 해설은 정답의 근거와 관련 개념을 1~3문장으로 설명한다. 범위가 불확실한 개념은 만들지 말고 출제하지 않는다. 출력은 JSON 배열만 반환한다.`;

  try {
    const response = await client.responses.create({
      model: "gpt-6-luna",
      input: prompt,
      reasoning: { effort: "low" }
    });
    return Response.json({ text: response.output_text });
  } catch {
    return Response.json({ error: "AI 문제 생성에 실패했어요. 기본 문제은행을 사용해 주세요." }, { status: 502 });
  }
};

export const config: Config = { path: "/api/generate-questions", method: "POST" };
