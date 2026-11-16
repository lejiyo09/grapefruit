/**
 * Preprocess 위젯의 전처리 파이프라인 (Orange.preprocess / OWPreprocess 를 따른다).
 * 단계 목록(PPStep[])은 직렬화 가능한 "설계도"이고, fitPipeline으로 학습 데이터에 맞춘 FittedStep[]을 만든 뒤
 * applyPipeline으로 다른 데이터(테스트·예측 데이터)에 같은 변환을 적용한다.
 * Orange처럼 무작위화와 결측 행 제거는 학습 데이터에만 적용하고, 예측할 때는 열 변환만 적용한다.
 */
import { type Table, type Column, findColumn, takeRows, valueCounts } from '../core/table';
import { mean, std, minMax } from '../core/stats';
import { splitEqFreq } from './models';
import { symmetricEigen } from './optimize';
import { Rng, range } from './random';

export type PPStep =
  | { kind: 'discretize'; method: 'eqfreq' | 'eqwidth' | 'drop' | 'mdl'; n: number }
  | { kind: 'continuize'; treatment: 'frequentAsBase' | 'indicators' | 'removeMultinomial' | 'remove' | 'asOrdinal' | 'asNormalizedOrdinal' }
  | { kind: 'impute'; method: 'average' | 'random' | 'drop' | 'constant'; value: number }
  | { kind: 'fss'; score: 'infogain' | 'gainratio' | 'gini' | 'anova' | 'chi2'; strategy: 'fixed' | 'percentile'; k: number; percentile: number }
  | { kind: 'randomfss'; strategy: 'fixed' | 'percentage'; k: number; percentage: number }
  | { kind: 'normalize'; method: 'standardize' | 'center' | 'scale' | 'span11' | 'span01' }
  | { kind: 'randomize'; target: 'classes' | 'features' | 'metas'; seed: boolean }
  | { kind: 'removesparse'; filter: 'zeros' | 'missing'; useFixed: boolean; fixed: number; percent: number }
  | { kind: 'pca'; n: number };

/** Orange OWPreprocess 각 편집기의 기본값 */
export const PP_DEFAULTS: Record<PPStep['kind'], PPStep> = {
  discretize: { kind: 'discretize', method: 'eqfreq', n: 5 },
  continuize: { kind: 'continuize', treatment: 'indicators' },
  impute: { kind: 'impute', method: 'average', value: 0 },
  fss: { kind: 'fss', score: 'infogain', strategy: 'fixed', k: 10, percentile: 75 },
  randomfss: { kind: 'randomfss', strategy: 'fixed', k: 10, percentage: 75 },
  normalize: { kind: 'normalize', method: 'standardize' },
  randomize: { kind: 'randomize', target: 'classes', seed: true },
  removesparse: { kind: 'removesparse', filter: 'zeros', useFixed: false, fixed: 50, percent: 5 },
  pca: { kind: 'pca', n: 10 },
};

export const PP_TITLES: Record<PPStep['kind'], string> = {
  discretize: 'Discretize Continuous Variables',
  continuize: 'Continuize Discrete Variables',
  impute: 'Impute Missing Values',
  fss: 'Select Relevant Features',
  randomfss: 'Select Random Features',
  normalize: 'Normalize Features',
  randomize: 'Randomize',
  removesparse: 'Remove Sparse Features',
  pca: 'Principal Component Analysis',
};

/** 학습 데이터에 맞춘 변환(직렬화 가능) */
export type FittedStep =
  | { kind: 'columns'; cols: ColumnRule[] } // 열 단위 변환(이산화·연속화·대치·정규화)
  | { kind: 'select'; names: string[] } // 특징 선택
  | { kind: 'droprows' } // 결측 행 제거(학습 데이터에만)
  | { kind: 'randomize'; target: 'classes' | 'features' | 'metas'; seed: number | null } // 학습 데이터에만
  | { kind: 'pca'; names: string[]; means: number[]; comps: number[][]; out: number };

