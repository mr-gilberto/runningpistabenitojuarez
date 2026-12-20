import { onUnmounted, ref } from './vendor/vue.esm-browser.prod.js';

// Keep the row under the pointer highlighted. Commit only on release so that
// recalculating a table never moves the row out from under the runner's finger.
export function useRowSelection(select) {
  const preview = ref(null);
  let drag;
  let frame;

  function rowAtPointer() {
    const { box, y } = drag;
    const bounds = box.getBoundingClientRect();
    const top = box.querySelector('thead th').getBoundingClientRect().bottom;
    const bottom = bounds.bottom - 2;
    const point = document.elementFromPoint(bounds.left + 12, Math.min(bottom, Math.max(top + 1, y)));
    const row = point?.closest('tbody tr');
    if (row && box.contains(row)) preview.value = row.sectionRowIndex;
    return y < top + 16 ? -6 : y > bottom - 16 ? 6 : 0;
  }

  function follow() {
    frame = undefined;
    const delta = rowAtPointer();
    if (!delta) return;
    const { box } = drag;
    const before = box.scrollTop;
    box.scrollTop += delta;
    if (before !== box.scrollTop) frame = requestAnimationFrame(follow);
  }

  function start(event) {
    const cell = event.target.closest('tbody th, tbody td');
    if (!cell || event.button !== 0 || !event.isPrimary || event.target.closest(':disabled')) return;
    const row = cell.parentElement;
    // Let a swipe on other cells scroll the table normally.
    if (event.pointerType === 'touch' && cell.cellIndex && !row.classList.contains('requested')) return;
    const box = event.currentTarget;
    drag = { box, id: event.pointerId, column: cell.cellIndex - 1, y: event.clientY };
    box.setPointerCapture(drag.id);
    preview.value = row.sectionRowIndex;
  }

  function move(event) {
    if (drag?.id !== event.pointerId) return;
    drag.y = event.clientY;
    if (!frame) frame = requestAnimationFrame(follow);
  }

  function cancel(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    cancelAnimationFrame(frame);
    frame = undefined;
    preview.value = null;
    drag = undefined;
  }

  function end(event) {
    if (drag?.id !== event.pointerId) return;
    drag.y = event.clientY;
    rowAtPointer();
    const index = preview.value;
    const { column } = drag;
    cancel();
    select(index, column);
  }

  function click(event) {
    // Native keyboard activation and taps on the scrollable cells.
    const cell = event.target.closest('tbody th, tbody td');
    if (cell) select(cell.parentElement.sectionRowIndex, cell.cellIndex - 1);
  }

  onUnmounted(cancel);
  return { preview, events: { pointerdown: start, pointermove: move, pointerup: end,
    pointercancel: cancel, lostpointercapture: cancel, click } };
}
