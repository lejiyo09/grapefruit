/** 이상치 탐지: scikit-learn 1.9.1 결과(심장 마비 수업 데이터, 수치형 5개 열)와 비교 */
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { detectOutliers, chi2isf, percentile } from '../src/ml/outliers';
import { parseIsoTime, parseTable } from '../src/core/io';
import { formatValue } from '../src/core/table';

const text = readFileSync(new URL('../static/datasets/heart_train.csv', import.meta.url), 'utf8');
const lines = text.trim().split('\n').map((l) => l.split(','));
const cols = ['age', 'trtbps', 'chol', 'thalachh', 'oldpeak'].map((c) => lines[0].indexOf(c));
const rows = lines.slice(1);
const n = rows.length, p = cols.length;
const X = Float64Array.from(rows.flatMap((r) => cols.map((j) => Number(r[j]))));
const P = { contamination: 0.1, nu: 0.5, gamma: 0.01, nNeighbors: 20, metric: 'euclidean' as const, supportFraction: null, replicable: true };
const idx = (o: Uint8Array) => Array.from(o.keys()).filter((i) => o[i]);

describe('outliers (sklearn 기준값)', () => {
  test('LOF euclidean / manhattan', () => {
    expect(idx(detectOutliers('lof', { X, n, p }, P).outlier)).toEqual([4, 8, 9, 28, 39, 53, 72, 85, 96, 110, 111, 124, 136, 151, 191, 192, 208, 211, 234, 236, 248, 254, 260, 285, 289]);
    expect(idx(detectOutliers('lof', { X, n, p }, { ...P, metric: 'manhattan' }).outlier)).toEqual([8, 9, 28, 39, 53, 72, 84, 85, 96, 110, 111, 124, 151, 192, 208, 211, 234, 236, 248, 254, 255, 260, 285, 289]);
  });
  test('Covariance Estimator (EllipticEnvelope)', () => {
    const r = detectOutliers('covariance', { X, n, p }, P);
    expect(idx(r.outlier)).toEqual([1, 28, 85, 96, 101, 110, 136, 151, 161, 183, 184, 192, 203, 208, 209, 211, 226, 231, 234, 236, 238, 247, 254, 260, 268, 276, 279, 283, 285]);
    expect(r.mahalanobis![0]).toBeCloseTo(3.8589, 3);
  });
  test('One class SVM (표준화 후, 경계 1개 이내)', () => {
    const Xs = new Float64Array(n * p);
    for (let k = 0; k < p; k++) {
      let mu = 0; for (let i = 0; i < n; i++) mu += X[i * p + k] / n;
      let v = 0; for (let i = 0; i < n; i++) v += (X[i * p + k] - mu) ** 2 / n;
      for (let i = 0; i < n; i++) Xs[i * p + k] = (X[i * p + k] - mu) / Math.sqrt(v);
    }
    const c = idx(detectOutliers('svm', { X: Xs, n, p }, P).outlier).length;
    expect(Math.abs(c - 145)).toBeLessThanOrEqual(1);
  });
  test('Isolation Forest는 오염 비율만큼 표시', () => {
    expect(idx(detectOutliers('isolation', { X, n, p }, P).outlier).length).toBe(29); // 약 10%(numpy percentile 기준 미만)
  });
  test('chi2.isf / percentile', () => {
    expect(chi2isf(0.5, 1)).toBeCloseTo(0.45494, 4);
    expect(chi2isf(0.025, 5)).toBeCloseTo(12.8325, 3);
    expect(percentile([1, 2, 3, 4], 10)).toBeCloseTo(1.3, 10);
  });
});

describe('날짜/시간 변수 (Orange TimeVariable)', () => {
  test('ISO 해석', () => {
    expect(parseIsoTime('2018-07-01')).toEqual([Date.UTC(2018, 6, 1) / 1000, 'date']);
    expect(parseIsoTime('2018-02-30')).toBeNull();
    expect(parseIsoTime('12:30')?.[1]).toBe('time');
  });
  test('CSV의 일시 열은 날짜형 특징이 된다', () => {
    const { table, specs } = parseTable('일시,강수량(mm)\n2018-07-01,0.6\n2018-07-02,\n2018-07-03,17.7\n', 'rain');
    expect(specs.map((s) => s.kind)).toEqual(['time', 'continuous']);
    const c = table.attributes[0];
    expect(c.variable.time).toBe('date');
    expect(formatValue(c.variable, (c.data as Float64Array)[2])).toBe('2018-07-03');
    expect(Number.isNaN((table.attributes[1].data as Float64Array)[1])).toBe(true);
  });
});
