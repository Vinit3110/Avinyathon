import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfPreview({ file }: { file: Blob }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [error, fail] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    let task: ReturnType<typeof getDocument>;
    file
      .arrayBuffer()
      .then((data) => {
        if (!active) return;
        task = getDocument({ data, maxImageSize: 24000000 });
        return task.promise.then((doc) => {
          if (active) setPdf(doc);
        });
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      void task?.destroy();
    };
  }, [file]);
  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let cancel: () => void;
    pdf
      .getPage(page)
      .then((p) => {
        if (!active) return;
        const size = p.getViewport({ scale: 1 });
        const viewport = p.getViewport({ scale: Math.min(1400 / size.width, 2000 / size.height) });
        const target = canvas.current!;
        target.width = viewport.width;
        target.height = viewport.height;
        const render = p.render({ canvas: target, viewport });
        cancel = () => render.cancel();
        return render.promise.then(() => {
          if (active) setLoading(false);
        });
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page]);
  if (error)
    return <p role="alert">Unable to display this PDF. It may be damaged or password protected.</p>;
  return (
    <>
      {pdf && (
        <div className="line">
          <button
            disabled={loading || page === 1}
            onClick={() => {
              setLoading(true);
              setPage(page - 1);
            }}
          >
            Previous
          </button>
          <span>
            {page} / {pdf.numPages}
          </span>
          <button
            disabled={loading || page === pdf.numPages}
            onClick={() => {
              setLoading(true);
              setPage(page + 1);
            }}
          >
            Next
          </button>
        </div>
      )}
      {loading && <p role="status">Rendering PDF…</p>}
      <canvas ref={canvas} aria-label={"PDF page " + page} />
    </>
  );
}
