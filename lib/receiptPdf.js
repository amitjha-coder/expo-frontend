import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { retrieveOrnaverseReceipt } from './api';

const COMPANY_NAME = "HO-Divinecarat Lifestyles Private Limited";
const COMPANY_ADDRESS = "Office 1402-2, Dlh Park, 14th Floor,";

const formatAmount = (value) => {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? "0.00" : parsed.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  }).format(date);
};

function pickReceiptEntity(response) {
  if (response?.Entity) return response.Entity;
  if (response?.entity) return response.entity;
  if (response?.Entities?.[0]) return response.Entities[0];
  if (response?.Data?.Entity) return response.Data.Entity;
  if (response?.Data?.Entities?.[0]) return response.Data.Entities[0];
  return response || {};
}

export async function handleReceiptDownload(successData, token) {
  try {
    const finalReceiptEntityId = successData.receiptEntityId;
    if (!finalReceiptEntityId) {
      throw new Error("Receipt is not available yet.");
    }

    const retrieveData = await retrieveOrnaverseReceipt({ EntityId: Number(finalReceiptEntityId) }, token);
    const receipt = pickReceiptEntity(retrieveData);
    
    const paymentDetail = receipt.scheme_receipt_details?.[0] || {};
    const amount = receipt.amount || paymentDetail.amount || 0;
    const receiptNo = receipt.document_no || receipt.receipt_no || receipt.EntityId || receipt.entity_id || "-";
    const receivedFrom = receipt.party_name || receipt.customer_name || "-";
    const modeName = paymentDetail.mode_name || paymentDetail.mode_id || "-";
    const refNo = paymentDetail.ref_no || paymentDetail.code || "-";

    const htmlContent = `
      <html>
        <head>
          <style>
            body { font-family: 'Times New Roman', serif; padding: 40px; color: #000; }
            .header { text-align: center; margin-bottom: 20px; }
            .title { font-size: 24px; font-weight: bold; text-decoration: underline; margin-bottom: 30px; text-align: center; }
            .company { font-size: 18px; font-weight: bold; }
            .address { font-size: 14px; margin-bottom: 30px; }
            .row { display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 16px; }
            .table-container { border: 1px solid #000; margin-top: 30px; margin-bottom: 30px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border-right: 1px solid #000; padding: 10px; text-align: left; }
            th:last-child, td:last-child { border-right: none; }
            th { border-bottom: 1px solid #000; font-weight: bold; }
            .footer-title { font-size: 18px; font-weight: bold; margin-bottom: 10px; }
            .footer-text { font-size: 16px; margin-bottom: 30px; }
            .footer-note { font-size: 14px; font-style: italic; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">SCHEME RECEIPT</div>
            <div class="company">${COMPANY_NAME}</div>
            <div class="address">${COMPANY_ADDRESS}</div>
          </div>
          <div class="row">
            <div><b>Date :-</b> ${formatDate(receipt.document_date || receipt.receipt_date)}</div>
            <div><b>Receipt No :-</b> ${receiptNo}</div>
          </div>
          <div class="row">
            <div><b>Received From :-</b> ${receivedFrom}</div>
            <div><b>Amount :-</b> ${formatAmount(amount)}</div>
          </div>
          
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Mode</th>
                  <th>Amount</th>
                  <th>Ref No</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${modeName}</td>
                  <td>${formatAmount(amount)}</td>
                  <td>${refNo}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="footer-title">Receipt Modes</div>
          <div class="footer-text"><b>Amount :-</b> Rupees ${formatAmount(amount)} Only.</div>
          <div class="footer-note">this is online receipt</div>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({
      html: htmlContent,
      base64: false
    });

    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Download Receipt',
      UTI: 'com.adobe.pdf'
    });

  } catch (error) {
    console.error("Receipt generation failed", error);
    throw error;
  }
}
