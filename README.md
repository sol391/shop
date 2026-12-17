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

## 테스트

PowerShell 터미널에서 다음 명령을 실행합니다. 테스트는 총 20개입니다.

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

- 실제 결제, 회원 기능, 주문 접수 기능은 없습니다.
- 브라우저에 표시되는 합계는 보여 주기용입니다. 실제 서비스에서는 서버에서 가격을 다시 계산해야 합니다.