type ColumnRule =
  | { name: string; op: 'keep' }
  | { name: string; op: 'drop' }
  | { name: string; op: 'bin'; cuts: number[]; labels: string[] }
  | { name: string; op: 'onehot'; values: string[]; skip: number[] }
  | { name: string; op: 'ordinal'; values: string[]; divide: number }
  | { name: string; op: 'fill'; value: number; random?: number[] }
  | { name: string; op: 'linear'; shift: number; scale: number };

// ---------------- 유틸 ----------------

function binLabels(cuts: number[], decimals: number): string[] {
  const f = (x: number) => String(Number(x.toFixed(Math.max(1, decimals) + 1)));
  if (!cuts.length) return ['전체'];
  return ['< ' + f(cuts[0]), ...cuts.slice(1).map((c, i) => `${f(cuts[i])} - ${f(c)}`), '≥ ' + f(cuts[cuts.length - 1])];
}

function binOf(x: number, cuts: number[]): number {
  if (Number.isNaN(x)) return NaN;
  let b = 0;
  while (b < cuts.length && x >= cuts[b]) b++;
  return b;
}

function entropyOf(counts: number[]): number {
  const tot = counts.reduce((a, b) => a + b, 0);
  let h = 0;
  for (const c of counts) if (c > 0) { const p = c / tot; h -= p * Math.log2(p); }
  return h;
}

/** Fayyad–Irani Entropy-MDL 이산화 경계 */
function mdlCuts(x: Float64Array, y: Float64Array, k: number): number[] {
  const idx = Array.from(range(x.length)).filter((i) => !Number.isNaN(x[i]) && !Number.isNaN(y[i])).sort((a, b) => x[a] - x[b]);
  const cuts: number[] = [];
  const rec = (lo: number, hi: number) => {
    const n = hi - lo;
    if (n < 2) return;
    const tot = new Array<number>(k).fill(0);
    for (let i = lo; i < hi; i++) tot[y[idx[i]]]++;
    const hS = entropyOf(tot);
    const left = new Array<number>(k).fill(0);
    let best = -1, bestE = Infinity;
    for (let i = lo; i < hi - 1; i++) {
      left[y[idx[i]]]++;
      if (x[idx[i]] === x[idx[i + 1]]) continue;
      const nl = i - lo + 1, nr = n - nl;
      const right = tot.map((t, c) => t - left[c]);
      const e = (nl / n) * entropyOf(left) + (nr / n) * entropyOf(right);
      if (e < bestE) { bestE = e; best = i; }
    }
    if (best < 0) return;
    const leftC = new Array<number>(k).fill(0);
    for (let i = lo; i <= best; i++) leftC[y[idx[i]]]++;
    const rightC = tot.map((t, c) => t - leftC[c]);
    const kS = tot.filter((c) => c > 0).length, k1 = leftC.filter((c) => c > 0).length, k2 = rightC.filter((c) => c > 0).length;
    const gain = hS - bestE;
    const delta = Math.log2(3 ** kS - 2) - (kS * hS - k1 * entropyOf(leftC) - k2 * entropyOf(rightC));
    if (gain <= (Math.log2(n - 1) + delta) / n) return;
    rec(lo, best + 1);
    cuts.push((x[idx[best]] + x[idx[best + 1]]) / 2);
    rec(best + 1, hi);
  };
  rec(0, idx.length);
  return cuts.sort((a, b) => a - b);
}

