# VocaRank

고2 영어 단어 1,000개를 다섯 티어로 연습하는 개인용 퀴즈 앱입니다. React, TypeScript, Vite로 실행하며 Supabase를 연결하면 다른 기기에서도 이어 풀 수 있습니다.

## 시작하기

Node.js 24 LTS와 npm을 권장합니다.

```sh
npm ci
npm run dev
```

터미널에 표시된 주소를 엽니다. Supabase 설정을 비워 두면 로그인 없이 지금 쓰는 브라우저에만 저장합니다. 배포용 파일은 `npm run build`로 생성되는 `dist/`에 있습니다. 정적 호스팅에서 빌드 명령은 `npm run build`, 출력 폴더는 `dist`입니다.

- 뜻, 영어, 유의어, 반의어, 혼합 중 하나를 고르세요. 적게 푼 단어가 먼저 나옵니다.
- 숫자 1~5로 답을 고르고 Enter로 넘어갑니다. Esc로 나간 뒤 홈에서 이어 풀 수 있습니다.
- 단어장에서 검색하거나 뜻을 가릴 수 있습니다. 오답 노트에서 같은 단어의 같은 유형을 다시 맞히면 오답 목록에서 사라집니다.

## 기존 VocaRank.html 기록 가져오기

**기존 브라우저에서 먼저 백업**하세요. 파일을 열던 경로, 브라우저, 사이트 주소가 달라지면 이전 저장소가 보이지 않을 수 있습니다.

- 같은 브라우저와 같은 출처에서 실행하면 **기록 관리 → 로그인 전 기록 가져오기**로 기존 `vocarank.final.v1` 기록을 가져올 수 있습니다. Supabase를 설정하지 않은 경우에는 자동으로 읽습니다. 기존 단어의 숫자 ID와 날짜 형식을 유지합니다.
- 예전 HTML을 직접 열었다면 그 파일을 쓰던 브라우저에서 다시 열고, 개발자 도구의 Application → Local Storage에서 `vocarank.final.v1`의 **값**을 복사해 UTF-8 JSON 파일로 저장하세요. 개발자 도구의 콘솔에서 `localStorage.getItem('vocarank.final.v1')`로 값이 있는지도 확인할 수 있습니다.
- 새 앱의 홈 하단 **기록 관리 → 파일 가져오기**에서 파일을 고르고 푼 문제 수와 오답 수를 확인한 뒤 **기록 교체**를 누릅니다. 기존 진행 상태와 설정이 바뀌므로 대상 기기의 기록도 먼저 백업해 두세요.
- 로그인 전 기록과 계정 기록은 분리됩니다. 같은 기기에서 로그인 후 **기록 관리 → 로그인 전 기록 가져오기**로 옮길 수 있습니다.

JSON 백업에는 설정, 오답, 풀이 횟수, 날짜별 통계, 풀던 퀴즈와 아직 전송하지 않은 답변이 들어갑니다. 서버에 이미 저장된 개별 답변은 Supabase의 `answer_logs` 테이블에 남습니다. 예전 앱이 보관하지 않은 과거 답변은 복원할 수 없습니다.

## 개인용 Supabase 설정

이미 연결된 프로젝트에서는 마이그레이션을 다시 실행할 필요가 없습니다. 다른 기기나 호스팅 환경에서 같은 프로젝트에 연결하려면 아래 4번부터 진행하세요.

