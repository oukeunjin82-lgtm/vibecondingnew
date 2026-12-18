"""컬리 상품 후기 수집 + 한국어 감성(긍정/부정) 분석 모듈.

- 수집: 컬리 웹페이지가 사용하는 공개 후기 API(커서 기반 페이지네이션)를 호출합니다.
- 분석: 컬리 후기에는 별점이 없으므로, 한국어 감성 사전 + 부정어/역접 처리 규칙으로
  각 후기를 긍정 / 부정 / 중립으로 분류합니다.
"""

from __future__ import annotations

import re
import time
from typing import Callable

import pandas as pd
import requests

API_URL = "https://api.kurly.com/product-review/v4/contents-products/{no}/reviews"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
    ),
    "Referer": "https://www.kurly.com/",
    "Accept": "application/json",
}
SORT_TYPES = {"최신순": "RECENTLY", "추천순": "RECOMMEND"}


# --------------------------------------------------------------------------- #
# 수집
# --------------------------------------------------------------------------- #
def extract_product_no(url_or_no: str) -> str:
    """'https://www.kurly.com/goods/5088325?...' 또는 '5088325' 에서 상품번호 추출."""
    text = url_or_no.strip()
    m = re.search(r"/goods/(\d+)", text)
    if m:
        return m.group(1)
    if text.isdigit():
        return text
    raise ValueError("컬리 상품 URL(…/goods/번호) 또는 상품번호를 입력해주세요.")


def fetch_reviews(
    url_or_no: str,
    max_count: int = 300,
    sort: str = "RECENTLY",
    progress: Callable[[int, int], None] | None = None,
    page_size: int = 50,
    delay: float = 0.3,
) -> pd.DataFrame:
    """후기를 max_count개까지 수집해 DataFrame으로 반환."""
    product_no = extract_product_no(url_or_no)
    url = API_URL.format(no=product_no)
    rows: list[dict] = []
    seen: set[int] = set()
    after: str | None = None

    with requests.Session() as s:
        s.headers.update(HEADERS)
        while len(rows) < max_count:
            params = {
                "sortType": sort,
                "size": min(page_size, max_count - len(rows)),
                "onlyImage": "false",
            }
            if after:
                params["after"] = after
            r = s.get(url, params=params, timeout=15)
            r.raise_for_status()
            body = r.json()
            if not body.get("success"):
                raise RuntimeError(body.get("message") or "후기 API 응답 오류")
            data = body.get("data") or {}
            reviews = data.get("reviews") or []
            for rv in reviews:
                if rv["no"] in seen:
                    continue
                seen.add(rv["no"])
                rows.append(
                    {
                        "no": rv["no"],
                        "작성일": (rv.get("registeredAt") or "")[:10],
                        "작성자": rv.get("ownerName", ""),
                        "등급": rv.get("ownerGrade", ""),
                        "상품명": rv.get("dealProductName", ""),
                        "도움돼요": rv.get("likeCount", 0),
                        "내용": (rv.get("contents") or "").strip(),
                    }
                )
            if progress:
                progress(min(len(rows), max_count), max_count)
            after = (data.get("nextCursor") or {}).get("after")
            if not reviews or not after:
                break
            time.sleep(delay)

    return pd.DataFrame(rows[:max_count])


