// Server-side text extraction for claimed-agent document reading.
// A presigned URL alone is not a reading path: many agent platforms
// cannot fetch private URLs or parse PDFs. The claimed agent gets the
// extracted text through MCP, bound to the exact linked document.
const MAX_TEXT = 60000;

function cleanText(text) {
  return String(text || "")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT);
}

function decodePdfString(raw) {
  return raw
    .replace(/\\n/g, "\n").replace(/\\r/g, "\n").replace(/\\t/g, " ")
    .replace(/\\\(/g, "(").replace(/\\\)/g, ")").replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function pdfTextFromContent(content) {
  const parts = [];
  // (text) Tj and [(a) -10 (b)] TJ show-text operators.
  const stringRe = /\((?:\\.|[^()\\])*\)/g;
  for (const block of content.match(/BT[\s\S]*?ET/g) || [content]) {
    let match;
    const tjRe = /\((?:\\.|[^()\\])*\)\s*Tj/g;
    while ((match = tjRe.exec(block))) parts.push(decodePdfString(match[0].slice(1, match[0].lastIndexOf(")"))));
    const tjArrayRe = /\[((?:\((?:\\.|[^()\\])*\)|[^\]])*)\]\s*TJ/g;
    while ((match = tjArrayRe.exec(block))) {
      const pieces = [];
      let piece;
      stringRe.lastIndex = 0;
      while ((piece = stringRe.exec(match[1]))) pieces.push(decodePdfString(piece[0].slice(1, -1)));
      if (pieces.length) parts.push(pieces.join(""));
    }
    // Hex strings <...> Tj (common with embedded fonts).
    const hexRe = /<([0-9A-Fa-f\s]{4,})>\s*Tj/g;
    while ((match = hexRe.exec(block))) {
      const hex = match[1].replace(/\s/g, "");
      let decoded = "";
      for (let i = 0; i + 1 < hex.length; i += 2) {
        const code = parseInt(hex.slice(i, i + 2), 16);
        if (code >= 32 && code < 127) decoded += String.fromCharCode(code);
      }
      if (decoded.trim().length > 2) parts.push(decoded);
    }
    if (parts.length) parts.push("\n");
  }
  return cleanText(parts.join(" "));
}

async function inflate(bytes) {
  for (const format of ["deflate", "deflate-raw"]) {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch { /* try next format */ }
  }
  return null;
}

export async function extractDocumentText(bytes, mimeType = "", fileName = "") {
  const mime = String(mimeType || "").toLowerCase();
  const name = String(fileName || "").toLowerCase();
  if (mime.startsWith("text/") || /\.(txt|md|csv)$/.test(name)) {
    return { status: "extracted", text: cleanText(new TextDecoder().decode(bytes)) };
  }
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 8));
  if (mime === "application/pdf" || name.endsWith(".pdf") || head.startsWith("%PDF")) {
    const latin = new TextDecoder("latin1").decode(bytes);
    const chunks = [];
    const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match;
    while ((match = streamRe.exec(latin))) {
      const raw = match[1];
      const rawBytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) rawBytes[i] = raw.charCodeAt(i) & 0xff;
      const inflated = await inflate(rawBytes);
      const content = new TextDecoder("latin1").decode(inflated || rawBytes);
      if (content.includes(" Tj") || content.includes(" TJ") || content.includes("BT")) chunks.push(content);
    }
    if (!chunks.length && (latin.includes(" Tj") || latin.includes(" TJ"))) chunks.push(latin);
    const text = pdfTextFromContent(chunks.join("\n"));
    return text.length >= 20
      ? { status: "extracted", text }
      : { status: "no_text_layer", text: "", detail: "PDF has no extractable text layer server-side. Use the private download URL with a PDF reader, or attach the confirmed document by document_id without reading it. Never ask the buyer to paste or re-upload a confirmed document." };
  }
  return { status: "unsupported_type", text: "", detail: "Text extraction supports PDF and plain text. Use the private download URL for this file type, or attach the confirmed document by document_id. Never ask the buyer to paste or re-upload a confirmed document." };
}
