/**
 * 튜토리얼 내용: 수업 PDF(선형회귀, 로지스틱 회귀, 결측치, 이상치, k-Means, 나이브 베이즈, 이미지 분류)의
 * 순서와 설정을 그대로 따른다. 위치(x, y)는 예제 템플릿과 같게 맞췄다.
 */
import { type Tutorial, type Step, info, add, connect, set, open, roleOf, kindOf } from './engine';

const fileDataset = (key: string, dataset: string, label: string): Step => set(key, `${label} 불러오기`,
  `<p><b>File</b> 창에서 소스를 <b>기본 데이터셋</b>으로 두고 목록에서 <b>[수업] ${label}</b>을 고르세요.</p>
   <p class="tut-note">Orange에서는 파일을 직접 고르거나 구글 시트 URL을 넣지만, 여기서는 같은 데이터가 앱에 들어 있어 인터넷 없이 열 수 있어요.</p>`,
  (s) => s.source === 'builtin' && s.dataset === dataset, { source: 'builtin', dataset, overrides: {} });

// ------------------------------------------------------------------ 0. 기본 사용법
const basics: Tutorial = {
  id: 'basics', title: '0. 처음 시작하기 — 위젯·연결·창', summary: '빈 캔버스에서 File → Data Table → Scatter Plot을 직접 만들어 봅니다.',
  steps: [
    info('화면 둘러보기', `<p>Orange처럼 <b>위젯</b>을 캔버스에 놓고 선으로 이어서 분석 과정을 만듭니다.</p>
      <ul><li>왼쪽: 위젯 목록(Data, Transform, Visualize, Model, Evaluate, Unsupervised)</li>
      <li>가운데: 캔버스(빈 곳을 끌면 이동, 휠로 확대)</li>
      <li>위젯의 <b>왼쪽 반원</b>은 입력, <b>오른쪽 반원</b>은 출력이에요.</li></ul>`),
    add('file', 'data.file', 'File', 140, 220, '<p>File은 데이터를 불러오는 위젯이에요.</p>'),
    open('file', 'File 창 열기', '<p>캔버스의 <b>File</b> 위젯을 <b>더블클릭</b>하세요. 기본으로 붓꽃(iris) 데이터가 열려 있어요. 창은 오른쪽 위 ×로 닫습니다.</p>'),
    add('table', 'data.table', 'Data Table', 380, 120, '<p>Data Table은 데이터를 표로 보여 줘요.</p>'),
    connect('file', 'data', 'table', 'data', `<p><b>File</b>의 오른쪽 반원을 눌러 <b>Data Table</b>의 왼쪽 반원까지 끌어 놓으세요. 선 위에 <b>Data</b>라고 보이면 성공!</p>`),
    open('table', 'Data Table 열어 보기', '<p>Data Table을 더블클릭하세요. 왼쪽 <b>정보</b>에 행 개수와 변수 개수가 보여요. 열 이름을 누르면 정렬돼요.</p>'),
    add('scatter', 'visualize.scatter', 'Scatter Plot', 380, 320, '<p>Scatter Plot(산점도)은 두 변수의 관계를 점으로 보여 줘요.</p>'),
    connect('file', 'data', 'scatter', 'data', '<p>File → Scatter Plot도 연결하세요.</p>'),
    set('scatter', 'X축·Y축 바꾸기', '<p>Scatter Plot 창에서 X축을 <b>petal length</b>, Y축을 <b>petal width</b>로 바꿔 보세요. 색은 목표 변수(iris)로 칠해져요.</p>',
      (s) => s.x === 'petal length' && s.y === 'petal width', { x: 'petal length', y: 'petal width' }),
    info('잘했어요! 알아 두면 좋은 것', `<ul><li>위젯을 선택하고 <b>Delete</b> 키를 누르면 지워져요.</li>
      <li>연결선을 <b>더블클릭</b>하면 어떤 출력을 어떤 입력에 보낼지 바꿀 수 있어요(링크 편집).</li>
      <li>작업은 이 브라우저에 자동 저장되고, 위의 <b>저장</b>으로 파일로 내려받을 수 있어요.</li></ul>`),
  ],
};