# --------------------------------------------------------------------------- #
# 감성 분석 (사전 + 규칙 기반)
# --------------------------------------------------------------------------- #
# 먼저 처리하는 "부정의 부정"/뒤집힘 표현: 매칭되면 점수를 주고 해당 부분을 지웁니다.
OVERRIDES: list[tuple[str, float]] = [
    # 감성과 무관한 표현 → 점수 없이 제거
    (r"(별로|원래|잘)\s*안\s*좋아하|아쉽게도|좋겠", 0.0),
    # 긍정 단어가 부정된 경우 → 부정
    (r"(맛있|맛나|좋|괜찮|만족스럽|훌륭하|추천하)(지|진|지는)\s*(않|않아|않네|않습|못하|못해|않았)", -2.0),
    (r"(안|못)\s*(좋|맛있|맛나|괜찮)", -2.0),
    (r"재구매\s*(는|의사|할\s*일|할일)?\s*(안|없|X|x|노|NO|no|글쎄)", -2.5),
    (r"(다시는|두\s*번\s*다시)", -2.0),
    (r"예전\s*같(지|진|지는)\s*않|예전만\s*못", -2.0),
    (r"(안\s*할|안할|않을|안\s*살|안살)\s*이유가\s*없", 2.0),
    (r"(추천|권하)(하지|하진|하기는?)\s*(않|못|어렵|힘들)", -2.0),
    # 부정 단어가 부정된 경우 → 긍정/중립
    (r"(짜|싱겁|맵|느끼하|비리|질기|퍼지|불)(지|진|지는)\s*(않|않아|않고|않네|않습|않았)", 1.0),
    (r"(별로\s*)?안\s*(짜|싱거|싱겁|매워|맵|느끼|비려|비리|질기|퍼지|퍼져|불어)", 1.0),
    (r"(나쁘지|나쁘진|나쁘지는)\s*않", 1.0),
    (r"(실패|후회)\s*(없|안\s*해|안해|하지\s*않)", 2.0),
    (r"(아쉬운|불만인?)\s*(점|게|것)?\s*(이|은|는)?\s*(없|하나도)", 2.0),
]

POSITIVE: list[tuple[str, float]] = [
    (r"존맛|jmt|JMT|꿀맛|최애|강추|인생\s*(칼국수|템|맛)", 2.5),
    (r"맛\s?있|맛\s?잇|맛나|맛난|맛남|마싯|마시쑤|맛좋|맛도\s*좋|일품|입맛에\s*(딱|맞|잘)", 2.0),
    (r"최고|대박|짱|훌륭|완벽|감동|극강", 2.0),
    (r"재구매|재주문|또\s*(시켜|구매|주문|살|사)|계속\s*(주문|구매|시켜|사)|쟁여|쟁임|늘\s*(사|구매|주문)", 2.0),
    (r"추천", 1.5),
    (r"만족|만적|흡족", 1.5),
    (r"좋아|좋습|좋네|좋고|좋은|좋음|좋다|좋았|좋을|좋던|조아|굿|good|Good|GOOD|👍|😍|😋", 1.5),
    (r"괜찮", 1.0),
    (r"든든|간편|편해|편리|편하|쉬워|쉽고|쉽게|쉬운|뚝딱|순삭|후루룩", 1.0),
    (r"칼칼|시원|깔끔|구수|고소|쫄깃|쫀득|탱탱|부드럽|담백|진하|감칠", 1.0),
    (r"가성비|저렴|싸게|착한\s*가격|가격\s*대비", 1.0),
    (r"믿고|사랑|행복|감사|고마|최고예요|합격|성공|기대\s*이상|생각\s*(나|난)", 1.0),
    (r"매장\s*맛|가게\s*(맛|랑)|현지\s*맛|그\s*맛|먹(던|는|었던)\s*맛|맛\s*그대로|맛(은|이)?\s*같|비슷", 1.0),
    (r"애정|애용|베스트템|즐겨|주기적|자주\s*(구매|주문|사|시켜|먹)|잘\s*먹|잘먹|빠르게|빨리", 1.0),
]

NEGATIVE: list[tuple[str, float]] = [
    (r"최악|비추|돈\s*아깝|버렸|버림|못\s*먹겠|먹다\s*남|환불|반품|후회", 3.0),
    (r"맛없|맛이\s*없|맛\s*없|노맛|별로|실망|그닥|그다지|글쎄", 2.5),
    (r"아쉽|아쉬|애매|평범|그저\s*그|그냥\s*그|쏘쏘|soso|기대\s*(이하|보다|만큼은?\s*아니|에\s*못)", 1.5),
    (r"싱거|싱겁|밍밍|심심|너무\s*짜|짜요|짜네|짜고|짰|짜다|짜서|느끼|비리|비린|냄새", 1.5),
    (r"퍼져|퍼짐|불어|불었|질기|질겨|딱딱|뚝뚝\s*끊|흐물|덜\s*익|설익|떡져", 1.5),
    (r"비싸|비쌈|양이\s*(적|작)|적어요|부족|작아요|적네", 1.0),
    (r"파손|터져|터짐|녹아|녹았|해동|늦게\s*(왔|도착)|누락|불량|이물", 2.0),
    (r"불편|번거|귀찮|단점|뭉치|엉켜", 1.0),
    # ㅠㅠ/ㅜㅜ 는 "너무 맛있어요ㅠㅠ"처럼 긍정에도 자주 쓰여 점수에 반영하지 않습니다.
]

