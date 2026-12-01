/**
 * 튜토리얼 패널: 캔버스 오른쪽 아래에 떠 있는 안내 카드.
 * 학생이 한 일을 0.4초마다(그리고 워크플로가 바뀔 때마다) 확인해, 단계를 마치면 다음 단계로 넘어간다.
 * 진행 상황(튜토리얼, 단계, 이름표 → 노드)은 localStorage에 저장해 새로고침 후에도 이어서 할 수 있다.
 */
import { h, toast } from '../ui/dom';
import { type Tutorial, type TutorialEnv, type StepCtx, makeCtx, autoBind } from './engine';
import { TUTORIALS } from './lessons';
import { missingAddons, install } from '../addons/manager';

const LS_KEY = 'grapefruit.tutorial';
interface Saved { id: string; step: number; map: Record<string, string>; done: number[] }

export interface TutorialHost extends TutorialEnv {
  root: HTMLElement;
  /** 위젯 목록 검색창에 글자를 넣는다(힌트) */
  searchPalette(q: string): void;
  /** 빈 캔버스로 시작 */
  clearProject(title: string): boolean;
}

export class TutorialPanel {
  private el: HTMLElement | null = null;
  private tut: Tutorial | null = null;
  private step = 0;
  private done = new Set<number>();
  private ctx: StepCtx | null = null;
  private timer = 0;
  private unsub: (() => void) | null = null;
  private advanceTimer = 0;
  private collapsed = false;
  /** 힌트로 위젯 목록을 걸러 둔 상태 */
  private hinted = false;

  constructor(private host: TutorialHost) {
    try {
      const s = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null') as Saved | null;
      const t = s && TUTORIALS.find((x) => x.id === s.id);
      if (s && t) requestAnimationFrame(() => this.resume(t, s));
    } catch { /* 무시 */ }
  }

  get active(): boolean { return !!this.tut; }

  async start(t: Tutorial): Promise<void> {
    const types = t.steps.flatMap((s) => (s.bind ? [s.bind.type] : []));
    for (const a of missingAddons(types)) {
      try { await install(a.id); toast(`${a.name} 애드온을 설치했습니다.`, { kind: 'success' }); } catch (e) {
        toast(`${a.name} 애드온을 설치하지 못했습니다: ${(e as Error).message}`, { kind: 'error' }); return;
      }
    }
    if (!this.host.clearProject(t.title.replace(/^\d+\.\s*/, ''))) return;
    this.resume(t, { id: t.id, step: 0, map: {}, done: [] });
  }

  private resume(t: Tutorial, s: Saved): void {
    this.stop(false);
    this.tut = t;
    this.step = Math.min(s.step, t.steps.length - 1);
    this.done = new Set(s.done);
    this.ctx = makeCtx(this.host, { ...s.map });
    this.el = h('div', { class: 'tut-panel', role: 'dialog', 'aria-label': '튜토리얼' });
    this.host.root.appendChild(this.el);
    this.unsub = this.host.wf.on(() => this.tick());
    this.timer = window.setInterval(() => this.tick(), 400);
    this.render();
  }

  stop(clear = true): void {
    window.clearInterval(this.timer);
    window.clearTimeout(this.advanceTimer);
    this.unsub?.();
    this.unsub = null;
    this.clearHighlights();
    this.el?.remove();
    this.el = null;
    this.tut = null;
    if (clear) try { localStorage.removeItem(LS_KEY); } catch { /* 무시 */ }
  }

  private save(): void {
    if (!this.tut || !this.ctx) return;
    try { localStorage.setItem(LS_KEY, JSON.stringify({ id: this.tut.id, step: this.step, map: this.ctx.map, done: [...this.done] } satisfies Saved)); } catch { /* 무시 */ }
  }

  /** 현재 단계를 마쳤는지 확인 */
  private passed(): boolean {
    const st = this.tut!.steps[this.step];
    if (!st.check) return false;
    autoBind(st, this.ctx!);
    try { return st.check(this.ctx!); } catch { return false; }
  }

  private tick(): void {
    if (!this.tut || !this.ctx) return;
    const st = this.tut.steps[this.step];
    if (!st.check || this.done.has(this.step)) return;
    if (this.passed()) {
      this.done.add(this.step);
      if (this.hinted) { this.host.searchPalette(''); this.hinted = false; }
      this.save();
      this.render();
      // 잠깐 "완료" 표시를 보여 준 뒤 다음 단계로
      window.clearTimeout(this.advanceTimer);
      this.advanceTimer = window.setTimeout(() => { if (this.step < this.tut!.steps.length - 1) this.go(this.step + 1); }, 900);
    }
  }

