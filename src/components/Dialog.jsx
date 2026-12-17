import { useEffect, useRef } from 'react';

/** A native dialog: Escape closes it and focus returns to where it was. Mount it to open it. */
export default function Dialog({ onClose, className = '', label, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const before = document.activeElement;
    if (!el.open) el.showModal();
    return () => {
      el.close();
      if (before && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {children}
    </dialog>
  );
}
