/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FiscalDocument, AiContext, TaxRegime } from '../types';
import {
  enrichDocumentItems,
  calculateApuracao,
  getCfopBreakdown,
  getTemporalApuracao,
  detectInconformidades,
} from './taxAnalyzer';

/**
 * Strips all alphanumeric strings that look like CNPJs, CPFs, Access keys or private tax names
 */
export function sanitizeText(text: string): string {
  if (!text) return '';
  // Strip patterns resembling Brazilian CNPJ (xx.xxx.xxx/xxxx-xx or plain 14 digits)
  let cleaned = text.replace(/\d{2}\.?\d{3}\.?\d{3}\/\d{4}-?\d{2}/g, '[CNPJ_REDACTED]');
  cleaned = cleaned.replace(/\d{14}/g, '[CNPJ_REDACTED]');
  // Strip patterns resembling CPF (xxx.xxx.xxx-xx or plain 11 digits)
  cleaned = cleaned.replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g, '[CPF_REDACTED]');
  // Strip 44-digit accession keys
  cleaned = cleaned.replace(/\b\d{44}\b/g, '[CHAVE_REDACTED]');
  return cleaned;
}

/**
 * Secondary safety auditor of compiled AiContext fields to ensure NO privacy leaks
 */
export function auditContextPrivacy(context: AiContext): string[] {
  const violations: string[] = [];
  const testString = JSON.stringify(context);

  // Match any 44-digit continuous numbers (access key)
  if (/\b\d{44}\b/.test(testString)) {
    violations.push('Contém chave de acesso fiscal formatada (44 dígitos)');
  }
  // Match any CNPJ formatting
  if (/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(testString)) {
    violations.push('Contém CNPJ formatado');
  }
  // Match any CPF formatting
  if (/\d{3}\.\d{3}\.\d{3}-\d{2}/.test(testString)) {
    violations.push('Contém CPF formatado');
  }
  return violations;
}

/**
 * Primary constructor of the Gemini AI context.
 * Adapts calculations, CFOPs, temporal series, conformities, and purchase profiles.
 * Strips sensitive data completely.
 */
