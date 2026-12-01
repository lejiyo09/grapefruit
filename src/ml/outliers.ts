/**
 * 이상치 탐지(Orange Outliers 위젯: Orange.classification.outlier_detection → scikit-learn).
 *
 *  - Local Outlier Factor: sklearn LocalOutlierFactor(novelty=True, algorithm='brute')
 *  - Isolation Forest: sklearn IsolationForest(n_estimators=100, max_samples='auto')
 *  - Covariance Estimator: sklearn EllipticEnvelope(MinCovDet, FastMCD)
 *  - One class SVM: sklearn OneClassSVM(kernel='rbf') + AdaptiveNormalize(표준화)
 *
 * 입력 행렬은 Orange SklLearner 기본 전처리(Continuize → RemoveNaNColumns → SklImpute)를 거친다(encode.ts).
 * 결과는 행마다 이상치 여부(true = 이상치)와, 공분산 추정기의 경우 마하라노비스 거리 제곱이다.
 */
import type { Matrix } from './encode';
import { Rng } from './random';

export type OutlierMethod = 'svm' | 'covariance' | 'lof' | 'isolation';
export type LofMetric = 'euclidean' | 'manhattan' | 'cosine' | 'jaccard' | 'hamming' | 'minkowski';

export interface OutlierParams {
  /** 오염 비율(0~1) — Covariance, LOF, Isolation Forest */
  contamination: number;
  /** One class SVM */
  nu: number;
  gamma: number;
  /** LOF */
  nNeighbors: number;
  metric: LofMetric;
  /** Covariance: support fraction(null이면 sklearn 기본값 (n+p+1)/2) */
  supportFraction: number | null;
  /** Isolation Forest: 재현 가능(random_state=42) */
  replicable: boolean;
}

export interface OutlierResult { outlier: Uint8Array; mahalanobis?: Float64Array }

/** numpy.percentile(기본 linear 보간) */
export function percentile(values: ArrayLike<number>, q: number): number {
  const a = Float64Array.from(values).sort();
  if (!a.length) return NaN;
  const pos = (q / 100) * (a.length - 1);
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

// ------------------------------------------------------------------ 거리
function distFn(metric: LofMetric, p: number): (X: Float64Array, i: number, Y: Float64Array, j: number) => number {
  switch (metric) {
    case 'manhattan':
      return (X, i, Y, j) => { let s = 0; for (let k = 0; k < p; k++) s += Math.abs(X[i * p + k] - Y[j * p + k]); return s; };
    case 'cosine':
      return (X, i, Y, j) => {
        let xy = 0, xx = 0, yy = 0;
        for (let k = 0; k < p; k++) { const a = X[i * p + k], b = Y[j * p + k]; xy += a * b; xx += a * a; yy += b * b; }
        return xx && yy ? 1 - xy / Math.sqrt(xx * yy) : 1;
      };
    case 'jaccard': // scipy: 0이 아닌 값을 참으로 본다
      return (X, i, Y, j) => {
        let nz = 0, diff = 0;
        for (let k = 0; k < p; k++) { const a = X[i * p + k] !== 0, b = Y[j * p + k] !== 0; if (a || b) { nz++; if (a !== b) diff++; } }
        return nz ? diff / nz : 0;
      };
    case 'hamming':
      return (X, i, Y, j) => { let d = 0; for (let k = 0; k < p; k++) if (X[i * p + k] !== Y[j * p + k]) d++; return p ? d / p : 0; };
    default: // euclidean, minkowski(p=2)
      return (X, i, Y, j) => { let s = 0; for (let k = 0; k < p; k++) { const d = X[i * p + k] - Y[j * p + k]; s += d * d; } return Math.sqrt(s); };
  }
}

/**
 * 각 행의 가까운 이웃(거리 오름차순)을 한 번에 구한다.
 *  fit: 자기 자신을 뺀 k개(sklearn kneighbors(X=None))
 *  query: 자기 자신을 포함한 k개(같은 데이터로 predict할 때, sklearn kneighbors(X))
 */
function kNeighbors(m: Matrix, k: number, dist: ReturnType<typeof distFn>) {
  const { X, n } = m;
  const fit = { idx: new Int32Array(n * k), d: new Float64Array(n * k) };
  const query = { idx: new Int32Array(n * k), d: new Float64Array(n * k) };
  const dd = new Float64Array(n);
  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) { dd[j] = dist(X, i, X, j); order[j] = j; }
    dd[i] = -1; // 자기 자신은 거리 0이지만 항상 맨 앞에 오게 한다
    const top = Array.from(order).sort((a, b) => dd[a] - dd[b] || a - b).slice(0, k + 1);
    dd[i] = 0;
    for (let t = 0; t < k; t++) {
      query.idx[i * k + t] = top[t]; query.d[i * k + t] = dd[top[t]];
      fit.idx[i * k + t] = top[t + 1]; fit.d[i * k + t] = dd[top[t + 1]];
    }
  }
  return { fit, query };
}

