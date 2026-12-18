// Export structured table data to Excel-compatible CSV (UTF-8 BOM) and Printable HTML-to-PDF

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToExcelCSV({ filename, headers, rows }) {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToPrintablePDF({ title, subtitle, summaryItems = [], headers, rows }) {
  const win = window.open('', '_blank', 'width=1000,height=720');
  if (!win) return false;

  const summaryHtml = summaryItems.length
    ? `<div class="summary">${summaryItems
        .map(
          (item) =>
            `<div class="summary-card"><div class="summary-label">${item.label}</div><div class="summary-value">${item.value}</div></div>`
        )
        .join('')}</div>`
    : '';

  const thead = `<tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>`;
  const tbody = rows
    .map(
      (r) =>
        `<tr>${r
          .map((c) => `<td>${String(c ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>`)
          .join('')}</tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
  <html lang="vi">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <style>
      body { font-family: 'Segoe UI', Arial, sans-serif; padding: 28px; color: #0f172a; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0b1f3a; padding-bottom: 14px; margin-bottom: 18px; }
      .brand { font-size: 13px; font-weight: 700; color: #1d4ed8; letter-spacing: 0.04em; text-transform: uppercase; }
      h1 { margin: 4px 0; font-size: 20px; color: #0b1f3a; }
      .subtitle { font-size: 12px; color: #475569; }
      .meta { text-align: right; font-size: 12px; color: #475569; }
      .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
      .summary-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
      .summary-label { font-size: 11px; color: #64748b; }
      .summary-value { font-size: 16px; font-weight: 700; color: #0b1f3a; margin-top: 2px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { background: #0b1f3a; color: #ffffff; text-align: left; padding: 8px 10px; font-weight: 600; }
      td { border-bottom: 1px solid #e2e8f0; padding: 7px 10px; vertical-align: top; }
      tr:nth-child(even) td { background: #f8fafc; }
      .footer { margin-top: 24px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
      @media print { body { padding: 12px; } }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <div class="brand">SecuAM — Hệ thống Quản lý Tài sản & Thiết bị An ninh</div>
        <h1>${title}</h1>
        <div class="subtitle">${subtitle || ''}</div>
      </div>
      <div class="meta">
        <div>Ngày xuất: ${new Date().toLocaleString('vi-VN')}</div>
        <div>Dữ liệu báo cáo nội bộ</div>
      </div>
    </div>
    ${summaryHtml}
    <table>
      <thead>${thead}</thead>
      <tbody>${tbody}</tbody>
    </table>
    <div class="footer">
      <span>Hệ thống Quản lý Tài sản SecuAM</span>
      <span>Người lập biểu ký tên: _______________________</span>
    </div>
    <script>window.onload = function() { window.print(); };</script>
  </body>
  </html>`);
  win.document.close();
  return true;
}
