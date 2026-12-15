import PDFDocument from 'pdfkit';
import type { Agreement } from '@nestville/shared';

export const DISCLAIMER = 'This is a digital record of agreed terms, not a registered rental deed.';

const PURPLE = '#6b21a8';
const GREY = '#4b5563';
const inr = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`;
const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
const dateTime = (iso: string) =>
  `${new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })} IST`;

/**
 * Renders the agreement as an A4 PDF. Uses only the built-in Helvetica font, so amounts are
 * written "Rs." (the ₹ sign isn't in the standard PDF fonts).
 */
export function renderAgreementPdf(a: Agreement): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 56,
      info: {
        Title: `Nestville rental agreement ${a.id}`,
        Author: 'Nestville',
        Subject: `${a.property.title}, ${a.property.locality}`,
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const width = doc.page.width - 112;
    const draft = a.status !== 'signed';

    doc.fillColor(PURPLE).font('Helvetica-Bold').fontSize(22).text('Nestville');
    doc
      .fillColor(GREY)
      .font('Helvetica')
      .fontSize(9)
      .text('Broker-free PGs, messes and flats near your college or office');
    doc.moveDown(0.6);
    doc
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('Rental Agreement (Leave and Licence Terms)');
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(GREY)
      .text(`Agreement ID: ${a.id}    Status: ${a.status.toUpperCase()}`);
    if (draft) {
      doc
        .moveDown(0.3)
        .fillColor('#b91c1c')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('DRAFT: not yet signed by both parties.');
    }
    doc.moveDown(0.8);

    const section = (title: string) => {
      doc.moveDown(0.6).fillColor(PURPLE).font('Helvetica-Bold').fontSize(12).text(title);
      doc
        .moveTo(doc.x, doc.y + 2)
        .lineTo(doc.x + width, doc.y + 2)
        .strokeColor('#e9d5ff')
        .stroke();
      doc.moveDown(0.5).fillColor('#111827').font('Helvetica').fontSize(10);
    };
    const row = (label: string, value: string) => {
      doc
        .font('Helvetica-Bold')
        .text(`${label}: `, { continued: true })
        .font('Helvetica')
        .text(value);
    };

    section('Parties');
    row(
      'Owner (Licensor)',
      [a.owner.name, a.owner.phone, a.owner.email].filter(Boolean).join(', '),
    );
    row(
      'Tenant (Licensee)',
      [a.tenant.name, a.tenant.phone, a.tenant.email].filter(Boolean).join(', '),
    );

    section('Property');
    row('Listing', a.property.title);
    row('Address', a.property.address ?? `${a.property.locality}, ${a.property.city}`);

    section('Key terms');
    row(
      'Accommodation',
      a.sharing === 1 ? 'Single room' : `One bed in a ${a.sharing}-sharing room`,
    );
    row('Monthly rent', inr(a.rent));
    row('Security deposit (refundable)', inr(a.deposit));
    row('Start date', date(a.startDate));
    row('Duration', `${a.durationMonths} month${a.durationMonths === 1 ? '' : 's'}`);
    row('Notice period', `${a.noticeDays} days`);

    section('Terms and house rules');
    a.terms.forEach((t, i) => doc.text(`${i + 1}. ${t}`, { width, paragraphGap: 3 }));

    section('Signatures');
    const sig = (who: string, s: Agreement['tenantSignature']) => {
      if (s) {
        doc
          .font('Helvetica-Bold')
          .text(`${who}: `, { continued: true })
          .font('Helvetica')
          .text(`signed as "${s.name}" on ${dateTime(s.at)}`);
        doc
          .fontSize(7.5)
          .fillColor(GREY)
          .text(`SHA-256: ${s.hash}`)
          .fontSize(10)
          .fillColor('#111827');
      } else {
        doc
          .font('Helvetica-Bold')
          .text(`${who}: `, { continued: true })
          .font('Helvetica')
          .text('not signed yet');
      }
      doc.moveDown(0.4);
    };
    sig('Tenant', a.tenantSignature);
    sig('Owner', a.ownerSignature);
    doc
      .fontSize(8)
      .fillColor(GREY)
      .text(
        'Each signature hash is SHA-256 over the agreement terms, the typed name and the signing time, so any later change to the terms would not match.',
        { width },
      );

    doc.moveDown(1.2);
    doc.rect(doc.x, doc.y, width, 34).fillAndStroke('#faf5ff', '#e9d5ff');
    doc
      .fillColor(PURPLE)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(DISCLAIMER, doc.x + 10, doc.y + 12, { width: width - 20, align: 'center' });

    doc.end();
  });
}
