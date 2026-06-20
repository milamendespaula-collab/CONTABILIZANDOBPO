/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import Sidebar, { SidebarTab } from './components/Sidebar';
import UploadZone from './components/UploadZone';
import Explorador from './components/Explorador';
import Apuracao from './components/Apuracao';
import Conformidade from './components/Conformidade';
import Temporal from './components/Temporal';
import DossieIA from './components/DossieIA';
import Settings from './components/Settings';
import { FiscalDocument } from './types';
import { maskCnpjCpf, THEME_PRESETS, ThemeConfig } from './services/utils';
import { User, LogOut, CheckCircle, FilePlus, Sparkles, Shield, RefreshCw } from 'lucide-react';

// Actual mock documents representing the 2026 Brazilian LC 214/2025 Dual Tax transition period:
const MOCK_COMPANY_CNPJ = '12345678000199';

const DEMO_DOCUMENTS: FiscalDocument[] = [
  {
    access_key: '55260612345678000199550010000123451000543210',
    document_type: 'NFE',
    version: '4.00',
    issue_date: '2026-06-10',
    purpose: 'NORMAL',
    tax_regime: 'RPA',
    direction: 'INBOUND',
    issuer: { cnpj_cpf: '98765432000188', name: 'Distribuidora de Alimentos Sul S/A', uf: 'SP' },
    receiver: { cnpj_cpf: MOCK_COMPANY_CNPJ, name: 'Supermercado Nova Esperança Ltda', uf: 'SP' },
    total_value: 12500.00,
    status: 'VALID',
    source_filename: 'NFe_compra_insumos_sul.xml',
    totals: {
      vProd: 12500.00,
      vBCIBSCBS: 12500.00,
      vIBS: 1250.00, // 10%
      vCBS: 1000.00, // 8%
    },
    items: [
      {
        item_number: 1,
        description: 'Lote de Embalagens Biodegradáveis para Alimentos',
        cfop: '5102',
        ncm: '39232110',
        gross_value: 12500.00,
        discount_value: 0,
        net_value: 12500.00,
        rtc_impact: 'CREDIT',
        rtc: {
          cst: '001',
          vBC: 12500.00,
          pIBS: 10.0,
          vIBS: 1250.00,
          pCBS: 8.0,
          vCBS: 1000.00,
        },
        taxes_current: {
          icms_cst: '00',
          icms_base: 12500.00,
          icms_rate: 18.0,
          icms_value: 2250.00,
          pis_cst: '01',
          pis_base: 12500.00,
          pis_rate: 1.65,
          pis_value: 206.25,
          cofins_cst: '01',
          cofins_base: 12500.00,
          cofins_rate: 7.6,
          cofins_value: 950.00,
        },
      },
    ],
  },
  {
    access_key: '55260688887777000166550010000987651000999990',
    document_type: 'NFE',
    version: '4.00',
    issue_date: '2026-06-11',
    purpose: 'NORMAL',
    tax_regime: 'RPA',
    direction: 'INBOUND',
    issuer: { cnpj_cpf: '11222333000144', name: 'Atacado Metalúrgico do Brasil S/A', uf: 'MG' },
    receiver: { cnpj_cpf: MOCK_COMPANY_CNPJ, name: 'Supermercado Nova Esperança Ltda', uf: 'SP' },
    total_value: 8400.00,
    status: 'VALID',
    source_filename: 'NFe_metalurgica_MG_breach.xml',
    totals: {
      vProd: 8400.00,
      vBCIBSCBS: 0,
      vIBS: 0, // Zero highlight from RPA seller (Compliance warning case!)
      vCBS: 0,
    },
    items: [
      {
        item_number: 1,
        description: 'Prateleiras de Aço Reforçado para Exposição',
        cfop: '6102',
        ncm: '94032000',
        gross_value: 8400.00,
        discount_value: 0,
        net_value: 8400.00,
        rtc_impact: 'CREDIT',
        rtc: {
          cst: '003', // Isenta (Simulado sem imposto - erro)
          vBC: 0,
          vIBS: 0,
          vCBS: 0,
        },
        taxes_current: {
          icms_cst: '40',
          icms_base: 0,
          icms_rate: 0,
          icms_value: 0,
        },
      },
    ],
  },
  {
    access_key: '57260611222333000144570020000001111000555551',
    document_type: 'CTE',
    version: '3.00',
    issue_date: '2026-06-12',
    purpose: 'NORMAL',
    tax_regime: 'RPA',
    direction: 'INBOUND',
    issuer: { cnpj_cpf: '55666777000188', name: 'Transportes Rápidos Paulista S/A', uf: 'SP' },
    receiver: { cnpj_cpf: MOCK_COMPANY_CNPJ, name: 'Supermercado Nova Esperança Ltda', uf: 'SP' },
    total_value: 1200.00,
    status: 'VALID',
    source_filename: 'CTe_transporte_prateleiras_MG.xml',
    totals: {
      vProd: 1200.00,
      vBCIBSCBS: 1200.00,
      vIBS: 120.00,
      vCBS: 96.00,
    },
    items: [
      {
        item_number: 1,
        description: 'Serviço de Frete Rodoviário - Intermunicipal',
        cfop: '6353',
        ncm: 'N/A',
        gross_value: 1200.00,
        discount_value: 0,
        net_value: 1200.00,
        rtc_impact: 'CREDIT',
        rtc: {
          cst: '001',
          vBC: 1200.00,
          pIBS: 10.0,
          vIBS: 120.00,
          pCBS: 8.0,
          vCBS: 96.00,
        },
        taxes_current: {
          icms_cst: '00',
          icms_base: 1200.00,
          icms_value: 144.00,
        },
      },
    ],
  },
  {
    access_key: '55260612345678000199550010000213451000123456',
    document_type: 'NFE',
    version: '4.00',
    issue_date: '2026-06-15',
    purpose: 'NORMAL',
    tax_regime: 'RPA',
    direction: 'OUTBOUND',
    issuer: { cnpj_cpf: MOCK_COMPANY_CNPJ, name: 'Supermercado Nova Esperança Ltda', uf: 'SP' },
    receiver: { cnpj_cpf: '44555666000177', name: 'Restaurante Sabor & Arte Ltda (B2B)', uf: 'SP' },
    total_value: 45000.00,
    status: 'VALID',
    source_filename: 'NFe_venda_corporativa_sabores.xml',
    totals: {
      vProd: 45000.00,
      vBCIBSCBS: 45000.00,
      vIBS: 4500.00, // 10%
      vCBS: 3600.00, // 8%
    },
    items: [
      {
        item_number: 1,
        description: 'Venda de Suprimentos e Mercearia Concentrada',
        cfop: '5102',
        ncm: '21069090',
        gross_value: 45000.00,
        discount_value: 0,
        net_value: 45000.00,
        rtc_impact: 'DEBIT',
        rtc: {
          cst: '001',
          vBC: 45000.00,
          pIBS: 10.0,
          vIBS: 4500.00,
          pCBS: 8.0,
          vCBS: 3600.00,
        },
        taxes_current: {
          icms_cst: '00',
          icms_base: 45000.00,
          icms_rate: 18.0,
          icms_value: 8100.00,
        },
      },
    ],
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<SidebarTab>('upload');
  const [documents, setDocuments] = useState<FiscalDocument[]>([]);
  const [activeCnpj, setActiveCnpj] = useState<string>('');

  // Configuration settings (persisted in state)
  const [companyName, setCompanyName] = useState<string>('Supermercado Nova Esperança Ltda');
  const [companyLogo, setCompanyLogo] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.5-flash');
  const [officeName, setOfficeName] = useState<string>('Contabilizando BPO');
  const [selectedTheme, setSelectedTheme] = useState<'contabilizando' | 'standard'>('contabilizando');

  const theme = THEME_PRESETS[selectedTheme];

  // Multi-edit support for automatic CNPJ detection
  const autoDetectCnpj = (docs: FiscalDocument[]): string => {
    if (docs.length === 0) return '';
    const cnpjCounts: Record<string, number> = {};
    docs.forEach(doc => {
      const issuer = doc.issuer?.cnpj_cpf;
      const receiver = doc.receiver?.cnpj_cpf;
      if (issuer && issuer !== 'CONSUMIDOR_FINAL') {
        cnpjCounts[issuer] = (cnpjCounts[issuer] || 0) + 1;
      }
      if (receiver && receiver !== 'CONSUMIDOR_FINAL') {
        cnpjCounts[receiver] = (cnpjCounts[receiver] || 0) + 1;
      }
    });

    const sorted = Object.entries(cnpjCounts).sort((a, b) => b[1] - a[1]);
    return sorted.length > 0 ? sorted[0][0] : '';
  };

  useEffect(() => {
    if (documents.length > 0) {
      const detected = autoDetectCnpj(documents);
      if (detected && detected !== activeCnpj) {
        setActiveCnpj(detected);
      }
    }
  }, [documents]);

  // Hook to automatically map directions when activeCnpj changes
  useEffect(() => {
    if (activeCnpj && documents.length > 0) {
      const updatedDocs = documents.map(doc => {
        const cleanActive = String(activeCnpj || '').replace(/\D/g, '');
        const cleanIssuer = String(doc.issuer?.cnpj_cpf || '').replace(/\D/g, '');
        const cleanDest = String(doc.receiver?.cnpj_cpf || '').replace(/\D/g, '');

        let direction: 'INBOUND' | 'OUTBOUND' = 'OUTBOUND';
        if (cleanDest && cleanDest === cleanActive) {
          direction = 'INBOUND';
        } else if (cleanIssuer && cleanIssuer === cleanActive) {
          direction = 'OUTBOUND';
        } else if (cleanDest.startsWith(cleanActive.substring(0, 8))) {
          direction = 'INBOUND';
        }

        return {
          ...doc,
          direction,
        };
      });

      // Avoid infinite loop by performing superficial check
      const stateCnpjs = documents.map(d => d.direction).join('');
      const updatedCnpjs = updatedDocs.map(d => d.direction).join('');
      if (stateCnpjs !== updatedCnpjs) {
        setDocuments(updatedDocs);
      }
    }
  }, [activeCnpj, documents]);

  const handleDocumentsParsed = (newDocs: FiscalDocument[]) => {
    // Append or load
    setDocuments(prev => {
      // Filter out duplicates by access_key
      const existingKeys = new Set(prev.map(d => d.access_key));
      const filteredNew = newDocs.filter(d => !existingKeys.has(d.access_key));
      return [...prev, ...filteredNew];
    });
  };

  const handleLoadDemoData = () => {
    setDocuments(DEMO_DOCUMENTS);
    setActiveCnpj(MOCK_COMPANY_CNPJ);
    setActiveTab('apuracao');
  };

  const handleClearData = () => {
    setDocuments([]);
    setActiveCnpj('');
    setActiveTab('upload');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100" id="main-application-frame">
      {/* SIDEBAR NAVIGATION TAB */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        documentCount={documents.length}
        theme={theme}
        officeName={officeName}
      />

      {/* RIGHT SIDE CONTAINER */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* TOP HEADER STATUS */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 no-print" id="dashboard-global-header">
          <div className="flex items-center space-x-3">
            {activeCnpj && (
              <div className={`flex items-center space-x-1.5 px-3 py-1 ${theme.badgeBg} border ${theme.borderAccent} ${theme.badgeText} text-xs font-bold rounded-xl animate-fade-in`}>
                <Shield className={`h-3.5 w-3.5 ${theme.iconAccent}`} />
                <span>CNPJ Analisado: {maskCnpjCpf(activeCnpj)}</span>
              </div>
            )}
            <h4 className="font-semibold text-slate-700 hidden md:block">
              {companyName || 'Empresa Geral'}
            </h4>
          </div>

          <div className="flex items-center space-x-4">
            {/* User Profile Meta */}
            <div className="flex items-center space-x-2 text-right">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Auditor Fiscal</span>
                <span className="text-[10px] text-slate-400 font-medium block">contato@contabilizandobpo.com.br</span>
              </div>
              <div className="h-10 w-10 bg-slate-100 border border-slate-250 text-slate-700 rounded-full flex items-center justify-center font-bold">
                <User className="h-5 w-5 text-slate-600" />
              </div>
            </div>

            {documents.length > 0 && (
              <button
                onClick={handleClearData}
                title="Limpar todos os dados carregados"
                className="p-2 border border-slate-250 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-xl cursor-pointer transition-colors"
                id="btn-clear-workspace"
              >
                <LogOut className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </header>

        {/* PAGE BODY SWITCHER OR WELCOME OVERLAY */}
        <main className="flex-1 overflow-y-auto bg-slate-50 relative">
          {documents.length === 0 ? (
            <div className="max-w-4xl mx-auto py-12 px-6 flex flex-col items-center justify-center" id="empty-initial-layout">
              {/* BRAND CARD OVERLAY INFO */}
              <div className="bg-slate-900 text-white rounded-3xl p-8 mb-8 w-full shadow-xl relative overflow-hidden" id="about-card-hero">
                <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-64 h-64 bg-slate-500/10 rounded-full blur-3xl pointer-events-none"></div>

                <span className={`px-3 py-1 bg-white/10 ${theme.sidebarHighlightText} font-bold text-[10px] uppercase rounded-lg tracking-wider`}>
                  Reforma Tributária do Consumo
                </span>

                <h2 className="text-3xl font-extrabold text-white mt-4 mb-2 tracking-tight flex items-center gap-2">
                  <span>{officeName}</span>
                  <span className="text-xs font-normal border border-white/20 px-2 py-0.5 rounded-full text-slate-350">Simples Apuração RTC</span>
                </h2>
                <p className="text-slate-300 text-sm max-w-xl leading-relaxed mb-6 font-normal">
                  Plataforma analítica corporativa oferecida aos clientes de <b>{officeName}</b>. Apure e verifique impactos e créditos acumulados de <b>IBS e CBS</b> instituídos pela Lei Complementar 214/2025 de transição.
                </p>

                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={handleLoadDemoData}
                    className={`px-5 py-3 ${theme.primaryBg} ${theme.primaryHoverBg} text-white font-semibold text-sm rounded-xl shadow-lg cursor-pointer transform hover:scale-103 transition-all flex items-center justify-center gap-1.5`}
                  >
                    <Sparkles className={`h-4.5 w-4.5 ${theme.pulseColor} animate-pulse`} />
                    Carregar Dados de Demonstração
                  </button>

                  <div className="text-xs text-slate-400 flex items-center justify-center">
                    * Libera dados simulados completos para teste rápido
                  </div>
                </div>
              </div>

              {/* STEPS IN CAROUSEL GAUGE */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-center text-sm mb-12" id="getting-started-grid">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center hover:shadow-md transition-shadow">
                  <div className={`p-3 ${theme.bulletNumBg} rounded-xl ${theme.badgeText} font-bold mb-3 font-mono`}>01</div>
                  <h4 className="font-bold text-slate-800 mb-1">Upload de Arquivos</h4>
                  <p className="text-slate-500 text-xs">Arraste seus pacotes de XML fiscais de compras e vendas.</p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center hover:shadow-md transition-shadow">
                  <div className={`p-3 ${theme.bulletNumBg} rounded-xl ${theme.badgeText} font-bold mb-3 font-mono`}>02</div>
                  <h4 className="font-bold text-slate-800 mb-1">Auditoria & Balanço</h4>
                  <p className="text-slate-500 text-xs">Apuração de créditos/débitos e regras de inconformidades.</p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center hover:shadow-md transition-shadow">
                  <div className={`p-3 ${theme.bulletNumBg} rounded-xl ${theme.badgeText} font-bold mb-3 font-mono`}>03</div>
                  <h4 className="font-bold text-slate-800 mb-1">Dossiê IA</h4>
                  <p className="text-slate-500 text-xs">Gere um laudo auditado completo com subsídio do Gemini.</p>
                </div>
              </div>

              {/* UPLOAD CARRIER ZONE */}
              <div className="w-full bg-white p-6 rounded-3xl border border-slate-200 shadow-md">
                <h4 className="font-bold text-slate-800 mb-4 text-center">Fazer upload de XMLs próprios</h4>
                <UploadZone
                  onDocumentsParsed={handleDocumentsParsed}
                  activeCnpj={activeCnpj}
                  theme={theme}
                />
              </div>
            </div>
          ) : (
            <div className="h-full w-full">
              {activeTab === 'upload' && (
                <div className="py-6">
                  <h3 className="text-center font-bold text-slate-800 mb-4 text-lg">Carregar mais Notas Fiscais</h3>
                  <UploadZone
                    onDocumentsParsed={handleDocumentsParsed}
                    activeCnpj={activeCnpj}
                    theme={theme}
                  />
                </div>
              )}
              {activeTab === 'explorer' && <Explorador documents={documents} />}
              {activeTab === 'apuracao' && <Apuracao documents={documents} />}
              {activeTab === 'conformidade' && <Conformidade documents={documents} />}
              {activeTab === 'temporal' && <Temporal documents={documents} />}
              {activeTab === 'dossie' && (
                <DossieIA
                  documents={documents}
                  companyName={companyName}
                  companyLogo={companyLogo}
                  selectedModel={selectedModel}
                />
              )}
              {activeTab === 'settings' && (
                <Settings
                  companyName={companyName}
                  setCompanyName={setCompanyName}
                  companyLogo={companyLogo}
                  setCompanyLogo={setCompanyLogo}
                  selectedModel={selectedModel}
                  setSelectedModel={setSelectedModel}
                  officeName={officeName}
                  setOfficeName={setOfficeName}
                  selectedTheme={selectedTheme}
                  setSelectedTheme={setSelectedTheme}
                  theme={theme}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