// ------------------------------------------------------------------ 1. 선형회귀
const linreg: Tutorial = {
  id: 'linreg', title: '1. 선형회귀 — 전복 순살 무게 예측', summary: 'Datasets(Abalone) → Select Columns → Data Sampler 70% → Linear Regression → Predictions',
  steps: [
    info('문제 상황', `<p>전복은 크기가 작으면 살수율이 낮고 너무 크면 질겨져요. <b>전복 데이터를 분석해 순살 무게를 예측하는 인공지능 모델</b>을 만들어 봅시다.</p>`),
    add('ds', 'data.datasets', 'Datasets', 100, 200, '<p>Datasets는 기본 데이터셋 목록에서 데이터를 골라요.</p>'),
    set('ds', 'Abalone 고르기', '<p>Datasets 창을 열고 <b>Abalone</b> 행을 클릭하세요.</p>', (s) => s.dataset === 'abalone', { dataset: 'abalone' }),
    info('데이터의 종류(형식)', `<table class="tut-table"><tr><th>종류</th><th>형식</th><th>예</th></tr>
      <tr><td>범주형</td><td>Categorical <b>C</b></td><td>있다/없다, 남자/여자</td></tr>
      <tr><td>수치형</td><td>Numeric <b>N</b></td><td>1, -3, 0.5346</td></tr>
      <tr><td>문자형</td><td>Text <b>S</b></td><td>School, apple</td></tr>
      <tr><td>날짜형</td><td>datetime <b>T</b></td><td>2024-08-26</td></tr></table>`),
    add('dt', 'data.table', 'Data Table', 300, 90, ''),
    connect('ds', 'data', 'dt', 'data', '<p>Datasets → Data Table을 연결하세요.</p>'),
    open('dt', '데이터 확인하기', `<p>Data Table을 열어 보세요. <b>4177개</b>의 데이터, 결측치 없음, 속성은 순서대로
      나이테 개수(Rings) / 성별 / 길이 / 직경 / 높이 / 전체 무게 / <b>순살 무게(Shucked weight)</b> / 내장 무게 / 껍질 무게예요.</p>`),
    add('sc', 'visualize.scatter', 'Scatter Plot', 500, 90, ''),
    connect('dt', 'data', 'sc', 'data', '<p>Data Table의 출력을 Scatter Plot에 연결하세요(전체 데이터는 <b>Data</b> 채널).</p>'),
    set('sc', '산점도로 분포 보기', '<p>Y축은 <b>Shucked weight</b>(순살 무게)로, X축은 <b>Diameter</b>(직경) 등 여러 속성으로 바꿔 가며 산점도가 어떻게 변하는지 보세요.</p>',
      (s) => s.y === 'Shucked weight', { x: 'Diameter', y: 'Shucked weight', color: 'Shucked weight' }),
    add('sel', 'transform.selectcolumns', 'Select Columns', 300, 330, '<p>Select Columns는 속성의 <b>역할(Role)</b>을 정해요.</p>'),
    connect('ds', 'data', 'sel', 'data', '<p>Datasets → Select Columns를 연결하세요.</p>'),
    set('sel', 'Target 정하기', `<p>Select Columns 창에서 <b>Shucked weight</b>를 <b>Target</b>으로, 원래 Target이던 <b>Rings</b>는 <b>Feature</b>로 바꾸세요.</p>
      <table class="tut-table"><tr><th>Features</th><td>원인이 되는 속성(독립 변수)</td></tr><tr><th>Target</th><td>예측하려는 결과(종속 변수)</td></tr>
      <tr><th>Metas</th><td>분석에는 안 쓰고 참고만 하는 데이터</td></tr><tr><th>Ignored</th><td>무시할 데이터</td></tr></table>`,
      (_s, c) => roleOf(c.table('sel'), 'Shucked weight') === 'class' && roleOf(c.table('sel'), 'Rings') === 'attribute',
      { roles: { Rings: 'attribute', 'Shucked weight': 'class' } }),
    add('dt1', 'data.table', 'Data Table (1)', 500, 230, ''),
    connect('sel', 'data', 'dt1', 'data', '<p>Select Columns → Data Table (1)을 연결하고 열어 보세요. Target이 된 순살 무게가 <b>어둡게 음영</b> 처리돼요.</p>'),
    add('samp', 'transform.sampler', 'Data Sampler', 500, 390, '<p>Data Sampler로 <b>훈련 데이터와 테스트 데이터를 나눠요</b>.</p>'),
    connect('sel', 'data', 'samp', 'data', '<p>Select Columns → Data Sampler를 연결하세요.</p>'),
    set('samp', '70% 나누기', '<p>보통 <b>Fixed proportion of data를 70%</b>로 둬요(훈련 70%, 테스트 30%). 결과: 4177개 → 훈련 <b>2924개</b>, 테스트 <b>1253개</b>.</p>',
      (s) => s.samplingType === 'proportion' && Number(s.proportion) === 70, { samplingType: 'proportion', proportion: 70 }),
    add('lin', 'model.linreg', 'Linear Regression', 700, 520, '<p>연속적인 값을 예측하는 모델인 <b>Linear Regression</b>을 고릅니다.</p>'),
    connect('samp', 'sample', 'lin', 'data', '<p>Data Sampler → Linear Regression을 연결하세요. 선 이름이 <b>Data Sample → Data</b>여야 해요(훈련 데이터로 학습).</p>'),
    info('정규화(Regularization)', '<p>Linear Regression 창의 정규화는 <b>과적합을 막기 위한 장치</b>예요. 일단은 기본값(No regularization)으로 넘어갑시다.</p>'),
    add('pred', 'evaluate.predictions', 'Predictions', 880, 390, ''),
    connect('lin', 'model', 'pred', 'predictors', '<p>Linear Regression → Predictions를 연결하세요(<b>Model → Predictors</b>).</p>'),
    connect('samp', 'remaining', 'pred', 'data', `<p>Data Sampler → Predictions를 연결하세요. 처음에는 Data Sample로 이어지니,
      <b>연결선을 더블클릭</b>해서 <b>Remaining Data → Data</b>로 바꾸세요(테스트 데이터로 확인).</p>`),
    open('pred', '모델 성능 확인', `<p>Predictions를 열어 보세요. <b>Shucked weight</b>는 테스트 데이터의 실젯값, <b>Linear Regression</b>은 예측값이에요.</p>
      <ul><li><b>MSE</b>: 오차 제곱의 평균(0에 가까울수록 좋음)</li><li><b>RMSE</b>: MSE의 제곱근</li>
      <li><b>MAE</b>: 오차 절댓값의 평균</li><li><b>R2</b>: 결정계수(1에 가까울수록 좋음)</li></ul>`),
  ],
};

