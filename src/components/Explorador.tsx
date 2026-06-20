/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Search, Eye, FileSpreadsheet, FileClock, ArrowUpRight, ArrowDownLeft, X, Notebook } from 'lucide-react';
import { FiscalDocument, DocumentType } from '../types';
import { formatBRL, formatDateBR, maskCnpjCpf } from '../services/utils';
import { enrichDocumentItems } from '../services/taxAnalyzer';

interface ExploradorProps {
  documents: FiscalDocument[];
}

export default function Explorador({ documents }: ExploradorProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [dirFilter, setDirFilter] = useState<string>('ALL');
  const [selectedDoc, setSelectedDoc] = useState<FiscalDocument | null>(null);

  // Filter implementation
  const filtered = documents.filter(doc => {
    // Search
    const searchLower = searchTerm.toLowerCase();
    const matchSearch =
      doc.issuer.name.toLowerCase().includes(searchLower) ||
      doc.receiver.name.toLowerCase().includes(searchLower) ||
      doc.issuer.cnpj_cpf.includes(searchLower) ||
      doc.receiver.cnpj_cpf.includes(searchLower) ||
      doc.access_key.includes(searchLower) ||
      doc.source_filename.toLowerCase().includes(searchLower);

    // Document Type
    const matchType = typeFilter === 'ALL' || doc.document_type === typeFilter;

    // Direction
    const matchDir = dirFilter === 'ALL' || doc.direction === dirFilter;

    return matchSearch && matchType && matchDir;
  });

  return (
    <div className="p-6 bg-slate-50 min-h-screen" id="explorer-wrapper">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800" id="explorer-title">
            Explorador de Documentos Fiscais
          </h2>
          <p className="text-slate-500 text-sm">
            Consulte todos os arquivos carregados na sessão e inspecione itens de forma isolada.
          </p>
        </div>
        <div className="flex items-center space-x-2 text-sm text-slate-500 bg-white border border-slate-250 px-4 py-2 rounded-xl" id="doc-counter-badge">
          <FileSpreadsheet className="h-4 w-4 text-teal-600" />
          <span><b>{filtered.length}</b> de <b>{documents.length}</b> catalogados</span>
        </div>
      </div>

      {/* FILTER PANEL */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm flex flex-col md:flex-row md:items-center gap-4" id="explorer-filters">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Pesquise por emitente, CNPJ, parceiro ou chave de acesso..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-52 border border-slate-250 rounded-xl text-sm focus:outline-none focus:border-teal-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Document Type Dropdown */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-250 rounded-xl text-sm text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
          >
            <option value="ALL">Todos os Tipos</option>
            <option value="NFE">NF-e (Produto)</option>
            <option value="NFCE">NFC-e (Consumidor)</option>
            <option value="CTE">CT-e (Transporte)</option>
            <option value="NFSE">NFS-e (Serviço)</option>
          </select>

          {/* Direction Filter Dropdown */}
          <select
            value={dirFilter}
            onChange={(e) => setDirFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-250 rounded-xl text-sm text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
          >
            <option value="ALL">Todo Fluxo (E/S)</option>
            <option value="INBOUND">Entradas (Créditos)</option>
            <option value="OUTBOUND">Saídas (Débitos)</option>
          </select>
        </div>
      </div>

      {/* DOCUMENTS GRID LIST */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-150 shadow-sm" id="empty-filtered-explorer">
          <FileClock className="h-12 w-12 text-slate-300 mb-3" />
          <h4 className="text-lg font-medium text-slate-700">Nenhum documento encontrado</h4>
          <p className="text-slate-400 text-sm text-center max-w-sm mt-1">
            Nenhuma nota fiscal corresponde aos filtros informados. Experimente limpar ou ajustar o termo de pesquisa.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm" id="explorer-grid-table">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                  <th className="px-6 py-4">Chave / Origem</th>
                  <th className="px-6 py-4">Tipo</th>
                  <th className="px-6 py-4">Parceiro Fiscal</th>
                  <th className="px-6 py-4 text-center">Fluxo</th>
                  <th className="px-6 py-4">Data Emissão</th>
                  <th className="px-6 py-4 text-right">Valor Total</th>
                  <th className="px-6 py-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 text-sm text-slate-700">
                {filtered.map((doc) => {
                  const partner = doc.direction === 'INBOUND' ? doc.issuer : doc.receiver;
                  const isIncoming = doc.direction === 'INBOUND';

                  return (
                    <tr key={doc.access_key} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-mono text-xs font-semibold text-slate-700">
                          {doc.access_key.substring(0, 10)}...{doc.access_key.substring(34)}
                        </div>
                        <div className="text-slate-400 text-xs truncate max-w-[150px]">{doc.source_filename}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 text-xs font-bold rounded-lg ${
                          doc.document_type === 'NFE' ? 'bg-teal-50 text-teal-700' :
                          doc.document_type === 'NFCE' ? 'bg-indigo-50 text-indigo-700' :
                          doc.document_type === 'CTE' ? 'bg-orange-50 text-orange-700' :
                          'bg-sky-50 text-sky-700'
                        }`}>
                          {doc.document_type}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-800 truncate max-w-[200px]">{partner?.name}</div>
                        <div className="text-slate-400 text-xs font-mono">{maskCnpjCpf(partner?.cnpj_cpf)}</div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${
                          isIncoming ? 'bg-teal-50 text-teal-700' : 'bg-red-50 text-red-700'
                        }`}>
                          {isIncoming ? (
                            <>
                              <ArrowDownLeft className="h-3 w-3 mr-1" />
                              Entrada
                            </>
                          ) : (
                            <>
                              <ArrowUpRight className="h-3 w-3 mr-1" />
                              Saída
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {formatDateBR(doc.issue_date)}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-slate-800">
                        {formatBRL(doc.total_value)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          onClick={() => setSelectedDoc(enrichDocumentItems(doc))}
                          className="p-1 px-3 text-xs bg-slate-100 hover:bg-teal-600 border border-slate-200 text-slate-700 hover:text-white rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 font-semibold"
                        >
                          <Eye className="h-3 w-3" />
                          Ver Detalhes
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DOCUMENT DETAIL MODAL */}
      {selectedDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in"
          id="document-details-modal"
        >
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100">
            {/* Modal Header */}
            <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <span className="text-xs uppercase bg-white/10 text-slate-300 font-bold tracking-wider px-2 py-1 rounded-md mb-2 inline-block">
                  {selectedDoc.document_type} (Versão {selectedDoc.version})
                </span>
                <h3 className="text-lg font-bold font-mono">
                  Nota: #{selectedDoc.access_key}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDoc(null)}
                className="text-slate-400 hover:text-white bg-slate-800 p-2 rounded-full cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="overflow-y-auto p-6 space-y-6">
              {/* Partner Profiles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Emitente (Vendedor)</div>
                  <div className="font-semibold text-slate-850 truncate">{selectedDoc.issuer.name}</div>
                  <div className="text-sm font-mono text-slate-550 mt-1">CNPJ/CPF: {maskCnpjCpf(selectedDoc.issuer.cnpj_cpf)}</div>
                  <div className="flex items-center mt-3 gap-2">
                    <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold">{selectedDoc.issuer.uf || 'UF'}</span>
                    <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold uppercase">{selectedDoc.tax_regime}</span>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Destinatário (Comprador)</div>
                  <div className="font-semibold text-slate-850 truncate">{selectedDoc.receiver.name}</div>
                  <div className="text-sm font-mono text-slate-550 mt-1">CNPJ/CPF: {maskCnpjCpf(selectedDoc.receiver.cnpj_cpf)}</div>
                  <div className="flex items-center mt-3 gap-2">
                    <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-bold">{selectedDoc.receiver.uf || 'UF'}</span>
                    <span className="text-xs bg-sky-200 text-sky-700 px-2 py-0.5 rounded font-bold">Fluxo: {selectedDoc.direction}</span>
                  </div>
                </div>
              </div>

              {/* General details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm" id="modal-doc-indicators">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <div className="text-xs text-slate-400">Data de Emissão</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{formatDateBR(selectedDoc.issue_date)}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <div className="text-xs text-slate-400">Finalidade</div>
                  <div className="font-semibold text-slate-800 mt-0.5 uppercase">{selectedDoc.purpose}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <div className="text-xs text-slate-400">Origem Arquivo</div>
                  <div className="font-semibold text-slate-800 mt-0.5 truncate">{selectedDoc.source_filename}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-150">
                  <div className="text-xs text-slate-400">Status Nota</div>
                  <div className="font-semibold text-teal-600 mt-0.5 uppercase">{selectedDoc.status}</div>
                </div>
              </div>

              {/* Items details table */}
              <div>
                <h4 className="font-bold text-slate-800 mb-3 flex items-center">
                  <Notebook className="h-4 w-4 mr-2 text-teal-600" />
                  Itens e Itinerário do Documento ({selectedDoc.items.length})
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-250 uppercase">
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Descrição / Operação</th>
                        <th className="px-4 py-3">CFOP / NCM</th>
                        <th className="px-4 py-3 text-right">Valor Líquido</th>
                        <th className="px-4 py-3 text-center bg-teal-50/50 text-teal-800">IBS destacado</th>
                        <th className="px-4 py-3 text-center bg-teal-50/50 text-teal-800">CBS destacado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150">
                      {selectedDoc.items.map((item) => (
                        <tr key={item.item_number} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3 font-semibold text-slate-500">{item.item_number}</td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-slate-800">{item.description}</span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-400 text-xs">
                            CFOP: <b className="text-slate-650">{item.cfop}</b> | NCM: <b className="text-slate-650">{item.ncm}</b>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-700">
                            {formatBRL(item.net_value)}
                          </td>
                          {/* IBS */}
                          <td className="px-4 py-3 text-center bg-teal-50/20 font-bold text-teal-800">
                            {item.rtc.vIBS && item.rtc.vIBS > 0 ? (
                              <div className="flex flex-col">
                                <span>{formatBRL(item.rtc.vIBS)}</span>
                                <span className="text-[10px] font-normal text-slate-400">BC: {formatBRL(item.rtc.vBC)} | Alíq: {item.rtc.pIBS}%</span>
                              </div>
                            ) : (
                              <span className="text-slate-350">-</span>
                            )}
                          </td>
                          {/* CBS */}
                          <td className="px-4 py-3 text-center bg-teal-50/20 font-bold text-teal-800">
                            {item.rtc.vCBS && item.rtc.vCBS > 0 ? (
                              <div className="flex flex-col">
                                <span>{formatBRL(item.rtc.vCBS)}</span>
                                <span className="text-[10px] font-normal text-slate-400">BC: {formatBRL(item.rtc.vBC)} | Alíq: {item.rtc.pCBS}%</span>
                              </div>
                            ) : (
                              <span className="text-slate-350">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Document Totals summary card */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5" id="modal-finance-summary">
                <h4 className="font-bold text-slate-800 mb-4 uppercase text-xs tracking-wider">Detalhamento de Valores Totais</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-slate-400 text-xs">Valor Produtos</div>
                    <span className="font-bold text-slate-700 mt-1 block">{formatBRL(selectedDoc.totals.vProd || selectedDoc.total_value)}</span>
                  </div>
                  <div>
                    <div className="text-slate-400 text-xs">IBS Total destacado</div>
                    <span className="font-bold text-teal-700 mt-1 block">{formatBRL(selectedDoc.totals.vIBS)}</span>
                  </div>
                  <div>
                    <div className="text-slate-400 text-xs">CBS Total destacada</div>
                    <span className="font-bold text-teal-700 mt-1 block">{formatBRL(selectedDoc.totals.vCBS)}</span>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm text-right">
                    <div className="text-slate-400 text-xs">Valor Total Nota</div>
                    <span className="font-extrabold text-slate-900 mt-1 block text-lg">{formatBRL(selectedDoc.total_value)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedDoc(null)}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Fechar Painel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
