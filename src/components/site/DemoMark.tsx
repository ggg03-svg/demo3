const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="240"><text x="170" y="125" text-anchor="middle" transform="rotate(-28 170 120)" font-family="Arial" font-size="22" letter-spacing="4" fill="#C5A46D" stroke="#000" stroke-width=".6" opacity=".28">ДЕМО · ШАБЛОН</text></svg>`;

/** Watermark over every page of the client demo. It discourages copying screenshots; it cannot make them impossible. */
export function DemoMark() {
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[200]" style={{ backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(tile)}")` }} />
      <p className="pointer-events-none fixed bottom-20 left-3 z-[201] max-w-[70vw] border border-gold bg-black/90 px-3 py-2 text-xs text-gold md:bottom-3">
        Демо-версия шаблона. Копирование и использование без согласия автора запрещены.
      </p>
    </>
  );
}