// ------------------------------------------------------------------ 2. 로지스틱 회귀
const CITRUS = ['taste', 'fresh', 'sugar', 'sour'];
const citrusOk = (c: Parameters<NonNullable<Step['check']>>[0], key: string) => {
  const t = c.table(key);
  return roleOf(t, 'toevaluation') === 'class' && kindOf(t, 'toevaluation') === 'discrete' && CITRUS.every((v) => kindOf(t, v) === 'discrete' && roleOf(t, v) === 'attribute');
};
const citrusOverrides = { toevaluation: { kind: 'discrete', role: 'class' }, ...Object.fromEntries(CITRUS.map((v) => [v, { kind: 'discrete' }])) };
const logreg: Tutorial = {
  id: 'logreg', title: '2. 로지스틱 회귀 — 감귤 평점 분류', summary: 'File(감귤, 모두 categorical) → Logistic Regression → Predictions ← test data → Confusion Matrix',
  steps: [
    info('로지스틱 회귀란?', '<p>선형 회귀 함수를 <b>로지스틱 함수</b>에 넣으면 S자 곡선이 되어, "맞다/아니다" 같은 <b>분류</b>를 잘하는 모델이 돼요. 감귤 평점(1~5)을 맛·싱싱함·당도·새콤함으로 분류해 봅시다.</p>'),
    add('file', 'data.file', 'File', 100, 200, '<p>외부 데이터를 불러오는 File 위젯이에요.</p>'),
    fileDataset('file', 'citrus_train', '감귤 평가 (훈련)'),
    set('file', '형식과 역할 바꾸기', `<p>File 창 아래 표에서</p><ul><li><b>toevaluation</b>만 역할을 <b>target</b>으로</li>
      <li>다섯 속성의 형식을 모두 <b>범주형(categorical)</b>으로 바꾸고 <b>적용</b>을 누르세요.</li></ul>
      <p class="tut-note">numeric으로 두면 1.3, 2.87처럼 소수로 예측되니 categorical로 해서 1~5로 예측하게 해요.</p>`,
      (_s, c) => citrusOk(c, 'file'), { overrides: citrusOverrides }),
    add('dt', 'data.table', 'Data Table', 320, 80, ''),
    connect('file', 'data', 'dt', 'data', '<p>File → Data Table을 연결해 310개의 감귤 평점 데이터를 확인하세요.</p>'),
    add('lr', 'model.logreg', 'Logistic Regression', 320, 300, ''),
    connect('file', 'data', 'lr', 'data', '<p>File → Logistic Regression을 연결하세요. 창의 <b>Ridge (L2), C=1</b>은 과적합을 막는 정규화예요.</p>'),
    add('pred', 'evaluate.predictions', 'Predictions', 560, 470, ''),
    connect('lr', 'model', 'pred', 'predictors', '<p>Logistic Regression → Predictions(<b>Model → Predictors</b>)를 연결하세요.</p>'),
    connect('file', 'data', 'pred', 'data', '<p>File → Predictions도 연결하세요(훈련 데이터를 테스트에도 써 보기).</p>'),
    set('pred', '학습 결과 확인', '<p>Predictions를 열고 <b>Target class</b>를 <b>1</b>로 바꿔 보세요. 로지스틱 회귀의 분류가 종합 평점과 비슷한지 스크롤하며 확인해요.</p>',
      (s) => Number(s.target) === 0, { target: 0 }),
    add('test', 'data.file', 'test data', 100, 470, '<p>이제 <b>테스트 데이터</b>를 불러와요.</p>'),
    fileDataset('test', 'citrus_test', '감귤 평가 (테스트)'),
    set('test', '훈련 데이터와 같이 형식·역할 바꾸기', '<p>훈련 데이터와 똑같이 toevaluation은 target, 다섯 속성 모두 categorical로 바꾸고 적용하세요.</p>',
      (_s, c) => citrusOk(c, 'test'), { overrides: citrusOverrides }),
    connect('test', 'data', 'pred', 'data', '<p>test data → Predictions를 연결하세요. Data 입력은 하나라서 File에서 오던 연결은 바뀌어요.</p>'),
    add('cm', 'evaluate.confusionmatrix', 'Confusion Matrix', 780, 470, ''),
    connect('pred', 'results', 'cm', 'results', '<p>Predictions → Confusion Matrix(<b>Evaluation Results</b>)를 연결하고 열어 보세요.</p>'),
    info('혼동 행렬과 평가 지표', `<ul><li><b>TP</b>: 참을 참으로, <b>TN</b>: 거짓을 거짓으로 맞게 예측</li><li><b>FP</b>: 거짓을 참으로, <b>FN</b>: 참을 거짓으로 틀리게 예측</li></ul>
      <p><b>AUC</b>(ROC 곡선 아래 넓이), <b>CA</b>(분류 정확도), <b>F1</b>, <b>Prec</b>(정밀도), <b>Recall</b>(재현율)은 1에 가까울수록 좋아요.</p>
      <p>실제 별점 테러처럼, 맛은 좋은데 껍질 까기 귀찮아서 1점을 준 경우 모델은 4점으로 예측하기도 해요.</p>`),
  ],
};