1. [Supabase](https://supabase.com/dashboard)에서 사용할 프로젝트를 열고 SQL Editor에서 [마이그레이션 SQL](supabase/migrations/20261216233711_study.sql)을 한 번 실행합니다. 기존에 같은 이름의 테이블이 있는 경우 스키마를 먼저 비교하세요.
2. Authentication → Users에서 본인 이메일과 비밀번호로 사용자를 만들고 이메일 인증을 완료합니다. 개인용으로 쓰려면 **Allow new users to sign up**과 익명 로그인을 끄세요. 앱에는 회원가입 화면이 없습니다.
3. SQL Editor에서 [개인 계정 제한 SQL](supabase/migrations/20261216233840_restrict_study_to_owner.sql)을 실행합니다. 삭제되지 않은 Auth 사용자가 정확히 한 명일 때만 실행되며, 그 사용자 ID에만 학습 기록 읽기와 쓰기를 허용합니다. 이후에 다른 계정이 가입해도 학습 기록에 접근할 수 없습니다. 이 정책은 Supabase Auth 가입 설정과 별개입니다.
4. 프로젝트의 Connect 또는 Settings → API Keys에서 Project URL과 **Publishable key**를 확인합니다. `.env.example`을 `.env.local`로 복사해 아래 두 값을 채웁니다.

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

5. 개발 서버를 다시 시작합니다. 배포하는 경우 호스팅 서비스의 빌드 환경 변수에도 두 값을 넣고 다시 빌드합니다.
6. 페이지를 열면 로그인 세션을 확인합니다. 패스키가 없다면 기기 인증을 취소하고 **이메일로 로그인**을 선택하세요. 초기 비밀번호를 받았다면 **기록 관리 → 비밀번호 변경**에서 본인만 아는 새 비밀번호로 바꾸세요. 한 문제를 푼 뒤 **동기화 완료**를 확인하고 다른 기기에서 같은 계정으로 로그인하면 기록을 불러옵니다.

Google 로그인이 필요하면 Supabase Auth에서 Google 제공자를 구성합니다. Google OAuth 클라이언트에는 Supabase가 표시한 콜백 URL을, Supabase의 Redirect URLs에는 앱으로 돌아올 주소를 등록합니다. 같은 이메일의 본인 계정만 허용되도록 가입 설정을 확인하고 `VITE_GOOGLE_AUTH=true`로 다시 빌드하세요.

### 패스키 로그인

1. [Supabase Authentication → Passkeys](https://supabase.com/dashboard/project/_/auth/passkeys)에서 **Enable Passkey authentication**을 켜세요. 운영 사이트의 Display Name은 `VocaRank`, RP ID는 `voca-rank.vercel.app`, Origins는 `https://voca-rank.vercel.app`입니다. 다른 사이트에 배포하면 해당 도메인을 사용하세요. RP ID를 바꾸면 기존 패스키를 다시 등록해야 합니다.
2. 개인 기기에서 이메일과 비밀번호로 로그인하고 **기록 관리 → 패스키 관리 → 패스키 등록**을 누릅니다. 기기나 비밀번호 관리자의 안내에 따라 등록하세요. 생체 정보와 개인 키는 앱으로 전송되지 않습니다.
3. 다음부터 세션이 없는 상태로 페이지를 열면 흰 화면 위에 기기의 패스키 인증 화면이 한 번 뜹니다. 로그인 상태라면 바로 앱이 열립니다. 직접 로그아웃한 직후에는 인증을 자동으로 요청하지 않습니다.
4. 인증을 취소했거나 브라우저가 자동 요청을 허용하지 않으면 **패스키로 로그인**을 눌러 다시 시도하세요. **이메일로 로그인**을 선택한 경우에만 이메일과 비밀번호 입력란이 나타납니다. 기기를 잃어버렸다면 이메일로 로그인한 뒤 패스키 관리에서 해당 키를 해제하세요. 기기에 저장된 사본은 기기의 비밀번호 관리자에서 별도로 삭제합니다.

[Supabase Auth의 패스키 기능](https://supabase.com/docs/guides/auth/passkeys)은 베타입니다. 프로젝트의 SDK는 WebAuthn Level 3를 지원하는 브라우저에서 기본 JSON 변환 API를 사용합니다. 별도의 서버 비밀 키나 DB 스키마 변경은 필요하지 않습니다.

### 데이터 보호와 동기화

- `VITE_`로 시작하는 값은 웹 브라우저에 공개됩니다. DB 비밀번호, `service_role`, `sb_secret_` 키를 넣거나 저장소에 커밋하지 마세요. 앱은 공개 키와 로그인 세션을 사용하며 DB의 행 수준 보안(RLS)이 본인 기록만 허용합니다.
- `user_progress`는 계정별 최근 상태를 저장합니다. `answer_logs`는 새 답변마다 단어 ID, 유형, 선택한 답, 정답 여부와 시각을 기록합니다. 검색어와 비밀번호는 학습 기록에 포함되지 않습니다.
- 변경 사항은 먼저 브라우저에 저장하고, 로그인 중에는 `save_study` 함수로 상태와 답변을 함께 전송합니다. 연결이 끊기면 전송하지 못한 답변을 보관하고 이후 재시도합니다. 탭을 닫기 직전 변경한 기록은 같은 브라우저에서 다시 열어야 동기화될 수 있습니다.
- 다른 기기와 기록이 달라지면 자동으로 덮어쓰지 않습니다. **이 기기 백업**으로 현재 상태를 보관하고 사용할 기록을 선택하세요. **서버 기록 사용**을 선택하면 이 기기에서 아직 보내지 않은 답변도 교체됩니다.
- 로그아웃 후에도 브라우저에 계정별 캐시가 남습니다. 개인 기기에서 사용하세요. 브라우저 데이터 삭제 시 기기에만 있던 기록은 사라집니다.

## 코드 위치

| 수정할 내용                | 파일                                                      |
| -------------------------- | --------------------------------------------------------- |
| 화면 전환과 퀴즈 흐름      | `src/App.tsx`, `src/pages/`                               |
| 공용 화면과 로그인, 백업   | `src/components/`                                         |
| 디자인과 모바일 레이아웃   | `src/styles/app.css`, `public/`                           |
| 단어와 유형 판정           | `src/data/words.json`, `src/domain/words.ts`              |
| 출제, 채점, 연속 학습일    | `src/domain/quiz.ts`                                      |
| 학습 기록 형식과 검증      | `src/domain/model.ts`                                     |
| 기기 저장, 동기화, DB 요청 | `src/services/storage.ts`, `studyStore.ts`, `supabase.ts` |
| 테이블, RLS, 저장 함수     | `supabase/migrations/`                                    |

단어의 `id`는 저장 기록과 연결됩니다. 기존 번호는 유지하고 0부터 연속되도록 새 단어에 다음 번호를 부여하세요. 티어는 브론즈 0부터 마스터 4까지입니다.

## 검증

```sh
npm run format:check
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

`npm test`는 출제, 채점, 저장, 동기화 및 PGlite에서 실행하는 PostgreSQL 정책 검사를 포함합니다. Playwright는 로컬 포트 4173과 4174를 사용해 브라우저 저장과 모의 Supabase API를 검사합니다. 실제 계정이나 원격 DB를 사용하지 않습니다. 설치된 Chromium을 사용하려면 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`에 실행 파일 경로를 지정하세요.