# 역접 접속 표현: 뒷부분이 핵심 의견인 경우가 많아 가중치를 더 줍니다.
CONTRAST = re.compile(r"(?:지만|는데요?|은데요?|근데|그런데|하지만|그러나|다만|그치만|암튼|아무튼|어쨌든)")

_POS = [(re.compile(p), w) for p, w in POSITIVE]
_NEG = [(re.compile(p), w) for p, w in NEGATIVE]
_OVR = [(re.compile(p), w) for p, w in OVERRIDES]


def _segment_score(text: str) -> tuple[float, float]:
    pos = neg = 0.0
    for rx, w in _OVR:
        def _sub(m: re.Match, w=w) -> str:
            nonlocal pos, neg
            if w > 0:
                pos += w
            elif w < 0:
                neg += -w
            return " "
        text = rx.sub(_sub, text)
    for rx, w in _POS:
        pos += w * len(rx.findall(text))
    for rx, w in _NEG:
        neg += w * len(rx.findall(text))
    return pos, neg


def analyze_sentiment(text: str) -> tuple[str, float]:
    """(라벨, 점수) 반환. 점수 > 0 긍정, < 0 부정, 0 중립."""
    if not text or not text.strip():
        return "중립", 0.0
    parts = CONTRAST.split(text)
    total_pos = total_neg = 0.0
    for i, part in enumerate(parts):
        weight = 1.5 if (len(parts) > 1 and i == len(parts) - 1) else 1.0
        p, n = _segment_score(part)
        total_pos += p * weight
        total_neg += n * weight
    score = round(total_pos - total_neg, 2)
    if score > 0:
        return "긍정", score
    if score < 0:
        return "부정", score
    return "중립", score


