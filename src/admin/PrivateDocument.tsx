import { lazy, Suspense, useEffect, useState } from "react";
import { FileText } from "lucide-react";

const PdfPreview = lazy(() => import("./PdfPreview"));
export type LoadDocument = (id: string, slot: string, signal: AbortSignal) => Promise<Blob>;

export function PrivateDocument({ id, slot, load }: { id: string; slot: string; load: LoadDocument }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<Blob>();
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let url = "";
    const controller = new AbortController();
    load(id, slot, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        if (blob.type === "application/pdf") setFile(blob);
        else if (["image/jpeg", "image/png", "image/webp"].includes(blob.type)) {
          url = URL.createObjectURL(blob);
          setImage(url);
        } else setError("Unsupported document format.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Document unavailable. Close the preview and try again.");
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, id, slot, load]);
  return (
    <section className="privateDoc">
      <button
        className="primary"
        aria-expanded={open}
        onClick={() => {
          setFile(undefined);
          setImage("");
          setError("");
          setOpen(!open);
        }}
      >
        <FileText />
        {open ? "Close preview" : slot === "proof" ? "View payment proof" : "View attachment"}
      </button>
      {open &&
        (error ? (
          <p role="alert">{error}</p>
        ) : image ? (
          <img
            src={image}
            alt={slot === "proof" ? "Payment proof" : "Statement attachment"}
            onError={() => setError("This image could not be displayed.")}
          />
        ) : file ? (
          <Suspense fallback={<p>Opening PDF…</p>}>
            <PdfPreview file={file} />
          </Suspense>
        ) : (
          <p role="status">Loading document…</p>
        ))}
    </section>
  );
}