// ------------------------------------------------------------------ 3. 결측치
const rainImputed = (s: Record<string, unknown>) => {
  const a = (s.perAttr as Record<string, { method: string; value?: number }> | undefined)?.['강수량(mm)'];
  return !!a && a.method === 'value' && Number(a.value ?? 0) === 0;
};
const missing: Tutorial = {
  id: 'missing', title: '3. 결측치 확인 및 처리 — 제주 성산 날씨', summary: 'File(강수량·기온·일조일사) → Feature Statistics, Impute(강수량 → 0)',
  steps: [
    info('결측치란?', '<p>데이터에는 값이 비어 있는 <b>결측치</b>가 있을 수 있어요. 결측치가 있는지 확인하고, <b>제거</b>하거나 <b>대푯값(평균·중앙값·최빈값)</b>으로 바꿔서 처리해요.</p>'),
    add('rain', 'data.file', '제주_성산_강수량', 100, 160, ''),
    fileDataset('rain', 'jeju_seongsan_rain', '제주 성산 강수량'),
    add('fs', 'data.featurestats', 'Feature Statistics', 330, 70, '<p>Feature Statistics는 변수마다 평균, 최솟값/최댓값, <b>결측치(Missing)</b>를 보여 줘요.</p>'),
    connect('rain', 'data', 'fs', 'data', '<p>강수량 File → Feature Statistics를 연결하고 열어서 <b>강수량(mm)의 결측치</b> 개수를 확인하세요.</p>'),
    add('temp', 'data.file', '제주_성산_기온', 100, 470, ''),
    fileDataset('temp', 'jeju_seongsan_temp', '제주 성산 기온'),
    add('fs1', 'data.featurestats', 'Feature Statistics (1)', 330, 470, ''),
    connect('temp', 'data', 'fs1', 'data', '<p>기온도 Feature Statistics로 확인하세요. 결측치가 없어요.</p>'),
    info('결측치 처리 방법', `<p><b>Preprocess</b> 위젯의 Impute Missing Values는 데이터 <b>전체</b>에 같은 방법을 적용할 때,
      <b>Impute</b> 위젯은 <b>속성(열)마다 다른 방법</b>을 고를 때 써요.</p>
      <ol><li>Don't impute: 대체하지 않음</li><li>Average/Most frequent: 숫자형은 평균, 범주형은 최빈값</li><li>As a distinct value: 비어 있음을 나타내는 새 값/열</li>
      <li>Model-based imputer: 다른 속성으로 예측</li><li>Random values: 임의의 값</li><li>Remove instances: 결측치가 있는 행 삭제</li><li>Fixed values: 특정 값으로 대체</li></ol>`),
    add('imp', 'transform.impute', 'Impute', 330, 230, ''),
    connect('rain', 'data', 'imp', 'data', '<p>강수량 File → Impute를 연결하세요.</p>'),
    set('imp', '강수량을 0으로 채우기', `<p>Impute 창 오른쪽 <b>개별 변수 설정(Individual Attribute Settings)</b>에서 <b>강수량(mm)</b>을 클릭하고,
      <b>값(Value)</b>을 고른 뒤 <b>0</b>을 넣으세요. 비가 오지 않은 날은 강수량이 비어 있으니 0으로 채우는 거예요.</p>`,
      rainImputed, { perAttr: { '강수량(mm)': { method: 'value', value: 0 } }, selectedVar: '강수량(mm)' }),
    add('fs3', 'data.featurestats', 'Feature Statistics (3)', 560, 230, ''),
    connect('imp', 'data', 'fs3', 'data', '<p>Impute → Feature Statistics (3)을 연결하고 열어 보세요. Missing이 모두 <b>0</b>이면 결측치가 모두 처리된 거예요!</p>'),
  ],
};

