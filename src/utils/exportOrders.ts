import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  calculateItemsTotalCost,
  getProductPrice,
  REGALIA_PRODUCTS,
  REGALIA_SIZES,
} from '../data/products';
import type { OrderRecord, RegaliaProductId, RegaliaSize } from '../types/regalia';

export type RegaliaMatrix = Record<RegaliaProductId, Record<RegaliaSize, number>>;

export function computeRegaliaMatrix(orders: OrderRecord[]): {
  matrix: RegaliaMatrix;
  productTotals: Record<RegaliaProductId, number>;
  productRevenue: Record<RegaliaProductId, number>;
  sizeTotals: Record<RegaliaSize, number>;
  grandTotal: number;
  grandRevenue: number;
} {
  const matrix: RegaliaMatrix = {
    hood: { L: 0, XL: 0, '2XL': 0, '3XL': 0 },
    sweater: { L: 0, XL: 0, '2XL': 0, '3XL': 0 },
    shirt: { L: 0, XL: 0, '2XL': 0, '3XL': 0 },
    westcoat: { L: 0, XL: 0, '2XL': 0, '3XL': 0 },
  };

  const productTotals: Record<RegaliaProductId, number> = {
    hood: 0,
    sweater: 0,
    shirt: 0,
    westcoat: 0,
  };

  const productRevenue: Record<RegaliaProductId, number> = {
    hood: 0,
    sweater: 0,
    shirt: 0,
    westcoat: 0,
  };

  const sizeTotals: Record<RegaliaSize, number> = {
    L: 0,
    XL: 0,
    '2XL': 0,
    '3XL': 0,
  };

  let grandTotal = 0;
  let grandRevenue = 0;

  for (const order of orders) {
    for (const item of order.items) {
      if (matrix[item.productId] && item.size in matrix[item.productId]) {
        const lineValue = getProductPrice(item.productId) * item.quantity;
        matrix[item.productId][item.size] += item.quantity;
        productTotals[item.productId] += item.quantity;
        productRevenue[item.productId] += lineValue;
        sizeTotals[item.size] += item.quantity;
        grandTotal += item.quantity;
        grandRevenue += lineValue;
      }
    }
  }

  return { matrix, productTotals, productRevenue, sizeTotals, grandTotal, grandRevenue };
}

function formatOrderDate(order: OrderRecord): string {
  if (!order.createdAt) return 'Pending timestamp';
  return order.createdAt.toDate().toISOString().replace('T', ' ').slice(0, 16);
}