// ------------------------------------------------------------------ Local Outlier Factor
function lof(m: Matrix, P: OutlierParams): OutlierResult {
  const n = m.n;
  const k = Math.max(1, Math.min(P.nNeighbors, n - 1));
  const dist = distFn(P.metric, m.p);
  // fit: 학습 데이터에서는 자기 자신을 이웃에서 뺀다
  const { fit: fitN, query: prN } = kNeighbors(m, k, dist);
  const kdist = new Float64Array(n);
  for (let i = 0; i < n; i++) kdist[i] = fitN.d[i * k + k - 1];
  const lrdOf = (nb: { idx: Int32Array; d: Float64Array }, i: number) => {
    let s = 0;
    for (let t = 0; t < k; t++) s += Math.max(nb.d[i * k + t], kdist[nb.idx[i * k + t]]);
    return 1 / (s / k + 1e-10);
  };
  const lrd = Float64Array.from({ length: n }, (_, i) => lrdOf(fitN, i));
  const nof = Float64Array.from({ length: n }, (_, i) => {
    let s = 0;
    for (let t = 0; t < k; t++) s += lrd[fitN.idx[i * k + t]] / lrd[i];
    return -s / k;
  });
  const offset = percentile(nof, 100 * P.contamination);
  // predict(X)(novelty=True): 같은 데이터를 새 데이터처럼 다시 점수화한다 → 자기 자신이 첫 이웃(거리 0)이 된다
  const outlier = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const lrdX = lrdOf(prN, i);
    let s = 0;
    for (let t = 0; t < k; t++) s += lrd[prN.idx[i * k + t]] / lrdX;
    outlier[i] = -s / k - offset < 0 ? 1 : 0;
  }
  return { outlier };
}

// ------------------------------------------------------------------ Isolation Forest
const EULER = 0.5772156649;
function avgPathLength(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + EULER) - (2 * (n - 1)) / n;
}

interface ITree { feat: Int32Array; thr: Float64Array; left: Int32Array; right: Int32Array; size: Int32Array }

function isolation(m: Matrix, P: OutlierParams): OutlierResult {
  const { X, n, p } = m;
  const rng = new Rng(P.replicable ? 42 : (Math.random() * 2 ** 31) >>> 0);
  const nEst = 100;
  const maxSamples = Math.min(256, n);
  const maxDepth = Math.ceil(Math.log2(Math.max(maxSamples, 2)));
  const trees: ITree[] = [];
  for (let e = 0; e < nEst; e++) {
    // 비복원 표본 추출
    const all = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < maxSamples; i++) { const j = i + rng.int(n - i); [all[i], all[j]] = [all[j], all[i]]; }
    const feat: number[] = [], thr: number[] = [], left: number[] = [], right: number[] = [], size: number[] = [];
    const build = (rows: number[], depth: number): number => {
      const id = feat.length;
      feat.push(-1); thr.push(0); left.push(-1); right.push(-1); size.push(rows.length);
      if (depth >= maxDepth || rows.length <= 1) return id;
      // 값이 서로 다른 특징 중에서 무작위로 고른다(sklearn ExtraTree splitter="random")
      const cand: number[] = [];
      for (let f = 0; f < p; f++) {
        let lo = Infinity, hi = -Infinity;
        for (const r of rows) { const v = X[r * p + f]; if (v < lo) lo = v; if (v > hi) hi = v; }
        if (hi > lo) cand.push(f);
      }
      if (!cand.length) return id;
      const f = cand[rng.int(cand.length)];
      let lo = Infinity, hi = -Infinity;
      for (const r of rows) { const v = X[r * p + f]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const t = lo + rng.next() * (hi - lo);
      const L = rows.filter((r) => X[r * p + f] <= t), R = rows.filter((r) => X[r * p + f] > t);
      if (!L.length || !R.length) return id;
      feat[id] = f; thr[id] = t;
      left[id] = build(L, depth + 1);
      right[id] = build(R, depth + 1);
      return id;
    };
    build(all.slice(0, maxSamples), 0);
    trees.push({ feat: Int32Array.from(feat), thr: Float64Array.from(thr), left: Int32Array.from(left), right: Int32Array.from(right), size: Int32Array.from(size) });
  }
  const cn = avgPathLength(maxSamples);
  const scores = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let depthSum = 0;
    for (const tr of trees) {
      let node = 0, d = 0;
      while (tr.feat[node] >= 0) { node = X[i * p + tr.feat[node]] <= tr.thr[node] ? tr.left[node] : tr.right[node]; d++; }
      depthSum += d + avgPathLength(tr.size[node]);
    }
    scores[i] = -Math.pow(2, -(depthSum / trees.length) / cn); // sklearn score_samples
  }
  const offset = percentile(scores, 100 * P.contamination);
  return { outlier: Uint8Array.from(scores, (s) => (s < offset ? 1 : 0)) };
}

