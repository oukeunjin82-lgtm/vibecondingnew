# DemoBoard

Next.js 16 (App Router) + TypeScript + shadcn/ui 기반 게시판 데모입니다.

## 실행

```bash
npm install
cp .env.example .env   # DATABASE_URL, SESSION_SECRET 설정
npm run dev
```

http://localhost:3000 접속 → 회원가입(아이디/비밀번호) 후 사용합니다.

## 기능

- 회원가입 / 로그인 / 로그아웃 (아이디 + 비밀번호)
- 게시글 목록(페이지네이션, 제목·내용 검색), 작성, 상세(조회수), 수정, 삭제
- 댓글 작성 / 삭제
- 수정·삭제는 작성자 본인만 가능
- 로그인하지 않으면 게시판 접근 시 로그인 페이지로 이동

## 구조

| 경로 | 설명 |
| --- | --- |
| `src/lib/db.ts` | PostgreSQL(Neon) 데이터 계층 — 첫 연결 시 테이블 자동 생성 |
| `src/lib/password.ts` | scrypt 비밀번호 해시 |
| `src/lib/session.ts` | HMAC 서명 httpOnly 쿠키 세션 |
| `src/app/actions/` | 인증·게시글 Server Actions |
| `src/app/posts/` | 게시판 페이지 |
| `src/components/ui/` | shadcn/ui 컴포넌트 |

## 운영 시 참고

- `.env`에 `DATABASE_URL`(Neon 접속 문자열)과 `SESSION_SECRET`을 설정하세요. `.env`는 git에 올라가지 않습니다.
