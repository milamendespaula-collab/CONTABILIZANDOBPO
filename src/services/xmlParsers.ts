/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { XMLParser } from 'fast-xml-parser';
import { FiscalDocument, FiscalItem, DocumentType, TaxRegime } from '../types';

// Helper to safely cast arrays
function ensureArray<T>(val: any): T[] {
  if (val === undefined || val === null) return [];
  if (Array.isArray(val)) return val;
  return [val];
}

// Safely convert string to float
function parseFloatSafe(val: any): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return val;
  const cleaned = String(val).replace(',', '.').replace(/[^\d.-]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

// Safely convert string to integer
function parseIntSafe(val: any): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return Math.floor(val);
  const parsed = parseInt(String(val), 10);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Detects document type based on simple string inspections
 */
export function detectDocumentType(rawXml: string): DocumentType {
  if (/<sped\.fazenda\.gov\.br\/nfse/i.test(rawXml) || /<infNFSe/i.test(rawXml) || /<NFSe/i.test(rawXml)) {
    return 'NFSE';
  }
  if (/<cteProc/i.test(rawXml) || /<CTe[^O]/i.test(rawXml) || /<infCte/i.test(rawXml)) {
    return 'CTE';
  }
  if (/<nfeProc/i.test(rawXml) || /<NFe[^S]/i.test(rawXml) || /<infNFe/i.test(rawXml)) {
    // Need to differentiate NF-e (55) vs NFC-e (65)
    if (/<mod>65<\/mod>/i.test(rawXml)) {
      return 'NFCE';
    }
    return 'NFE';
  }
  return 'UNKNOWN';
}

/**
 * Clean up XML namespace prefixes (e.g., "ns2:", "nfse:") to make mapping reliable
 */
export function removeNamespaces(rawXml: string): string {
  // Simple regex to clear out tag namespaces like <ns2:infNFe ...> or </ns2:infNFe>
  // But fast-xml-parser's `removeNSPrefix: true` does it better.
  return rawXml;
}

export function parseFiscalDocument(
  rawXml: string,
  filename: string,
  activeCnpj: string = ''
): FiscalDocument {
  const docType = detectDocumentType(rawXml);

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseAttributeValue: false, // Keep as string for precision parsing
    removeNSPrefix: true, // Strips namespace prefixes like "nfe:" and "nfse:"
  });

  const parsedObj = parser.parse(rawXml);

  // Initialize basic document structure
  const doc: FiscalDocument = {
    access_key: '',
    document_type: docType,
    version: '1.0',
    issue_date: new Date().toISOString().split('T')[0],
    purpose: 'NORMAL',
    tax_regime: 'UNKNOWN',
    direction: 'OUTBOUND',
    issuer: { cnpj_cpf: '', name: '' },
    receiver: { cnpj_cpf: '', name: '' },
    total_value: 0,
    totals: {},
    items: [],
    status: 'VALID',
    source_filename: filename,
  };

  try {
    if (docType === 'NFE' || docType === 'NFCE') {
      const parent = parsedObj.nfeProc || parsedObj;
      const nfe = parent.NFe || parent;
      const infNFe = nfe.infNFe || {};

      // Access key
      const rawId = infNFe['@_Id'] || '';
      doc.access_key = rawId.replace(/^NFe/, '') || 'NFE' + Math.random().toString().substring(2, 12);
      doc.version = infNFe['@_versao'] || '4.00';

      // Date
      const dhEmi = infNFe.ide?.dhEmi || infNFe.ide?.dEmi || '';
      doc.issue_date = dhEmi ? dhEmi.substring(0, 10) : '';

      // Purpose
      const finNFe = parseIntSafe(infNFe.ide?.finNFe);
      if (finNFe === 2) doc.purpose = 'COMPLEMENTAR';
      else if (finNFe === 3) doc.purpose = 'AJUSTE';
      else if (finNFe === 4) doc.purpose = 'DEVOLUCAO';
      else doc.purpose = 'NORMAL';

      // Issuer
      const emit = infNFe.emit || {};
      const issuerCnpj = String(emit.CNPJ || emit.CPF || '');
      doc.issuer = {
        cnpj_cpf: issuerCnpj,
        name: emit.xNome || 'Emitente Desconhecido',
        uf: emit.enderEmit?.UF || '',
      };

      const crt = parseIntSafe(emit.CRT);
      if (crt === 1 || crt === 2) doc.tax_regime = 'SIMPLES_NACIONAL';
      else if (crt === 3) doc.tax_regime = 'RPA';
      else doc.tax_regime = 'UNKNOWN';

      // Receiver
      const dest = infNFe.dest || {};
      const destCnpj = String(dest.CNPJ || dest.CPF || 'CONSUMIDOR_FINAL');
      doc.receiver = {
        cnpj_cpf: destCnpj,
        name: dest.xNome || (docType === 'NFCE' ? 'CONSUMIDOR FINAL' : 'Destinatário Desconhecido'),
        uf: dest.enderDest?.UF || '',
      };

      // Set direction
      if (activeCnpj) {
        const cleanedActive = String(activeCnpj).replace(/\D/g, '');
        const cleanedIssuer = String(issuerCnpj).replace(/\D/g, '');
        const cleanedDest = String(destCnpj).replace(/\D/g, '');

        if (cleanedDest && cleanedDest === cleanedActive) {
          doc.direction = 'INBOUND';
        } else if (cleanedIssuer && cleanedIssuer === cleanedActive) {
          doc.direction = 'OUTBOUND';
        } else {
          // Fallback root match
          if (cleanedDest.substring(0, 8) === cleanedActive.substring(0, 8)) {
            doc.direction = 'INBOUND';
          } else {
            doc.direction = 'OUTBOUND';
          }
        }
      } else {
        doc.direction = 'OUTBOUND';
      }

      // Totals
      const icmsTot = infNFe.total?.ICMSTot || {};
      const ibsCbsTot = infNFe.total?.IBSCBSTot || {};

      doc.total_value = parseFloatSafe(icmsTot.vNF);
      doc.totals = {
        vProd: parseFloatSafe(icmsTot.vProd),
        vDesc: parseFloatSafe(icmsTot.vDesc),
        vFrete: parseFloatSafe(icmsTot.vFrete),
        vTotTrib: parseFloatSafe(icmsTot.vTotTrib),
        vICMS: parseFloatSafe(icmsTot.vICMS),
        vPIS: parseFloatSafe(icmsTot.vPIS),
        vCOFINS: parseFloatSafe(icmsTot.vCOFINS),
        vBCIBSCBS: parseFloatSafe(ibsCbsTot.vBCIBSCBS),
        vIBS: parseFloatSafe(ibsCbsTot.gIBS?.vIBS || ibsCbsTot.vIBS),
        vCBS: parseFloatSafe(ibsCbsTot.gCBS?.vCBS || ibsCbsTot.vCBS),
      };

      // Items parsing
      const detList = ensureArray<any>(infNFe.det);
      doc.items = detList.map((det: any, idx: number) => {
        const prod = det.prod || {};
        const imposto = det.imposto || {};
        const icmsParent = imposto.ICMS || {};
        // extract first child of ICMS
        const icmsObj = Object.values(icmsParent)[0] as any || {};

        const ibsCbs = imposto.IBSCBS || {};
        const gIbsCbs = ibsCbs.gIBSCBS || {};
        const gIbsUf = gIbsCbs.gIBSUF || {};
        const gIbsMun = gIbsCbs.gIBSMun || {};
        const gCbs = gIbsCbs.gCBS || {};

        const item_number = parseIntSafe(det['@_nItem']) || (idx + 1);
        const description = prod.xProd || 'Produto sem descrição';
        const cfop = String(prod.CFOP || '');
        const ncm = String(prod.NCM || '');
        const gross_value = parseFloatSafe(prod.vProd);
        const discount_value = parseFloatSafe(prod.vDesc);
        const net_value = gross_value - discount_value;

        // Extract IBS/CBS
        const vIBSTotal = parseFloatSafe(gIbsCbs.vIBS || gIbsUf.vIBSUF || 0) + parseFloatSafe(gIbsMun.vIBSMun || 0);
        const vCBSTotal = parseFloatSafe(gIbsCbs.vCBS || gCbs.vCBS || 0);

        const item: FiscalItem = {
          item_number,
          description,
          cfop,
          ncm,
          gross_value,
          discount_value,
          net_value,
          rtc: {
            cst: ibsCbs.CST || '',
            vBC: parseFloatSafe(gIbsCbs.vBC || ibsCbs.vBC),
            pIBS: parseFloatSafe(gIbsCbs.pIBS || gIbsUf.pIBSUF),
            vIBS: vIBSTotal,
            pCBS: parseFloatSafe(gIbsCbs.pCBS || gCbs.pCBS),
            vCBS: vCBSTotal,
            pIBSUF: parseFloatSafe(gIbsUf.pIBSUF),
            vIBSUF: parseFloatSafe(gIbsUf.vIBSUF),
            pIBSMun: parseFloatSafe(gIbsMun.pIBSMun),
            vIBSMun: parseFloatSafe(gIbsMun.vIBSMun),
          },
          rtc_impact: 'NONE', // will be rich-filled by TaxAnalyzerService
          taxes_current: {
            icms_cst: icmsObj.CST || icmsObj.CSOSN || '',
            icms_base: parseFloatSafe(icmsObj.vBC),
            icms_rate: parseFloatSafe(icmsObj.pICMS),
            icms_value: parseFloatSafe(icmsObj.vICMS),
            pis_cst: imposto.PIS?.PISAliq?.CST || imposto.PIS?.PISOutr?.CST || '',
            pis_base: parseFloatSafe(imposto.PIS?.PISAliq?.vBC || imposto.PIS?.PISOutr?.vBC),
            pis_rate: parseFloatSafe(imposto.PIS?.PISAliq?.pPIS || imposto.PIS?.PISOutr?.pPIS),
            pis_value: parseFloatSafe(imposto.PIS?.PISAliq?.vPIS || imposto.PIS?.PISOutr?.vPIS),
            cofins_cst: imposto.COFINS?.COFINSAliq?.CST || imposto.COFINS?.COFINSOutr?.CST || '',
            cofins_base: parseFloatSafe(imposto.COFINS?.COFINSAliq?.vBC || imposto.COFINS?.COFINSOutr?.vBC),
            cofins_rate: parseFloatSafe(imposto.COFINS?.COFINSAliq?.pCOFINS || imposto.COFINS?.COFINSOutr?.pCOFINS),
            cofins_value: parseFloatSafe(imposto.COFINS?.COFINSAliq?.vCOFINS || imposto.COFINS?.COFINSOutr?.vCOFINS),
            ipi_cst: imposto.IPI?.IPITrib?.CST || '',
            ipi_base: parseFloatSafe(imposto.IPI?.IPITrib?.vBC),
            ipi_rate: parseFloatSafe(imposto.IPI?.IPITrib?.pIPI),
            ipi_value: parseFloatSafe(imposto.IPI?.IPITrib?.vIPI),
          },
        };

        return item;
      });
    } else if (docType === 'CTE') {
      const parent = parsedObj.cteProc || parsedObj;
      const cte = parent.CTe || parent;
      const infCte = cte.infCte || {};

      const rawId = infCte['@_Id'] || '';
      doc.access_key = rawId.replace(/^CTe/, '') || 'CTE' + Math.random().toString().substring(2, 12);
      doc.version = infCte['@_versao'] || '3.00';

      const dhEmi = infCte.ide?.dhEmi || '';
      doc.issue_date = dhEmi ? dhEmi.substring(0, 10) : '';

      const finCte = parseIntSafe(infCte.ide?.finCTe);
      if (finCte === 1) doc.purpose = 'COMPLEMENTAR';
      else if (finCte === 2) doc.purpose = 'AJUSTE'; // Anulação acts as ajuste
      else if (finCte === 3) doc.purpose = 'DEVOLUCAO'; // Substituted
      else doc.purpose = 'NORMAL';

      // Issuer (Transportadora)
      const emit = infCte.emit || {};
      const issuerCnpj = String(emit.CNPJ || '');
      doc.issuer = {
        cnpj_cpf: issuerCnpj,
        name: emit.xNome || 'Transportadora Desconhecida',
        uf: emit.enderEmit?.UF || '',
      };
      doc.tax_regime = parseIntSafe(emit.CRT) === 1 ? 'SIMPLES_NACIONAL' : 'RPA';

      // Receiver (Usually tomador of CT-e: remetente or destinatario, let's map dest as main receiver)
      const dest = infCte.dest || {};
      const destCnpj = String(dest.CNPJ || dest.CPF || '');
      doc.receiver = {
        cnpj_cpf: destCnpj,
        name: dest.xNome || 'Destinatário do Frete',
        uf: dest.enderDest?.UF || '',
      };

      // Set direction
      if (activeCnpj) {
        const cleanedActive = String(activeCnpj).replace(/\D/g, '');
        const cleanedIssuer = String(issuerCnpj).replace(/\D/g, '');
        const cleanedDest = String(destCnpj).replace(/\D/g, '');

        if (cleanedDest && cleanedDest === cleanedActive) {
          doc.direction = 'INBOUND';
        } else if (cleanedIssuer && cleanedIssuer === cleanedActive) {
          doc.direction = 'OUTBOUND';
        } else {
          doc.direction = 'OUTBOUND';
        }
      } else {
        doc.direction = 'OUTBOUND';
      }

      // Values
      const vPrest = infCte.vPrest || {};
      doc.total_value = parseFloatSafe(vPrest.vTPrest);

      // Extract total IBS/CBS at the document level
      const imp = infCte.imp || {};
      const ibsCbs = imp.IBSCBS || {};
      const gIbsCbs = ibsCbs.gIBSCBS || {};
      const gCbs = gIbsCbs.gCBS || {};

      doc.totals = {
        vProd: parseFloatSafe(vPrest.vTPrest),
        vTotTrib: parseFloatSafe(imp.vTotTrib),
        vBCIBSCBS: parseFloatSafe(gIbsCbs.vBC),
        vIBS: parseFloatSafe(gIbsCbs.vIBS),
        vCBS: parseFloatSafe(gIbsCbs.vCBS || gCbs.vCBS),
      };

      // CT-e components of price act as components/items
      const compList = ensureArray<any>(vPrest.Comp);
      doc.items = compList.map((comp: any, idx: number) => {
        const item: FiscalItem = {
          item_number: idx + 1,
          description: comp.xNome || 'Prestação de Serviço de Transporte',
          cfop: String(infCte.ide?.CFOP || ''),
          ncm: 'N/A', // Service has no NCM
          gross_value: parseFloatSafe(comp.vComp),
          discount_value: 0,
          net_value: parseFloatSafe(comp.vComp),
          rtc: {}, // Empty for other items, we put all totals on first item
          rtc_impact: 'NONE',
          taxes_current: {},
        };

        // All taxes go on the first component (item[0])
        if (idx === 0) {
          item.rtc = {
            cst: ibsCbs.CST || '',
            vBC: parseFloatSafe(gIbsCbs.vBC),
            vIBS: parseFloatSafe(gIbsCbs.vIBS),
            pCBS: parseFloatSafe(gCbs.pCBS),
            vCBS: parseFloatSafe(gIbsCbs.vCBS || gCbs.vCBS),
          };
          item.taxes_current = {
            icms_cst: imp.ICMS ? (Object.values(imp.ICMS)[0] as any)?.CST : '',
            icms_base: parseFloatSafe(imp.ICMS ? (Object.values(imp.ICMS)[0] as any)?.vBC : 0),
            icms_value: parseFloatSafe(imp.ICMS ? (Object.values(imp.ICMS)[0] as any)?.vICMS : 0),
          };
        }

        return item;
      });
    } else if (docType === 'NFSE') {
      // SNNFSe parser (DPS/SNNFSe)
      const parent = parsedObj.NFSe || parsedObj;
      const infNFSe = parent.infNFSe || {};
      const dps = infNFSe.DPS || {};
      const infDps = dps.infDPS || {};

      const rawId = infNFSe['@_Id'] || '';
      doc.access_key = rawId.replace(/^NFSe/, '') || 'NFSE' + Math.random().toString().substring(2, 12);
      doc.version = infNFSe['@_versao'] || '1.01';

      const dhEmi = infNFSe.dhEmi || infDps.dhEmi || '';
      doc.issue_date = dhEmi ? dhEmi.substring(0, 10) : '';

      // Issuer (Prestador)
      const prest = infDps.prest || {};
      const issuerCnpj = String(prest.CNPJ || prest.CPF || '');
      doc.issuer = {
        cnpj_cpf: issuerCnpj,
        name: prest.xNome || 'Prestador de Serviço',
        uf: prest.end?.UF || '',
      };

      const opSimpNac = parseIntSafe(prest.regTrib?.opSimpNac);
      if (opSimpNac === 1) doc.tax_regime = 'MEI';
      else if (opSimpNac === 2 || opSimpNac === 3) doc.tax_regime = 'SIMPLES_NACIONAL';
      else if (opSimpNac === 0) doc.tax_regime = 'RPA';
      else doc.tax_regime = 'UNKNOWN';

      // Receiver (Tomador)
      const toma = infDps.toma || {};
      const destCnpj = String(toma.CNPJ || toma.CPF || '');
      doc.receiver = {
        cnpj_cpf: destCnpj,
        name: toma.xNome || 'Tomador Desconhecido',
        uf: toma.end?.UF || '',
      };

      // Direction
      if (activeCnpj) {
        const cleanedActive = String(activeCnpj).replace(/\D/g, '');
        const cleanedIssuer = String(issuerCnpj).replace(/\D/g, '');
        const cleanedDest = String(destCnpj).replace(/\D/g, '');

        if (cleanedDest && cleanedDest === cleanedActive) {
          doc.direction = 'INBOUND';
        } else if (cleanedIssuer && cleanedIssuer === cleanedActive) {
          doc.direction = 'OUTBOUND';
        } else {
          doc.direction = 'OUTBOUND';
        }
      } else {
        doc.direction = 'OUTBOUND';
      }

      // Values
      const valores = infDps.valores || {};
      const vServPrest = valores.vServPrest || {};
      doc.total_value = parseFloatSafe(vServPrest.vServ || vServPrest.vReceb);

      const trib = valores.trib || {};
      const tribMun = trib.tribMun || {};
      const tribISSQN = tribMun.tribISSQN || {};
      const tribFed = trib.tribFed || {};
      const ibsCbs = tribFed.IBSCBS || {};
      const retTrib = tribFed.retTrib || {};
      const totTrib = trib.totTrib || {};

      doc.totals = {
        vProd: parseFloatSafe(vServPrest.vServ),
        vDesc: parseFloatSafe(valores.vDescCondIncond?.vDescIncond),
        vTotTrib: parseFloatSafe(totTrib.vTotTrib),
        vISS: parseFloatSafe(tribISSQN.vBC ? (parseFloatSafe(tribISSQN.vBC) * parseFloatSafe(tribISSQN.pAliq) / 100) : 0),
        vISSRet: tribISSQN.tpRetISSQN === '2' ? parseFloatSafe(tribISSQN.vBC ? (parseFloatSafe(tribISSQN.vBC) * parseFloatSafe(tribISSQN.pAliq) / 100) : 0) : 0,
        vBCIBSCBS: parseFloatSafe(ibsCbs.vBC),
        vIBS: parseFloatSafe(ibsCbs.vIBS),
        vCBS: parseFloatSafe(ibsCbs.vCBS),
      };

      // Create single item as NFS-e
      const serv = infDps.serv || {};
      const cfopCode = serv.cServ?.cTribNac || '';
      const ncmCode = serv.cServ?.cTribMun || 'N/A';
      const gross_value = parseFloatSafe(vServPrest.vServ);
      const discount_value = parseFloatSafe(valores.vDescCondIncond?.vDescIncond);
      const net_value = gross_value - discount_value;

      const item: FiscalItem = {
        item_number: 1,
        description: serv.xDescServ || 'Prestação de Serviço Nacional',
        cfop: String(cfopCode),
        ncm: String(ncmCode),
        gross_value,
        discount_value,
        net_value,
        rtc: {
          cst: ibsCbs.CST || '',
          vBC: parseFloatSafe(ibsCbs.vBC),
          pIBS: parseFloatSafe(ibsCbs.pIBS),
          vIBS: parseFloatSafe(ibsCbs.vIBS),
          pCBS: parseFloatSafe(ibsCbs.pCBS),
          vCBS: parseFloatSafe(ibsCbs.vCBS),
        },
        rtc_impact: 'NONE',
        taxes_current: {
          iss_base: parseFloatSafe(tribISSQN.vBC),
          iss_rate: parseFloatSafe(tribISSQN.pAliq),
          iss_value: parseFloatSafe(tribISSQN.vBC ? (parseFloatSafe(tribISSQN.vBC) * parseFloatSafe(tribISSQN.pAliq) / 100) : 0),
          iss_retained: tribISSQN.tpRetISSQN === '2',
          ir_value: parseFloatSafe(retTrib.vRetIRRF),
          pis_value: parseFloatSafe(retTrib.vRetPIS),
          cofins_value: parseFloatSafe(retTrib.vRetCOFINS),
          csll_value: parseFloatSafe(retTrib.vRetCSLL),
          inss_value: parseFloatSafe(retTrib.vRetINSS),
        },
      };

      doc.items = [item];
    } else {
      // UNKNOWN Document
      doc.status = 'VALID';
      doc.total_value = 0;
      doc.access_key = 'UNK' + Math.random().toString().substring(2, 12);
    }
  } catch (err) {
    console.error(`Error parsing XML file ${filename}:`, err);
    doc.status = 'CANCELLED'; // mark as malformed/cancelled
  }

  return doc;
}
