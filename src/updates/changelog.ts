/**
 * 업데이트 소식 데이터. 새 버전을 배포할 때 package.json의 version을 올리고 맨 앞에 항목을 추가한다.
 * 앱은 사용자가 마지막으로 본 버전보다 새 항목이 있으면 배지와 "새 소식" 창을 띄운다.
 */
export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  added?: string[];
  improved?: string[];
  fixed?: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.5.1',
    date: '2026-12-02',
    title: '이미지 임베딩이 멈춰 있던 문제 해결',
    summary: 'Image Embedding(Inception v3)이 이미지 전송 동의를 기다리며 멈춰 있을 때, 화면에 [동의하고 계산] / [SqueezeNet(오프라인)으로] 버튼이 떠서 한 번에 해결할 수 있습니다.',
    fixed: [
      '이미지 분류 예제를 열면 Image Embedding이 동의를 기다리며 멈춰 뒤의 위젯이 모두 비어 있던 문제',
      '동의를 위젯마다 따로 체크해야 하던 불편: 한 번 동의하면 이 브라우저의 모든 Image Embedding에 적용',
      '임베딩 서버에 연결하지 못하면(오프라인, 학교망 차단) SqueezeNet으로 바꾸는 버튼 표시',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-01',
    title: '배우기: 단계별 튜토리얼 · 학습 자료 · 수업 이미지 내장',
    summary: '상단 [배우기]에서 빈 캔버스부터 수업 PDF 순서대로 하나씩 따라 하는 튜토리얼 8개와 체험형 학습 자료를 열 수 있습니다. 이미지 분류 수업의 문화재 사진도 앱에 들어 있습니다.',
    added: [
      '단계별 튜토리얼 8개: 처음 시작하기, 선형회귀, 로지스틱 회귀, 결측치, 이상치, k-Means, 나이브 베이즈, 이미지 분류',
      '튜토리얼은 학생이 위젯을 놓고 연결하면 자동으로 확인해 다음 단계로 넘어가고, [힌트]는 찾을 위젯을 깜빡여 알려 주며, [대신 해주기]로 막힌 단계를 실행',
      '진행 상황을 기억해 새로고침해도 이어서 하기',
      '학습 자료: "마진이 클수록 유리한 이유 — SVM 체험"(오프라인)',
      '수업 이미지 내장: 문화재 이미지 데이터 세트(훈련 240장, 테스트 40장, 4종). 처음 한 번만 내려받고 이후 오프라인',
    ],
    fixed: [
      '작은 화면(1366×768)에서 예제 메뉴가 화면 밖으로 넘쳐 아래 항목을 고를 수 없던 문제',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-01',
    title: '수업 템플릿 7개 · Outliers 위젯 · 수업 데이터 오프라인 내장',
    summary: '교과서 PDF와 같은 워크플로 템플릿 7개를 예제 메뉴에 넣었고, 수업 데이터를 앱에 내장해 인터넷 없이도 열립니다. 이상치를 찾는 Outliers 위젯과 Impute 변수별 설정, 날짜형 변수가 생겼습니다.',
    added: [
      '[수업] 템플릿: 선형회귀(전복), 로지스틱 회귀(감귤 평점), 결측치, 이상치(제주 성산 날씨), k-Means(인천 연안 택배), 나이브 베이즈(심장 마비), 이미지 분류',
      '수업 데이터 내장(오프라인): 감귤 평가 훈련/테스트, 심장 마비 훈련/테스트, 인천 연안 택배 위치, 제주 성산 강수량·기온·일조일사, Abalone',
      'Outliers 위젯: Local Outlier Factor · Isolation Forest · Covariance Estimator · One class SVM (Orange 기본값, Inliers/Outliers/Data 출력)',
      'Impute 개별 변수 설정(Individual Attribute Settings): 변수마다 고정값 · 평균 · 별도 값 · 모델 기반 · 무작위 · 행 제거',
      '날짜/시간(T) 변수: 2018-07-01 같은 열을 날짜형으로 읽고 Feature Statistics · Scatter Plot에서 날짜로 표시',
      'Predictions: 성능 점수 목표 클래스(Target class) 선택',
    ],
    improved: [
      'Box Plot: Orange처럼 "그룹: 평균 ± 표준편차"와 사분위수 숫자 표시, 사분위수는 midpoint 방식, 상자 클릭 시 1~3사분위수 범위의 행 선택',
    ],
    fixed: [
      "Box Plot의 Student's t 값이 Orange와 조금 다르던 문제(Orange는 모분산 기반 Welch 식)",
    ],
  },
  {
    version: '0.3.2',
    date: '2026-11-16',
    title: 'Preprocess 위젯 · 링크 편집 · Box Plot 출력',
    summary: '전처리 파이프라인을 만드는 Preprocess 위젯이 생겼고, 연결선을 더블클릭해 채널을 바꿀 수 있으며, Box Plot에서 고른 데이터를 다른 위젯으로 보낼 수 있습니다.',
    added: [
      'Preprocess: Discretize · Continuize · Impute · Select Relevant/Random Features · Normalize · Randomize · Remove Sparse · PCA 단계를 차례로 쌓기 (Orange 기본값)',
      'Preprocessor 채널: 학습기와 Test and Score에 연결하면 폴드마다 학습 데이터에 맞춰 전처리하고 같은 변환으로 예측',
      '링크 편집: 연결선을 더블클릭(또는 우클릭 → 연결 편집)해 채널 쌍을 켜고 끄기 — 예: Data Sampler의 Remaining Data → Test and Score의 Test Data',
      'Box Plot 출력: Selected Data · Data. 상자(범주형은 막대 조각)를 클릭해 선택',
    ],
    fixed: [
      'Box Plot에서 다른 위젯으로 연결할 수 없던 문제',
      '연결선을 클릭하면 선이 다시 그려져 더블클릭이 동작하지 않던 문제',
    ],
  },
  {
    version: '0.3.1',
    date: '2026-10-26',
    title: '서버 임베더 지원 (Inception v3 등)',
    summary: 'Image Embedding에서 Inception v3, VGG-16, VGG-19, Painters, DeepLoc, openface를 쓸 수 있습니다. Orange와 같은 임베딩 서버로 이미지를 보내 계산하며, 보내기 전에 동의를 받습니다.',
    added: [
      'Orange 임베딩 서버(api.garaza.io)와 같은 방식으로 요청: 모델 입력 크기(299·256·224·64px)로 LANCZOS 축소한 JPEG',
      'Image Embedding 기본 임베더를 Orange처럼 Inception v3(2048개 특징)로',
      '이미지 전송 동의 체크, 다른 서버 주소 지정(고급)',
      '연결 순서: 지정한 서버 → 이 앱 주소의 /embed-api/ 프록시 → Orange 서버 직접',
    ],
    improved: [
      'Import Images가 서버 임베더용 크기의 이미지도 함께 저장(이전 버전에서 불러온 폴더는 다시 선택 필요)',
      '서버 임베딩 결과도 이미지별로 캐시',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-10-26',
    title: '이미지 분류 · Neural Network',
    summary: 'Orange의 이미지 분류 수업 흐름(Import Images → Image Embedding → Neural Network → Test and Score · Confusion Matrix · Predictions → Image Viewer)을 그대로 할 수 있습니다. [애드온]에서 Image Analytics를 설치하고, [예제 ▾] → "이미지 분류"로 시작하세요.',
    added: [
      'Neural Network 위젯: 은닉층 뉴런 수, 활성화 함수(Identity·Logistic·tanh·ReLu), Solver(L-BFGS-B·SGD·Adam), 정규화 α, 최대 반복 — Orange 기본값과 같음',
      'Image Analytics 애드온: Import Images(폴더째 불러오기, 하위 폴더 = 분류), Image Viewer, Image Embedding',
      'Image Embedding의 SqueezeNet: Orange 로컬 SqueezeNet과 같은 모델·가중치·전처리로 이 기기에서 1000개 특징(n0~n999) 계산, 한 번 계산한 이미지는 저장해 재사용',
      'Predictions: Selected Predictions 출력(표에서 행 선택), Orange처럼 "확률 : … → 예측 클래스"와 error 열 표시',
      '예제: 이미지 분류 모델(수업 자료와 같은 배치)',
    ],
    improved: [
      'Test and Score · Predictions 점수를 Orange처럼 소수 셋째 자리로 표시',
      '표 열 너비를 내용 길이에 맞춤',
      '저장소: 큰 데이터(이미지)를 메모리에 중복 보관하지 않도록 개선',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-10-22',
    title: '애드온 · Geo 애드온',
    summary: 'Orange처럼 필요한 위젯 묶음을 골라 내려받아 쓰는 애드온 기능이 생겼습니다. 첫 애드온은 지도 분석을 위한 Geo입니다. 상단의 [애드온] 버튼에서 설치하세요.',
    added: [
      '애드온 관리자: 설치·제거, 설치한 애드온은 이 브라우저에 저장되어 오프라인에서도 사용',
      'Geo Map: 위도·경도 데이터를 지도에 점으로 표시, 영역 선택 → Selected Data',
      'Choropleth Map: 국가·시·도·시·군·구별로 값을 집계(행 수, 합계, 평균, 중앙값, 최빈값 등)해 색칠',
      'Geocoding: 지역 이름 ↔ 위도·경도 변환, 찾지 못한 이름은 직접 지정',
      '배경 지도: OpenStreetMap, 흑백, 다크, 지형도, 오프라인 경계선',
      '애드온 위젯이 들어 있는 프로젝트를 열면 설치 안내',
    ],
    improved: [
      '그래프 크기가 위젯 창 안쪽 여백을 고려하도록 수정(오른쪽이 잘리던 문제)',
    ],
  },
  {
    version: '0.1.2',
    date: '2026-10-22',
    title: '구글 스프레드시트 불러오기',
    summary: 'File 위젯의 URL에 구글 스프레드시트 링크를 그대로 붙여 넣으면 시트의 표를 데이터로 불러옵니다.',
    added: [
      '구글 시트 링크(…/edit, #gid=탭, 웹에 게시한 …/pubhtml)를 CSV 주소로 자동 변환',
    ],
    fixed: [
      'URL이 웹페이지(HTML)를 가리킬 때 HTML 코드가 데이터로 읽히던 문제 → 안내 메시지 표시',
      '외부 URL 데이터가 메모리에 캐시되어, 원본을 고친 뒤 다시 실행해도 예전 값이 나오던 문제',
    ],
  },
  {
    version: '0.1.1',
    date: '2026-10-22',
    title: '앱으로 설치하기 (PWA)',
    summary: '크롬북과 PC에 Grapefruit를 앱으로 설치할 수 있습니다. 설치하면 런처에서 별도 창으로 열리고 인터넷 없이도 동작합니다.',
    added: [
      '상단의 [앱 설치] 버튼 (브라우저 주소창의 설치 아이콘으로도 설치 가능)',
      '설치한 앱을 CSV · TSV · .tab 파일의 "연결 프로그램"으로 선택하면 File → Data Table로 바로 열기',
      '설치 직후부터 기본 데이터셋 5종을 오프라인에서 사용 가능',
    ],
    improved: [
      '크롬북 런처·작업 표시줄용 고해상도 아이콘(192/512px, 마스크형)',
      'Render Static Site / Web Service 어느 방식으로 배포해도 동작',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-10-22',
    title: 'Grapefruit 첫 공개',
    summary: 'Orange Data Mining처럼 위젯을 연결해 데이터를 분석하는 브라우저 앱의 첫 버전입니다. 설치 없이 크롬북에서 바로 실행되고, 모든 계산은 내 브라우저 안에서 이루어집니다.',
    added: [
      '워크플로 캔버스: 위젯 추가·이동·연결·삭제, 자동 채널 선택, 순환 연결 방지, 확대/축소',
      '실행 엔진: 바뀐 위젯과 하위 위젯만 다시 계산, 계산 취소, 위젯별 오류 격리',
      'Data: File(CSV/TSV/.tab, URL), Datasets, Data Table, Data Info, Feature Statistics, Save Data',
      'Transform: Select Columns, Select Rows, Data Sampler, Impute, Continuize, Discretize, Unique, Randomize, Transpose, Concatenate, Merge Data',
      'Visualize: Scatter Plot(영역 선택), Distributions, Box Plot(t-검정/ANOVA/χ²), Correlations, Heat Map, Tree Viewer',
      'Model: Constant, kNN, Tree, Random Forest, Logistic Regression, Linear Regression, Naive Bayes',
      'Evaluate: Test and Score, Predictions, Confusion Matrix, ROC Analysis',
      'Unsupervised: k-Means, PCA, Distances, Distance Matrix, Hierarchical Clustering',
      '프로젝트 저장/불러오기(.json), 브라우저 자동 저장, 예제 워크플로',
      '업데이트 센터: 새 소식, 로드맵, 새 버전 배포 알림',
    ],
    improved: [
      '저사양 기기 보호: 계산은 Web Worker 1개에서 순차 실행, 표는 가상 스크롤, 큰 산점도는 표본 추출, 거리 행렬은 메모리 사전 계산',
      '오프라인 동작: 한 번 열면 서비스 워커가 앱과 기본 데이터셋을 캐시',
    ],
  },
];

export type RoadmapStatus = 'next' | 'planned' | 'later';

export interface RoadmapItem { title: string; detail: string; status: RoadmapStatus }

export const ROADMAP: RoadmapItem[] = [
  { title: 'Formula · Create Class · Pivot Table', detail: '수식으로 새 열 만들기, 문자열 패턴으로 클래스 만들기, 피벗 표', status: 'next' },
  { title: 'SVM · Gradient Boosting', detail: '추가 학습기와 Performance Curve, Calibration Plot', status: 'next' },
  { title: '신경망 놀이터', detail: 'TensorFlow Playground처럼 2차원 데이터로 은닉층·활성화 함수에 따른 결정 경계를 바로 보기', status: 'planned' },
  { title: 'Image Grid · Save Images', detail: 'Image Analytics 추가 위젯', status: 'planned' },
  { title: 'MDS · t-SNE · Silhouette Plot · DBSCAN', detail: '샘플링 우선 정책을 적용한 고비용 비지도 학습 위젯', status: 'planned' },
  { title: 'Line Plot · Bar Plot · Mosaic Display · Violin Plot · Linear Projection', detail: '추가 시각화 위젯', status: 'planned' },
  { title: '.ows 가져오기', detail: 'Orange 워크플로 파일(.ows)을 Grapefruit 프로젝트로 변환', status: 'planned' },
  { title: 'Geo 애드온 확장', detail: '세계 시·도(admin 1) 경계, 최신 행정구역 경계, 주소 → 좌표 변환', status: 'planned' },
  { title: 'DuckDB-Wasm (선택형)', detail: 'SQL Table · Parquet 지원. 필요할 때만 내려받는 선택형 엔진', status: 'later' },
  { title: 'Text · Time Series · Image Analytics 애드온', detail: 'Word Cloud, Bag of Words, Topic Modelling, 시계열 등 확장 위젯', status: 'later' },
];