/** 특징 점수(높을수록 중요). 목표가 수치형이면 단변량 회귀 F 점수 */
function featureScore(c: Column, t: Table, score: string): number {
  const cls = t.classVar!;
  const y = cls.data as Float64Array;
  if (cls.variable.kind === 'continuous') {
    if (c.variable.kind !== 'continuous') return 0;
    const x = c.data as Float64Array;
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < x.length; i++) if (!Number.isNaN(x[i]) && !Number.isNaN(y[i])) { n++; sx += x[i]; sy += y[i]; sxx += x[i] * x[i]; syy += y[i] * y[i]; sxy += x[i] * y[i]; }
    const r = (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy) || 1);
    return n > 2 ? ((r * r) / Math.max(1e-12, 1 - r * r)) * (n - 2) : 0;
  }
  const K = cls.variable.values!.length;
  if (score === 'anova' || score === 'chi2') {
    if (c.variable.kind !== 'continuous') return 0;
    const x = c.data as Float64Array;
    const groups = Array.from({ length: K }, () => [] as number[]);
    for (let i = 0; i < x.length; i++) if (!Number.isNaN(x[i]) && !Number.isNaN(y[i])) groups[y[i]].push(x[i]);
    const all = groups.flat();
    if (score === 'anova') {
      const gm = mean(all);
      let ssb = 0, ssw = 0;
      for (const g of groups) { if (!g.length) continue; const m = mean(g); ssb += g.length * (m - gm) ** 2; for (const v of g) ssw += (v - m) ** 2; }
      const d1 = groups.filter((g) => g.length).length - 1, d2 = all.length - d1 - 1;
      return d1 > 0 && d2 > 0 ? (ssb / d1) / Math.max(1e-12, ssw / d2) : 0;
    }
    // scikit-learn chi2: 특징 값을 빈도처럼 취급(음수 불가)
    const tot = all.reduce((a, b) => a + b, 0);
    if (all.some((v) => v < 0) || !tot) return 0;
    let chi = 0;
    for (const g of groups) { const obs = g.reduce((a, b) => a + b, 0); const exp = (tot * g.length) / all.length; if (exp > 0) chi += (obs - exp) ** 2 / exp; }
    return chi;
  }
  // 정보 이득 / 이득비 / 지니: 수치형은 등빈도 4구간으로 이산화
  let xv: Float64Array;
  let nv: number;
  if (c.variable.kind === 'discrete') { xv = c.data as Float64Array; nv = c.variable.values!.length; } else if (c.variable.kind === 'continuous') {
    const cuts = splitEqFreq(c.data as Float64Array, 4);
    xv = Float64Array.from(c.data as Float64Array, (v) => binOf(v, cuts));
    nv = cuts.length + 1;
  } else return 0;
  const cont = Array.from({ length: nv }, () => new Array<number>(K).fill(0));
  const classTot = new Array<number>(K).fill(0);
  let n = 0;
  for (let i = 0; i < xv.length; i++) if (!Number.isNaN(xv[i]) && !Number.isNaN(y[i])) { cont[xv[i]][y[i]]++; classTot[y[i]]++; n++; }
  if (!n) return 0;
  if (score === 'gini') {
    const gini = (cs: number[]) => { const s = cs.reduce((a, b) => a + b, 0); return s ? 1 - cs.reduce((a, b) => a + (b / s) ** 2, 0) : 0; };
    return gini(classTot) - cont.reduce((a, row) => a + (row.reduce((p, q) => p + q, 0) / n) * gini(row), 0);
  }
  const hCond = cont.reduce((a, row) => a + (row.reduce((p, q) => p + q, 0) / n) * entropyOf(row), 0);
  const ig = entropyOf(classTot) - hCond;
  if (score === 'gainratio') { const hx = entropyOf(cont.map((row) => row.reduce((p, q) => p + q, 0))); return hx > 0 ? ig / hx : 0; }
  return ig;
}

// ---------------- 맞추기 / 적용 ----------------

function applyColumns(t: Table, rules: ColumnRule[]): Table {
  const byName = new Map(rules.map((r) => [r.name, r]));
  const out: Column[] = [];
  for (const c of t.attributes) {
    const r = byName.get(c.variable.name);
    if (!r || r.op === 'keep') { out.push(c); continue; }
    if (r.op === 'drop') continue;
    const d = c.data as Float64Array;
    const srcVals = c.variable.values ?? [];
    switch (r.op) {
      case 'bin':
        out.push({ variable: { name: c.variable.name, kind: 'discrete', values: r.labels }, data: Float64Array.from(d, (x) => binOf(x, r.cuts)) });
        break;
      case 'onehot': {
        const remap = srcVals.map((v) => r.values.indexOf(v));
        r.values.forEach((v, vi) => {
          if (r.skip.includes(vi)) return;
          out.push({ variable: { name: `${c.variable.name}=${v}`, kind: 'continuous', decimals: 0 }, data: Float64Array.from(d, (x) => (Number.isNaN(x) ? NaN : remap[x] === vi ? 1 : 0)) });
        });
        break;
      }
      case 'ordinal': {
        const remap = srcVals.map((v) => r.values.indexOf(v));
        out.push({ variable: { name: c.variable.name, kind: 'continuous', decimals: r.divide === 1 ? 0 : 3 }, data: Float64Array.from(d, (x) => (Number.isNaN(x) || remap[x] < 0 ? NaN : remap[x] / r.divide)) });
        break;
      }
      case 'fill': {
        let k = 0;
        out.push({ variable: c.variable, data: Float64Array.from(d, (x) => (Number.isNaN(x) ? (r.random?.length ? r.random[k++ % r.random.length] : r.value) : x)) });
        break;
      }
      case 'linear':
        out.push({ variable: { ...c.variable, decimals: 3 }, data: Float64Array.from(d, (x) => (x - r.shift) / r.scale) });
        break;
    }
  }
  return { ...t, attributes: out };
}