export function buildAiContext(documents: FiscalDocument[]): AiContext {
  const validDocs = documents.filter(d => d.status === 'VALID');

  // 1. Calculate Period Range
  let period = 'Período Indefinido';
  if (validDocs.length > 0) {
    const dates = validDocs.map(d => d.issue_date).filter(Boolean).sort();
    if (dates.length > 0) {
      const minDate = dates[0];
      const maxDate = dates[dates.length - 1];

      // Convert Date format "2026-06" helper
      const formatLabel = (dateStr: string) => {
        const parts = dateStr.split('-');
        if (parts.length < 2) return dateStr;
        const year = parts[0].substring(2); // "26"
        const monthNum = parseInt(parts[1], 10);
        const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const monthName = months[monthNum - 1] || parts[1];
        return `${monthName}/${year}`;
      };

      period = minDate === maxDate ? formatLabel(minDate) : `${formatLabel(minDate)} - ${formatLabel(maxDate)}`;
    }
  }

  // 2. Apuracao Calculations
  const apuracao = calculateApuracao(validDocs);

  // 3. Document types consolidation (safe - no CNPJ)
  const docTypeMap: Record<string, { count: number; credit: number; debit: number }> = {
    NFE: { count: 0, credit: 0, debit: 0 },
    NFCE: { count: 0, credit: 0, debit: 0 },
    CTE: { count: 0, credit: 0, debit: 0 },
    NFSE: { count: 0, credit: 0, debit: 0 },
  };

  validDocs.forEach(d => {
    const doc = enrichDocumentItems(d);
    const type = doc.document_type;
    if (docTypeMap[type]) {
      docTypeMap[type].count += 1;
      doc.items.forEach(item => {
        if (item.rtc_impact === 'CREDIT') {
          docTypeMap[type].credit += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
        } else if (item.rtc_impact === 'DEBIT') {
          docTypeMap[type].debit += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
        }
      });
    }
  });

  const byDocType = Object.entries(docTypeMap).map(([tipo, val]) => ({
    tipo: tipo as any,
    count: val.count,
    credito: val.credit,
    debito: val.debit,
  }));

  // 4. Supplier Regime Mix Consolidation
  let regimeRpa = 0;
  let regimeSimples = 0;
  let regimeMei = 0;
  let regimeUnknown = 0;

  validDocs.forEach(d => {
    if (d.direction === 'INBOUND') {
      if (d.tax_regime === 'RPA') regimeRpa++;
      else if (d.tax_regime === 'SIMPLES_NACIONAL') regimeSimples++;
      else if (d.tax_regime === 'MEI') regimeMei++;
      else regimeUnknown++;
    }
  });

  // 5. Detect Company's suspected regime based on its OUTBOUND documents (us)
  let companyRegime: TaxRegime = 'UNKNOWN';
  const outboundDocs = validDocs.filter(d => d.direction === 'OUTBOUND');
  if (outboundDocs.length > 0) {
    // Check frequent CRT or opSimpNac on outbound
    const regimeCounts: Record<string, number> = {};
    outboundDocs.forEach(d => {
      regimeCounts[d.tax_regime] = (regimeCounts[d.tax_regime] || 0) + 1;
    });
    const sortedRegimes = Object.entries(regimeCounts).sort((a, b) => b[1] - a[1]);
    if (sortedRegimes.length > 0) {
      companyRegime = sortedRegimes[0][0] as TaxRegime;
    }
  }

  // 6. CFOP summaries
  const cfops = getCfopBreakdown(validDocs);
  const topCfops = cfops.slice(0, 10).map(c => ({
    cfop: c.cfop,
    credito: c.credito,
    debito: c.debito,
  }));

  // 7. Temporal series
  const tempApuracao = getTemporalApuracao(validDocs, 'monthly');
  const temporal = tempApuracao.map(t => ({
    label: t.label,
    credito: t.credito,
    debito: t.debito,
    saldo: t.saldo,
  }));

  // 8. Inconformidades summary count (no details to preserve privacy of companies)
  const inconformes = detectInconformidades(validDocs).length;

  // 9. Purchases profile (inbound credits coverage)
  let inboundWithCredits = 0;
  let inboundNeutral = 0;
  let totalInboundCount = 0;

  validDocs.forEach(d => {
    if (d.direction === 'INBOUND') {
      totalInboundCount++;
      const totalIbsCbs = d.items.reduce((acc, item) => acc + (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0), 0);
      if (totalIbsCbs > 0) {
        inboundWithCredits++;
      } else {
        inboundNeutral++;
      }
    }
  });

  const creditCoverageRate = totalInboundCount > 0 ? (inboundWithCredits / totalInboundCount) * 100 : 0;

  // 10. Sales Profile (B2B vs B2C)
  let salesB2B = 0;
  let salesB2C = 0;
  let totalOutboundCount = 0;

  validDocs.forEach(d => {
    if (d.direction === 'OUTBOUND') {
      totalOutboundCount++;
      // Determine if receiver is a company
      const rec = d.receiver?.cnpj_cpf || '';
      const cleanRec = rec.replace(/\D/g, '');
      const isCorporate = cleanRec.length > 11 && cleanRec !== 'CONSUMIDOR_FINAL';

      if (isCorporate) {
        salesB2B += d.total_value;
      } else {
        salesB2C += d.total_value;
      }
    }
  });

  const b2bRate = totalOutboundCount > 0 ? (salesB2B / (salesB2B + salesB2C || 1)) * 100 : 0;

  const context: AiContext = {
    period,
    totalDocs: validDocs.length,
    volumes: {
      inbound: validDocs.filter(d => d.direction === 'INBOUND').length,
      outbound: validDocs.filter(d => d.direction === 'OUTBOUND').length,
      total: validDocs.length,
    },
    ibscbs: {
      credito: apuracao.totalCr,
      debito: apuracao.totalDb,
      saldo: apuracao.saldo,
      creditRate: apuracao.creditRate,
      debitRate: apuracao.debitRate,
      balanceRate: apuracao.balanceRate,
    },
    byDocType,
    byRegime: {
      rpa: regimeRpa,
      simples: regimeSimples,
      mei: regimeMei,
      unknown: regimeUnknown,
    },
    inconformes,
    topCfops,
    temporal,
    companyRegime,
    purchaseProfile: {
      withCredits: inboundWithCredits,
      neutral: inboundNeutral,
      creditCoverageRate,
    },
    salesProfile: {
      b2b: salesB2B,
      b2c: salesB2C,
      b2bRate,
    },
  };

  // Run privacy audit. Redact if anything leaks.
  const auditResult = auditContextPrivacy(context);
  if (auditResult.length > 0) {
    console.warn('Alerta de Privacidade no contexto da IA: ', auditResult);
    // Strict safeguard sanitize
    context.period = sanitizeText(context.period);
  }

  return context;
}
