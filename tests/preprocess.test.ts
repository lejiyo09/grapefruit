import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseTable } from '../src/core/io';
import { fitPipeline, applyPipeline, PP_DEFAULTS, type PPStep } from '../src/ml/preprocess';
import { crossValidate, scoreResults } from '../src/ml/evaluate';
import { fit, predict } from '../src/ml/models';
import { takeRows } from '../src/core/table';
import { mean, std } from '../src/core/stats';

const load = (n: string) => parseTable(readFileSync(`static/datasets/${n}.tab`, 'utf8'), n).table;
const D = <K extends PPStep['kind']>(k: K, extra: Partial<Extract<PPStep, { kind: K }>> = {}) => ({ ...PP_DEFAULTS[k], ...extra }) as PPStep;

describe('Preprocess pipeline', () => {
  const heart = load('heart_disease');
  it('continuize + impute + normalize gives numeric standardized features', () => {
    const { data } = fitPipeline([D('continuize'), D('impute'), D('normalize')], heart);
    expect(data.attributes.every((c) => c.variable.kind === 'continuous')).toBe(true);
    for (const c of data.attributes) {
      const d = c.data as Float64Array;
      expect(d.some((v) => Number.isNaN(v))).toBe(false);
      expect(Math.abs(mean(d))).toBeLessThan(1e-9);
      expect(std(d)).toBeCloseTo(1, 6);
    }
  });
  it('discretize (equal frequency 5) and Entropy-MDL', () => {
    const iris = load('iris');
    const eq = fitPipeline([D('discretize')], iris).data;
    expect(eq.attributes.every((c) => c.variable.kind === 'discrete')).toBe(true);
    expect(eq.attributes[0].variable.values!.length).toBeLessThanOrEqual(5);
    const mdl = fitPipeline([D('discretize', { method: 'mdl' })], iris).data;
    expect(mdl.attributes.find((c) => c.variable.name === 'petal length')!.variable.values!.length).toBeGreaterThanOrEqual(2);
  });
  it('feature selection keeps the k best (iris: petal features)', () => {
    const iris = load('iris');
    const { data } = fitPipeline([D('fss', { k: 2 })], iris);
    expect(data.attributes.map((c) => c.variable.name).sort()).toEqual(['petal length', 'petal width']);
    const anova = fitPipeline([D('fss', { k: 2, score: 'anova' })], iris).data;
    expect(anova.attributes.map((c) => c.variable.name).sort()).toEqual(['petal length', 'petal width']);
  });
  it('random fss, remove sparse, PCA, randomize, drop rows', () => {
    const housing = load('housing');
    expect(fitPipeline([D('randomfss', { k: 5 })], housing).data.attributes.length).toBe(5);
    const sparse = fitPipeline([D('removesparse')], housing).data.attributes.map((c) => c.variable.name);
    expect(sparse).not.toContain('ZN'); expect(sparse).not.toContain('CHAS');
    const pca = fitPipeline([D('normalize'), D('pca', { n: 3 })], housing).data;
    expect(pca.attributes.map((c) => c.variable.name)).toEqual(['PC1', 'PC2', 'PC3']);
    const r = fitPipeline([D('randomize')], housing);
    expect(Array.from(r.data.classVar!.data as Float64Array)).not.toEqual(Array.from(housing.classVar!.data as Float64Array));
    expect(applyPipeline(r.fitted, housing).classVar!.data).toBe(housing.classVar!.data); // 예측 데이터는 섞지 않음
    expect(fitPipeline([D('impute', { method: 'drop' })], heart).data.nRows).toBeLessThan(heart.nRows);
  });
  it('fitted transform is reused on new data (train statistics)', () => {
    const train = takeRows(heart, Array.from({ length: 200 }, (_, i) => i));
    const test = takeRows(heart, Array.from({ length: 103 }, (_, i) => 200 + i));
    const { fitted } = fitPipeline([D('continuize'), D('impute'), D('normalize')], train);
    const t2 = applyPipeline(fitted, test);
    const age = t2.attributes.find((c) => c.variable.name === 'age')!.data as Float64Array;
    expect(Math.abs(mean(age))).toBeGreaterThan(1e-6); // 테스트 데이터는 학습 데이터 기준으로 표준화
  });
  it('learners use preprocessors inside cross-validation and prediction', () => {
    const pp: PPStep[] = [D('continuize'), D('impute'), D('normalize')];
    const r = crossValidate(heart, [{ type: 'knn', name: 'kNN', params: { nNeighbors: 5 } }, { type: 'knn', name: 'kNN+pp', params: { nNeighbors: 5 }, preprocessors: pp }], { method: 'cv', folds: 5, stratified: true });
    expect(r.errors).toEqual([null, null]);
    // 표준화하면 거리 기반 kNN이 좋아진다
    expect(scoreResults(r, 1).CA).toBeGreaterThan(scoreResults(r, 0).CA);
    const m = fit({ type: 'logreg', name: 'LR', params: { C: 1, penalty: 'l2' }, preprocessors: [D('fss', { k: 5 })] }, heart);
    expect(m.pp).toBeDefined();
    expect(predict(m, heart).values.length).toBe(heart.nRows);
  });
});
