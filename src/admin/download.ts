export function download(filename: string, text: string | Blob, type = "text/plain") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    text instanceof Blob ? text : new Blob([text], { type: type + ";charset=utf-8" }),
  );
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
