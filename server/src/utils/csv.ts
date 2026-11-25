// Prefix cells starting with spreadsheet formula triggers (OWASP / CWE-1236).
const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);

  if (FORMULA_TRIGGER_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildCsvDocument(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}\r\n`;
}
