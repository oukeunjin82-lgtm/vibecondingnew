"""컬리 후기 감성 분석기 (PyQt6 + pandas + matplotlib).

실행:  python app.py
"""

from __future__ import annotations

import os
import sys

import matplotlib
import pandas as pd

matplotlib.use("QtAgg")
from matplotlib import font_manager, rcParams
from matplotlib.backends.backend_qtagg import FigureCanvasQTAgg as FigureCanvas
from matplotlib.figure import Figure
from PyQt6.QtCore import QObject, Qt, QThread, pyqtSignal
from PyQt6.QtGui import QColor, QIcon
from PyQt6.QtWidgets import (
    QApplication,
    QComboBox,
    QFileDialog,
    QFrame,
    QGraphicsDropShadowEffect,
    QGridLayout,
    QHBoxLayout,
    QHeaderView,
    QLabel,
    QLineEdit,
    QMainWindow,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QSpinBox,
    QSplitter,
    QTableWidget,
    QTableWidgetItem,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

import kurly_reviews as kr

DEFAULT_URL = "https://www.kurly.com/goods/5088325?collectionCode=market-sales-1000"

# ---- 팔레트 ----
BG = "#0F0C1D"
PANEL = "#1A1630"
PANEL_2 = "#231E3F"
BORDER = "#2E2850"
TEXT = "#ECE9F7"
MUTED = "#9C97B8"
PURPLE = "#8B3DFF"
PURPLE_DEEP = "#5F0080"
COLORS = {"긍정": "#22C38E", "부정": "#FF5C7A", "중립": "#9AA3B5"}
ICONS = {"긍정": "😊", "부정": "😠", "중립": "😐"}

STYLE = f"""
* {{ font-family: 'Malgun Gothic', 'Segoe UI'; color: {TEXT}; font-size: 10pt; }}
QMainWindow, #root {{ background: {BG}; }}
#header {{
    border-radius: 18px;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
        stop:0 {PURPLE_DEEP}, stop:0.55 #8B3DFF, stop:1 #FF6FB5);
}}
#title {{ font-size: 21pt; font-weight: 800; color: white; background: transparent; }}
#subtitle {{ font-size: 10pt; color: rgba(255,255,255,0.82); background: transparent; }}
#headerLabel {{ color: rgba(255,255,255,0.9); font-weight: 600; background: transparent; }}
#panel {{ background: {PANEL}; border: 1px solid {BORDER}; border-radius: 16px; }}
#panelTitle {{ font-size: 12pt; font-weight: 700; background: transparent; }}
#card {{ background: {PANEL}; border: 1px solid {BORDER}; border-radius: 16px; }}
#cardLabel {{ color: {MUTED}; font-size: 10pt; font-weight: 600; background: transparent; }}
#cardValue {{ font-size: 24pt; font-weight: 800; background: transparent; }}
#cardSub {{ color: {MUTED}; font-size: 9pt; background: transparent; }}
#status {{ color: {MUTED}; background: transparent; }}

QLineEdit, QSpinBox, QComboBox {{
    background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.28);
    border-radius: 10px; padding: 7px 10px; color: white; selection-background-color: {PURPLE};
}}
QLineEdit:focus, QSpinBox:focus, QComboBox:focus {{ border: 1px solid white; }}
#filterBar QLineEdit, #filterBar QComboBox {{
    background: {PANEL_2}; border: 1px solid {BORDER}; color: {TEXT};
}}
#filterBar QLineEdit:focus, #filterBar QComboBox:focus {{ border: 1px solid {PURPLE}; }}
QComboBox::drop-down {{ border: none; width: 22px; }}
QComboBox QAbstractItemView {{
    background: {PANEL_2}; border: 1px solid {BORDER}; selection-background-color: {PURPLE};
    color: {TEXT}; outline: 0;
}}
QSpinBox::up-button, QSpinBox::down-button {{ width: 16px; border: none; }}

QPushButton {{
    border: none; border-radius: 10px; padding: 9px 18px; font-weight: 700;
}}
#primary {{
    color: {PURPLE_DEEP}; background: white;
}}
#primary:hover {{ background: #F3E9FF; }}
#primary:disabled {{ background: rgba(255,255,255,0.4); color: rgba(95,0,128,0.5); }}
#ghost {{
    color: white; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.35);
}}
#ghost:hover {{ background: rgba(255,255,255,0.28); }}
#ghost:disabled {{ color: rgba(255,255,255,0.4); border-color: rgba(255,255,255,0.15); }}

QProgressBar {{
    background: {PANEL}; border: 1px solid {BORDER}; border-radius: 7px; height: 14px;
    text-align: center; color: {TEXT}; font-size: 8pt;
}}
QProgressBar::chunk {{
    border-radius: 6px;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 {PURPLE}, stop:1 #FF6FB5);
}}

QTabWidget::pane {{ border: none; background: transparent; }}
QTabBar::tab {{
    background: transparent; color: {MUTED}; padding: 8px 16px; margin-right: 4px;
    border-radius: 9px; font-weight: 700;
}}
QTabBar::tab:selected {{ background: {PURPLE}; color: white; }}
QTabBar::tab:hover:!selected {{ background: {PANEL_2}; color: {TEXT}; }}

QTableWidget {{
    background: transparent; border: none; gridline-color: transparent;
    alternate-background-color: rgba(255,255,255,0.025);
    selection-background-color: rgba(139,61,255,0.35); selection-color: white;
}}
QTableWidget::item {{ padding: 6px; border-bottom: 1px solid {BORDER}; }}
QHeaderView::section {{
    background: {PANEL_2}; color: {MUTED}; border: none; padding: 8px; font-weight: 700;
}}
QTableCornerButton::section {{ background: {PANEL_2}; border: none; }}
QScrollBar:vertical {{ background: transparent; width: 10px; margin: 2px; }}
QScrollBar::handle:vertical {{ background: {BORDER}; border-radius: 5px; min-height: 30px; }}
QScrollBar::handle:vertical:hover {{ background: {PURPLE}; }}
QScrollBar::add-line, QScrollBar::sub-line {{ height: 0; }}
QScrollBar::add-page, QScrollBar::sub-page {{ background: none; }}
QSplitter::handle {{ background: transparent; }}
QToolTip {{ background: {PANEL_2}; color: {TEXT}; border: 1px solid {PURPLE}; }}
"""


def resource_path(name: str) -> str:
    """PyInstaller 번들/소스 실행 모두에서 리소스 경로를 찾음."""
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, name)


