/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FiscalDocument, FiscalItem, ApuracaoResult } from '../types';

/**
 * Returns true if the CFOP belongs to a non-commercial, administrative, or non-taxable operation
 * (e.g., remittances, returns, gifts, simple assets movement)
 */
export function isExcludedCfop(cfop: string): boolean {
  if (!cfop) return false;
  // Clean non-digits
  const cleanCfop = cfop.replace(/\D/g, '');
  if (!cleanCfop) return false;

  // Prefix checks for non-commercial:
  // 5.9xx, 6.9xx, 7.9xx (other operations like consignment, industrialization returns, etc.)
  // and inbound 1.9xx, 2.9xx
  const prefix2 = cleanCfop.substring(0, 2);
  const prefix3 = cleanCfop.substring(0, 3);

  // Exclude:
  // xx9 (like 5.9nn, 6.9nn, 1.9nn etc.)
  if (cleanCfop.startsWith('19') || cleanCfop.startsWith('29') || cleanCfop.startsWith('59') || cleanCfop.startsWith('69') || cleanCfop.startsWith('79')) {
    return true;
  }

  // specific exclusions - returns can be neutral for direct value but let's check
  return false;
}

/**
 * Returns true if the CFOP represents a Return (Devolução) of merchandise
 * 1.2xx, 2.2xx (Inbound return), 5.2xx, 6.2xx (Outbound return)
 */
export function isReturnCfop(cfop: string): boolean {
  if (!cfop) return false;
  const cleanCfop = cfop.replace(/\D/g, '');
  return cleanCfop.startsWith('12') || cleanCfop.startsWith('22') || cleanCfop.startsWith('52') || cleanCfop.startsWith('62');
}

/**
 * Enriches the items of a FiscalDocument with their rtc_impact value based on the direction and CFOP
 */
export function enrichDocumentItems(doc: FiscalDocument): FiscalDocument {
  const direction = doc.direction;

  const enrichedItems = doc.items.map(item => {
    let rtc_impact: 'CREDIT' | 'DEBIT' | 'NONE' | 'NEUTRAL' = 'NONE';

    if (isExcludedCfop(item.cfop)) {
      rtc_impact = 'NEUTRAL';
    } else if (direction === 'INBOUND') {
      rtc_impact = 'CREDIT';
    } else if (direction === 'OUTBOUND') {
      rtc_impact = 'DEBIT';
    } else {
      rtc_impact = 'NONE';
    }

    return {
      ...item,
      rtc_impact,
    };
  });

  return {
    ...doc,
    items: enrichedItems,
  };
}

/**
 * Calculates overall credits, debits, results, and percentage rates
 */
export function calculateApuracao(documents: FiscalDocument[]): ApuracaoResult {
  let totalCr = 0;
  let totalDb = 0;

  let totalInboundPurchases = 0; // Total gross value of INBOUND commercial documents
  let totalOutboundSales = 0; // Total gross value of OUTBOUND commercial documents

  documents.forEach(rawDoc => {
    const doc = enrichDocumentItems(rawDoc);

    if (doc.status !== 'VALID') return;

    if (doc.direction === 'INBOUND') {
      // Avoid counting excluded cfop items in the commercial base
      doc.items.forEach(item => {
        if (item.rtc_impact === 'CREDIT') {
          totalCr += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
          totalInboundPurchases += item.net_value;
        }
      });
    } else if (doc.direction === 'OUTBOUND') {
      doc.items.forEach(item => {
        if (item.rtc_impact === 'DEBIT') {
          totalDb += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
          totalOutboundSales += item.net_value;
        }
      });
    }
  });

  // Saldo = Créditos - Débitos
  // If positive, credits are higher (Credora position); if negative, debits are higher (Devedora position)
  const saldo = totalCr - totalDb;

  const creditRate = totalInboundPurchases > 0 ? (totalCr / totalInboundPurchases) * 100 : 0;
  const debitRate = totalOutboundSales > 0 ? (totalDb / totalOutboundSales) * 100 : 0;
  const balanceRate = totalOutboundSales > 0 ? (saldo / totalOutboundSales) * 100 : 0;

  return {
    totalCr,
    totalDb,
    saldo,
    creditRate,
    debitRate,
    balanceRate,
    totalInbound: totalInboundPurchases,
    totalOutbound: totalOutboundSales,
  };
}

