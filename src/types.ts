/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DocumentType = 'NFE' | 'NFCE' | 'CTE' | 'NFSE' | 'UNKNOWN';

export type TaxRegime = 'RPA' | 'SIMPLES_NACIONAL' | 'MEI' | 'UNKNOWN';

export interface FiscalItem {
  item_number: number;
  description: string;
  cfop: string;
  ncm: string;
  gross_value: number;
  discount_value: number;
  net_value: number;
  rtc: {
    cst?: string;
    vBC?: number;
    pIBS?: number;
    vIBS?: number;
    pCBS?: number;
    vCBS?: number;
    pIBSUF?: number;
    vIBSUF?: number;
    pIBSMun?: number;
    vIBSMun?: number;
  };
  rtc_impact: 'CREDIT' | 'DEBIT' | 'NONE' | 'NEUTRAL';
  taxes_current: {
    icms_cst?: string;
    icms_base?: number;
    icms_rate?: number;
    icms_value?: number;
    pis_cst?: string;
    pis_base?: number;
    pis_rate?: number;
    pis_value?: number;
    cofins_cst?: string;
    cofins_base?: number;
    cofins_rate?: number;
    cofins_value?: number;
    ipi_cst?: string;
    ipi_base?: number;
    ipi_rate?: number;
    ipi_value?: number;
    iss_base?: number;
    iss_rate?: number;
    iss_value?: number;
    iss_retained?: boolean;
    ir_value?: number;
    csll_value?: number;
    inss_value?: number;
  };
}

export interface FiscalDocument {
  access_key: string;
  document_type: DocumentType;
  version: string;
  issue_date: string; // ISO string or YYYY-MM-DD
  purpose: 'NORMAL' | 'COMPLEMENTAR' | 'AJUSTE' | 'DEVOLUCAO';
  tax_regime: TaxRegime;
  direction: 'INBOUND' | 'OUTBOUND';
  issuer: {
    cnpj_cpf: string;
    name: string;
    uf?: string;
  };
  receiver: {
    cnpj_cpf: string;
    name: string;
    uf?: string;
  };
  total_value: number;
  totals: {
    vProd?: number;
    vDesc?: number;
    vFrete?: number;
    vTotTrib?: number;
    vICMS?: number;
    vPIS?: number;
    vCOFINS?: number;
    vBCIBSCBS?: number;
    vIBS?: number;
    vCBS?: number;
    vISS?: number;
    vISSRet?: number;
  };
  items: FiscalItem[];
  status: 'VALID' | 'CANCELLED' | 'DENIED';
  source_filename: string;
}

export interface AiContext {
  period: string; // "Jan/26 - Mai/26"
  totalDocs: number;
  volumes: {
    inbound: number;
    outbound: number;
    total: number;
  };
  ibscbs: {
    credito: number;
    debito: number;
    saldo: number;
    creditRate: number;
    debitRate: number;
    balanceRate: number;
  };
  byDocType: Array<{
    tipo: DocumentType;
    count: number;
    credito: number;
    debito: number;
  }>;
  byRegime: {
    rpa: number;
    simples: number;
    mei: number;
    unknown: number;
  };
  inconformes: number;
  topCfops: Array<{
    cfop: string;
    credito: number;
    debito: number;
  }>;
  temporal: Array<{
    label: string; // e.g. "2026-06" or "2026-Q2"
    credito: number;
    debito: number;
    saldo: number;
  }>;
  companyRegime: TaxRegime;
  purchaseProfile: {
    withCredits: number;
    neutral: number;
    creditCoverageRate: number;
  };
  salesProfile: {
    b2b: number;
    b2c: number;
    b2bRate: number;
  };
}

export interface ApuracaoResult {
  totalCr: number;
  totalDb: number;
  saldo: number;
  creditRate: number; // credits / inbound purchases %
  debitRate: number; // debits / outbound sales %
  balanceRate: number; // balance / outbound sales %
  totalInbound: number;
  totalOutbound: number;
}