// ------------------------------------------------------------------ Covariance Estimator (MinCovDet)
/** 대칭 양의 정부호 행렬의 촐레스키 분해. 실패하면 null */
function cholesky(A: Float64Array, p: number): Float64Array | null {
  const L = new Float64Array(p * p);
  for (let i = 0; i < p; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i * p + j];
      for (let k = 0; k < j; k++) s -= L[i * p + k] * L[j * p + k];
      if (i === j) { if (s <= 1e-300) return null; L[i * p + i] = Math.sqrt(s); } else L[i * p + j] = s / L[j * p + j];
    }
  }
  return L;
}

function meanCov(X: Float64Array, p: number, rows: ArrayLike<number>): { mu: Float64Array; cov: Float64Array } {
  const mu = new Float64Array(p), cov = new Float64Array(p * p);
  const h = rows.length;
  for (let t = 0; t < h; t++) for (let k = 0; k < p; k++) mu[k] += X[rows[t] * p + k] / h;
  for (let t = 0; t < h; t++) {
    const r = rows[t];
    for (let a = 0; a < p; a++) { const da = X[r * p + a] - mu[a]; for (let b = 0; b <= a; b++) cov[a * p + b] += (da * (X[r * p + b] - mu[b])) / h; }
  }
  for (let a = 0; a < p; a++) for (let b = 0; b < a; b++) cov[b * p + a] = cov[a * p + b];
  return { mu, cov };
}

/** 마하라노비스 거리 제곱. 공분산이 특이행렬이면 null */
function mahalanobis(X: Float64Array, n: number, p: number, mu: Float64Array, cov: Float64Array): { d: Float64Array; logdet: number } | null {
  const L = cholesky(cov, p);
  if (!L) return null;
  let logdet = 0;
  for (let i = 0; i < p; i++) logdet += 2 * Math.log(L[i * p + i]);
  const d = new Float64Array(n), z = new Float64Array(p);
  for (let r = 0; r < n; r++) {
    for (let i = 0; i < p; i++) {
      let s = X[r * p + i] - mu[i];
      for (let k = 0; k < i; k++) s -= L[i * p + k] * z[k];
      z[i] = s / L[i * p + i];
    }
    let s = 0;
    for (let i = 0; i < p; i++) s += z[i] * z[i];
    d[r] = s;
  }
  return { d, logdet };
}

function smallestIdx(d: Float64Array, h: number): Int32Array {
  return Int32Array.from(Array.from(d, (v, i) => [v, i] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, h).map((x) => x[1]));
}

/** 정규화 하부 감마함수 P(a, x) */
function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  const lgamma = (z: number): number => {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = z; const tmp = z + 5.5 - (z + 0.5) * Math.log(z + 5.5);
    let ser = 1.000000000190015;
    for (const cj of c) ser += cj / ++y;
    return -tmp + Math.log((2.5066282746310005 * ser) / z);
  };
  if (x < a + 1) {
    let sum = 1 / a, del = sum, ap = a;
    for (let i = 0; i < 500; i++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-14) break; }
    return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, hh = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a); b += 2;
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d; const del = d * c; hh *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * hh;
}