  private go(i: number): void {
    window.clearTimeout(this.advanceTimer);
    this.step = Math.max(0, Math.min(this.tut!.steps.length - 1, i));
    this.save();
    this.render();
    this.tick();
  }

  private clearHighlights(): void {
    for (const e of document.querySelectorAll('.tut-highlight')) e.classList.remove('tut-highlight');
  }

  private highlight(): void {
    this.clearHighlights();
    const st = this.tut!.steps[this.step];
    if (this.done.has(this.step)) return;
    if (st.widget) document.querySelector(`.palette-item[data-type="${st.widget}"]`)?.classList.add('tut-highlight');
    for (const key of st.nodes ?? []) {
      const id = this.ctx!.map[key];
      if (id) document.querySelector(`.node[data-id="${id}"]`)?.classList.add('tut-highlight');
    }
  }

  private render(): void {
    if (!this.el || !this.tut) return;
    const t = this.tut, st = t.steps[this.step];
    const n = t.steps.length;
    const ok = this.done.has(this.step);
    const body = h('div', { class: 'tut-body' });
    body.innerHTML = st.body;
    const last = this.step === n - 1;
    const isInfo = !st.check;
    this.el.replaceChildren(
      h('div', { class: 'tut-head' },
        h('div', { class: 'tut-title' }, t.title),
        h('button', { class: 'icon-btn', title: this.collapsed ? '펼치기' : '접기', onclick: () => { this.collapsed = !this.collapsed; this.render(); } }, this.collapsed ? '▴' : '▾'),
        h('button', { class: 'icon-btn', title: '튜토리얼 끝내기', onclick: () => { if (confirm('튜토리얼을 끝낼까요? (만든 워크플로는 그대로 남아요)')) this.stop(); } }, '×')),
      h('div', { class: 'tut-progress', style: `--p:${(this.done.size / n).toFixed(3)}` }),
      ...(this.collapsed ? [] : [
        h('div', { class: 'tut-step' }, h('span', { class: 'tut-count' }, `${this.step + 1} / ${n}`), h('b', null, st.title), ok ? h('span', { class: 'tut-ok' }, '✔ 완료') : null),
        body,
        h('div', { class: 'tut-actions' },
          h('button', { class: 'btn small', disabled: this.step === 0, onclick: () => this.go(this.step - 1) }, '◀ 이전'),
          !isInfo && !ok ? h('button', { class: 'btn small', title: '찾을 곳을 깜빡이며 알려 줘요', onclick: () => this.hint() }, '힌트') : null,
          !isInfo && !ok ? h('button', { class: 'btn small', title: '이 단계를 대신 실행해요', onclick: () => this.doIt() }, '대신 해주기') : null,
          last ? h('button', { class: 'btn small primary', onclick: () => this.finish() }, '마치기')
            : h('button', { class: `btn small${isInfo || ok ? ' primary' : ''}`, onclick: () => this.go(this.step + 1) }, isInfo || ok ? '다음 ▶' : '건너뛰기 ▶')),
      ]),
    );
    this.highlight();
  }

  private hint(): void {
    const st = this.tut!.steps[this.step];
    if (st.widget) {
      const name = st.bind?.title ?? '';
      this.host.searchPalette(document.querySelector(`.palette-item[data-type="${st.widget}"] .pi-name`)?.textContent ?? name);
      this.hinted = true;
    }
    for (const key of st.nodes ?? []) {
      const id = this.ctx!.map[key];
      if (!id && st.kind !== 'add') { toast('이전 단계의 위젯이 캔버스에 없어요. 이전 단계를 먼저 마치세요.', { kind: 'error' }); return; }
    }
    requestAnimationFrame(() => this.highlight());
    for (const e of document.querySelectorAll('.tut-highlight')) { e.classList.remove('tut-flash'); void (e as HTMLElement).offsetWidth; e.classList.add('tut-flash'); }
  }

  private doIt(): void {
    const st = this.tut!.steps[this.step];
    try {
      st.doIt?.(this.ctx!);
    } catch (e) { toast(`대신 해주지 못했어요: ${(e as Error).message}`, { kind: 'error' }); }
    if (this.hinted) { this.host.searchPalette(''); this.hinted = false; }
    this.save();
    this.tick();
  }

  private finish(): void {
    toast(`🎉 "${this.tut!.title}" 튜토리얼을 마쳤어요!`, { kind: 'success' });
    this.stop();
  }
}

export { TUTORIALS };