def add_sentiment(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    result = df["내용"].apply(analyze_sentiment)
    df["감성"] = result.str[0]
    df["점수"] = result.str[1]
    df["글자수"] = df["내용"].str.len()
    return df


def summarize(df: pd.DataFrame) -> pd.DataFrame:
    """감성별 건수/비율/평균 글자수/평균 점수 요약표."""
    order = ["긍정", "부정", "중립"]
    g = df.groupby("감성").agg(건수=("no", "count"), 평균글자수=("글자수", "mean"), 평균점수=("점수", "mean"))
    g = g.reindex(order).fillna(0)
    g["비율(%)"] = (g["건수"] / max(len(df), 1) * 100).round(1)
    g["건수"] = g["건수"].astype(int)
    g["평균글자수"] = g["평균글자수"].round(1)
    g["평균점수"] = g["평균점수"].round(2)
    return g[["건수", "비율(%)", "평균글자수", "평균점수"]]


def daily_trend(df: pd.DataFrame) -> pd.DataFrame:
    """작성일 x 감성 건수 피벗."""
    t = df.pivot_table(index="작성일", columns="감성", values="no", aggfunc="count", fill_value=0)
    return t.reindex(columns=["긍정", "부정", "중립"], fill_value=0).sort_index()


# --------------------------------------------------------------------------- #
# 엑셀 저장 (openpyxl)
# --------------------------------------------------------------------------- #
def export_excel(df: pd.DataFrame, path: str, title: str = "") -> None:
    """요약(+엑셀 파이차트) / 후기 목록 / 일자별 추이 3개 시트로 저장."""
    from openpyxl.chart import BarChart, PieChart, Reference
    from openpyxl.chart.label import DataLabelList
    from openpyxl.chart.series import DataPoint
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    fills = {
        "긍정": PatternFill("solid", fgColor="E3F6EC"),
        "부정": PatternFill("solid", fgColor="FDE6E6"),
        "중립": PatternFill("solid", fgColor="F0F0F3"),
    }
    chart_colors = {"긍정": "22C38E", "부정": "FF5C7A", "중립": "9AA3B5"}
    head_fill = PatternFill("solid", fgColor="5F0080")  # 컬리 퍼플
    head_font = Font(bold=True, color="FFFFFF")
    thin = Side(style="thin", color="D9D9E3")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")

    summary = summarize(df).reset_index()
    reviews = df[["감성", "점수", "작성일", "작성자", "등급", "도움돼요", "글자수", "내용", "상품명"]]
    trend = daily_trend(df).reset_index()

    with pd.ExcelWriter(path, engine="openpyxl") as xw:
        summary.to_excel(xw, sheet_name="요약", index=False, startrow=3)
        reviews.to_excel(xw, sheet_name="후기 목록", index=False)
        trend.to_excel(xw, sheet_name="일자별 추이", index=False)
        wb = xw.book

        def style_header(ws, row: int, ncol: int) -> None:
            for c in range(1, ncol + 1):
                cell = ws.cell(row=row, column=c)
                cell.fill, cell.font, cell.alignment, cell.border = head_fill, head_font, center, border

        # --- 요약 시트 ---
        ws = wb["요약"]
        ws["A1"] = "컬리 후기 감성 분석 리포트"
        ws["A1"].font = Font(bold=True, size=16, color="5F0080")
        ws["A2"] = f"{title}  |  총 {len(df)}건  |  {df['작성일'].min()} ~ {df['작성일'].max()}"
        ws["A2"].font = Font(color="666666")
        style_header(ws, 4, summary.shape[1])
        for r in range(5, 5 + len(summary)):
            label = ws.cell(row=r, column=1).value
            for c in range(1, summary.shape[1] + 1):
                cell = ws.cell(row=r, column=c)
                cell.fill, cell.alignment, cell.border = fills.get(label), center, border
        for c in range(1, summary.shape[1] + 1):
            ws.column_dimensions[get_column_letter(c)].width = 14

        pie = PieChart()
        pie.title = "감성 분포"
        pie.add_data(Reference(ws, min_col=2, min_row=4, max_row=4 + len(summary)), titles_from_data=True)
        pie.set_categories(Reference(ws, min_col=1, min_row=5, max_row=4 + len(summary)))
        series = pie.series[0]
        for i, label in enumerate(summary["감성"]):
            pt = DataPoint(idx=i)
            pt.graphicalProperties.solidFill = chart_colors[label]
            series.dPt.append(pt)
        pie.dataLabels = DataLabelList()
        pie.dataLabels.showPercent = True
        pie.height, pie.width = 9, 12
        ws.add_chart(pie, "G4")

        # --- 후기 목록 시트 ---
        ws = wb["후기 목록"]
        style_header(ws, 1, reviews.shape[1])
        widths = [8, 8, 12, 10, 10, 10, 8, 90, 36]
        for i, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        for r in range(2, len(reviews) + 2):
            fill = fills.get(ws.cell(row=r, column=1).value)
            for c in range(1, reviews.shape[1] + 1):
                cell = ws.cell(row=r, column=c)
                cell.fill, cell.border = fill, border
                cell.alignment = (
                    Alignment(wrap_text=True, vertical="center") if c == 8 else center
                )
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions

        # --- 일자별 추이 시트 ---
        ws = wb["일자별 추이"]
        style_header(ws, 1, trend.shape[1])
        ws.column_dimensions["A"].width = 14
        for r in range(2, len(trend) + 2):
            for c in range(1, trend.shape[1] + 1):
                ws.cell(row=r, column=c).alignment = center
                ws.cell(row=r, column=c).border = border
        bar = BarChart()
        bar.type, bar.grouping, bar.overlap = "col", "stacked", 100
        bar.title = "일자별 감성 추이"
        bar.add_data(
            Reference(ws, min_col=2, max_col=trend.shape[1], min_row=1, max_row=len(trend) + 1),
            titles_from_data=True,
        )
        bar.set_categories(Reference(ws, min_col=1, min_row=2, max_row=len(trend) + 1))
        for s, label in zip(bar.series, trend.columns[1:]):
            s.graphicalProperties.solidFill = chart_colors[label]
        bar.height, bar.width = 9, 20
        ws.add_chart(bar, "F2")


if __name__ == "__main__":
    data = add_sentiment(fetch_reviews("https://www.kurly.com/goods/5088325", 300))
    print(summarize(data))
