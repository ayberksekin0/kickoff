import { useRef, useState } from "react";

const THRESHOLD = 6;

/**
 * Oyuncuyu fareyle sürükleme. Hedef, üzerinde data-spot="A/3" olan herhangi bir öğedir;
 * bu yüzden saha ile yedek kulübesi arasında da çalışır.
 */
export function useSpotDrag({ disabled, onMove }) {
  const [drag, setDrag] = useState(null); // { side, slot, dx, dy }
  const start = useRef(null);
  const suppressClick = useRef(false);

  const handlers = ({ side, slot }) => ({
    onPointerDown: (event) => {
      // Parmakla sürüklemek sayfayı kaydırır; telefonda "Yerini değiştir" düğmesi var.
      if (event.pointerType === "touch" || event.button !== 0 || disabled) return;
      start.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      if (!start.current) return;
      const dx = event.clientX - start.current.x;
      const dy = event.clientY - start.current.y;
      if (drag || Math.hypot(dx, dy) > THRESHOLD) setDrag({ side, slot, dx, dy });
    },
    onPointerUp: (event) => {
      start.current = null;
      if (!drag) return;
      // Tarayıcı, bırakmanın hemen ardından bir tıklama da gönderebilir; yalnızca o yutulsun.
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false));
      setDrag(null);
      const target = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((element) => element.closest("[data-spot]"))
        .find((element) => element && element !== event.currentTarget);
      if (target) {
        const [toSide, toSlot] = target.dataset.spot.split("/");
        onMove({ side, slot }, { side: toSide, slot: Number(toSlot) });
      }
    },
    onPointerCancel: () => {
      start.current = null;
      setDrag(null);
    },
  });

  return {
    active: Boolean(drag),
    handlers,
    isDragged: (spot) => drag?.side === spot.side && drag.slot === spot.slot,
    offset: drag && `${drag.dx}px ${drag.dy}px`,
    /** Sürüklemenin sonundaki tıklama kart açmasın. */
    onClick: (action) => (event) => {
      if (!suppressClick.current) action(event.currentTarget.getBoundingClientRect());
    },
  };
}
