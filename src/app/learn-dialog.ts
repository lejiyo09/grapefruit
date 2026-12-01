/** 배우기 대화상자: 단계별 튜토리얼과 학습 자료(체험형 HTML) */
import { h } from '../ui/dom';
import { TUTORIALS, type TutorialPanel } from '../tutorial/panel';

/** static/learn/ 의 학습 자료. 오프라인에서도 열리도록 서비스 워커가 미리 받아 둔다 */
export const LEARN_PAGES: Array<{ file: string; title: string; description: string }> = [
  { file: 'svm-margin.html', title: '마진이 클수록 유리한 이유 — SVM 체험', description: '공부 시간으로 합격/불합격을 가르는 두 경계선에 새 학생들을 넣어 보며, 마진이 넓은 SVM 경계선이 왜 더 잘 맞히는지 체험합니다.' },
];

export function openLearnDialog(panel: TutorialPanel): void {
  document.querySelector('.learn-dialog')?.remove();
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const tutList = h('div', { class: 'learn-list' }, ...TUTORIALS.map((t) => h('article', { class: 'learn-item' },
    h('div', { class: 'learn-text' }, h('strong', null, t.title), h('p', { class: 'muted small' }, `${t.summary} · ${t.steps.length}단계`)),
    h('button', {
      class: 'btn primary', onclick: () => {
        if (panel.active && !confirm('진행 중인 튜토리얼을 끝내고 새로 시작할까요?')) return;
        close(); void panel.start(t);
      },
    }, '시작'))));
  const pageList = h('div', { class: 'learn-list' }, ...LEARN_PAGES.map((p) => h('article', { class: 'learn-item' },
    h('div', { class: 'learn-text' }, h('strong', null, p.title), h('p', { class: 'muted small' }, p.description)),
    h('a', { class: 'btn', href: new URL(`learn/${p.file}`, document.baseURI).href, target: '_blank', rel: 'noopener' }, '열기'))));
  const overlay = h('div', { class: 'modal-overlay learn-dialog', onclick: (e: MouseEvent) => { if (e.target === overlay) close(); } },
    h('section', { class: 'modal learn-modal', role: 'dialog', 'aria-label': '배우기' },
      h('header', { class: 'update-head' }, h('strong', null, '배우기'), h('button', { class: 'icon-btn', 'aria-label': '닫기', onclick: close }, '×')),
      h('div', { class: 'learn-scroll' },
        h('h3', { class: 'learn-h' }, '단계별 튜토리얼'),
        h('p', { class: 'muted small modal-intro' }, '빈 캔버스에서 시작해 수업 PDF 순서대로 위젯을 하나씩 놓고 연결해 봅니다. 한 단계를 마치면 자동으로 다음 단계로 넘어가고, 막히면 [힌트]나 [대신 해주기]를 누르세요. (시작하면 지금 캔버스는 비워집니다)'),
        tutList,
        h('h3', { class: 'learn-h' }, '학습 자료'),
        pageList)));
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
}
