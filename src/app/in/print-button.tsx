"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="print:hidden fixed top-4 right-4 h-10 px-4 rounded bg-gold text-charcoal font-semibold shadow-menu hover:bg-gold-dark hover:text-white"
    >
      In / Lưu PDF
    </button>
  );
}