def setup_korean_font() -> None:
    installed = {f.name for f in font_manager.fontManager.ttflist}
    for name in ("Malgun Gothic", "AppleGothic", "NanumGothic", "Noto Sans CJK KR"):
        if name in installed:
            rcParams["font.family"] = name
            break
    rcParams["axes.unicode_minus"] = False


def shadow(widget: QWidget, blur: int = 28, color: str = "#000000", alpha: int = 140) -> None:
    eff = QGraphicsDropShadowEffect(widget)
    c = QColor(color)
    c.setAlpha(alpha)
    eff.setBlurRadius(blur)
    eff.setOffset(0, 6)
    eff.setColor(c)
    widget.setGraphicsEffect(eff)


# --------------------------------------------------------------------------- #
# 백그라운드 수집 작업
# --------------------------------------------------------------------------- #
class FetchWorker(QObject):
    progress = pyqtSignal(int, int)
    finished = pyqtSignal(object)
    failed = pyqtSignal(str)

    def __init__(self, url: str, count: int, sort: str):
        super().__init__()
        self.url, self.count, self.sort = url, count, sort

    def run(self) -> None:
        try:
            df = kr.fetch_reviews(self.url, self.count, self.sort, progress=self.progress.emit)
            if df.empty:
                raise RuntimeError("수집된 후기가 없습니다.")
            self.finished.emit(kr.add_sentiment(df))
        except Exception as e:  # noqa: BLE001
            self.failed.emit(str(e))