export interface CfopBreakdown {
  cfop: string;
  description: string;
  count: number;
  totalValue: number;
  credito: number;
  debito: number;
}

/**
 * Groups financial values and document counts by CFOP
 */
export function getCfopBreakdown(documents: FiscalDocument[]): CfopBreakdown[] {
  const map: Record<string, CfopBreakdown> = {};

  documents.forEach(rawDoc => {
    if (rawDoc.status !== 'VALID') return;
    const doc = enrichDocumentItems(rawDoc);

    doc.items.forEach(item => {
      const cfop = item.cfop || 'SEM_CFOP';
      if (!map[cfop]) {
        map[cfop] = {
          cfop,
          description: getCfopDescription(cfop),
          count: 0,
          totalValue: 0,
          credito: 0,
          debito: 0,
        };
      }

      map[cfop].count += 1;
      map[cfop].totalValue += item.net_value;

      if (item.rtc_impact === 'CREDIT') {
        map[cfop].credito += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
      } else if (item.rtc_impact === 'DEBIT') {
        map[cfop].debito += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
      }
    });
  });

  return Object.values(map).sort((a, b) => b.totalValue - a.totalValue);
}

/**
 * Returns month representation of date (YYYY-MM); defaults to "Sem Data" if empty
 */
export function gMonth(dateStr: string): string {
  if (!dateStr) return 'Sem Data';
  return dateStr.substring(0, 7); // "YYYY-MM"
}

/**
 * Returns trimestral representation of date (YYYY-Q#)
 */
export function gQuarter(dateStr: string): string {
  if (!dateStr) return 'Sem Data';
  const year = dateStr.substring(0, 4);
  const month = parseInt(dateStr.substring(5, 7), 10);
  if (isNaN(month)) return year;
  const quarter = Math.ceil(month / 3);
  return `${year}-Q${quarter}`;
}

export interface TemporalPeriod {
  label: string; // "YYYY-MM" or "YYYY-Q#"
  credito: number;
  debito: number;
  saldo: number;
  inbound: number;
  outbound: number;
}

/**
 * Group calculations by month or quarter
 */
