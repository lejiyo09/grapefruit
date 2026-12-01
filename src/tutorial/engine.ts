/**
 * 튜토리얼 엔진: 빈 캔버스에서 한 단계씩 안내하고, 학생이 실제로 한 일을 워크플로 상태로 확인한다.
 *
 * 단계 종류
 *  - add:     위젯을 캔버스에 놓기(놓인 위젯을 이름표(key)에 연결해 이후 단계에서 가리킨다)
 *  - connect: 두 위젯을 특정 채널로 연결하기
 *  - set:     위젯 설정 바꾸기(설정값이나 출력 데이터로 확인)
 *  - open:    위젯 창 열기
 *  - info:    읽고 넘어가기(개념 설명)
 * 모든 단계에는 "대신 해주기"가 있어 막혀도 끝까지 따라갈 수 있다.
 */
import type { Workflow } from '../engine/workflow';
import type { NodeModel } from '../engine/types';
import type { Table } from '../core/table';
import { getWidget } from '../engine/registry';

export interface TutorialEnv {
  wf: Workflow;
  canvas: { addWidgetNear(type: string, x?: number, y?: number): NodeModel; fit(): void };
  windows: { isOpen(id: string): boolean; openNode(id: string): void; closeAll(): void };
}

export interface StepCtx extends TutorialEnv {
  /** 이름표 → 실제 노드 id */
  map: Record<string, string>;
  node(key: string): NodeModel | undefined;
  /** 노드 출력 포트의 값 */
  out(key: string, port?: string): unknown;
  table(key: string, port?: string): Table | null;
}

export interface Step {
  title: string;
  /** 간단한 HTML(문단, 굵게, 목록) */
  body: string;
  kind: 'add' | 'connect' | 'set' | 'open' | 'info';
  /** 강조할 대상: 위젯 목록의 위젯 종류, 캔버스의 노드 이름표 */
  widget?: string;
  nodes?: string[];
  /** add 단계: 이 이름표에 새 위젯을 연결 */
  bind?: { key: string; type: string; title: string; x: number; y: number; settings?: Record<string, unknown> };
  check?: (c: StepCtx) => boolean;
  doIt?: (c: StepCtx) => void;
}

export interface Tutorial {
  id: string;
  title: string;
  /** 목록에 보이는 한 줄 설명 */
  summary: string;
  /** 필요한 애드온 */
  addons?: string[];
  steps: Step[];
}

// ------------------------------------------------------------------ 단계 만들기 도우미
export const info = (title: string, body: string): Step => ({ title, body, kind: 'info' });

export function add(key: string, type: string, title: string, x: number, y: number, body: string, settings?: Record<string, unknown>): Step {
  const name = getWidget(type)?.name ?? type;
  return {
    title: `${title} 위젯 놓기`, kind: 'add', widget: type, bind: { key, type, title, x, y, settings },
    body: `<p>왼쪽 위젯 목록에서 <b>${name}</b>을(를) 찾아 클릭하거나 캔버스로 끌어다 놓으세요.</p>${body}`,
    check: (c) => !!c.node(key),
    doIt: (c) => {
      const n = c.canvas.addWidgetNear(type, x, y);
      c.map[key] = n.id;
      if (title !== name) c.wf.renameNode(n.id, title);
      if (settings) c.wf.updateSettings(n.id, settings);
    },
  };
}

export function connect(from: string, out: string, to: string, inp: string, body: string): Step {
  return {
    title: '위젯 연결하기', kind: 'connect', nodes: [from, to], body,
    check: (c) => hasEdge(c, from, out, to, inp),
    doIt: (c) => {
      const a = c.map[from], b = c.map[to];
      if (!a || !b) return;
      // 같은 두 위젯 사이에 다른 채널로 이어진 선이 있으면 지우고 새로 잇는다(Orange 링크 편집과 같음)
      for (const e of [...c.wf.edges.values()]) if (e.from.node === a && e.to.node === b) c.wf.disconnect(e.id);
      try { c.wf.connect(a, out, b, inp); } catch (err) {
        // 입력 칸이 하나뿐인데 이미 다른 위젯이 연결된 경우: 기존 연결을 끊고 다시 잇는다
        for (const e of [...c.wf.edges.values()]) if (e.to.node === b && e.to.port === inp) c.wf.disconnect(e.id);
        c.wf.connect(a, out, b, inp);
      }
    },
  };
}

export function set(key: string, title: string, body: string, check: (s: Record<string, unknown>, c: StepCtx) => boolean, patch: Record<string, unknown>): Step {
  return {
    title, kind: 'set', nodes: [key], body,
    check: (c) => { const n = c.node(key); return !!n && check(n.settings, c); },
    doIt: (c) => { const id = c.map[key]; if (id) { c.wf.updateSettings(id, patch); c.windows.openNode(id); } },
  };
}

export function open(key: string, title: string, body: string): Step {
  return {
    title, kind: 'open', nodes: [key], body,
    check: (c) => { const id = c.map[key]; return !!id && c.windows.isOpen(id); },
    doIt: (c) => { const id = c.map[key]; if (id) c.windows.openNode(id); },
  };
}

export function hasEdge(c: StepCtx, from: string, out: string, to: string, inp: string): boolean {
  const a = c.map[from], b = c.map[to];
  if (!a || !b) return false;
  return [...c.wf.edges.values()].some((e) => e.from.node === a && e.from.port === out && e.to.node === b && e.to.port === inp);
}

/** 출력 표의 변수 역할 확인 도우미 */
export function roleOf(t: Table | null, name: string): 'class' | 'meta' | 'attribute' | null {
  if (!t) return null;
  if (t.classVar?.variable.name === name) return 'class';
  if (t.metas.some((c) => c.variable.name === name)) return 'meta';
  if (t.attributes.some((c) => c.variable.name === name)) return 'attribute';
  return null;
}
export function kindOf(t: Table | null, name: string): string | null {
  if (!t) return null;
  const c = [...t.attributes, ...(t.classVar ? [t.classVar] : []), ...t.metas].find((x) => x.variable.name === name);
  return c ? (c.variable.time ? 'time' : c.variable.kind) : null;
}

export function makeCtx(env: TutorialEnv, map: Record<string, string>): StepCtx {
  const ctx: StepCtx = {
    ...env, map,
    node: (key) => { const id = map[key]; return id ? env.wf.nodes.get(id) : undefined; },
    out: (key, port) => {
      const id = map[key];
      const rt = id ? env.wf.runtime.get(id) : undefined;
      if (!rt) return undefined;
      return port ? rt.outputs[port] : Object.values(rt.outputs)[0];
    },
    table: (key, port) => (ctx.out(key, port) as Table | null | undefined) ?? null,
  };
  return ctx;
}

/** add 단계: 학생이 놓은 위젯 중 아직 이름표가 없는 같은 종류의 위젯을 이름표에 연결 */
export function autoBind(step: Step, ctx: StepCtx): void {
  if (!step.bind || ctx.map[step.bind.key] && ctx.wf.nodes.has(ctx.map[step.bind.key])) return;
  const used = new Set(Object.values(ctx.map));
  const cands = [...ctx.wf.nodes.values()].filter((n) => n.type === step.bind!.type && !used.has(n.id));
  const n = cands[cands.length - 1];
  if (!n) return;
  ctx.map[step.bind.key] = n.id;
  if (n.title !== step.bind.title && n.title === getWidget(n.type)?.name) ctx.wf.renameNode(n.id, step.bind.title);
  if (step.bind.settings) ctx.wf.updateSettings(n.id, step.bind.settings);
}
