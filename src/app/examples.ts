/** 예제 워크플로 */
import type { ProjectFile } from '../engine/types';

// 수업 자료 File 위젯의 형식·역할 설정(교과서 PDF와 같게)
const CAT = { kind: 'discrete' as const };
const citrusOverrides = {
  toevaluation: { kind: 'discrete' as const, role: 'class' as const }, taste: CAT, fresh: CAT, sugar: CAT, sour: CAT,
};
const heartOverrides = {
  id: { role: 'meta' as const }, sex: CAT, cp: CAT, fbs: CAT, restecg: CAT, exng: CAT, slp: CAT, thall: CAT,
  output: { kind: 'discrete' as const, role: 'class' as const },
};
const lesson = (dataset: string, overrides: Record<string, unknown> = {}) => ({ source: 'builtin', dataset, overrides });

const P = (title: string, nodes: ProjectFile['nodes'], edges: Array<[string, string, string, string]>): ProjectFile => ({
  schemaVersion: 1, app: 'grapefruit', title, nodes,
  edges: edges.map(([a, ap, b, bp], i) => ({ id: `e${i}`, from: { node: a, port: ap }, to: { node: b, port: bp } })),
});

export const EXAMPLES: Array<{ id: string; title: string; description: string; project: ProjectFile }> = [
  {
    id: 'basic', title: '데이터 살펴보기', description: 'File → Data Table, Scatter Plot, Distributions',
    project: P('데이터 살펴보기', [
      { id: 'file', type: 'data.file', title: 'File', x: 140, y: 220, settings: { source: 'builtin', dataset: 'iris' } },
      { id: 'table', type: 'data.table', title: 'Data Table', x: 360, y: 100, settings: {} },
      { id: 'scatter', type: 'visualize.scatter', title: 'Scatter Plot', x: 360, y: 240, settings: { x: 'petal length', y: 'petal width' } },
      { id: 'dist', type: 'visualize.distributions', title: 'Distributions', x: 360, y: 380, settings: { variable: 'petal length' } },
      { id: 'table2', type: 'data.table', title: 'Selected Data', x: 580, y: 240, settings: {} },
    ], [['file', 'data', 'table', 'data'], ['file', 'data', 'scatter', 'data'], ['file', 'data', 'dist', 'data'], ['scatter', 'selected', 'table2', 'data']]),
  },
  {
    id: 'classification', title: '분류 모델 비교', description: 'Tree · kNN · Logistic Regression · Naive Bayes → Test and Score → Confusion Matrix, ROC',
    project: P('분류 모델 비교', [
      { id: 'file', type: 'data.file', title: 'File', x: 120, y: 260, settings: { source: 'builtin', dataset: 'heart_disease' } },
      { id: 'tree', type: 'model.tree', title: 'Tree', x: 340, y: 100, settings: {} },
      { id: 'knn', type: 'model.knn', title: 'kNN', x: 340, y: 210, settings: {} },
      { id: 'lr', type: 'model.logreg', title: 'Logistic Regression', x: 340, y: 320, settings: {} },
      { id: 'nb', type: 'model.naivebayes', title: 'Naive Bayes', x: 340, y: 430, settings: {} },
      { id: 'ts', type: 'evaluate.testandscore', title: 'Test and Score', x: 580, y: 260, settings: {} },
      { id: 'cm', type: 'evaluate.confusionmatrix', title: 'Confusion Matrix', x: 800, y: 190, settings: {} },
      { id: 'roc', type: 'evaluate.roc', title: 'ROC Analysis', x: 800, y: 330, settings: {} },
    ], [
      ['file', 'data', 'ts', 'data'], ['tree', 'learner', 'ts', 'learners'], ['knn', 'learner', 'ts', 'learners'],
      ['lr', 'learner', 'ts', 'learners'], ['nb', 'learner', 'ts', 'learners'], ['ts', 'results', 'cm', 'results'], ['ts', 'results', 'roc', 'results'],
    ]),
  },
  {
    id: 'tree', title: '의사결정나무 보기', description: 'File → Tree → Tree Viewer, Predictions',
    project: P('의사결정나무 보기', [
      { id: 'file', type: 'data.file', title: 'File', x: 120, y: 200, settings: { source: 'builtin', dataset: 'titanic' } },
      { id: 'tree', type: 'model.tree', title: 'Tree', x: 340, y: 120, settings: {} },
      { id: 'tv', type: 'visualize.treeviewer', title: 'Tree Viewer', x: 560, y: 120, settings: {} },
      { id: 'pred', type: 'evaluate.predictions', title: 'Predictions', x: 560, y: 280, settings: {} },
    ], [['file', 'data', 'tree', 'data'], ['tree', 'model', 'tv', 'tree'], ['tree', 'model', 'pred', 'predictors'], ['file', 'data', 'pred', 'data']]),
  },
  {
    id: 'regression', title: '회귀 분석', description: 'Housing → Linear Regression · Random Forest → Test and Score',
    project: P('회귀 분석', [
      { id: 'file', type: 'data.file', title: 'File', x: 120, y: 220, settings: { source: 'builtin', dataset: 'housing' } },
      { id: 'lin', type: 'model.linreg', title: 'Linear Regression', x: 340, y: 130, settings: {} },
      { id: 'rf', type: 'model.forest', title: 'Random Forest', x: 340, y: 310, settings: {} },
      { id: 'ts', type: 'evaluate.testandscore', title: 'Test and Score', x: 580, y: 220, settings: {} },
      { id: 'cor', type: 'visualize.correlations', title: 'Correlations', x: 340, y: 450, settings: {} },
    ], [['file', 'data', 'ts', 'data'], ['lin', 'learner', 'ts', 'learners'], ['rf', 'learner', 'ts', 'learners'], ['file', 'data', 'cor', 'data']]),
  },
  {
    id: 'clustering', title: '군집 분석', description: 'k-Means → Scatter Plot, PCA, Distances → Hierarchical Clustering',
    project: P('군집 분석', [
      { id: 'file', type: 'data.file', title: 'File', x: 120, y: 240, settings: { source: 'builtin', dataset: 'iris' } },
      { id: 'km', type: 'unsupervised.kmeans', title: 'k-Means', x: 340, y: 110, settings: {} },
      { id: 'sc', type: 'visualize.scatter', title: 'Scatter Plot', x: 560, y: 110, settings: { x: 'petal length', y: 'petal width', color: 'Cluster' } },
      { id: 'pca', type: 'unsupervised.pca', title: 'PCA', x: 340, y: 250, settings: {} },
      { id: 'sc2', type: 'visualize.scatter', title: 'Scatter Plot (PCA)', x: 560, y: 250, settings: { x: 'PC1', y: 'PC2' } },
      { id: 'dist', type: 'unsupervised.distances', title: 'Distances', x: 340, y: 390, settings: {} },
      { id: 'hc', type: 'unsupervised.hierarchical', title: 'Hierarchical Clustering', x: 560, y: 390, settings: { selectionMethod: 'topn', topN: 3 } },
    ], [['file', 'data', 'km', 'data'], ['km', 'data', 'sc', 'data'], ['file', 'data', 'pca', 'data'], ['pca', 'transformed', 'sc2', 'data'], ['file', 'data', 'dist', 'data'], ['dist', 'distances', 'hc', 'distances']]),
  },

  // ------------------------------------------------------------ 수업 템플릿 (교과서 PDF 그대로)
  {
    id: 'lesson-linreg', title: '[수업] 선형회귀 — 전복 순살 무게', description: 'Datasets(Abalone) → Select Columns(target: Shucked weight) → Data Sampler 70% → Linear Regression → Predictions',
    project: P('선형회귀로 예측 모델 만들기', [
      { id: 'ds', type: 'data.datasets', title: 'Datasets', x: 100, y: 200, settings: { dataset: 'abalone' } },
      { id: 'dt', type: 'data.table', title: 'Data Table', x: 300, y: 90, settings: {} },
      { id: 'sc', type: 'visualize.scatter', title: 'Scatter Plot', x: 500, y: 90, settings: { x: 'Diameter', y: 'Shucked weight', color: 'Shucked weight' } },
      { id: 'sel', type: 'transform.selectcolumns', title: 'Select Columns', x: 300, y: 330, settings: { roles: { Rings: 'attribute', 'Shucked weight': 'class' } } },
      { id: 'dt1', type: 'data.table', title: 'Data Table (1)', x: 500, y: 230, settings: {} },
      { id: 'samp', type: 'transform.sampler', title: 'Data Sampler', x: 500, y: 390, settings: { samplingType: 'proportion', proportion: 70 } },
      { id: 'lin', type: 'model.linreg', title: 'Linear Regression', x: 700, y: 520, settings: {} },
      { id: 'pred', type: 'evaluate.predictions', title: 'Predictions', x: 880, y: 390, settings: {} },
    ], [
      ['ds', 'data', 'dt', 'data'], ['dt', 'data', 'sc', 'data'], ['ds', 'data', 'sel', 'data'], ['sel', 'data', 'dt1', 'data'],
      ['sel', 'data', 'samp', 'data'], ['samp', 'sample', 'lin', 'data'], ['lin', 'model', 'pred', 'predictors'], ['samp', 'remaining', 'pred', 'data'],
    ]),
  },
  {
    id: 'lesson-logreg', title: '[수업] 로지스틱 회귀 — 감귤 평점', description: 'File(감귤 훈련, 모두 categorical, target: toevaluation) → Logistic Regression → Predictions ← test data → Confusion Matrix',
    project: P('로지스틱 회귀로 분류 모델 만들기', [
      { id: 'file', type: 'data.file', title: 'File', x: 100, y: 200, settings: lesson('citrus_train', citrusOverrides) },
      { id: 'dt', type: 'data.table', title: 'Data Table', x: 320, y: 80, settings: {} },
      { id: 'lr', type: 'model.logreg', title: 'Logistic Regression', x: 320, y: 300, settings: {} },
      { id: 'predTrain', type: 'evaluate.predictions', title: 'Predictions (훈련 데이터)', x: 560, y: 160, settings: { target: 0 } },
      { id: 'test', type: 'data.file', title: 'test data', x: 100, y: 470, settings: lesson('citrus_test', citrusOverrides) },
      { id: 'pred', type: 'evaluate.predictions', title: 'Predictions', x: 560, y: 470, settings: {} },
      { id: 'cm', type: 'evaluate.confusionmatrix', title: 'Confusion Matrix', x: 780, y: 470, settings: {} },
    ], [
      ['file', 'data', 'dt', 'data'], ['file', 'data', 'lr', 'data'], ['file', 'data', 'predTrain', 'data'], ['lr', 'model', 'predTrain', 'predictors'],
      ['lr', 'model', 'pred', 'predictors'], ['test', 'data', 'pred', 'data'], ['pred', 'results', 'cm', 'results'],
    ]),
  },
  {
    id: 'lesson-missing', title: '[수업] 결측치 확인 및 처리 — 제주 성산 날씨', description: 'File(강수량·기온·일조일사) → Feature Statistics, 강수량 → Impute(강수량 Fixed value 0) → Feature Statistics',
    project: P('결측치 확인 및 처리', [
      { id: 'rain', type: 'data.file', title: '제주_성산_강수량', x: 100, y: 160, settings: lesson('jeju_seongsan_rain') },
      { id: 'fs', type: 'data.featurestats', title: 'Feature Statistics', x: 330, y: 70, settings: {} },
      { id: 'imp', type: 'transform.impute', title: 'Impute', x: 330, y: 230, settings: { method: 'leave', value: 0, perAttr: { '강수량(mm)': { method: 'value', value: 0 } }, selectedVar: '강수량(mm)' } },
      { id: 'fs3', type: 'data.featurestats', title: 'Feature Statistics (3)', x: 560, y: 230, settings: {} },
      { id: 'pp', type: 'transform.preprocess', title: 'Preprocess', x: 330, y: 360, settings: { steps: [{ kind: 'impute', method: 'average', value: 0 }] } },
      { id: 'temp', type: 'data.file', title: '제주_성산_기온', x: 100, y: 470, settings: lesson('jeju_seongsan_temp') },
      { id: 'fs1', type: 'data.featurestats', title: 'Feature Statistics (1)', x: 330, y: 470, settings: {} },
      { id: 'sun', type: 'data.file', title: '제주_성산_일조일사', x: 100, y: 590, settings: lesson('jeju_seongsan_sun') },
      { id: 'fs2', type: 'data.featurestats', title: 'Feature Statistics (2)', x: 330, y: 590, settings: {} },
    ], [
      ['rain', 'data', 'fs', 'data'], ['rain', 'data', 'imp', 'data'], ['imp', 'data', 'fs3', 'data'], ['rain', 'data', 'pp', 'data'],
      ['temp', 'data', 'fs1', 'data'], ['sun', 'data', 'fs2', 'data'],
    ]),
  },
  {
    id: 'lesson-outliers', title: '[수업] 이상치 확인 및 처리 — 제주 성산 날씨', description: '강수량 → Impute → Outliers(Local Outlier Factor 10%), 기온·일조일사 → Outliers → Scatter Plot',
    project: P('이상치 확인 및 처리', [
      { id: 'rain', type: 'data.file', title: '제주_성산_강수량', x: 100, y: 160, settings: lesson('jeju_seongsan_rain') },
      { id: 'fs', type: 'data.featurestats', title: 'Feature Statistics', x: 330, y: 60, settings: {} },
      { id: 'imp', type: 'transform.impute', title: 'Impute', x: 330, y: 220, settings: { method: 'leave', value: 0, perAttr: { '강수량(mm)': { method: 'value', value: 0 } }, selectedVar: '강수량(mm)' } },
      { id: 'fs3', type: 'data.featurestats', title: 'Feature Statistics (3)', x: 560, y: 140, settings: {} },
      { id: 'out', type: 'unsupervised.outliers', title: 'Outliers', x: 560, y: 280, settings: { method: 'lof', lofCont: 10, nNeighbors: 20, metric: 'euclidean' } },
      { id: 'sc', type: 'visualize.scatter', title: 'Scatter Plot', x: 780, y: 280, settings: { x: '일시', y: '강수량(mm)', color: 'Outlier' } },
      { id: 'temp', type: 'data.file', title: '제주_성산_기온', x: 100, y: 430, settings: lesson('jeju_seongsan_temp') },
      { id: 'out1', type: 'unsupervised.outliers', title: 'Outliers (1)', x: 560, y: 430, settings: {} },
      { id: 'sun', type: 'data.file', title: '제주_성산_일조일사', x: 100, y: 570, settings: lesson('jeju_seongsan_sun') },
      { id: 'out2', type: 'unsupervised.outliers', title: 'Outliers (2)', x: 560, y: 570, settings: {} },
    ], [
      ['rain', 'data', 'fs', 'data'], ['rain', 'data', 'imp', 'data'], ['imp', 'data', 'fs3', 'data'], ['imp', 'data', 'out', 'data'],
      ['out', 'data', 'sc', 'data'], ['temp', 'data', 'out1', 'data'], ['sun', 'data', 'out2', 'data'],
    ]),
  },
  {
    id: 'lesson-kmeans', title: '[수업] k-Means 군집화 — 인천 연안 택배 위치', description: 'File(Num: meta) → k-Means(From 2 to 8, 실루엣) → Scatter Plot, Geo Map(Geo 애드온)',
    project: P('k-means 알고리즘으로 군집화 모델 만들기', [
      { id: 'file', type: 'data.file', title: 'File', x: 100, y: 220, settings: lesson('parcel_westcoast', { Num: { kind: 'continuous', role: 'meta' } }) },
      { id: 'dt', type: 'data.table', title: 'Data Table', x: 320, y: 90, settings: {} },
      { id: 'km', type: 'unsupervised.kmeans', title: 'k-Means', x: 320, y: 300, settings: { optimizeK: true, kFrom: 2, kTo: 8, k: 4 } },
      { id: 'sc', type: 'visualize.scatter', title: 'Scatter Plot', x: 560, y: 200, settings: { x: 'Longitude', y: 'Latitude', color: 'Cluster' } },
      { id: 'map', type: 'geo.map', title: 'Geo Map', x: 560, y: 380, settings: { lat: 'Latitude', lon: 'Longitude', color: 'Cluster' } },
    ], [['file', 'data', 'dt', 'data'], ['file', 'data', 'km', 'data'], ['km', 'data', 'sc', 'data'], ['km', 'data', 'map', 'data']]),
  },
  {
    id: 'lesson-naivebayes', title: '[수업] 나이브 베이즈 — 심장 마비 예측', description: 'Train Data → Box Plot(이상치 확인) · Logistic Regression · Naive Bayes · Neural Network → Test and Score(교차검증 5) → Confusion Matrix, Test Data → Predictions',
    project: P('데이터 전처리하기 - 이상치 처리', [
      { id: 'train', type: 'data.file', title: 'Train Data', x: 90, y: 280, settings: lesson('heart_train', heartOverrides) },
      { id: 'dt', type: 'data.table', title: 'Data Table', x: 320, y: 60, settings: {} },
      { id: 'bp', type: 'visualize.boxplot', title: 'Box Plot', x: 320, y: 180, settings: { variable: 'chol', group: 'output' } },
      { id: 'dt1', type: 'data.table', title: 'Data Table (1)', x: 520, y: 180, settings: {} },
      { id: 'lr', type: 'model.logreg', title: 'Logistic Regression', x: 320, y: 330, settings: {} },
      { id: 'nb', type: 'model.naivebayes', title: 'Naive Bayes', x: 320, y: 450, settings: {} },
      { id: 'nn', type: 'model.neuralnetwork', title: 'Neural Network', x: 320, y: 570, settings: {} },
      { id: 'ts', type: 'evaluate.testandscore', title: 'Test and Score', x: 560, y: 320, settings: { resampling: 'cv', nFolds: 5, cvStratified: true, target: 1 } },
      { id: 'cm', type: 'evaluate.confusionmatrix', title: 'Confusion Matrix', x: 760, y: 320, settings: {} },
      { id: 'test', type: 'data.file', title: 'Test Data', x: 90, y: 680, settings: lesson('heart_test', heartOverrides) },
      { id: 'pred', type: 'evaluate.predictions', title: 'Predictions', x: 640, y: 680, settings: {} },
    ], [
      ['train', 'data', 'dt', 'data'], ['train', 'data', 'bp', 'data'], ['bp', 'selected', 'dt1', 'data'], ['train', 'data', 'ts', 'data'],
      ['train', 'data', 'lr', 'data'], ['train', 'data', 'nb', 'data'], ['train', 'data', 'nn', 'data'],
      ['lr', 'learner', 'ts', 'learners'], ['nb', 'learner', 'ts', 'learners'], ['nn', 'learner', 'ts', 'learners'], ['ts', 'results', 'cm', 'results'],
      ['lr', 'model', 'pred', 'predictors'], ['nb', 'model', 'pred', 'predictors'], ['test', 'data', 'pred', 'data'],
    ]),
  },
  {
    id: 'image', title: '[수업] 이미지 분류 (Image Analytics 애드온)', description: 'Import Images → Image Embedding → Neural Network → Test and Score · Confusion Matrix · Predictions → Image Viewer',
    project: P('이미지 분류 모델', [
      { id: 'imp', type: 'image.import', title: 'Import Images_train', x: 80, y: 190, settings: { builtin: 'heritage_train' } },
      { id: 'iv', type: 'image.viewer', title: 'Image Viewer', x: 280, y: 110, settings: {} },
      { id: 'dt1', type: 'data.table', title: 'Data Table (1)', x: 440, y: 70, settings: {} },
      { id: 'emb', type: 'image.embedding', title: 'Image Embedding_train', x: 280, y: 260, settings: {} },
      { id: 'dt', type: 'data.table', title: 'Data Table', x: 460, y: 190, settings: {} },
      { id: 'nn', type: 'model.neuralnetwork', title: 'Neural Network', x: 460, y: 370, settings: {} },
      { id: 'ts', type: 'evaluate.testandscore', title: 'Test and Score', x: 650, y: 300, settings: {} },
      { id: 'cm', type: 'evaluate.confusionmatrix', title: 'Confusion Matrix', x: 810, y: 210, settings: {} },
      { id: 'iv1', type: 'image.viewer', title: 'Image Viewer (1)', x: 980, y: 180, settings: {} },
      { id: 'imp2', type: 'image.import', title: 'Import Images_test', x: 80, y: 520, settings: { builtin: 'heritage_test' } },
      { id: 'emb2', type: 'image.embedding', title: 'Image Embedding_test', x: 280, y: 520, settings: {} },
      { id: 'pred', type: 'evaluate.predictions', title: 'Predictions', x: 680, y: 520, settings: {} },
      { id: 'iv2', type: 'image.viewer', title: 'Image Viewer (2)', x: 860, y: 520, settings: {} },
    ], [
      ['imp', 'data', 'iv', 'data'], ['iv', 'data', 'dt1', 'data'], ['imp', 'data', 'emb', 'images'],
      ['emb', 'embeddings', 'dt', 'data'], ['emb', 'embeddings', 'ts', 'data'], ['emb', 'embeddings', 'nn', 'data'],
      ['nn', 'learner', 'ts', 'learners'], ['ts', 'results', 'cm', 'results'], ['cm', 'selected', 'iv1', 'data'],
      ['nn', 'model', 'pred', 'predictors'], ['imp2', 'data', 'emb2', 'images'], ['emb2', 'embeddings', 'pred', 'data'],
      ['pred', 'selected', 'iv2', 'data'],
    ]),
  },
];
