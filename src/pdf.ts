/**
 * Minimal dependency-free PDF 1.4 writer that embeds a JPEG canvas snapshot
 * and optionally draws print cut marks at slot boundaries.
 */
export function buildPdf(
  jpeg: Uint8Array,
  imageWidth: number,
  imageHeight: number,
  cutMarks: boolean,
  cutYs: readonly number[] = []
): Uint8Array {
  const encoder = new TextEncoder();
  const pageWidth = imageHeight > imageWidth * 1.5 ? 180 : 288; // 2.5in strip / 4in sheet
  const pageHeight = Math.round((pageWidth * imageHeight) / imageWidth);

  const parts: string[] = [
    "%PDF-1.4\n",
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      "/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
  ];

  const chunks: Uint8Array[] = parts.map((p) => encoder.encode(p));
  let offset = chunks.reduce((sum, c) => sum + c.length, 0);

  const imgDict =
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`;
  const imgDictBytes = encoder.encode(imgDict);
  chunks.push(imgDictBytes, jpeg, encoder.encode("\nendstream\nendobj\n"));
  offset += imgDictBytes.length + jpeg.length + "\nendstream\nendobj\n".length;

  const content = [
    "q",
    `${pageWidth} 0 0 ${pageHeight} 0 0 cm`,
    "/Im0 Do",
    "Q",
  ];
  if (cutMarks && cutYs.length) {
    content.push("0.5 w 0.45 G");
    for (const ratio of cutYs) {
      const y = +(pageHeight * (1 - ratio)).toFixed(2);
      if (y < 8 || y > pageHeight - 8) continue;
      content.push(`4 ${y} m 14 ${y} l S`);
      content.push(`${pageWidth - 14} ${y} m ${pageWidth - 4} ${y} l S`);
    }
  }
  const stream = content.join("\n") + "\n";
  const contentDict = `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`;
  const contentBytes = encoder.encode(contentDict);
  chunks.push(contentBytes);
  const obj5Offset = offset;
  const headerLen = chunks[0]!.length;
  const offsets = [
    headerLen,
    headerLen + chunks[1]!.length,
    headerLen + chunks[1]!.length + chunks[2]!.length,
    headerLen + chunks[1]!.length + chunks[2]!.length + chunks[3]!.length,
    headerLen + chunks[1]!.length + chunks[2]!.length + chunks[3]!.length + imgDictBytes.length,
    obj5Offset,
  ];
  const xrefOffset = obj5Offset + contentBytes.length;
  const trailer =
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(encoder.encode(trailer));
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