/** 카이제곱 분포 상위 q 분위수(scipy chi2.isf) */
export function chi2isf(q: number, df: number): number {
  let lo = 0, hi = Math.max(10, df * 10);
  while (1 - gammaP(df / 2, hi / 2) > q) hi *= 2;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (1 - gammaP(df / 2, mid / 2) > q) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

function covariance(m: Matrix, P: OutlierParams): OutlierResult {
  const { X, n, p } = m;
  if (!p) throw new Error('수치형 특징이 없습니다.');
  const nSupport = P.supportFraction == null ? Math.ceil(0.5 * (n + p + 1)) : Math.min(n, Math.ceil(P.supportFraction * n));
  const h = Math.max(p + 1, Math.min(n, nSupport));
  const rng = new Rng(0); // sklearn random_state=None과 달리 결과가 매번 같도록 고정
  const cstep = (rows: Int32Array, steps: number) => {
    let cur = rows, best: { mu: Float64Array; cov: Float64Array; det: number; rows: Int32Array } | null = null;
    for (let s = 0; s < steps; s++) {
      const { mu, cov } = meanCov(X, p, cur);
      const md = mahalanobis(X, n, p, mu, cov);
      if (!md) return best ?? { mu, cov, det: -Infinity, rows: cur };
      if (best && md.logdet >= best.det - 1e-12) { best = best.det <= md.logdet ? best : { mu, cov, det: md.logdet, rows: cur }; break; }
      best = { mu, cov, det: md.logdet, rows: cur };
      cur = smallestIdx(md.d, h);
    }
    return best!;
  };
  // FastMCD(n이 작을 때의 절차): 무작위 p+1개 부분집합 30개 → C-step 2번 → 상위 10개를 수렴할 때까지
  const trials: ReturnType<typeof cstep>[] = [];
  for (let t = 0; t < 30; t++) {
    const all = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < h; i++) { const j = i + rng.int(n - i); [all[i], all[j]] = [all[j], all[i]]; }
    trials.push(cstep(Int32Array.from(all.slice(0, h)), 2));
  }
  trials.sort((a, b) => a.det - b.det);
  let best = trials.slice(0, 10).map((tr) => cstep(tr.rows, 30)).sort((a, b) => a.det - b.det)[0];
  if (!best || best.det === -Infinity) {
    const all = meanCov(X, p, Int32Array.from({ length: n }, (_, i) => i));
    best = { ...all, det: 0, rows: new Int32Array() };
  }
  // 일관성 보정(correct_covariance)과 재가중(reweight_covariance) — scikit-learn 1.9 방식(Pison 2002 계수).
  // Orange는 scikit-learn 1.7~1.9를 허용하며, 새로 설치하면 1.9가 들어간다.
  const consistency = (alpha: number) => alpha / gammaP((p + 2) / 2, chi2isf(1 - alpha, p) / 2);
  const md = mahalanobis(X, n, p, best.mu, best.cov);
  if (!md) throw new Error('공분산 행렬이 특이행렬입니다. 특징 수를 줄이거나 다른 방법을 선택하세요.');
  const nSup = best.rows.length || n;
  const c1 = nSup < n ? consistency(nSup / n) : 1;
  const cut = chi2isf(0.025, p);
  const keep = Int32Array.from(Array.from(md.d.keys()).filter((i) => md.d[i] / c1 < cut));
  const { mu, cov: cov0 } = meanCov(X, p, keep.length > p ? keep : Int32Array.from({ length: n }, (_, i) => i));
  const c2 = consistency(1 - 0.025);
  const fin = mahalanobis(X, n, p, mu, cov0.map((v) => v * c2));
  if (!fin) throw new Error('공분산 행렬이 특이행렬입니다. 특징 수를 줄이거나 다른 방법을 선택하세요.');
  const neg = fin.d.map((v) => -v);
  const offset = percentile(neg, 100 * P.contamination);
  return { outlier: Uint8Array.from(neg, (s) => (s < offset ? 1 : 0)), mahalanobis: fin.d };
}

