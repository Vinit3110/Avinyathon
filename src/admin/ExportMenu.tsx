import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, FileText, Table2 } from "lucide-react";
import { csv } from "./model";
import { download } from "./download";

const formats = [
  ["xlsx", "Excel workbook", FileSpreadsheet],
  ["docx", "Word report", FileText],
  ["csv", "CSV file", Table2],
] as const;

async function excel(title: string, values: string[][]) {
  const { default: write } = await import("write-excel-file/universal-single-thread");
  const columns = values[0].map((label, i) => ({
    width: Math.min(52, Math.max(15, label.length + 6, ...values.slice(1).map((row) => row[i].length + 4))),
  }));
  return write(
    values.map((row, i) =>
      row.map((value, j) => ({
        value: i && value && ["Statements", "Fee (INR)"].includes(values[0][j]) ? Number(value) : value,
        wrap: true,
        alignVertical: "center" as const,
        backgroundColor: i === 0 ? "#25345F" : i % 2 ? "#FFFFFF" : "#F2F5FC",
        color: i === 0 ? "#FFFFFF" : "#182338",
        ...(i === 0 ? { fontWeight: "bold" as const } : {}),
      })),
    ),
    {
      sheet: title,
      columns,
      stickyRowsCount: 1,
      autoFilter: { from: { row: 1, column: 1 }, to: { row: values.length, column: columns.length } },
      showGridLines: false,
    },
  ).toBlob();
}

async function word(title: string, label: string, [headers, ...records]: string[][]) {
  const { Document, Packer, Paragraph, TextRun, Footer, PageNumber, AlignmentType } = await import("docx");
  const generated = new Date().toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const heading = headers[0] === "Industry" ? 0 : 1;
  const doc = new Document({
    creator: "KBT Avinyathon",
    title,
    sections: [
      {
        properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    children: ["Avinyathon 2027   /   " + label + "    •    ", PageNumber.CURRENT],
                    color: "64748B",
                    size: 18,
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "KBT AVINYATHON 2027     /     " + label.toUpperCase(),
                bold: true,
                color: "5445B7",
                size: 20,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 140, after: 80 },
            children: [new TextRun({ text: title, bold: true, size: 42, color: "192747" })],
          }),
          new Paragraph({
            spacing: { after: 220 },
            children: [
              new TextRun({
                text:
                  records.length + " record" + (records.length === 1 ? "" : "s") + "    •    " + generated,
                color: "526182",
              }),
            ],
          }),
          ...records.flatMap((row, i) => [
            new Paragraph({
              keepNext: true,
              spacing: { before: 240, after: 100 },
              children: [
                new TextRun({ text: i + 1 + ".  " + row[heading], bold: true, color: "4343AA", size: 26 }),
              ],
            }),
            ...row.flatMap((value, j) =>
              j === heading
                ? []
                : [
                    new Paragraph({
                      spacing: { after: 60 },
                      keepLines: true,
                      children: [
                        new TextRun({ text: headers[j] + "   ", bold: true, color: "34435D", size: 21 }),
                        ...value.split(/\r?\n/).map(
                          (line, k) =>
                            new TextRun({
                              text: line || "—",
                              break: k ? 1 : 0,
                              size: 21,
                              color: "24304A",
                            }),
                        ),
                      ],
                    }),
                  ],
            ),
          ]),
        ],
      },
    ],
  });
  return Packer.toBlob(doc);
}

type Props = {
  report?: boolean;
  outreach?: boolean;
  title: string;
  section: string;
  count: number;
  rows: () => string[][];
};
export function ExportMenu({ report = false, outreach = false, title, section, count, rows }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  async function save(format: (typeof formats)[number][0]) {
    menu.current.open = false;
    setBusy(true);
    setError(false);
    try {
      const label = outreach
        ? "Faculty visits"
        : report
          ? (import.meta.env.MODE === "sandbox" || import.meta.env.MODE === "staging")
            ? "Sandbox report"
            : "Committee report"
          : "Demo report";
      const values = rows().map((row) =>
        row.map((cell) =>
          Array.from(String(cell ?? ""))
            .filter((c) => c >= " " || "\n\t\r".includes(c))
            .join(""),
        ),
      );
      const contents =
        format === "csv"
          ? csv(values)
          : format === "xlsx"
            ? await excel(title, values)
            : await word(title, label, values);
      if (!menu.current) return;
      download(
        "avinyathon-" +
          (outreach
            ? "faculty-"
            : report
              ? (import.meta.env.MODE === "sandbox" || import.meta.env.MODE === "staging")
                ? "sandbox-"
                : "2027-"
              : "demo-") +
          section +
          "." +
          format,
        contents,
        "text/csv",
      );
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="exports">
      <details
        ref={menu}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            menu.current.open = false;
            menu.current.querySelector("summary").focus();
          }
        }}
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
        }}
      >
        <summary
          className="primary"
          aria-disabled={!count || busy}
          onClick={(e) => {
            if (!count || busy) e.preventDefault();
          }}
        >
          <Download />
          {busy ? "Preparing…" : "Export"}
        </summary>
        <div className="choices panel">
          <small>
            {count} matching {count === 1 ? "record" : "records"}
          </small>
          {formats.map(([format, label, Icon]) => (
            <button key={format} disabled={!count || busy} onClick={() => save(format)}>
              <Icon />
              {label}
              <small>.{format}</small>
            </button>
          ))}
        </div>
      </details>
      {error && <p role="alert">Export failed. Retry or choose CSV.</p>}
    </div>
  );
}