function fitStep(step: PPStep, t: Table, rng: Rng): FittedStep {
  const attrs = t.attributes;
  switch (step.kind) {
    case 'discretize': {
      const y = t.classVar?.variable.kind === 'discrete' ? (t.classVar.data as Float64Array) : null;
      return {
        kind: 'columns', cols: attrs.map((c): ColumnRule => {
          if (c.variable.kind !== 'continuous') return { name: c.variable.name, op: 'keep' };
          if (step.method === 'drop') return { name: c.variable.name, op: 'drop' };
          const d = c.data as Float64Array;
          let cuts: number[];
          if (step.method === 'mdl' && y) cuts = mdlCuts(d, y, t.classVar!.variable.values!.length);
          else if (step.method === 'eqwidth') {
            const [lo, hi] = minMax(d.filter((v) => !Number.isNaN(v)));
            cuts = hi > lo ? Array.from({ length: step.n - 1 }, (_, i) => lo + ((hi - lo) * (i + 1)) / step.n) : [];
          } else cuts = [...new Set(splitEqFreq(d, step.n))];
          if (!cuts.length) return { name: c.variable.name, op: 'drop' }; // Orange: 구간이 하나면 제거(remove_const)
          return { name: c.variable.name, op: 'bin', cuts, labels: binLabels(cuts, c.variable.decimals ?? 2) };
        }),
      };
    }
    case 'continuize':
      return {
        kind: 'columns', cols: attrs.map((c): ColumnRule => {
          if (c.variable.kind !== 'discrete') return { name: c.variable.name, op: 'keep' };
          const values = c.variable.values!;
          switch (step.treatment) {
            case 'remove': return { name: c.variable.name, op: 'drop' };
            case 'removeMultinomial': return values.length > 2 ? { name: c.variable.name, op: 'drop' } : { name: c.variable.name, op: 'onehot', values, skip: [0] };
            case 'asOrdinal': return { name: c.variable.name, op: 'ordinal', values, divide: 1 };
            case 'asNormalizedOrdinal': return { name: c.variable.name, op: 'ordinal', values, divide: Math.max(1, values.length - 1) };
            case 'frequentAsBase': { const cnt = valueCounts(c); return { name: c.variable.name, op: 'onehot', values, skip: [cnt.indexOf(Math.max(...cnt))] }; }
            default: return { name: c.variable.name, op: 'onehot', values, skip: [] };
          }
        }),
      };
    case 'impute':
      if (step.method === 'drop') return { kind: 'droprows' };
      return {
        kind: 'columns', cols: attrs.map((c): ColumnRule => {
          if (c.variable.kind === 'string') return { name: c.variable.name, op: 'keep' };
          const d = c.data as Float64Array;
          if (step.method === 'constant') return { name: c.variable.name, op: 'fill', value: c.variable.kind === 'discrete' ? 0 : step.value };
          if (step.method === 'random') {
            const known = Array.from(d.filter((v) => !Number.isNaN(v)));
            return { name: c.variable.name, op: 'fill', value: NaN, random: Array.from({ length: 64 }, () => (known.length ? known[rng.int(known.length)] : NaN)) };
          }
          if (c.variable.kind === 'discrete') { const cnt = valueCounts(c); return { name: c.variable.name, op: 'fill', value: cnt.indexOf(Math.max(...cnt)) }; }
          return { name: c.variable.name, op: 'fill', value: mean(d) };
        }),
      };
    case 'normalize':
      return {
        kind: 'columns', cols: attrs.map((c): ColumnRule => {
          if (c.variable.kind !== 'continuous') return { name: c.variable.name, op: 'keep' };
          const d = c.data as Float64Array;
          const m = mean(d), sd = std(d) || 1;
          const [lo, hi] = minMax(d.filter((v) => !Number.isNaN(v)));
          const span = hi - lo || 1;
          switch (step.method) {
            case 'center': return { name: c.variable.name, op: 'linear', shift: m, scale: 1 };
            case 'scale': return { name: c.variable.name, op: 'linear', shift: 0, scale: sd };
            case 'span01': return { name: c.variable.name, op: 'linear', shift: lo, scale: span };
            case 'span11': return { name: c.variable.name, op: 'linear', shift: (lo + hi) / 2, scale: span / 2 };
            default: return { name: c.variable.name, op: 'linear', shift: m, scale: sd };
          }
        }),
      };
    case 'fss': {
      if (!t.classVar) return { kind: 'select', names: attrs.map((c) => c.variable.name) };
      const scored = attrs.map((c) => ({ name: c.variable.name, s: featureScore(c, t, step.score) })).sort((a, b) => b.s - a.s);
      const k = step.strategy === 'fixed' ? step.k : Math.round((attrs.length * step.percentile) / 100);
      return { kind: 'select', names: scored.slice(0, Math.max(0, k)).map((x) => x.name) };
    }
    case 'randomfss': {
      const names = attrs.map((c) => c.variable.name);
      rng.shuffle(names);
      const k = step.strategy === 'fixed' ? step.k : Math.round((attrs.length * step.percentage) / 100);
      return { kind: 'select', names: names.slice(0, Math.max(0, k)) };
    }
    case 'removesparse': {
      const n = t.nRows;
      return {
        kind: 'select', names: attrs.filter((c) => {
          const d = c.data as Float64Array | string[];
          let cnt = 0;
          for (let i = 0; i < n; i++) { const v = d[i]; if (step.filter === 'missing' ? (typeof v === 'number' ? Number.isNaN(v) : v === '') : v === 0) cnt++; }
          return step.useFixed ? cnt <= step.fixed : (n ? (cnt / n) * 100 : 0) <= step.percent;
        }).map((c) => c.variable.name),
      };
    }
    case 'randomize':
      return { kind: 'randomize', target: step.target, seed: step.seed ? 1 : null };
    case 'pca': {
      const cols = attrs.filter((c) => c.variable.kind === 'continuous');
      const p = cols.length, n = t.nRows;
      if (!p) return { kind: 'select', names: attrs.map((c) => c.variable.name) };
      const means = cols.map((c) => mean(c.data as Float64Array));
      const cov = new Float64Array(p * p);
      for (let i = 0; i < n; i++) for (let a = 0; a < p; a++) {
        const xa = ((cols[a].data as Float64Array)[i] || means[a]) - means[a];
        for (let b = a; b < p; b++) cov[a * p + b] += xa * (((cols[b].data as Float64Array)[i] || means[b]) - means[b]);
      }
      for (let a = 0; a < p; a++) for (let b = a; b < p; b++) { cov[a * p + b] /= Math.max(1, n - 1); cov[b * p + a] = cov[a * p + b]; }
      const { vectors } = symmetricEigen(cov, p);
      const q = Math.min(step.n, p);
      return { kind: 'pca', names: cols.map((c) => c.variable.name), means, comps: Array.from({ length: q }, (_, k) => Array.from({ length: p }, (__, a) => vectors[a * p + k])), out: q };
    }
  }
}