# --------------------------------------------------------------------------- #
# 위젯
# --------------------------------------------------------------------------- #
class StatCard(QFrame):
    """KPI 카드: 아이콘 + 라벨 + 큰 숫자 + 보조 텍스트 + 색상 바."""

    def __init__(self, label: str, icon: str, color: str):
        super().__init__()
        self.setObjectName("card")
        self.color = color
        lay = QVBoxLayout(self)
        lay.setContentsMargins(18, 14, 18, 14)
        lay.setSpacing(2)
        top = QHBoxLayout()
        lab = QLabel(label)
        lab.setObjectName("cardLabel")
        ic = QLabel(icon)
        ic.setStyleSheet("font-size: 18pt; background: transparent;")
        top.addWidget(lab)
        top.addStretch()
        top.addWidget(ic)
        lay.addLayout(top)
        self.value = QLabel("-")
        self.value.setObjectName("cardValue")
        self.value.setStyleSheet(f"color: {color};")
        lay.addWidget(self.value)
        self.sub = QLabel(" ")
        self.sub.setObjectName("cardSub")
        lay.addWidget(self.sub)
        self.bar = QProgressBar()
        self.bar.setTextVisible(False)
        self.bar.setFixedHeight(6)
        self.bar.setRange(0, 1000)
        self.bar.setValue(0)
        self.bar.setStyleSheet(
            f"QProgressBar {{ background: {PANEL_2}; border: none; border-radius: 3px; }}"
            f"QProgressBar::chunk {{ background: {color}; border-radius: 3px; }}"
        )
        lay.addWidget(self.bar)
        shadow(self)

    def set(self, value: str, sub: str, ratio: float) -> None:
        self.value.setText(value)
        self.sub.setText(sub)
        self.bar.setValue(int(ratio * 1000))


class ChartCanvas(FigureCanvas):
    def __init__(self):
        self.fig = Figure(figsize=(5, 4), facecolor=PANEL, layout="constrained")
        super().__init__(self.fig)
        self.setStyleSheet("background: transparent;")

    def placeholder(self, msg: str) -> None:
        self.fig.clear()
        ax = self.fig.add_subplot(111)
        ax.set_facecolor(PANEL)
        ax.text(0.5, 0.5, msg, ha="center", va="center", color=MUTED, fontsize=12)
        ax.axis("off")
        self.draw()


def panel(title: str) -> tuple[QFrame, QVBoxLayout]:
    f = QFrame()
    f.setObjectName("panel")
    lay = QVBoxLayout(f)
    lay.setContentsMargins(18, 14, 18, 14)
    t = QLabel(title)
    t.setObjectName("panelTitle")
    lay.addWidget(t)
    shadow(f)
    return f, lay


