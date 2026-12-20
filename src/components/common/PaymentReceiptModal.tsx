import React from 'react';
import { X, Printer, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { BRAND_NAME, BRAND_TAGLINE, PaymentRecord } from '../../types';
import { getReceiptDisplayData } from '../../utils/subscriptionHelpers';

interface PaymentReceiptModalProps {
  payment: PaymentRecord;
  onClose: () => void;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({ payment, onClose }) => {
  const receipt = getReceiptDisplayData(payment);

  const handlePrint = () => {
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${receipt.receiptNumber} - ${BRAND_NAME}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0B1220; background: #fff; margin: 0; padding: 32px; }
    .card { max-width: 640px; margin: 0 auto; border: 1px solid #d9ceb8; border-radius: 14px; overflow: hidden; }
    .header { background: #0B1220; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: 0.04em; }
    .brand span { color: #C6A15B; }
    .tagline { font-size: 11px; color: #d9bc7e; margin-top: 4px; }
    .body { padding: 28px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    td { padding: 10px 0; border-bottom: 1px solid #eee; font-size: 13px; }
    td.label { color: #64748B; width: 42%; }
    td.value { font-weight: 600; text-align: right; color: #0B1220; }
    .amount { font-size: 22px; font-weight: 800; color: #0B1220; }
    .footer { background: #FAF8F3; padding: 16px 28px; font-size: 11px; color: #64748B; text-align: center; border-top: 1px solid #e8e1d3; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">VIDISHACITY <span>BUSINESS</span></div>
        <div class="tagline">${BRAND_TAGLINE}</div>
      </div>
      <div style="text-align:right;font-size:12px;">
        <div style="color:#d9bc7e;font-weight:700;">PAYMENT RECEIPT</div>
        <div style="font-family:monospace;margin-top:3px;">${receipt.receiptNumber}</div>
      </div>
    </div>
    <div class="body">
      <table>
        <tr><td class="label">Business Name</td><td class="value">${receipt.businessName}</td></tr>
        <tr><td class="label">Selected Plan</td><td class="value">${receipt.planName}</td></tr>
        <tr><td class="label">Validity</td><td class="value">${receipt.validityLabel}</td></tr>
        <tr><td className="label">Payment Date</td><td class="value">${receipt.paymentDate}</td></tr>
        <tr><td class="label">Payment Method</td><td class="value">${receipt.paymentMethod}</td></tr>
        <tr><td class="label">Transaction Reference</td><td class="value" style="font-family:monospace;">${receipt.referenceNumber}</td></tr>
        <tr><td class="label">Status</td><td class="value">${receipt.status}</td></tr>
        <tr><td class="label" style="font-size:15px;font-weight:700;color:#0B1220;border:none;">Amount Paid</td><td class="value amount" style="border:none;">${receipt.amountFormatted}</td></tr>
      </table>
    </div>
    <div class="footer">
      VIDISHACITY BUSINESS • vidishacity.in • Vidisha, Madhya Pradesh 464001 • support: contact@vidishacity.in
    </div>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=760,height=680');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      win.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-ivory-300">
        <div className="bg-navy-900 text-white px-6 py-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-extrabold tracking-wide">
              VIDISHACITY <span className="text-gold-400">BUSINESS</span>
            </p>
            <p className="text-[11px] text-gold-300">{BRAND_TAGLINE}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-navy-800 text-slate-300" aria-label="Close receipt">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-200 pb-3">
            <div>
              <p className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Receipt Number</p>
              <p className="font-mono font-bold text-navy-900 text-sm">{receipt.receiptNumber}</p>
            </div>
            <span
              className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                payment.status === 'verified'
                  ? 'bg-emerald-100 text-emerald-800'
                  : payment.status === 'rejected'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {payment.status === 'verified' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : payment.status === 'rejected' ? (
                <XCircle className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              <span>{receipt.status}</span>
            </span>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Business Name</dt>
              <dd className="font-semibold text-navy-900 text-right">{receipt.businessName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Selected Plan</dt>
              <dd className="font-semibold text-navy-900 text-right">{receipt.planName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Validity</dt>
              <dd className="font-semibold text-gold-700 text-right">{receipt.validityLabel}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Payment Date</dt>
              <dd className="font-medium text-navy-900">{receipt.paymentDate}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Method</dt>
              <dd className="font-medium text-navy-900">{receipt.paymentMethod}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Transaction Ref</dt>
              <dd className="font-mono text-xs font-semibold text-navy-900">{receipt.referenceNumber}</dd>
            </div>
            <div className="flex justify-between gap-4 pt-3 border-t border-ivory-200 items-baseline">
              <dt className="font-bold text-navy-900">Amount Paid</dt>
              <dd className="text-2xl font-extrabold text-navy-900">{receipt.amountFormatted}</dd>
            </div>
          </dl>

          <div className="flex gap-2.5 pt-2">
            <button
              onClick={handlePrint}
              className="flex-1 py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center space-x-2"
            >
              <Printer className="w-4 h-4 text-gold-400" />
              <span>Print / Download Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-ivory-200 hover:bg-ivory-300 text-navy-900 text-sm font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