export function applyStep(f: FittedStep, t: Table, training: boolean): Table {
  switch (f.kind) {
    case 'columns': return applyColumns(t, f.cols);
    case 'select': {
      const keep = new Set(f.names);
      return { ...t, attributes: t.attributes.filter((c) => keep.has(c.variable.name)) };
    }
    case 'droprows': {
      if (!training) return t;
      const rows: number[] = [];
      for (let i = 0; i < t.nRows; i++) if (t.attributes.every((c) => (typeof c.data[i] === 'number' ? !Number.isNaN(c.data[i] as number) : true))) rows.push(i);
      return takeRows(t, rows);
    }
    case 'randomize': {
      if (!training) return t;
      const rng = new Rng(f.seed ?? ((Math.random() * 2 ** 32) >>> 0));
      const perm = range(t.nRows); rng.shuffle(perm);
      const sh = (c: Column): Column => (Array.isArray(c.data)
        ? { variable: c.variable, data: Array.from(perm, (i) => (c.data as string[])[i]) }
        : { variable: c.variable, data: Float64Array.from(perm, (i) => (c.data as Float64Array)[i]) });
      if (f.target === 'classes') return { ...t, classVar: t.classVar ? sh(t.classVar) : null };
      if (f.target === 'features') return { ...t, attributes: t.attributes.map(sh) };
      return { ...t, metas: t.metas.map(sh) };
    }
    case 'pca': {
      const cols = f.names.map((nm) => findColumn(t, nm));
      if (cols.some((c) => !c)) throw new Error('PCA 전처리에 필요한 변수가 입력 데이터에 없습니다.');
      const pcs: Column[] = f.comps.map((comp, k) => ({
        variable: { name: `PC${k + 1}`, kind: 'continuous', decimals: 3 },
        data: Float64Array.from({ length: t.nRows }, (_, i) => comp.reduce((s, w, a) => s + w * (((cols[a]!.data as Float64Array)[i] || f.means[a]) - f.means[a]), 0)),
      }));
      const used = new Set(f.names);
      return { ...t, attributes: [...t.attributes.filter((c) => !used.has(c.variable.name) && c.variable.kind !== 'continuous'), ...pcs] };
    }
  }
}