# --------------------------------------------------------------------------- #
# 메인 윈도우
# --------------------------------------------------------------------------- #
class MainWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("Kurly Review Insight · 컬리 후기 감성 분석기")
        icon = resource_path("app.ico")
        if os.path.exists(icon):
            self.setWindowIcon(QIcon(icon))
        self.resize(1400, 900)
        self.df: pd.DataFrame | None = None
        self.thread: QThread | None = None
        self.product = ""
        self._build_ui()

    # ---------------- UI ----------------
    def _build_ui(self) -> None:
        root = QWidget()
        root.setObjectName("root")
        outer = QVBoxLayout(root)
        outer.setContentsMargins(20, 18, 20, 18)
        outer.setSpacing(14)

        # ===== 헤더 =====
        header = QFrame()
        header.setObjectName("header")
        hl = QVBoxLayout(header)
        hl.setContentsMargins(26, 18, 26, 18)
        hl.setSpacing(10)
        t1 = QHBoxLayout()
        title = QLabel("✨ Kurly Review Insight")
        title.setObjectName("title")
        t1.addWidget(title)
        t1.addStretch()
        sub = QLabel("컬리 상품 후기를 수집하고 긍정·부정 의견을 한눈에 분석합니다")
        sub.setObjectName("subtitle")
        t1.addWidget(sub, alignment=Qt.AlignmentFlag.AlignBottom)
        hl.addLayout(t1)

        row = QHBoxLayout()
        row.setSpacing(8)
        lab = QLabel("상품 URL")
        lab.setObjectName("headerLabel")
        row.addWidget(lab)
        self.url_edit = QLineEdit(DEFAULT_URL)
        row.addWidget(self.url_edit, 1)
        lab = QLabel("개수")
        lab.setObjectName("headerLabel")
        row.addWidget(lab)
        self.count_spin = QSpinBox()
        self.count_spin.setRange(10, 2000)
        self.count_spin.setSingleStep(50)
        self.count_spin.setValue(300)
        self.count_spin.setFixedWidth(90)
        row.addWidget(self.count_spin)
        lab = QLabel("정렬")
        lab.setObjectName("headerLabel")
        row.addWidget(lab)
        self.sort_combo = QComboBox()
        self.sort_combo.addItems(list(kr.SORT_TYPES))
        self.sort_combo.setFixedWidth(95)
        row.addWidget(self.sort_combo)
        self.run_btn = QPushButton("🚀  수집 및 분석")
        self.run_btn.setObjectName("primary")
        self.run_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.run_btn.clicked.connect(self.start_fetch)
        row.addWidget(self.run_btn)
        self.excel_btn = QPushButton("📊  엑셀 저장")
        self.excel_btn.setObjectName("ghost")
        self.excel_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.excel_btn.clicked.connect(self.save_excel)
        row.addWidget(self.excel_btn)
        self.csv_btn = QPushButton("📄  CSV")
        self.csv_btn.setObjectName("ghost")
        self.csv_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.csv_btn.clicked.connect(self.save_csv)
        row.addWidget(self.csv_btn)
        hl.addLayout(row)
        shadow(header, blur=40, color=PURPLE, alpha=110)
        outer.addWidget(header)

        # ===== 진행 상태 =====
        prog = QHBoxLayout()
        self.progress = QProgressBar()
        self.progress.setFormat("%v / %m")
        self.progress.setValue(0)
        self.status = QLabel("URL을 확인하고 [수집 및 분석]을 눌러주세요.")
        self.status.setObjectName("status")
        prog.addWidget(self.progress, 2)
        prog.addWidget(self.status, 3)
        outer.addLayout(prog)

        # ===== KPI 카드 =====
        cards = QGridLayout()
        cards.setSpacing(14)
        self.card_total = StatCard("전체 후기", "💬", "#C9A7FF")
        self.card_pos = StatCard("긍정", ICONS["긍정"], COLORS["긍정"])
        self.card_neg = StatCard("부정", ICONS["부정"], COLORS["부정"])
        self.card_neu = StatCard("중립", ICONS["중립"], COLORS["중립"])
        for i, c in enumerate([self.card_total, self.card_pos, self.card_neg, self.card_neu]):
            cards.addWidget(c, 0, i)
        outer.addLayout(cards)

        # ===== 본문 =====
        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.setHandleWidth(14)

        chart_panel, cl = panel("📈 감성 분석 차트")
        self.tabs = QTabWidget()
        self.pie_canvas = ChartCanvas()
        self.trend_canvas = ChartCanvas()
        self.tabs.addTab(self.pie_canvas, "감성 분포")
        self.tabs.addTab(self.trend_canvas, "일자별 추이")
        cl.addWidget(self.tabs, 1)
        self.insight = QLabel(" ")
        self.insight.setWordWrap(True)
        self.insight.setStyleSheet(
            f"background: {PANEL_2}; border-radius: 10px; padding: 10px 12px; color: {TEXT};"
        )
        cl.addWidget(self.insight)
        splitter.addWidget(chart_panel)

        table_panel, tl = panel("🗂 후기 목록")
        fb = QFrame()
        fb.setObjectName("filterBar")
        fl = QHBoxLayout(fb)
        fl.setContentsMargins(0, 0, 0, 0)
        self.filter_combo = QComboBox()
        self.filter_combo.addItems(["전체", "긍정", "부정", "중립"])
        self.filter_combo.setFixedWidth(100)
        self.filter_combo.currentTextChanged.connect(self.refresh_table)
        fl.addWidget(self.filter_combo)
        self.search_edit = QLineEdit()
        self.search_edit.setPlaceholderText("🔍  후기 내용 키워드 검색")
        self.search_edit.textChanged.connect(self.refresh_table)
        fl.addWidget(self.search_edit, 1)
        self.count_label = QLabel("0건")
        self.count_label.setStyleSheet(f"color: {MUTED}; background: transparent;")
        fl.addWidget(self.count_label)
        tl.addWidget(fb)

        self.table = QTableWidget()
        self.table.setColumnCount(4)
        self.table.setHorizontalHeaderLabels(["감성", "점수", "작성일", "후기 내용"])
        hh = self.table.horizontalHeader()
        for i in range(3):
            hh.setSectionResizeMode(i, QHeaderView.ResizeMode.ResizeToContents)
        hh.setSectionResizeMode(3, QHeaderView.ResizeMode.Stretch)
        self.table.verticalHeader().setVisible(False)
        self.table.setShowGrid(False)
        self.table.setAlternatingRowColors(True)
        self.table.setWordWrap(True)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        tl.addWidget(self.table, 1)
        splitter.addWidget(table_panel)
        splitter.setSizes([560, 800])
        outer.addWidget(splitter, 1)

        self.setCentralWidget(root)
        self.pie_canvas.placeholder("분석 결과가 여기에 표시됩니다")
        self.trend_canvas.placeholder("분석 결과가 여기에 표시됩니다")
        self._set_export_enabled(False)

    def _set_export_enabled(self, on: bool) -> None:
        self.excel_btn.setEnabled(on)
        self.csv_btn.setEnabled(on)

    # ---------------- 수집 ----------------
    def start_fetch(self) -> None:
        url = self.url_edit.text().strip()
        try:
            kr.extract_product_no(url)
        except ValueError as e:
            QMessageBox.warning(self, "입력 오류", str(e))
            return
        count = self.count_spin.value()
        sort = kr.SORT_TYPES[self.sort_combo.currentText()]

        self.run_btn.setEnabled(False)
        self.run_btn.setText("⏳  수집 중...")
        self._set_export_enabled(False)
        self.progress.setRange(0, count)
        self.progress.setValue(0)
        self.status.setText("후기 수집 중...")

        self.thread = QThread(self)
        self.worker = FetchWorker(url, count, sort)
        self.worker.moveToThread(self.thread)
        self.thread.started.connect(self.worker.run)
        self.worker.progress.connect(self.on_progress)
        self.worker.finished.connect(self.on_finished)
        self.worker.failed.connect(self.on_failed)
        for sig in (self.worker.finished, self.worker.failed):
            sig.connect(self.thread.quit)
        self.thread.finished.connect(self.worker.deleteLater)
        self.thread.start()

    def on_progress(self, done: int, total: int) -> None:
        self.progress.setValue(done)
        self.status.setText(f"후기 수집 중... {done}/{total}")

    def _reset_run_btn(self) -> None:
        self.run_btn.setEnabled(True)
        self.run_btn.setText("🚀  수집 및 분석")

    def on_failed(self, msg: str) -> None:
        self._reset_run_btn()
        self.status.setText("❌ 수집 실패")
        QMessageBox.critical(self, "오류", f"후기 수집/분석 중 오류가 발생했습니다.\n\n{msg}")

    def on_finished(self, df: pd.DataFrame) -> None:
        self.df = df
        self._reset_run_btn()
        self._set_export_enabled(True)
        self.progress.setValue(self.progress.maximum())
        self.product = df["상품명"].mode().iat[0] if df["상품명"].any() else ""
        self.status.setText(f"✅ 완료: {len(df)}개 후기 분석  ·  {self.product}")
        self.update_cards()
        self.draw_pie()
        self.draw_trend()
        self.update_insight()
        self.refresh_table()

    # ---------------- 시각화 ----------------
    def update_cards(self) -> None:
        df = self.df
        n = len(df)
        summ = kr.summarize(df)
        self.card_total.set(f"{n:,}", f"{df['작성일'].min()} ~ {df['작성일'].max()}", 1.0)
        for card, label in ((self.card_pos, "긍정"), (self.card_neg, "부정"), (self.card_neu, "중립")):
            cnt = int(summ.loc[label, "건수"])
            pct = summ.loc[label, "비율(%)"]
            card.set(f"{pct:.1f}%", f"{cnt}건 · 평균 {summ.loc[label, '평균글자수']:.0f}자", cnt / max(n, 1))

    def draw_pie(self) -> None:
        counts = self.df["감성"].value_counts().reindex(["긍정", "부정", "중립"]).fillna(0).astype(int)
        counts = counts[counts > 0]
        total = counts.sum()
        fig = self.pie_canvas.fig
        fig.clear()
        ax = fig.add_subplot(111)
        ax.set_facecolor(PANEL)
        wedges, _t = ax.pie(
            counts.values,
            colors=[COLORS[k] for k in counts.index],
            startangle=90,
            counterclock=False,
            explode=[0.06 if k == "부정" else 0.02 for k in counts.index],
            wedgeprops={"width": 0.42, "edgecolor": PANEL, "linewidth": 3},
            textprops={"fontsize": 10, "color": "white", "fontweight": "bold"},
        )
        pos_pct = counts.get("긍정", 0) / total * 100
        ax.text(0, 0.12, f"{pos_pct:.1f}%", ha="center", va="center",
                fontsize=20, fontweight="bold", color=COLORS["긍정"])
        ax.text(0, -0.18, "긍정 비율", ha="center", va="center", fontsize=10, color=MUTED)
        leg = ax.legend(
            wedges,
            [f"{k}  {v}건 ({v / total * 100:.1f}%)" for k, v in counts.items()],
            loc="upper center", bbox_to_anchor=(0.5, 0.0), ncol=len(counts),
            frameon=False, fontsize=9.5, handlelength=1.0, columnspacing=1.2,
        )
        for t in leg.get_texts():
            t.set_color(TEXT)
        ax.set_title(f"긍정 vs 부정 의견 분포 (총 {total}건)", color=TEXT, fontsize=13,
                     fontweight="bold", pad=10)
        ax.axis("equal")
        self.pie_canvas.draw()

    def draw_trend(self) -> None:
        trend = kr.daily_trend(self.df)
        fig = self.trend_canvas.fig
        fig.clear()
        ax = fig.add_subplot(111)
        ax.set_facecolor(PANEL)
        x = range(len(trend))
        bottom = [0] * len(trend)
        for label in ["긍정", "중립", "부정"]:
            vals = trend[label].tolist()
            ax.bar(x, vals, bottom=bottom, color=COLORS[label], label=label, width=0.72,
                   edgecolor=PANEL, linewidth=0.8)
            bottom = [b + v for b, v in zip(bottom, vals)]
        step = max(1, len(trend) // 8)
        ax.set_xticks(list(x)[::step])
        ax.set_xticklabels([d[5:] for d in trend.index[::step]], rotation=0)
        ax.tick_params(colors=MUTED, labelsize=9)
        for s in ("top", "right"):
            ax.spines[s].set_visible(False)
        for s in ("left", "bottom"):
            ax.spines[s].set_color(BORDER)
        ax.grid(axis="y", color=BORDER, linewidth=0.8)
        ax.set_axisbelow(True)
        ax.set_ylim(0, max(bottom) * 1.25)
        ax.set_ylabel("후기 수", color=MUTED)
        leg = ax.legend(frameon=False, ncol=3, loc="upper left", fontsize=9)
        for t in leg.get_texts():
            t.set_color(TEXT)
        ax.set_title("일자별 감성 추이", color=TEXT, fontsize=13, fontweight="bold", pad=10)
        self.trend_canvas.draw()

    def update_insight(self) -> None:
        df = self.df
        pos = int((df["감성"] == "긍정").sum())
        neg = int((df["감성"] == "부정").sum())
        ratio = f"{pos / neg:.1f} : 1" if neg else "부정 후기 없음"
        top_pos = df[df["감성"] == "긍정"].nlargest(1, "점수")["내용"]
        top_neg = df[df["감성"] == "부정"].nsmallest(1, "점수")["내용"]
        clip = lambda s: (s.iat[0].replace("\n", " ")[:60] + "…") if len(s) else "-"  # noqa: E731
        self.insight.setText(
            f"💡 <b>긍정 : 부정 = {ratio}</b><br>"
            f"<span style='color:{COLORS['긍정']}'>▲ 가장 긍정적</span> {clip(top_pos)}<br>"
            f"<span style='color:{COLORS['부정']}'>▼ 가장 부정적</span> {clip(top_neg)}"
        )

    def refresh_table(self) -> None:
        if self.df is None:
            return
        view = self.df
        label = self.filter_combo.currentText()
        if label != "전체":
            view = view[view["감성"] == label]
        kw = self.search_edit.text().strip()
        if kw:
            view = view[view["내용"].str.contains(kw, case=False, regex=False)]

        self.table.setRowCount(len(view))
        for r, (_, row) in enumerate(view.iterrows()):
            s = row["감성"]
            cells = [
                f"{ICONS[s]} {s}",
                f"{row['점수']:+.1f}",
                row["작성일"],
                row["내용"].replace("\n", " "),
            ]
            for c, val in enumerate(cells):
                item = QTableWidgetItem(val)
                if c < 3:
                    item.setTextAlignment(Qt.AlignmentFlag.AlignCenter)
                if c in (0, 1):
                    item.setForeground(QColor(COLORS[s]))
                self.table.setItem(r, c, item)
        self.table.resizeRowsToContents()
        self.count_label.setText(f"{len(view)}건")

    # ---------------- 저장 ----------------
    def save_excel(self) -> None:
        if self.df is None:
            return
        path, _ = QFileDialog.getSaveFileName(
            self, "엑셀 저장", "kurly_reviews_sentiment.xlsx", "Excel (*.xlsx)"
        )
        if not path:
            return
        try:
            kr.export_excel(self.df, path, self.product)
        except PermissionError:
            QMessageBox.warning(self, "저장 실패", "파일이 다른 프로그램(엑셀)에서 열려 있는지 확인해주세요.")
            return
        self.status.setText(f"📊 엑셀 저장 완료: {path}")

    def save_csv(self) -> None:
        if self.df is None:
            return
        path, _ = QFileDialog.getSaveFileName(
            self, "CSV 저장", "kurly_reviews_sentiment.csv", "CSV (*.csv)"
        )
        if path:
            self.df.to_csv(path, index=False, encoding="utf-8-sig")
            self.status.setText(f"📄 CSV 저장 완료: {path}")


def main() -> None:
    setup_korean_font()
    app = QApplication(sys.argv)
    app.setStyleSheet(STYLE)
    win = MainWindow()
    win.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