// ------------------------------------------------------------------ One class SVM (libsvm SMO)
function oneClassSvm(m: Matrix, P: OutlierParams): OutlierResult {
  const { X, n, p } = m;
  const gamma = P.gamma, nu = P.nu;
  const kernel = (i: number, j: number) => {
    let s = 0;
    for (let k = 0; k < p; k++) { const d = X[i * p + k] - X[j * p + k]; s += d * d; }
    return Math.exp(-gamma * s);
  };
  // 커널 행 캐시(메모리 제한: 저사양 기기를 고려해 최대 약 64MB)
  const maxRows = Math.max(2, Math.floor((64 * 1024 * 1024) / 8 / Math.max(1, n)));
  const cache = new Map<number, Float64Array>();
  const row = (i: number): Float64Array => {
    let r = cache.get(i);
    if (r) { cache.delete(i); cache.set(i, r); return r; }
    r = new Float64Array(n);
    for (let j = 0; j < n; j++) r[j] = kernel(i, j);
    if (cache.size >= maxRows) cache.delete(cache.keys().next().value as number);
    cache.set(i, r);
    return r;
  };
  // libsvm solve_one_class: 0 ≤ α ≤ 1, Σα = νl
  const alpha = new Float64Array(n);
  const total = nu * n;
  const full = Math.floor(total);
  for (let i = 0; i < Math.min(full, n); i++) alpha[i] = 1;
  if (full < n) alpha[full] = total - full;
  const G = new Float64Array(n); // G = Qα (p 항 = 0)
  for (let i = 0; i < n; i++) if (alpha[i] > 0) { const Qi = row(i); for (let j = 0; j < n; j++) G[j] += alpha[i] * Qi[j]; }
  const eps = 1e-3, tau = 1e-12;
  const maxIter = Math.max(10_000_000, n > 2147483647 / 100 ? 2147483647 : 100 * n);
  for (let iter = 0; iter < maxIter; iter++) {
    // WSS 2(2차 정보) — 모든 y = +1
    let gmax = -Infinity, imax = -1;
    for (let t = 0; t < n; t++) if (alpha[t] < 1 && -G[t] >= gmax) { gmax = -G[t]; imax = t; }
    if (imax < 0) break;
    const Qi = row(imax);
    let gmax2 = -Infinity, jmin = -1, objMin = Infinity;
    for (let j = 0; j < n; j++) {
      if (alpha[j] > 0) {
        const gd = gmax + G[j];
        if (G[j] >= gmax2) gmax2 = G[j];
        if (gd > 0) {
          const a = Qi[imax] + 1 - 2 * Qi[j];
          const obj = -(gd * gd) / (a > 0 ? a : tau);
          if (obj <= objMin) { jmin = j; objMin = obj; }
        }
      }
    }
    if (gmax + gmax2 < eps || jmin < 0) break;
    const i = imax, j = jmin;
    const Qj = row(j);
    let quad = Qi[i] + Qj[j] - 2 * Qi[j];
    if (quad <= 0) quad = tau;
    const delta = (G[i] - G[j]) / quad; // y_i = y_j
    const oi = alpha[i], oj = alpha[j];
    const sum = oi + oj;
    let ai = oi - delta, aj = oj + delta;
    if (sum > 1) { if (ai > 1) { ai = 1; aj = sum - 1; } } else if (aj < 0) { aj = 0; ai = sum; }
    if (sum > 1) { if (aj > 1) { aj = 1; ai = sum - 1; } } else if (ai < 0) { ai = 0; aj = sum; }
    alpha[i] = ai; alpha[j] = aj;
    const di = ai - oi, dj = aj - oj;
    for (let t = 0; t < n; t++) G[t] += Qi[t] * di + Qj[t] * dj;
  }
  // rho 계산(libsvm calculate_rho)
  let ub = Infinity, lb = -Infinity, sumFree = 0, nFree = 0;
  for (let t = 0; t < n; t++) {
    const yG = G[t];
    if (alpha[t] >= 1) lb = Math.max(lb, yG);
    else if (alpha[t] <= 0) ub = Math.min(ub, yG);
    else { nFree++; sumFree += yG; }
  }
  const rho = nFree > 0 ? sumFree / nFree : (ub + lb) / 2;
  // 학습 데이터 결정값: Σα_j K(x_j, x_i) − ρ = G_i − ρ
  return { outlier: Uint8Array.from(G, (g) => (g - rho > 0 ? 0 : 1)) };
}

export function detectOutliers(method: OutlierMethod, m: Matrix, P: OutlierParams): OutlierResult {
  if (m.n < 2) return { outlier: new Uint8Array(m.n) };
  switch (method) {
    case 'lof': return lof(m, P);
    case 'isolation': return isolation(m, P);
    case 'covariance': return covariance(m, P);
    default: return oneClassSvm(m, P);
  }
}
