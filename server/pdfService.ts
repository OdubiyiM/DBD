import PDFDocument from 'pdfkit';

export interface PdfLineItem {
  name: string;
  description?: string;
  quantity: number;
  unitAmountKobo: number;
  lineTotalKobo: number;
}

export interface PdfBillingDocumentInput {
  docType: 'invoice' | 'receipt';
  invoiceNumber: string;
  quoteRef: string;
  paymentStage: string;
  status: string;
  mode: 'test' | 'live';
  issuedAt: string;
  dueDate?: string | null;
  customerName: string;
  customerContactName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  lineItems: PdfLineItem[];
  amountDueKobo: number;
  amountPaidKobo: number;
  balanceKobo: number;
  note?: string;
  paymentRef?: string | null;
  receiptNumber?: string | null;
  verifiedAt?: string | null;
  verificationSource?: string | null;
}

function formatNgnAscii(kobo: number): string {
  const naira = (Number(kobo) || 0) / 100;
  return `NGN ${naira.toLocaleString('en-US', {
    minimumFractionDigits: kobo % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateLagos(iso: string | null | undefined): string {
  if (!iso) return 'Upon receipt';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    return new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      dateStyle: 'medium',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function formatTimestampLagos(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    return (
      new Intl.DateTimeFormat('en-NG', {
        timeZone: 'Africa/Lagos',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(d) + ' WAT'
    );
  } catch {
    return d.toISOString();
  }
}

function cleanText(val: unknown, fallback = ''): string {
  const s = String(val ?? '')
    .replace(/\u20A6/g, 'NGN ')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .trim();
  return s || fallback;
}

export async function generateBillingPdfBuffer(input: PdfBillingDocumentInput): Promise<Buffer> {
  if (input.docType === 'receipt' && (input.status !== 'paid' || !input.receiptNumber)) {
    throw new Error('Cannot generate a receipt PDF for an unpaid or unverified invoice.');
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      info: {
        Title:
          input.docType === 'receipt'
            ? `${input.receiptNumber} - Dara Digital Build`
            : `${input.invoiceNumber} - Dara Digital Build`,
        Author: 'Dara Digital Build',
        Subject:
          input.docType === 'receipt'
            ? `Payment Receipt ${input.receiptNumber}`
            : `Project Invoice ${input.invoiceNumber}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: unknown) => reject(err));

    const pageWidth = doc.page.width - 88; // 44 left + 44 right
    const leftX = 44;
    const rightX = leftX + pageWidth;
    let y = 40;

    // Test Mode Banner (if test mode)
    if (input.mode === 'test') {
      doc.save();
      doc.roundedRect(leftX, y, pageWidth, 24, 6).fill('#FEF3C7');
      doc
        .fillColor('#92400E')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(
          'TEST MODE DOCUMENT — SANDBOX VERIFICATION ONLY (NO REAL FINANCIAL CHARGE)',
          leftX + 10,
          y + 8,
          { width: pageWidth - 20, align: 'center' },
        );
      doc.restore();
      y += 34;
    }

    // Navy Header Card
    doc.save();
    doc.roundedRect(leftX, y, pageWidth, 86, 10).fill('#101827');
    doc
      .fillColor('#38BDF8')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('DARA DIGITAL BUILD · BUILD. TRANSFORM. GROW.', leftX + 18, y + 16);
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text('<D> Dara Digital Build', leftX + 18, y + 31);
    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(9)
      .text('Nigeria · Remote services · odubiyidarasimi.work@gmail.com · 0806 398 8299', leftX + 18, y + 58);

    const badgeText =
      input.docType === 'receipt'
        ? input.mode === 'test'
          ? 'VERIFIED TEST RECEIPT'
          : 'VERIFIED PAYMENT RECEIPT'
        : input.mode === 'test'
          ? 'APPROVED TEST INVOICE'
          : 'PROJECT INVOICE';
    const docNumber = input.docType === 'receipt' ? cleanText(input.receiptNumber) : cleanText(input.invoiceNumber);

    doc
      .fillColor(input.docType === 'receipt' ? '#34D399' : '#38BDF8')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text(badgeText, leftX + 18, y + 16, { width: pageWidth - 36, align: 'right' });
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(15)
      .text(docNumber, leftX + 18, y + 32, { width: pageWidth - 36, align: 'right' });
    doc
      .fillColor('#CBD5E1')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(`STATUS: ${cleanText(input.status).toUpperCase()}`, leftX + 18, y + 58, {
        width: pageWidth - 36,
        align: 'right',
      });
    doc.restore();
    y += 104;

    // 3-Column Details Block
    const colW = (pageWidth - 20) / 3;
    const detailBoxH = 92;
    for (let i = 0; i < 3; i++) {
      doc.save();
      doc
        .roundedRect(leftX + i * (colW + 10), y, colW, detailBoxH, 8)
        .fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.restore();
    }

    // Col 1: Billed To
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('BILLED TO', leftX + 10, y + 10);
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(cleanText(input.customerName, 'Approved Client'), leftX + 10, y + 24, { width: colW - 20 });
    const contactLines = [
      input.customerContactName ? `Attn: ${cleanText(input.customerContactName)}` : '',
      input.customerEmail ? cleanText(input.customerEmail) : '',
      input.customerPhone ? cleanText(input.customerPhone) : '',
    ]
      .filter(Boolean)
      .join('\n');
    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(8.5)
      .text(contactLines || 'Verified client contact on file', leftX + 10, y + 40, { width: colW - 20 });

    // Col 2: Document & Project
    const c2X = leftX + colW + 10;
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('DOCUMENT DETAILS', c2X + 10, y + 10);
    const docDetails = [
      `Invoice: ${cleanText(input.invoiceNumber)}`,
      input.docType === 'receipt' && input.receiptNumber ? `Receipt: ${cleanText(input.receiptNumber)}` : '',
      `Quote Ref: ${cleanText(input.quoteRef, 'Approved')}`,
      `Stage: ${cleanText(input.paymentStage, 'Project Milestone')}`,
    ]
      .filter(Boolean)
      .join('\n');
    doc.fillColor('#0F172A').font('Helvetica').fontSize(8.5).text(docDetails, c2X + 10, y + 25, { width: colW - 20 });

    // Col 3: Dates & Provider Reference
    const c3X = leftX + 2 * (colW + 10);
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8).text('DATES & VERIFICATION', c3X + 10, y + 10);
    const dateDetails = [
      `Issued: ${formatDateLagos(input.issuedAt)}`,
      `Due Date: ${input.dueDate ? formatDateLagos(input.dueDate) : 'Upon receipt'}`,
      input.paymentRef ? `Ref: ${cleanText(input.paymentRef)}` : '',
      input.docType === 'receipt' && input.verifiedAt ? `Verified: ${formatTimestampLagos(input.verifiedAt)}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    doc.fillColor('#0F172A').font('Helvetica').fontSize(8.5).text(dateDetails, c3X + 10, y + 25, { width: colW - 20 });

    y += detailBoxH + 20;

    // Table Header
    const drawTableHeader = (topY: number) => {
      doc.save();
      doc.roundedRect(leftX, topY, pageWidth, 24, 5).fill('#F1F5F9');
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(8.5);
      doc.text('ITEM & SCOPE DESCRIPTION', leftX + 10, topY + 8, { width: 250 });
      doc.text('QTY', leftX + 270, topY + 8, { width: 40, align: 'right' });
      doc.text('UNIT (NGN)', leftX + 320, topY + 8, { width: 90, align: 'right' });
      doc.text('TOTAL (NGN)', leftX + 415, topY + 8, { width: pageWidth - 425, align: 'right' });
      doc.restore();
      return topY + 28;
    };

    y = drawTableHeader(y);

    const items = input.lineItems.length > 0 ? input.lineItems : [
      {
        name: cleanText(input.paymentStage, 'Website Development Service'),
        description: '',
        quantity: 1,
        unitAmountKobo: input.amountDueKobo,
        lineTotalKobo: input.amountDueKobo,
      },
    ];

    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const itemTitle = cleanText(it.name, `Item ${idx + 1}`);
      const itemDesc = cleanText(it.description || '');
      const titleH = doc.font('Helvetica-Bold').fontSize(9.5).heightOfString(itemTitle, { width: 250 });
      const descH = itemDesc ? doc.font('Helvetica').fontSize(8).heightOfString(itemDesc, { width: 250 }) : 0;
      const rowH = Math.max(28, titleH + (descH ? descH + 4 : 0) + 12);

      if (y + rowH > doc.page.height - 150) {
        doc.addPage();
        y = 44;
        y = drawTableHeader(y);
      }

      if (idx % 2 === 1) {
        doc.save();
        doc.rect(leftX, y, pageWidth, rowH).fill('#FAFCFF');
        doc.restore();
      }

      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(itemTitle, leftX + 10, y + 6, { width: 250 });
      if (itemDesc) {
        doc
          .fillColor('#64748B')
          .font('Helvetica')
          .fontSize(8)
          .text(itemDesc, leftX + 10, y + 6 + titleH + 2, { width: 250 });
      }
      doc
        .fillColor('#0F172A')
        .font('Helvetica')
        .fontSize(9)
        .text(String(it.quantity), leftX + 270, y + 7, { width: 40, align: 'right' });
      doc.text(formatNgnAscii(it.unitAmountKobo), leftX + 320, y + 7, { width: 90, align: 'right' });
      doc
        .font('Helvetica-Bold')
        .text(formatNgnAscii(it.lineTotalKobo), leftX + 415, y + 7, { width: pageWidth - 425, align: 'right' });

      doc.save();
      doc
        .moveTo(leftX, y + rowH)
        .lineTo(rightX, y + rowH)
        .strokeColor('#E2E8F0')
        .lineWidth(0.75)
        .stroke();
      doc.restore();

      y += rowH;
    }

    y += 16;
    if (y + 110 > doc.page.height - 60) {
      doc.addPage();
      y = 44;
    }

    // Totals Summary Box
    const totalsW = 240;
    const totalsX = rightX - totalsW;
    doc.save();
    doc.roundedRect(totalsX, y, totalsW, 82, 8).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.restore();

    doc.fillColor('#475569').font('Helvetica').fontSize(9).text('Amount Due', totalsX + 14, y + 12);
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(formatNgnAscii(input.amountDueKobo), totalsX + 14, y + 12, { width: totalsW - 28, align: 'right' });

    doc.fillColor('#475569').font('Helvetica').fontSize(9).text('Amount Paid', totalsX + 14, y + 32);
    doc
      .fillColor(input.amountPaidKobo > 0 ? '#065F46' : '#0F172A')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(formatNgnAscii(input.amountPaidKobo), totalsX + 14, y + 32, { width: totalsW - 28, align: 'right' });

    doc.save();
    doc
      .moveTo(totalsX + 12, y + 52)
      .lineTo(totalsX + totalsW - 12, y + 52)
      .strokeColor('#101827')
      .lineWidth(1.2)
      .stroke();
    doc.restore();

    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10).text('Balance Due', totalsX + 14, y + 60);
    doc
      .fillColor('#0369A1')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(formatNgnAscii(input.balanceKobo), totalsX + 14, y + 60, { width: totalsW - 28, align: 'right' });

    // Optional note beside totals
    if (input.note && cleanText(input.note)) {
      doc
        .fillColor('#64748B')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('NOTES', leftX, y + 4, { width: pageWidth - totalsW - 20 });
      doc
        .fillColor('#334155')
        .font('Helvetica')
        .fontSize(8.5)
        .text(cleanText(input.note), leftX, y + 18, { width: pageWidth - totalsW - 20 });
    }

    y += 100;

    // Footer Verification Notice
    doc.save();
    doc
      .moveTo(leftX, y)
      .lineTo(rightX, y)
      .strokeColor('#E2E8F0')
      .lineWidth(0.75)
      .stroke();
    doc.restore();

    const footerMsg =
      input.docType === 'receipt'
        ? input.mode === 'test'
          ? `Verified Paystack Test Receipt (${cleanText(input.verificationSource, 'server_verified')}). No real charge occurred.`
          : `Official payment receipt issued after server-side Paystack verification (${cleanText(input.verificationSource, 'server_verified')}).`
        : input.mode === 'test'
          ? 'Test invoice issued by Dara Digital Build Studio. No real financial charge is due on test invoices.'
          : 'Please pay using the private Paystack invoice link provided by Dara Digital Build. Card details are handled exclusively by Paystack.';

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(8.5)
      .text(footerMsg, leftX, y + 12, { width: pageWidth });

    doc.end();
  });
}

export async function generateInvoicePdfBuffer(
  input: Omit<PdfBillingDocumentInput, 'docType'>,
): Promise<Buffer> {
  return generateBillingPdfBuffer({ ...input, docType: 'invoice' });
}

export async function generateReceiptPdfBuffer(
  input: Omit<PdfBillingDocumentInput, 'docType'>,
): Promise<Buffer> {
  return generateBillingPdfBuffer({ ...input, docType: 'receipt' });
}

export interface PdfRequestAcknowledgementInput {
  reference: string;
  createdAt: string;
  businessName: string;
  contactName: string;
  contactInfo: string;
  planId: string;
  existingUrl?: string | null;
  targetDate?: string | null;
  desiredFeatures: string[];
  brief: string;
}

function splitParagraphForPdf(
  doc: InstanceType<typeof PDFDocument>,
  text: string,
  width: number,
  maxBlockHeight: number,
): string[] {
  if (doc.heightOfString(text, { width, lineGap: 3 }) <= maxBlockHeight) {
    return [text];
  }
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && doc.heightOfString(candidate, { width, lineGap: 3 }) > maxBlockHeight) {
      chunks.push(current);
      current = word;
    } else if (!current && doc.heightOfString(word, { width, lineGap: 3 }) > maxBlockHeight) {
      // Break an extraordinarily long unbroken token cleanly
      let slice = '';
      for (const ch of word) {
        if (slice && doc.heightOfString(slice + ch, { width, lineGap: 3 }) > maxBlockHeight) {
          chunks.push(slice);
          slice = ch;
        } else {
          slice += ch;
        }
      }
      current = slice;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

export async function generateRequestAcknowledgementPdfBuffer(
  input: PdfRequestAcknowledgementInput,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const safeRef = cleanText(input.reference, 'DBD-INQ');
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      info: {
        Title: `${safeRef} Request Acknowledgement - Dara Digital Build`,
        Author: 'Dara Digital Build',
        Subject: `Website Project Request Acknowledgement (${safeRef})`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: unknown) => reject(err));

    const marginX = 44;
    const pageWidth = doc.page.width - marginX * 2;
    const rightX = marginX + pageWidth;
    const bottomLimit = doc.page.height - 52;
    let pageNumber = 1;
    let y = 40;

    const addContinuedPage = () => {
      doc.addPage();
      pageNumber += 1;
      y = 40;
      doc.save();
      doc.roundedRect(marginX, y, pageWidth, 26, 6).fill('#101827');
      doc
        .fillColor('#38BDF8')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(`DARA DIGITAL BUILD · REQUEST ACKNOWLEDGEMENT · ${safeRef}`, marginX + 12, y + 9, {
          width: pageWidth - 90,
        });
      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(8)
        .text(`Page ${pageNumber}`, marginX + 12, y + 9, {
          width: pageWidth - 24,
          align: 'right',
        });
      doc.restore();
      y += 38;
    };

    const ensureSpace = (neededHeight: number) => {
      if (y + neededHeight > bottomLimit) {
        addContinuedPage();
      }
    };

    // Midnight Navy & Electric Blue Header Banner
    const headerLeftW = Math.floor(pageWidth * 0.56);
    const headerRightX = marginX + headerLeftW + 12;
    const headerRightW = pageWidth - headerLeftW - 30;
    doc.save();
    doc.roundedRect(marginX, y, pageWidth, 98, 10).fill('#101827');
    doc
      .fillColor('#38BDF8')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('DARA DIGITAL BUILD · REQUEST ACKNOWLEDGEMENT', marginX + 18, y + 15, { width: headerLeftW });
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(17.5)
      .text('<D> Dara Digital Build', marginX + 18, y + 31, { width: headerLeftW });
    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(8)
      .text('Nigeria · Remote · odubiyidarasimi.work@gmail.com · 0806 398 8299', marginX + 18, y + 57, {
        width: headerLeftW,
      });
    doc
      .fillColor('#94A3B8')
      .font('Helvetica')
      .fontSize(7.5)
      .text('Structured intake copy — stored in DBD Studio Owner Workspace', marginX + 18, y + 77, {
        width: headerLeftW,
      });

    doc
      .fillColor('#38BDF8')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('REFERENCE NUMBER', headerRightX, y + 15, { width: headerRightW, align: 'right' });
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(13.5)
      .text(safeRef, headerRightX, y + 30, { width: headerRightW, align: 'right' });
    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(7.8)
      .text(`Submitted: ${formatTimestampLagos(input.createdAt)}`, headerRightX, y + 56, {
        width: headerRightW,
        align: 'right',
      });
    doc.restore();
    y += 108;

    // Prominent Non-Invoice / Non-Receipt Classification Notice
    const noticeText =
      'REQUEST ACKNOWLEDGEMENT — NOT AN INVOICE OR PAYMENT RECEIPT. No payment is due or collected from this document.';
    doc.font('Helvetica-Bold').fontSize(8.5);
    const noticeH = Math.max(28, doc.heightOfString(noticeText, { width: pageWidth - 24 }) + 14);
    doc.save();
    doc.roundedRect(marginX, y, pageWidth, noticeH, 7).fillAndStroke('#EFF6FF', '#93C5FD');
    doc.fillColor('#0369A1').text(noticeText, marginX + 12, y + 7, {
      width: pageWidth - 24,
      align: 'center',
    });
    doc.restore();
    y += noticeH + 16;

    // Section Title: Request Summary
    ensureSpace(34);
    doc
      .fillColor('#101827')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text('PROJECT REQUEST DETAILS', marginX, y);
    y += 16;

    const labelColW = 148;
    const valColX = marginX + labelColW + 14;
    const valColW = pageWidth - labelColW - 26;

    const featuresText =
      Array.isArray(input.desiredFeatures) && input.desiredFeatures.length > 0
        ? input.desiredFeatures.map((f) => `- ${cleanText(f)}`).join('\n')
        : 'None selected';

    const detailRows: Array<{ label: string; value: string; accent?: boolean }> = [
      { label: 'Request Reference', value: safeRef, accent: true },
      { label: 'Submitted (WAT)', value: `${formatTimestampLagos(input.createdAt)} (${cleanText(input.createdAt)})` },
      { label: 'Requested Plan Tier', value: `${cleanText(input.planId, 'Basic')} (starting estimate tier — subject to owner review)`, accent: true },
      { label: 'Business / Brand', value: cleanText(input.businessName, '—') },
      { label: 'Contact Name', value: cleanText(input.contactName, '—') },
      { label: 'Email / Phone', value: cleanText(input.contactInfo, '—') },
      { label: 'Existing Website', value: cleanText(input.existingUrl, 'None provided') },
      { label: 'Target Launch Date', value: cleanText(input.targetDate, 'Flexible') },
      { label: 'Desired Features', value: featuresText },
    ];

    // Top border of details table
    doc.save();
    doc.moveTo(marginX, y).lineTo(rightX, y).strokeColor('#CBD5E1').lineWidth(1).stroke();
    doc.restore();

    for (let i = 0; i < detailRows.length; i++) {
      const row = detailRows[i];
      doc.font('Helvetica-Bold').fontSize(8.5);
      const labelH = doc.heightOfString(row.label, { width: labelColW });
      doc.font(row.accent ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5);
      const valH = doc.heightOfString(row.value, { width: valColW, lineGap: 2 });
      const rowH = Math.max(26, Math.max(labelH, valH) + 14);

      if (y + rowH > bottomLimit) {
        addContinuedPage();
        doc.save();
        doc.moveTo(marginX, y).lineTo(rightX, y).strokeColor('#CBD5E1').lineWidth(1).stroke();
        doc.restore();
      }

      doc.save();
      doc.rect(marginX, y, pageWidth, rowH).fill(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
      doc
        .moveTo(marginX, y + rowH)
        .lineTo(rightX, y + rowH)
        .strokeColor('#E2E8F0')
        .lineWidth(0.75)
        .stroke();
      doc.restore();

      doc
        .fillColor('#64748B')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(row.label, marginX + 10, y + 7, { width: labelColW });

      doc
        .fillColor(row.accent ? '#0369A1' : '#0F172A')
        .font(row.accent ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9.5)
        .text(row.value, valColX, y + 7, { width: valColW, lineGap: 2 });

      y += rowH;
    }

    y += 18;

    // Section: Project Brief (supports multi-page wrapped flow with zero cropping)
    ensureSpace(44);
    doc
      .fillColor('#101827')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text('PROJECT BRIEF & SCOPE NOTES', marginX, y);
    y += 16;

    const briefInnerX = marginX + 14;
    const briefInnerW = pageWidth - 24;
    const rawBrief = cleanText(input.brief, 'No additional brief provided.');
    const rawParagraphs = rawBrief.split(/\r?\n/);

    doc.font('Helvetica').fontSize(9.5);
    const maxChunkHeight = Math.max(180, bottomLimit - 140);
    const wrappedParagraphs: string[] = [];
    for (const para of rawParagraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        wrappedParagraphs.push('');
        continue;
      }
      const chunksForPara = splitParagraphForPdf(doc, trimmed, briefInnerW, maxChunkHeight);
      wrappedParagraphs.push(...chunksForPara);
    }

    for (const block of wrappedParagraphs) {
      if (block === '') {
        if (y + 8 <= bottomLimit) y += 8;
        continue;
      }
      doc.font('Helvetica').fontSize(9.5);
      const blockH = doc.heightOfString(block, { width: briefInnerW, lineGap: 3 });
      const paddedH = blockH + 8;

      if (y + paddedH > bottomLimit) {
        addContinuedPage();
        doc
          .fillColor('#64748B')
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text('PROJECT BRIEF & SCOPE NOTES (CONTINUED)', marginX, y);
        y += 16;
      }

      doc.save();
      doc.rect(marginX, y, pageWidth, paddedH).fill('#F8FAFC');
      doc.rect(marginX, y, 3.5, paddedH).fill('#38BDF8');
      doc.restore();

      doc
        .fillColor('#0F172A')
        .font('Helvetica')
        .fontSize(9.5)
        .text(block, briefInnerX, y + 4, { width: briefInnerW, lineGap: 3 });

      y += paddedH;
    }

    y += 18;

    // Section: Next Step (Owner Review & Approval Process)
    const nextStepTitle = 'NEXT STEP — OWNER REVIEW & APPROVAL';
    const nextStepBody =
      'Dara Digital Build will review your project request, confirm deliverables, timeline, and agreed pricing directly with you, and issue a separate owner-approved invoice (and private Paystack link if applicable) only once scope and terms are approved. This acknowledgement confirms submission receipt only.';
    doc.font('Helvetica').fontSize(9);
    const nextStepBodyH = doc.heightOfString(nextStepBody, { width: pageWidth - 28, lineGap: 2.5 });
    const nextStepBoxH = nextStepBodyH + 34;

    ensureSpace(nextStepBoxH + 36);
    doc.save();
    doc.roundedRect(marginX, y, pageWidth, nextStepBoxH, 8).fillAndStroke('#F1F5F9', '#CBD5E1');
    doc.restore();

    doc
      .fillColor('#101827')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(nextStepTitle, marginX + 14, y + 10, { width: pageWidth - 28 });
    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(9)
      .text(nextStepBody, marginX + 14, y + 24, { width: pageWidth - 28, lineGap: 2.5 });

    y += nextStepBoxH + 14;

    // Document Footer
    doc.save();
    doc
      .moveTo(marginX, y)
      .lineTo(rightX, y)
      .strokeColor('#E2E8F0')
      .lineWidth(0.75)
      .stroke();
    doc.restore();

    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `REQUEST ACKNOWLEDGEMENT — NOT AN INVOICE OR PAYMENT RECEIPT · Reference ${safeRef} · Dara Digital Build`,
        marginX,
        y + 8,
        { width: pageWidth, align: 'center' },
      );

    doc.end();
  });
}
