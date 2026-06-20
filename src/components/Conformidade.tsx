/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, ShieldAlert, FileWarning, CheckCircle2, MessageSquareWarning, ArrowRight } from 'lucide-react';
import { FiscalDocument } from '../types';
import { detectInconformidades } from '../services/taxAnalyzer';
import { formatBRL, formatDateBR, maskCnpjCpf } from '../services/utils';

interface ConformidadeProps {
  documents: FiscalDocument[];
}

export default function Conformidade({ documents }: ConformidadeProps) {
  const inconformidades = detectInconformidades(documents);

  // Split vendor vs sales errors
  const vendorBreaches = inconformidades.filter(item => item.reason.toLowerCase().includes('fornecedor'));
  const salesBreaches = inconformidades.filter(item => item.reason.toLowerCase().includes('nossa empresa'));

  return (
    <div className="p-6 bg-slate-50 min-h-screen" id="conformidade-wrapper">
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800" id="conformidade-title">
            Auditoria e Conformidade Fiscal
          </h2>
          <p className="text-slate-500 text-sm">
            Audite descumprimentos de destaque obrigatório de IBS e CBS instituídos pela Lei Complementar 214/2025.
          </p>
        </div>
        {inconformidades.length > 0 && (
          <span className="px-3.5 py-1.5 bg-rose-100 text-rose-850 font-bold border border-rose-200 text-xs rounded-xl flex items-center shrink-0">
            <AlertTriangle className="h-4 w-4 mr-1.5 text-rose-600 shrink-0" />
            {inconformidades.length} Alertas de Desconformidade
          </span>
        )}
      </div>

      {inconformidades.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-teal-150 shadow-sm max-w-4xl mx-auto text-center" id="empty-conformidade">
          <div className="p-4 bg-teal-50 text-teal-600 rounded-full mb-4">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h3 className="text-xl font-bold text-slate-800">Sua Carteira está 100% em Conformidade!</h3>
          <p className="text-slate-500 text-sm max-w-md mt-2 leading-relaxed">
            Nenhuma incoerência nas notas fiscais foi detectada. Todos os fornecedores RPA destacaram IBS/CBS corretamente em operações comerciais vigentes de 2026+. Parabéns pela excelente governança fiscal!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="conformidade-layouts-grid">
          {/* INCONFORMITIES DETAILS TABLE SECTION */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 flex items-center mb-4">
                <FileWarning className="h-5 w-5 mr-2 text-rose-600" />
                Registros de Ocorrências Fiscais Detectados
              </h3>

              <div className="space-y-4">
                {inconformidades.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="bg-rose-50 text-rose-700 px-2.5 py-1 text-xs font-bold rounded-lg uppercase tracking-wide">
                        Inconformidade {item.document_type}
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        Chave: ...{item.document_access_key.substring(30)}
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-slate-800 mb-2 leading-relaxed">
                      {item.reason}
                    </p>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs text-slate-500 mt-3 pt-3 border-t border-slate-150">
                      <div>
                        <span className="block text-slate-400">Fornecedor</span>
                        <span className="font-medium text-slate-700 truncate block max-w-[150px]">{item.issuer_name}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Data Nota</span>
                        <span className="font-medium text-slate-700">{formatDateBR(item.issue_date)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Origem</span>
                        <span className="font-medium text-slate-700 truncate block max-w-[120px]">{item.source_filename}</span>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-400">Valor Operação</span>
                        <span className="font-bold text-slate-800">{formatBRL(item.total_value)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* AUDITOR'S STATS SUMMARY & ACTION STEPS */}
          <div className="space-y-6">
            {/* Split Breaches Summary Count Card */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-lg">
              <h4 className="font-bold text-slate-200 uppercase text-xs tracking-wider mb-4 flex items-center">
                <ShieldAlert className="h-4 w-4 mr-2 text-rose-500" />
                Resumo de Controles de Risco
              </h4>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-sm text-slate-400">Perdas financeiras (Crédito de Compras)</span>
                  <span className="text-lg font-bold text-rose-400 font-mono">
                    {vendorBreaches.length} notas
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-sm text-slate-400">Risco Autuação (Notas de Vendas)</span>
                  <span className="text-lg font-bold text-amber-400 font-mono">
                    {salesBreaches.length} notas
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-md text-slate-200">Total Descumprimentos</span>
                  <span className="text-xl font-extrabold text-white font-mono">
                    {inconformidades.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Practical advice card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h4 className="font-bold text-slate-800 mb-3 flex items-center text-sm uppercase">
                <MessageSquareWarning className="h-4 w-4 mr-1.5 text-teal-600" />
                Plano de Ação para Correção
              </h4>
              <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
                <div className="flex items-start gap-2">
                  <span className="p-1 px-2 bg-slate-100 text-slate-700 font-bold rounded-lg shrink-0">1</span>
                  <div>
                    <b className="text-slate-800">Notificação Imediata</b>
                    <p className="mt-1 text-slate-500">
                      Envie uma carta ou comunicado aos fornecedores identificados solicitando a regularização cadastral e a emissão de nota corretiva (NF-e complementar com destaque CBS/IBS).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="p-1 px-2 bg-slate-100 text-slate-700 font-bold rounded-lg shrink-0">2</span>
                  <div>
                    <b className="text-slate-800">Retenção de Pagamentos</b>
                    <p className="mt-1 text-slate-500">
                      Caso o contrato preveja, condicione o pagamento das parcelas de fretes (CT-e) ou serviços nacionais (NFS-e) à regularização do destaque do imposto que gerou direito ao crédito.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="p-1 px-2 bg-slate-100 text-slate-700 font-bold rounded-lg shrink-0">3</span>
                  <div>
                    <b className="text-slate-800">Sincronia do ERP</b>
                    <p className="mt-1 text-slate-500">
                      Audite o cadastro fiscal de faturamento da sua empresa no ERP para garantir que notas de saída de regime RPA destaquem adequadamente as alíquotas vigentes do IBS/CBS.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-5 border-t border-slate-150 pt-4 flex items-center justify-between">
                <span className="text-xs text-slate-400">Consulte o PRD LC 214/2025</span>
                <ArrowRight className="h-4 w-4 text-teal-600" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
