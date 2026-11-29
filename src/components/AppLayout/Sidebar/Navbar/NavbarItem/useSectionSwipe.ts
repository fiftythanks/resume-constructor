import { useEffect, useRef } from 'react';
import type { PointerEventHandler } from 'react';

const DIRECTION_SLOP = 8;
const DELETE_DISTANCE = 64;
const HORIZONTAL_BIAS = 1.5;

/**
 * Let an edit-mode touch choose one action: a vertical drag uses the existing
 * sortable sensor, while a right swipe can delete only when the finger lifts.
 */
export default function useSectionSwipe(
  startDrag: PointerEventHandler<HTMLButtonElement>,
  deleteSection: (() => void) | undefined,
): PointerEventHandler<HTMLButtonElement> {
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), [deleteSection]);

  return (down) => {
    if (!deleteSection || down.pointerType !== 'touch') {
      startDrag(down);
      return;
    }
    if (!down.isPrimary) return;

    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const options = { signal: controller.signal, capture: true };
    const doc = down.currentTarget.ownerDocument;
    let swipingRight = false;

    function cancel() {
      controller.abort();
      pending.current = null;
    }

    function onMove(e: PointerEvent) {
      if (e.pointerId !== down.pointerId || swipingRight) return;
      const dx = e.clientX - down.clientX;
      const dy = Math.abs(e.clientY - down.clientY);
      if (Math.max(Math.abs(dx), dy) < DIRECTION_SLOP) return;
      if (dx > HORIZONTAL_BIAS * dy) {
        swipingRight = true;
      } else {
        cancel();
        startDrag(down);
      }
    }

    function onRelease(e: PointerEvent) {
      if (e.pointerId !== down.pointerId) return;
      cancel();
      const dx = e.clientX - down.clientX;
      if (
        swipingRight &&
        dx >= DELETE_DISTANCE &&
        dx > HORIZONTAL_BIAS * Math.abs(e.clientY - down.clientY)
      ) {
        deleteSection?.();
      }
    }

    down.currentTarget.addEventListener(
      'contextmenu',
      (e) => e.preventDefault(),
      options,
    );
    doc.addEventListener('pointermove', onMove, options);
    doc.addEventListener('pointerup', onRelease, options);
    // A second contact anywhere on the page disqualifies this swipe.
    doc.addEventListener('pointerdown', cancel, options);
    doc.addEventListener('pointercancel', cancel, options);
    doc.defaultView?.addEventListener('blur', cancel, options);
  };
}
