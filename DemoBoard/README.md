# DemoBoard

Next.js 16 (App Router) + TypeScript + shadcn/ui 기반 게시판 데모입니다.

## 실행

```bash
npm install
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
| `src/lib/db.ts` | JSON 파일 저장소 (`data/db.json`, 최초 쓰기 시 생성) |
| `src/lib/password.ts` | scrypt 비밀번호 해시 |
| `src/lib/session.ts` | HMAC 서명 httpOnly 쿠키 세션 |
| `src/app/actions/` | 인증·게시글 Server Actions |
| `src/app/posts/` | 게시판 페이지 |
| `src/components/ui/` | shadcn/ui 컴포넌트 |

## 운영 시 참고

- `.env.local`에 `SESSION_SECRET=<긴 임의 문자열>`을 설정하세요. (미설정 시 개발용 기본값 사용)
- JSON 파일 저장소는 데모용입니다. 실제 서비스에는 SQLite/PostgreSQL 등 DB로 교체하세요.
