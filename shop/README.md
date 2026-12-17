# 바람상점

## 소개

바람상점은 상품 목록, 상품 검색, 장바구니를 연습하는 교육용 쇼핑몰입니다. 실제 결제 기능은 없고 개인정보를 저장하지 않습니다.

## 파일 역할

| 파일 | 역할 |
|---|---|
| `README.md` | 프로젝트 소개와 준비, 실행, 테스트, 배포 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시를 제공합니다. 값은 비어 있습니다. |
| `.github/copilot-instructions.md` | Copilot이 이 프로젝트를 수정할 때 참고할 지침입니다. |
| `.github/workflows/ci.yml` | GitHub Actions에서 테스트하고 GitHub Pages에 배포하는 절차를 정의합니다. |
| `.gitignore` | `.env`와 `node_modules/`를 Git에서 제외합니다. |
| `app.js` | 상품과 장바구니 화면을 만들고 사용자 입력을 처리합니다. |
| `cart.js` | 장바구니 작업, 수량 검사, 가격과 배송비 계산을 담당합니다. |
| `index.html` | 브랜드 소개와 상품 목록이 있는 홈페이지입니다. |
| `products.html` | 상품 목록과 상품 상세 화면이 있는 별도 상품 페이지입니다. |
| `products.json` | 머그컵, 파우치, 노트의 상품 정보를 담고 있습니다. |
| `search.js` | 상품명 검색 기능을 제공합니다. |
| `storage.js` | 브라우저 저장 공간에 장바구니를 저장하고 다시 불러옵니다. |
| `style.css` | 쇼핑몰 화면의 모양을 지정합니다. |
| `images/mug_photo.png` | 머그컵 상품 이미지입니다. |
| `images/note_photo.png` | 노트 상품 이미지입니다. |
| `images/pouch_photo.png` | 파우치 상품 이미지입니다. |
| `tests/cart.test.mjs` | 장바구니 기능과 가격 계산을 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색 기능을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 불러오기를 테스트합니다. |
| `docs/비밀값_점검표.md` | 저장소의 비밀값 관련 점검 내용을 기록합니다. |
| `docs/장애보고서_v2.md` | v2 수량 입력 장애와 조치 내용을 기록합니다. |
| `package.json` | 프로젝트 실행과 테스트 명령을 정의합니다. |

## 준비

- Windows
- Visual Studio Code
- Node.js 22 이상
- Git

## 실행

Visual Studio Code에서 Copilot에게 다음과 같이 요청할 수 있습니다.

> 이 쇼핑몰을 내 컴퓨터에서 볼 수 있게 띄워 줘

또는 PowerShell 터미널에서 실행합니다.

```powershell
npm start
```

터미널에 표시된 로컬 서버 주소를 브라우저에서 여세요. `index.html`을 더블클릭해서 열지 마세요.

## 백엔드 실행

백엔드에는 회원가입, 로그인, 인증, 장바구니, 주문 API가 있습니다.
쇼핑몰 메뉴에서 회원가입과 로그인 폼을 사용할 수 있습니다.

1. `.env.example`을 `.env`로 복사합니다.
2. `.env`의 `JWT_SECRET`을 긴 임의의 문자열로 바꿉니다.
3. PowerShell에서 의존성을 설치하고 서버를 실행합니다.

```powershell
npm install
npm start
```

서버 주소는 기본적으로 `http://localhost:3000`입니다.

### 관리자 페이지

환경 변수 `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`을 설정하면 서버 시작 시
관리자 계정을 생성하거나 기존 계정을 관리자 권한으로 설정합니다.
공개 회원가입 API는 관리자 권한을 부여하지 않습니다.

관리자 페이지 주소는 `http://localhost:3000/admin.html`입니다.

관리자 페이지에서 상품 등록·정보 수정·판매 상태·재고와 전체 주문·주문 상태·
배송 상태를 관리할 수 있습니다.

상품 재고는 장바구니 추가와 주문 시 검증됩니다. 주문 생성과 재고 차감은
SQLite 트랜잭션으로 함께 처리되며, 재고가 부족하면 주문이 생성되지 않습니다.
재고가 0인 상품은 쇼핑몰에서 품절로 표시됩니다.

### 주요 API

- `POST /api/auth/register` - 회원가입
- `POST /api/auth/login` - 로그인
- `POST /api/auth/logout` - 로그아웃
- `GET /api/auth/me` - 로그인 사용자 확인
- `GET /api/products` - 상품 목록
- `GET /api/cart` - 로그인 사용자 장바구니
- `POST /api/cart/items` - 장바구니에 상품 추가
- `PUT /api/cart/items/:id` - 수량 변경
- `DELETE /api/cart/items/:id` - 상품 삭제
- `POST /api/orders` - 장바구니로 주문 생성
- `GET /api/orders` - 내 주문 목록
- `GET /api/orders/:id` - 내 주문 상세

로그인 후 장바구니의 `주문하기` 버튼을 누르면 주문 내용을 확인할 수 있습니다.
주문 확인 화면에서 받는 사람, 연락처, 우편번호, 기본 주소, 상세 주소를 입력하고
필요한 경우 배송 요청사항을 입력할 수 있습니다.
주문 확정 시 서버에서 상품 가격과 합계를 다시 계산하며, 주문 접수 완료 후
장바구니를 비웁니다. 결제 시스템은 연결하지 않으므로 주문 상태는
`주문 접수 완료 · 결제 미완료`로 표시됩니다.

메뉴의 `내 주문`에서 이전 주문 목록과 상세 내역을 확인할 수 있습니다.
주문 상세에는 배송 정보도 함께 표시됩니다.

로그인 성공 시 HttpOnly 쿠키가 발급됩니다. 프론트엔드에서 API를 호출할 때는
브라우저의 `fetch`에 `credentials: "include"`를 사용해야 합니다.

## 테스트

PowerShell 터미널에서 다음 명령을 실행합니다. 테스트는 총 34개입니다.

```powershell
npm test
```

PowerShell 실행 정책 때문에 `npm test`가 막히면 다음 명령을 사용하세요.

```powershell
npm.cmd test
```

## 배포

[GitHub Pages workflow](.github/workflows/ci.yml)가 배포를 처리합니다.

- push와 pull request에서 Ubuntu와 Node.js 22를 사용해 `npm test`를 실행합니다.
- 테스트가 통과한 뒤 `main`에 push된 경우에만 배포 작업을 진행합니다.
- 저장소의 루트 폴더 전체를 Pages artifact로 올린 다음 `actions/deploy-pages`로 배포합니다.

배포 주소: <https://sol391.github.io/shop/>

## 장애 사례

[v2 수량 입력 장애 보고서](docs/장애보고서_v2.md)를 참고하세요.

## 한계

- 실제 결제와 주문 접수 기능은 없습니다.
- 로그인 사용자의 장바구니는 SQLite에 저장되지만, 실제 결제는 처리하지 않습니다.
