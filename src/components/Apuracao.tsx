/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, FileText, ArrowRightLeft, DollarSign, Percent } from 'lucide-react';
import { FiscalDocument } from '../types';
import { calculateApuracao, getCfopBreakdown } from '../services/taxAnalyzer';
import { formatBRL, formatPercent } from '../services/utils';

interface ApuracaoProps {
  documents: FiscalDocument[];
}

export default function Apuracao({ documents }: ApuracaoProps) {
  const result = calculateApuracao(documents);
  const cfops = getCfopBreakdown(documents);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Take top CFOPs for representation in the chart
  const chartData = cfops.slice(0, 8).map(c => ({
    name: `CFOP ${c.cfop}`,
    Crédito: c.credito,
    Débito: c.debito,
  }));

  const isCredora = result.saldo >= 0;

  return (
    <div className="p-6 bg-slate-50 min-h-screen" id="apuracao-wrapper">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-800" id="apuracao-title">
          Painel de Apuração IBS / CBS
        </h2>
        <p className="text-slate-500 text-sm">
          Acompanhe o balanço geral de recolhimento e créditos sob a ótica da Reforma Tributária Dual (LC 214/2025).
        </p>
      </div>

      {/* KPI METRICS HERO ROW */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8" id="apuracao-kpi-row">
        {/* Credits Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <span className="text-sm font-semibold text-slate-400 uppercase tracking-wider block">Créditos Acumulados (Entradas)</span>
            <span className="text-2xl font-bold text-teal-600 block mt-2">{formatBRL(result.totalCr)}</span>
            <div className="flex items-center text-xs text-slate-450 mt-3 bg-slate-50 p-2 rounded-lg">
              <Percent className="h-3 w-3 text-teal-600 mr-1" />
              <span>Aproveitamento médio: <b>{formatPercent(result.creditRate)}</b></span>
            </div>
          </div>
          <div className="p-3 bg-teal-50 rounded-xl text-teal-600">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>

        {/* Debits Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <span className="text-sm font-semibold text-slate-400 uppercase tracking-wider block">Débitos Registrados (Saídas)</span>
            <span className="text-2xl font-bold text-slate-800 block mt-2">{formatBRL(result.totalDb)}</span>
            <div className="flex items-center text-xs text-slate-450 mt-3 bg-slate-50 p-2 rounded-lg">
              <Percent className="h-3 w-3 text-slate-400 mr-1" />
              <span>Alíquota média saídas: <b>{formatPercent(result.debitRate)}</b></span>
            </div>
          </div>
          <div className="p-3 bg-slate-100 rounded-xl text-slate-600">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>

        {/* Net Balance Card */}
        <div className={`p-6 rounded-2xl border shadow-sm flex items-start justify-between transition-all duration-300 ${
          isCredora
            ? 'bg-teal-50/50 border-teal-200'
            : 'bg-rose-50/50 border-rose-200'
        }`}>
          <div>
            <span className="text-sm font-bold text-slate-500 uppercase tracking-wider block">Saldo Geral de Apuração</span>
            <span className={`text-2xl font-extrabold mt-2 block ${isCredora ? 'text-teal-700' : 'text-rose-700'}`}>
              {formatBRL(result.saldo)}
            </span>
            <div className="mt-3">
              <span className={`px-2.5 py-1 text-xs font-bold rounded-lg ${
                isCredora ? 'bg-teal-100 text-teal-800' : 'bg-rose-100 text-rose-800'
              }`}>
                {isCredora ? 'Posição Credora (Saldo de Compensação)' : 'Posição Devedora (Imposto a Recolher)'}
              </span>
            </div>
          </div>
          <div className={`p-3 rounded-xl ${isCredora ? 'bg-teal-100/60 text-teal-800' : 'bg-rose-100/60 text-rose-800'}`}>
            <ArrowRightLeft className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* CHARTS CONTAINER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8" id="apuracao-analytics-row">
        {/* Recharts Bar Chart of top CFOPs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0">
          <div className="mb-4">
            <h4 className="font-bold text-slate-800">Créditos e Débitos por CFOP (Top 8)</h4>
            <p className="text-slate-400 text-xs">Comparativo de destaque IBS/CBS nas principais operações comerciais.</p>
          </div>
          <div className="h-[280px] w-full min-w-0">
            {chartData.length === 0 ? (
               <div className="flex flex-col items-center justify-center h-full text-slate-350">
                 <p className="text-sm font-medium">Sem dados suficientes para gerar o gráfico</p>
               </div>
            ) : mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `R$${v}`} tickLine={false} />
                  <Tooltip formatter={(value) => formatBRL(value as number)} contentStyle={{ borderRadius: '12px' }} />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Crédito" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Débito" fill="#475569" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full bg-slate-50 animate-pulse rounded-xl" />
            )}
          </div>
        </div>

        {/* Highlight Stats / Operations Context */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0">
          <div>
            <h4 className="font-bold text-slate-800 mb-2">Resumo de Transações Comerciais</h4>
            <p className="text-slate-400 text-xs mb-4">Informações importantes de base de faturamento consolidado.</p>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-150 rounded-xl">
                <span className="text-sm font-medium text-slate-600">Base total de faturamento (Saídas)</span>
                <span className="text-sm font-bold text-slate-800">{formatBRL(result.totalOutbound)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-150 rounded-xl">
                <span className="text-sm font-medium text-slate-600">Base total de compras elegíveis (Entradas)</span>
                <span className="text-sm font-bold text-slate-800">{formatBRL(result.totalInbound)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-150 rounded-xl">
                <span className="text-sm font-medium text-slate-600">Eficiência global RTC na receita</span>
                <span className={`text-sm font-bold ${result.balanceRate >= 0 ? 'text-teal-600' : 'text-rose-600'}`}>
                  {formatPercent(result.balanceRate)}
                </span>
              </div>
            </div>
          </div>
          <div className="text-xs text-slate-400 mt-4 leading-relaxed bg-amber-50/50 p-3 rounded-xl border border-amber-100 flex items-start gap-2">
            <span>⚠️</span>
            <span>A legislação tributária dual estabelece regras específicas para compensação de haveres credores do IBS e da CBS. Os créditos podem sofrer atraso ou regulação para compensação futura.</span>
          </div>
        </div>
      </div>

      {/* CFOP BREAKDOWN TABULAR VIEW */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm" id="cfop-breakdown-panel">
        <div className="px-6 py-4 border-b border-slate-150 bg-slate-50/30 flex items-center justify-between">
          <h4 className="font-bold text-slate-800">Detalhamento Técnico por Código de CFOP</h4>
          <span className="text-xs font-semibold text-teal-600 bg-teal-50 px-2 py-1 rounded">CFOPs Ativos: {cfops.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider border-b border-slate-150">
                <th className="px-6 py-3">Código CFOP</th>
                <th className="px-6 py-3">Descrição Operacional</th>
                <th className="px-6 py-3 text-center">Itens Processados</th>
                <th className="px-6 py-3 text-right">Valor Líquido</th>
                <th className="px-6 py-3 text-right text-teal-600">Créditos de Entrada</th>
                <th className="px-6 py-3 text-right text-slate-600">Débitos de Saída</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 text-slate-700">
              {cfops.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400 font-medium">
                    Nenhum lançamento no detalhamento por CFOP
                  </td>
                </tr>
              ) : (
                cfops.map(c => (
                  <tr key={c.cfop} className="hover:bg-slate-50/30 transition-colors">
                    <td className="px-6 py-3 font-mono font-bold text-slate-800">{c.cfop}</td>
                    <td className="px-6 py-3 text-slate-500 max-w-[280px] truncate">{c.description}</td>
                    <td className="px-6 py-3 text-center font-semibold font-mono">{c.count}</td>
                    <td className="px-6 py-3 text-right font-medium text-slate-600">{formatBRL(c.totalValue)}</td>
                    <td className="px-6 py-3 text-right font-bold text-teal-600">{c.credito > 0 ? formatBRL(c.credito) : '-'}</td>
                    <td className="px-6 py-3 text-right font-bold text-slate-700">{c.debito > 0 ? formatBRL(c.debito) : '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