/** 단계마다 앞 단계의 결과에 맞춘다(Orange PreprocessorList와 같음) */
export function fitPipeline(steps: PPStep[], t: Table, seed = 0): { fitted: FittedStep[]; data: Table } {
  const rng = new Rng(seed);
  const fitted: FittedStep[] = [];
  let cur = t;
  for (const s of steps) {
    const f = fitStep(s, cur, rng);
    fitted.push(f);
    cur = applyStep(f, cur, true);
  }
  return { fitted, data: cur };
}

export function applyPipeline(fitted: FittedStep[], t: Table, training = false): Table {
  return fitted.reduce((cur, f) => applyStep(f, cur, training), t);
}

export function describeStep(s: PPStep): string {
  switch (s.kind) {
    case 'discretize': return s.method === 'drop' ? '수치형 특징 제거' : s.method === 'mdl' ? 'Entropy-MDL' : `${s.method === 'eqfreq' ? '등빈도' : '등간격'} ${s.n}구간`;
    case 'continuize': return ({ frequentAsBase: '최빈값 기준', indicators: '값마다 특징 하나', removeMultinomial: '이진 아닌 특징 제거', remove: '범주형 제거', asOrdinal: '순서형', asNormalizedOrdinal: '값 개수로 나눔' } as const)[s.treatment];
    case 'impute': return ({ average: '평균/최빈값', random: '무작위 값', drop: '결측 행 제거', constant: `상수 ${s.value}` } as const)[s.method];
    case 'fss': return `${s.score} · ${s.strategy === 'fixed' ? `상위 ${s.k}개` : `상위 ${s.percentile}%`}`;
    case 'randomfss': return s.strategy === 'fixed' ? `${s.k}개` : `${s.percentage}%`;
    case 'normalize': return ({ standardize: 'μ=0, σ²=1', center: 'μ=0', scale: 'σ²=1', span11: '[-1, 1]', span01: '[0, 1]' } as const)[s.method];
    case 'randomize': return ({ classes: '목표 변수', features: '특징', metas: '메타' } as const)[s.target];
    case 'removesparse': return `${s.filter === 'zeros' ? '0' : '결측'}이 ${s.useFixed ? `${s.fixed}개` : `${s.percent}%`} 초과`;
    case 'pca': return `성분 ${s.n}개`;
  }
}