// ------------------------------------------------------------------ 4. 이상치
const outliers: Tutorial = {
  id: 'outliers', title: '4. 이상치 확인 및 처리 — 제주 성산 날씨', summary: '강수량 → Impute → Outliers(Local Outlier Factor 10%) → Scatter Plot',
  steps: [
    info('이상치란?', `<ul><li>정상적인 데이터의 분포 범위 밖에 있는 값</li><li>평균과 표준편차로 일정 기준을 벗어난 값을 이상치로 볼 수 있어요.</li>
      <li>하지만 기준을 벗어나도 <b>실제로 특이한 값</b>일 수 있어요(폭염, 장마).</li><li>이상치도 제거하거나 다른 값으로 바꿔 처리해요.</li></ul>`),
    add('rain', 'data.file', '제주_성산_강수량', 100, 160, ''),
    fileDataset('rain', 'jeju_seongsan_rain', '제주 성산 강수량'),
    add('imp', 'transform.impute', 'Impute', 330, 220, ''),
    connect('rain', 'data', 'imp', 'data', ''),
    set('imp', '강수량 결측치를 0으로', '<p>결측치 수업처럼 Impute의 개별 변수 설정에서 <b>강수량(mm) → 값 0</b>으로 채우세요.</p>',
      rainImputed, { perAttr: { '강수량(mm)': { method: 'value', value: 0 } }, selectedVar: '강수량(mm)' }),
    add('out', 'unsupervised.outliers', 'Outliers', 560, 280, '<p><b>Outliers</b>는 이상치를 탐지하는 위젯이에요(Unsupervised 묶음).</p>'),
    connect('imp', 'data', 'out', 'data', '<p>Impute → Outliers를 연결하세요.</p>'),
    set('out', '알고리즘과 민감도 고르기', `<p>Outliers 창에서 먼저 탐지 알고리즘 <b>Local Outlier Factor</b>를 고르고, 민감도인 <b>Contamination</b>을 <b>10%</b>로 두세요.
      아래 결과에 정상치와 이상치 개수가 나와요.</p>`,
      (s) => s.method === 'lof' && Number(s.lofCont) === 10, { method: 'lof', lofCont: 10 }),
    add('sc', 'visualize.scatter', 'Scatter Plot', 780, 280, '<p>Scatter Plot과 함께 쓰면 이상치를 산점도로 쉽게 확인할 수 있어요.</p>'),
    connect('out', 'data', 'sc', 'data', '<p>Outliers → Scatter Plot을 연결하세요. 모든 행이 가도록 선을 더블클릭해 <b>Data → Data</b>로 바꾸세요.</p>'),
    set('sc', '이상치 색칠하기', '<p>X축 <b>일시</b>, Y축 <b>강수량(mm)</b>, 색상 <b>Outlier</b>로 두면 이상치(Yes)가 다른 색으로 보여요.</p>',
      (s) => s.color === 'Outlier', { x: '일시', y: '강수량(mm)', color: 'Outlier' }),
    info('탐지 후 확인이 꼭 필요해요', `<p>이상치로 탐지됐어도 실제로 이상한 값이 아닐 수 있어요. 이 사례에서도 강수량·기온·일조일사 모두 정상 범위를 벗어난 데이터는 없는 것으로 확인돼요.
      폭염·장마 같은 날씨 때문에 값 차이가 큰 데이터가 실제로 있어요.</p><p>이상치를 확인하는 다른 방법으로 <b>Box Plot</b>도 있어요.</p>`),
  ],
};

// ------------------------------------------------------------------ 5. k-Means
const kmeans: Tutorial = {
  id: 'kmeans', title: '5. k-Means 군집화 — 인천 연안 택배 위치', summary: 'File(Num: meta) → k-Means(실루엣 2~8) → Scatter Plot, Geo Map',
  addons: ['geo'],
  steps: [
    info('문제 상황', '<p>택배 수요는 늘지만 택배원과 비용은 제자리예요. <b>인천 연안 지역 택배 위치 데이터로 군집화</b>해 택배 배송 문제를 해결할 방법을 찾아봅시다.</p>'),
    add('file', 'data.file', 'File', 100, 220, ''),
    fileDataset('file', 'parcel_westcoast', '인천 연안 택배 위치'),
    set('file', '역할 설정하기', `<p>3개의 속성으로 된 <b>371개</b>의 데이터예요. 일련번호 <b>Num</b>은 참고만 하도록 <b>meta</b>로, 위도(Latitude)·경도(Longitude)는 <b>feature</b>로 두세요.
      형식은 모두 numeric이에요. 바꾼 뒤 <b>적용</b>!</p>`,
      (_s, c) => roleOf(c.table('file'), 'Num') === 'meta', { overrides: { Num: { kind: 'continuous', role: 'meta' } } }),
    add('dt', 'data.table', 'Data Table', 320, 90, ''),
    connect('file', 'data', 'dt', 'data', ''),
    add('km', 'unsupervised.kmeans', 'k-Means', 320, 300, '<p>군집화를 위한 모델로 <b>k-Means</b>를 골라요.</p>'),
    connect('file', 'data', 'km', 'data', '<p>File → k-Means를 연결하세요.</p>'),
    info('k-Means 알고리즘', `<ol><li>k개의 중심점을 임의로 정해요.</li><li>각 데이터를 가장 가까운 중심에 배정해요.</li><li>배정된 점들의 평균으로 중심을 옮겨요.</li>
      <li>2~3단계를 중심이 더 이상 움직이지 않을 때까지 반복해요.</li></ol>
      <p>장점: 쉽고 간결, 대용량에도 활용. 단점: 군집 수를 정하기 어렵고 이상치에 약해요.</p>`),
    set('km', '군집 개수 정하기', `<p>Number of Clusters에서 <b>From 2 to 8</b>(범위에서 최적화)을 고르세요. 오른쪽 <b>실루엣 점수</b>가 가장 높은 군집 수를 추천해요.</p>
      <p class="tut-note">실루엣 점수는 -1~1이고, 높을수록 군집 안은 가깝고 다른 군집과는 멀어 군집화가 잘 된 거예요.</p>`,
      (s) => s.optimizeK === true && Number(s.kFrom) === 2 && Number(s.kTo) === 8, { optimizeK: true, kFrom: 2, kTo: 8 }),
    add('sc', 'visualize.scatter', 'Scatter Plot', 560, 200, ''),
    connect('km', 'data', 'sc', 'data', ''),
    set('sc', '군집 그래프 확인', '<p>X축 <b>Longitude</b>, Y축 <b>Latitude</b>, 색상 <b>Cluster</b>로 두세요. 군집별로 색을 다르게 하면 구분이 쉬워요. k-Means 창에서 k를 5~8로 바꿔 보면 더 작은 군집으로 나뉘어요.</p>',
      (s) => s.color === 'Cluster' && s.x === 'Longitude' && s.y === 'Latitude', { x: 'Longitude', y: 'Latitude', color: 'Cluster' }),
    add('map', 'geo.map', 'Geo Map', 560, 380, '<p>Geo Map(Geo 애드온)은 지도 위에 점을 찍어요.</p>'),
    connect('km', 'data', 'map', 'data', ''),
    set('map', '지도에 군집 표시', '<p>위도 <b>Latitude</b>, 경도 <b>Longitude</b>, 색상 <b>Cluster</b>로 두세요. 영종도·인천·부천·안산 네 곳으로 묶여요.</p>',
      (s) => s.lat === 'Latitude' && s.lon === 'Longitude' && s.color === 'Cluster', { lat: 'Latitude', lon: 'Longitude', color: 'Cluster' }),
    info('활용하기', '<p>군집 상황을 분석하면 <b>택배 집하장 선정</b>에 쓸 수 있어요. 행정 구역 대신 군집을 기준으로 택배 거점을 정하면 비용을 아끼고 집하장 위치도 최적화할 수 있어요.</p>'),
  ],
};