export function getTemporalApuracao(
  documents: FiscalDocument[],
  type: 'monthly' | 'quarterly'
): TemporalPeriod[] {
  const map: Record<string, TemporalPeriod> = {};

  documents.forEach(rawDoc => {
    if (rawDoc.status !== 'VALID') return;
    const doc = enrichDocumentItems(rawDoc);

    const periodKey = type === 'monthly' ? gMonth(doc.issue_date) : gQuarter(doc.issue_date);

    if (!map[periodKey]) {
      map[periodKey] = {
        label: periodKey,
        credito: 0,
        debito: 0,
        saldo: 0,
        inbound: 0,
        outbound: 0,
      };
    }

    doc.items.forEach(item => {
      if (item.rtc_impact === 'CREDIT') {
        map[periodKey].credito += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
        map[periodKey].inbound += item.net_value;
      } else if (item.rtc_impact === 'DEBIT') {
        map[periodKey].debito += (item.rtc.vIBS || 0) + (item.rtc.vCBS || 0);
        map[periodKey].outbound += item.net_value;
      }
    });
  });

  // Compute balance ( saldo ) and sort chronologically
  return Object.values(map)
    .map(p => ({
      ...p,
      saldo: p.credito - p.debito,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export interface InconformidadeReport {
  document_access_key: string;
  source_filename: string;
  document_type: string;
  issue_date: string;
  issuer_name: string;
  receiver_name: string;
  total_value: number;
  descriptionSnippet: string;
  reason: string;
}

/**
 * Auditor helper to identify documents in breach of Lei Complementar 214/2025:
 * RPA Optants must highlight IBS & CBS for commercial operations after Jan/2026.
 */
export function detectInconformidades(documents: FiscalDocument[]): InconformidadeReport[] {
  const report: InconformidadeReport[] = [];

  documents.forEach(rawDoc => {
    if (rawDoc.status !== 'VALID') return;
    const doc = enrichDocumentItems(rawDoc);

    // Rule 1: Must be dated on or after 2026-01-01
    if (!doc.issue_date || doc.issue_date < '2026-01-01') return;

    // Rule 2: Must be an RPA optant either as issuer or matching commercial context
    // If inbound (purchase), we check if supplier (issuer) is RPA.
    // If outbound (sale), we check if we are RPA.
    const isSupplierRpa = doc.tax_regime === 'RPA';

    doc.items.forEach(item => {
      // Exclude administrative non-taxables
      if (isExcludedCfop(item.cfop)) return;

      const vIBS = item.rtc.vIBS || 0;
      const vCBS = item.rtc.vCBS || 0;

      // Rule 3: Zero highlight is a breach in RPA commercial operations
      if (vIBS === 0 && vCBS === 0) {
        if (doc.direction === 'INBOUND' && isSupplierRpa) {
          report.push({
            document_access_key: doc.access_key,
            source_filename: doc.source_filename,
            document_type: doc.document_type,
            issue_date: doc.issue_date,
            issuer_name: doc.issuer.name,
            receiver_name: doc.receiver.name,
            total_value: doc.total_value,
            descriptionSnippet: item.description,
            reason: `Fornecedor em regime RPA (CRT 3) não destacou IBS/CBS para o item '${item.description}' (CFOP ${item.cfop})`,
          });
        } else if (doc.direction === 'OUTBOUND' && doc.tax_regime === 'RPA') {
          report.push({
            document_access_key: doc.access_key,
            source_filename: doc.source_filename,
            document_type: doc.document_type,
            issue_date: doc.issue_date,
            issuer_name: doc.issuer.name,
            receiver_name: doc.receiver.name,
            total_value: doc.total_value,
            descriptionSnippet: item.description,
            reason: `Nossa empresa (em regime RPA) não destacou IBS/CBS para o item de saída '${item.description}' (CFOP ${item.cfop})`,
          });
        }
      }
    });
  });

  return report;
}

/**
 * Simple descriptive mapper for common CFOP codes
 */
export function getCfopDescription(cfop: string): string {
  const c = cfop.replace(/\D/g, '');
  if (c.startsWith('5101') || c.startsWith('6101')) return 'Venda de produção do estabelecimento';
  if (c.startsWith('5102') || c.startsWith('6102')) return 'Venda de mercadoria adquirida de terceiros';
  if (c.startsWith('5405')) return 'Venda de mercadoria adquirida c/ subst. tributária';
  if (c.startsWith('5201') || c.startsWith('6201')) return 'Devolução de compra para industrialização';
  if (c.startsWith('5202') || c.startsWith('6202')) return 'Devolução de compra para comercialização';
  if (c.startsWith('5551') || c.startsWith('6551')) return 'Venda de bem do ativo imobilizado';
  if (c.startsWith('1551') || c.startsWith('2551')) return 'Compra de bem do ativo imobilizado';
  if (c.startsWith('1556') || c.startsWith('2556')) return 'Compra de material p/ uso ou consumo';
  if (c.startsWith('5910') || c.startsWith('6910')) return 'Remessa em bonificação, doação ou brinde';
  if (c.startsWith('5901') || c.startsWith('6901')) return 'Remessa para industrialização por encomenda';
  if (c.startsWith('5949') || c.startsWith('6949')) return 'Outra saída de mercadoria não especificada';
  return 'Operação Comercial de Bens/Serviços';
}