function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function escapeXml(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return safe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportOrdersToCsv(orders: OrderRecord[]) {
  const headers = [
    'Order ID',
    'Submitted Date',
    'First Name',
    'Surname',
    'Username',
    'Status',
    'Regalia Product',
    'Size',
    'Quantity',
    'Unit Price ($)',
    'Line Total ($)',
    'Order Total Qty',
    'Order Total ($)',
  ];

  const rows: string[] = [headers.map(sanitizeCsvCell).join(',')];

  for (const order of orders) {
    const dateLabel = formatOrderDate(order);
    const orderTotal = calculateItemsTotalCost(order.items);
    for (const item of order.items) {
      const unitPrice = getProductPrice(item.productId);
      rows.push(
        [
          order.id,
          dateLabel,
          order.firstName,
          order.surname,
          order.username,
          order.status,
          item.productName,
          item.size,
          item.quantity,
          unitPrice,
          unitPrice * item.quantity,
          order.totalQuantity,
          orderTotal,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      );
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(`\uFEFF${rows.join('\r\n')}`, `interact_regalia_orders_${stamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportOrdersToExcel(orders: OrderRecord[]) {
  const { matrix, productTotals, productRevenue, sizeTotals, grandTotal, grandRevenue } =
    computeRegaliaMatrix(orders);

  const cell = (val: string | number, type: 'String' | 'Number' = 'String', styleId?: string) => {
    const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : '';
    return `<Cell${styleAttr}><Data ss:Type="${type}">${escapeXml(val)}</Data></Cell>`;
  };

  const ordersRowsXml = [
    `<Row>${[
      'Order ID',
      'Submitted Date',
      'First Name',
      'Surname',
      'Username',
      'Status',
      'Selected Regalia & Sizes',
      'Total Qty',
      'Total Amount ($)',
    ]
      .map((h) => cell(h, 'String', 'Header'))
      .join('')}</Row>`,
    ...orders.map((order) => {
      const itemsText = order.items
        .map((i) => `${i.productName} (${i.size}) x${i.quantity}`)
        .join('; ');
      const orderTotal = calculateItemsTotalCost(order.items);
      return `<Row>${[
        cell(order.id, 'String'),
        cell(formatOrderDate(order), 'String'),
        cell(order.firstName, 'String'),
        cell(order.surname, 'String'),
        cell(order.username, 'String'),
        cell(order.status, 'String'),
        cell(itemsText, 'String'),
        cell(order.totalQuantity, 'Number'),
        cell(orderTotal, 'Number'),
      ].join('')}</Row>`;
    }),
  ].join('');

  const lineItemsRowsXml = [
    `<Row>${[
      'Order ID',
      'Submitted Date',
      'First Name',
      'Surname',
      'Username',
      'Product',
      'Size',
      'Quantity',
      'Unit Price ($)',
      'Line Total ($)',
      'Status',
    ]
      .map((h) => cell(h, 'String', 'Header'))
      .join('')}</Row>`,
    ...orders.flatMap((order) =>
      order.items.map((item) => {
        const unitPrice = getProductPrice(item.productId);
        return `<Row>${[
          cell(order.id, 'String'),
          cell(formatOrderDate(order), 'String'),
          cell(order.firstName, 'String'),
          cell(order.surname, 'String'),
          cell(order.username, 'String'),
          cell(item.productName, 'String'),
          cell(item.size, 'String'),
          cell(item.quantity, 'Number'),
          cell(unitPrice, 'Number'),
          cell(unitPrice * item.quantity, 'Number'),
          cell(order.status, 'String'),
        ].join('')}</Row>`;
      })
    ),
  ].join('');

  const matrixRowsXml = [
    `<Row>${['Regalia Item', 'Unit Price ($)', ...REGALIA_SIZES, 'Total Quantity', 'Total Value ($)']
      .map((h) => cell(h, 'String', 'Header'))
      .join('')}</Row>`,
    ...REGALIA_PRODUCTS.map(
      (product) =>
        `<Row>${[
          cell(product.name, 'String'),
          cell(product.price, 'Number'),
          ...REGALIA_SIZES.map((s) => cell(matrix[product.id][s], 'Number')),
          cell(productTotals[product.id], 'Number', 'Total'),
          cell(productRevenue[product.id], 'Number', 'Total'),
        ].join('')}</Row>`
    ),
    `<Row>${[
      cell('Total by Size', 'String', 'Total'),
      cell('', 'String', 'Total'),
      ...REGALIA_SIZES.map((s) => cell(sizeTotals[s], 'Number', 'Total')),
      cell(grandTotal, 'Number', 'Total'),
      cell(grandRevenue, 'Number', 'Total'),
    ].join('')}</Row>`,
  ].join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0B2545" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Total">
      <Font ss:Bold="1"/>
      <Interior ss:Color="#EEF2F6" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Submitted Orders">
    <Table>${ordersRowsXml}</Table>
  </Worksheet>
  <Worksheet ss:Name="Itemized Breakdown">
    <Table>${lineItemsRowsXml}</Table>
  </Worksheet>
  <Worksheet ss:Name="Regalia & Size Totals">
    <Table>${matrixRowsXml}</Table>
  </Worksheet>
</Workbook>`;

  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    workbookXml,
    `interact_regalia_orders_${stamp}.xls`,
    'application/vnd.ms-excel;charset=utf-8;'
  );
}

function formatUsernameTag(username: string): string {
  const clean = username.trim().replace(/^@+/, '');
  return clean ? `@${clean}` : '—';
}

function safeFilenameSlug(value: string): string {
  return value
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'member';
}

export function exportSingleOrderPdf(order: OrderRecord) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const orderTotal = calculateItemsTotalCost(order.items);
  const usernameTag = formatUsernameTag(order.username);
  const orderRef = `#${order.id.slice(0, 8).toUpperCase()}`;
  const submittedLabel = formatOrderDate(order);

  // Navy header banner
  doc.setFillColor(11, 37, 69);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('INTERACT CLUB REGALIA ORDER SLIP', 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(186, 230, 253);
  doc.text('Service Above Self  ·  Official Member Order Summary', 14, 21.5);

  // Member Details Panel
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 37, pageWidth - 28, 34, 2, 2, 'FD');

  doc.setTextColor(11, 37, 69);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('MEMBER DETAILS', 19, 44.5);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('First Name:', 19, 52);
  doc.text('Surname:', 19, 59);
  doc.text('Username:', 19, 66);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(order.firstName || '—', 44, 52);
  doc.text(order.surname || '—', 44, 59);
  doc.setTextColor(29, 99, 220);
  doc.text(usernameTag, 44, 66);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Order Reference:', 112, 52);
  doc.text('Submitted Date:', 112, 59);
  doc.text('Order Status:', 112, 66);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(orderRef, 145, 52);
  doc.text(submittedLabel, 145, 59);
  doc.text(order.status, 145, 66);

  // Section heading
  doc.setTextColor(11, 37, 69);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Regalia Wanted', 14, 82);

  autoTable(doc, {
    startY: 86,
    head: [['Regalia Item', 'Size', 'Quantity', 'Unit Price ($)', 'Subtotal ($)']],
    body: order.items.map((item) => {
      const unitPrice = getProductPrice(item.productId);
      return [
        item.productName,
        item.size,
        String(item.quantity),
        `$${unitPrice}`,
        `$${unitPrice * item.quantity}`,
      ];
    }),
    foot: [['Total Regalia Wanted', '', String(order.totalQuantity), '', `$${orderTotal}`]],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      cellPadding: 3.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [11, 37, 69],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [238, 242, 246],
      textColor: [11, 37, 69],
      fontStyle: 'bold',
    },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated by Interact Club Executive Portal on ${new Date().toISOString().slice(0, 10)}`,
    14,
    finalY + 10
  );

  const fileSlug = safeFilenameSlug(order.username || `${order.firstName}_${order.surname}`);
  doc.save(`regalia_order_${fileSlug}_${order.id.slice(0, 8)}.pdf`);
}

export function exportOrdersToPdf(orders: OrderRecord[]) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const { matrix, productTotals, productRevenue, sizeTotals, grandTotal, grandRevenue } =
    computeRegaliaMatrix(orders);

  // Navy header bar
  doc.setFillColor(11, 37, 69);
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('INTERACT CLUB — MEMBER REGALIA ORDERS REPORT', 14, 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(186, 230, 253);
  doc.text(
    `Service Above Self  ·  Generated ${new Date().toISOString().slice(0, 10)}  ·  ${orders.length} Orders  ·  ${grandTotal} Items  ·  Total Value $${grandRevenue}`,
    14,
    19.5
  );

  doc.setTextColor(11, 37, 69);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Member Details, Usernames & Regalia Wanted', 14, 34);

  autoTable(doc, {
    startY: 38,
    head: [
      [
        '#',
        'First Name',
        'Surname',
        'Username',
        'Regalia Wanted (Item · Size · Qty)',
        'Qty',
        'Amount ($)',
        'Status',
        'Date',
      ],
    ],
    body: orders.map((order, idx) => {
      const regaliaList = order.items
        .map((i) => `${i.productName.replace(/^Club /, '')} (${i.size} x${i.quantity})`)
        .join(', ');
      const totalCost = calculateItemsTotalCost(order.items);
      return [
        String(idx + 1),
        order.firstName || '—',
        order.surname || '—',
        formatUsernameTag(order.username),
        regaliaList,
        String(order.totalQuantity),
        `$${totalCost}`,
        order.status,
        formatOrderDate(order),
      ];
    }),
    theme: 'striped',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [11, 37, 69],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 26 },
      2: { cellWidth: 28 },
      3: { cellWidth: 32, textColor: [29, 99, 220] },
      4: { cellWidth: 88 },
      5: { cellWidth: 14, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 22, halign: 'center' },
      8: { cellWidth: 27 },
    },
    margin: { left: 14, right: 14 },
  });

  const afterOrdersY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  const pageHeight = doc.internal.pageSize.getHeight();

  let matrixStartY = afterOrdersY + 12;
  if (matrixStartY + 55 > pageHeight) {
    doc.addPage();
    matrixStartY = 18;
  }

  doc.setTextColor(11, 37, 69);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Regalia & Size Quantity Matrix', 14, matrixStartY);

  autoTable(doc, {
    startY: matrixStartY + 4,
    head: [['Regalia Item', 'Price ($)', ...REGALIA_SIZES, 'Total Qty', 'Total Value ($)']],
    body: REGALIA_PRODUCTS.map((product) => [
      product.name,
      `$${product.price}`,
      ...REGALIA_SIZES.map((s) => String(matrix[product.id][s])),
      String(productTotals[product.id]),
      `$${productRevenue[product.id]}`,
    ]),
    foot: [
      [
        'Total by Size',
        '—',
        ...REGALIA_SIZES.map((s) => String(sizeTotals[s])),
        String(grandTotal),
        `$${grandRevenue}`,
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 3,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [11, 37, 69],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [238, 242, 246],
      textColor: [11, 37, 69],
      fontStyle: 'bold',
    },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`interact_regalia_orders_${stamp}.pdf`);
}