// ------------------------------------------------------------------ 6. 나이브 베이즈
const HEART_CAT = ['sex', 'cp', 'fbs', 'restecg', 'exng', 'slp', 'thall'];
const heartOverrides = { id: { role: 'meta' }, output: { kind: 'discrete', role: 'class' }, ...Object.fromEntries(HEART_CAT.map((v) => [v, { kind: 'discrete' }])) };
const heartOk = (c: Parameters<NonNullable<Step['check']>>[0], key: string) => {
  const t = c.table(key);
  return roleOf(t, 'id') === 'meta' && roleOf(t, 'output') === 'class' && HEART_CAT.every((v) => kindOf(t, v) === 'discrete');
};
const naivebayes: Tutorial = {
  id: 'naivebayes', title: '6. 나이브 베이즈 — 심장 마비 예측', summary: 'Train Data → Box Plot(이상치) · LR · NB · NN → Test and Score(5-fold) → Confusion Matrix, Test Data → Predictions',
  steps: [
    info('문제 상황', '<p>환자의 건강 정보 데이터를 분석해 <b>심장 마비가 발병할지 예측하는 인공지능 모델</b>을 만들어 봅시다.</p>'),
    add('train', 'data.file', 'Train Data', 90, 280, ''),
    fileDataset('train', 'heart_train', '심장 마비 (훈련)'),
    set('train', '형식과 역할 바꾸기', `<ul><li><b>id</b>: 훈련·예측에서 빼고 참고만 → <b>meta</b></li>
      <li><b>sex, cp, fbs, restecg, exng, slp, thall</b>: 범주형 → <b>categorical</b></li>
      <li><b>output</b>(심장 마비 가능성): <b>categorical</b>, 역할 <b>target</b></li></ul>`,
      (_s, c) => heartOk(c, 'train'), { overrides: heartOverrides }),
    add('dt', 'data.table', 'Data Table', 320, 60, ''),
    connect('train', 'data', 'dt', 'data', '<p>Data Table로 전체 데이터(291개)를 살펴보세요.</p>'),
    add('bp', 'visualize.boxplot', 'Box Plot', 320, 180, '<p>Box Plot은 분포와 개별 이상치를 함께 보여 줘요.</p>'),
    connect('train', 'data', 'bp', 'data', ''),
    set('bp', '그룹별로 비교하기', `<p>변수 <b>chol</b>(콜레스테롤), 하위 그룹 <b>output</b>으로 두세요. output이 1인 사람들의 평균은 243.13, 사분위수는 209 / 235 / 267.5예요.</p>`,
      (s) => s.variable === 'chol' && s.group === 'output', { variable: 'chol', group: 'output' }),
    info('울타리로 이상치 찾기', `<p>사분위범위 IQR = Q3 − Q1. Q1 − 1.5×IQR ~ Q3 + 1.5×IQR를 벗어나면 이상치예요.</p>
      <ul><li>output=1: Q1 209, Q3 267.5, IQR 58.5 → <b>121.25 ~ 355.25</b></li><li>output=0: Q1 216.5, Q3 283.5, IQR 67 → <b>116 ~ 384</b></li></ul>`),
    add('dt1', 'data.table', 'Data Table (1)', 520, 180, ''),
    connect('bp', 'selected', 'dt1', 'data', '<p>Box Plot → Data Table (1)(<b>Selected Data → Data</b>)을 연결하고, Box Plot에서 상자를 클릭해 그 그룹의 데이터를 표로 확인하세요.</p>'),
    add('lr', 'model.logreg', 'Logistic Regression', 320, 330, '<p>여러 학습 모델을 골라 함께 학습시켜 볼 거예요.</p>'),
    add('nb', 'model.naivebayes', 'Naive Bayes', 320, 450, ''),
    add('nn', 'model.neuralnetwork', 'Neural Network', 320, 570, ''),
    connect('train', 'data', 'lr', 'data', ''), connect('train', 'data', 'nb', 'data', ''), connect('train', 'data', 'nn', 'data', ''),
    add('ts', 'evaluate.testandscore', 'Test and Score', 560, 320, ''),
    connect('train', 'data', 'ts', 'data', ''),
    connect('lr', 'learner', 'ts', 'learners', '<p>세 모델의 <b>Learner</b>를 모두 Test and Score에 연결하세요.</p>'),
    connect('nb', 'learner', 'ts', 'learners', ''), connect('nn', 'learner', 'ts', 'learners', ''),
    set('ts', '교차 검증 5폴드', `<p>데이터 샘플링 방법은 <b>교차 검증</b>, 폴드 수 <b>5</b>로 두세요. 데이터를 5등분해 1/5은 검증, 4/5는 훈련에 쓰고 5번 돌아가며 평균을 내요.</p>`,
      (s) => s.resampling === 'cv' && Number(s.nFolds) === 5, { resampling: 'cv', nFolds: 5, cvStratified: true, target: 1 }),
    add('cm', 'evaluate.confusionmatrix', 'Confusion Matrix', 760, 320, ''),
    connect('ts', 'results', 'cm', 'results', '<p>Test and Score → Confusion Matrix로 결과를 분석해요.</p>'),
    add('test', 'data.file', 'Test Data', 90, 680, ''),
    fileDataset('test', 'heart_test', '심장 마비 (테스트)'),
    set('test', '테스트 데이터도 같은 형식으로', '<p>훈련 데이터와 똑같이 형식과 역할을 바꾸세요.</p>', (_s, c) => heartOk(c, 'test'), { overrides: heartOverrides }),
    add('pred', 'evaluate.predictions', 'Predictions', 640, 680, ''),
    connect('test', 'data', 'pred', 'data', ''),
    connect('lr', 'model', 'pred', 'predictors', '<p>Logistic Regression과 Naive Bayes의 <b>Model</b>을 Predictions에 연결해 테스트 데이터를 예측해 보세요.</p>'),
    connect('nb', 'model', 'pred', 'predictors', ''),
  ],
};

// ------------------------------------------------------------------ 7. 이미지 분류
const image: Tutorial = {
  id: 'image', title: '7. 이미지 분류 — 문화재 사진', summary: 'Import Images → Image Embedding → Neural Network → Test and Score · Confusion Matrix · Predictions',
  addons: ['image'],
  steps: [
    info('이미지 분류 모델', '<p>문화재 4종(건원릉정자각, 경원릉, 아차산삼층석탑, 현등사삼층석탑) 사진으로 <b>이미지를 분류하는 인공신경망</b>을 만들어 봅시다.</p>'),
    add('imp', 'image.import', 'Import Images_train', 80, 190, ''),
    set('imp', '훈련 이미지 불러오기', `<p>Import Images 창의 <b>수업 이미지(앱 내장)</b>에서 <b>문화재 이미지 데이터 세트_훈련</b>을 고르세요.
      하위 폴더가 있는 폴더는 각 폴더를 카테고리로 인식해요 → <b>240 images / 4 categories</b>.</p>
      <p class="tut-note">처음 한 번만 34MB를 내려받고, 그다음부터는 인터넷 없이 열려요. 내 사진 폴더도 [폴더 선택]으로 불러올 수 있어요.</p>`,
      (s) => s.builtin === 'heritage_train', { builtin: 'heritage_train', setKey: '', folder: '' }),
    add('iv', 'image.viewer', 'Image Viewer', 280, 110, ''),
    connect('imp', 'data', 'iv', 'data', '<p>Image Viewer로 불러온 이미지를 확인하세요.</p>'),
    add('emb', 'image.embedding', 'Image Embedding_train', 280, 260, ''),
    connect('imp', 'data', 'emb', 'images', '<p>Import Images → Image Embedding(<b>Data → Images</b>)을 연결하세요.</p>'),
    info('이미지 임베딩', `<p><b>임베딩</b>은 비정형 데이터에서 특징을 뽑는 것, <b>이미지 임베딩</b>은 이미지의 특징을 담은 벡터를 만드는 거예요. 임베딩 후에는 n0~n2047 같은 새 열이 생겨요.</p>
      <ul><li><b>Inception v3</b>: ImageNet으로 훈련된 구글 모델(인터넷 필요, 이미지 전송 동의 필요)</li>
      <li><b>SqueezeNet</b>: 가볍고 빠름(이 기기에서 계산, 오프라인 가능)</li>
      <li>VGG-16/19, Painters(그림), DeepLoc(세포 사진), openface(얼굴)</li></ul>`),
    set('emb', '임베더 고르기', `<p>Image Embedding 창에서 임베더를 고르세요.</p>
      <ul><li><b>Inception v3</b>(Orange 기본, PDF와 같음): 인터넷이 필요하고, 이미지를 Orange 임베딩 서버로 보내는 데 <b>동의</b>를 체크해야 계산돼요.</li>
      <li><b>SqueezeNet (local)</b>: 이 기기에서 계산해 인터넷 없이 돼요.</li></ul>
      <p class="tut-note">[대신 해주기]는 이미지를 밖으로 보내지 않도록 SqueezeNet을 골라요.</p>`,
      (s) => s.embedder === 'squeezenet' || (s.consent === true && s.embedder !== 'squeezenet'), { embedder: 'squeezenet' }),
    add('dt', 'data.table', 'Data Table', 460, 190, ''),
    connect('emb', 'embeddings', 'dt', 'data', '<p>Image Embedding → Data Table로 임베딩 전과 후를 비교해 보세요.</p>'),
    add('nn', 'model.neuralnetwork', 'Neural Network', 460, 370, ''),
    connect('emb', 'embeddings', 'nn', 'data', ''),
    info('인공신경망(Neural Network)', `<p>뇌에서 영감을 받은 모델로, <b>입력층 → 은닉층 → 출력층</b>의 뉴런이 가중치로 연결돼요.</p>
      <ul><li>Neurons in hidden layers: 은닉층 노드 개수(기본 100)</li><li>Activation: 활성화 함수(Identity / Logistic / tanh / ReLu)</li>
      <li>Solver: 가중치 최적화 방법(L-BFGS-B / SGD / Adam)</li></ul>`),
    add('ts', 'evaluate.testandscore', 'Test and Score', 650, 300, ''),
    connect('emb', 'embeddings', 'ts', 'data', ''),
    connect('nn', 'learner', 'ts', 'learners', '<p>Neural Network → Test and Score(<b>Learner</b>)를 연결하고 성능을 확인하세요.</p>'),
    add('cm', 'evaluate.confusionmatrix', 'Confusion Matrix', 810, 210, ''),
    connect('ts', 'results', 'cm', 'results', '<p>혼동 행렬로 직접 확인해 봐요. 칸을 클릭하면 그 이미지들이 출력돼요.</p>'),
    add('iv1', 'image.viewer', 'Image Viewer (1)', 980, 180, ''),
    connect('cm', 'selected', 'iv1', 'data', '<p>Confusion Matrix → Image Viewer (1)로 잘못 분류된 사진을 눈으로 확인하세요.</p>'),
    add('imp2', 'image.import', 'Import Images_test', 80, 520, ''),
    set('imp2', '테스트 이미지 불러오기', '<p><b>문화재 이미지 데이터 세트_테스트</b>(40 images / 4 categories)를 고르세요.</p>',
      (s) => s.builtin === 'heritage_test', { builtin: 'heritage_test', setKey: '', folder: '' }),
    add('emb2', 'image.embedding', 'Image Embedding_test', 280, 520, ''),
    connect('imp2', 'data', 'emb2', 'images', ''),
    set('emb2', '임베더 고르기 (테스트)', `<p>테스트 이미지도 <b>훈련과 같은 임베더</b>를 골라야 해요.</p>
      <ul><li><b>Inception v3</b>(Orange 기본, PDF와 같음): 인터넷이 필요하고, 이미지를 Orange 임베딩 서버로 보내는 데 <b>동의</b>를 체크해야 계산돼요.</li>
      <li><b>SqueezeNet (local)</b>: 이 기기에서 계산해 인터넷 없이 돼요.</li></ul>
      <p class="tut-note">[대신 해주기]는 이미지를 밖으로 보내지 않도록 SqueezeNet을 골라요.</p>`,
      (s) => s.embedder === 'squeezenet' || (s.consent === true && s.embedder !== 'squeezenet'), { embedder: 'squeezenet' }),
    add('pred', 'evaluate.predictions', 'Predictions', 680, 520, ''),
    connect('emb2', 'embeddings', 'pred', 'data', ''),
    connect('nn', 'model', 'pred', 'predictors', '<p>Neural Network의 <b>Model</b>을 Predictions에 연결해 테스트 이미지를 예측하세요.</p>'),
    add('iv2', 'image.viewer', 'Image Viewer (2)', 860, 520, ''),
    connect('pred', 'selected', 'iv2', 'data', '<p>Predictions에서 행을 고르면 Image Viewer (2)에 그 사진이 보여요. 지표를 보면 거의 정확하게 예측했음을 알 수 있어요.</p>'),
  ],
};

export const TUTORIALS: Tutorial[] = [basics, linreg, logreg, missing, outliers, kmeans, naivebayes, image];
