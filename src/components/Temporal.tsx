/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { CalendarRange, CalendarCheck, TrendingUp, TrendingDown, Sparkles, SlidersHorizontal } from 'lucide-react';
import { FiscalDocument } from '../types';
import { getTemporalApuracao, TemporalPeriod } from '../services/taxAnalyzer';
import { formatBRL, formatPercent } from '../services/utils';

interface TemporalProps {
  documents: FiscalDocument[];
}

export default function Temporal({ documents }: TemporalProps) {
  const [periodType, setPeriodType] = useState<'monthly' | 'quarterly'>('monthly');
  const [mounted, setMounted] = useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const rawPeriods = getTemporalApuracao(documents, periodType);

  // Compute cumulative balance progress over time
  let cumulative = 0;
  const chartData = rawPeriods.map(p => {
    cumulative += p.saldo;
    return {
      name: p.label,
      Crédito: p.credito,
      Débito: p.debito,
      Saldo: p.saldo,
      Acumulado: cumulative,
      faturamento: p.outbound,
      efeitoLiquido: p.outbound > 0 ? (p.saldo / p.outbound) * 100 : 0,
    };
  });

  // Calculate statistical highlights:
  // Best period (highest positive saldo/credit or least debit)
  let bestPeriod: TemporalPeriod | null = null;
  let worstPeriod: TemporalPeriod | null = null;

  rawPeriods.forEach(p => {
    if (!bestPeriod || p.saldo > bestPeriod.saldo) {
      bestPeriod = p;
    }
    if (!worstPeriod || p.saldo < worstPeriod.saldo) {
      worstPeriod = p;
    }
  });

  // Calculate direction trend: compare first period to last
  let trendDirection: 'up' | 'down' | 'neutral' = 'neutral';
  if (rawPeriods.length >= 2) {
    const first = rawPeriods[0].saldo;
    const last = rawPeriods[rawPeriods.length - 1].saldo;
    if (last > first) trendDirection = 'up';
    else if (last < first) trendDirection = 'down';
  }

  return (
    <div className="p-6 bg-slate-50 min-h-screen" id="temporal-wrapper">
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800" id="temporal-title">
            Análise e Evolução Temporal
          </h2>
          <p className="text-slate-500 text-sm">
            Monitore o avanço cronológico mensal de créditos, débitos e faturamentos sob o regime dual.
          </p>
        </div>

        {/* Mensal/Trimestral Toggle */}
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shadow-sm shrink-0" id="temporal-view-toggle">
          <button
            onClick={() => setPeriodType('monthly')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors flex items-center ${
              periodType === 'monthly'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5 mr-1.5" />
            Visão Mensal
          </button>
          <button
            onClick={() => setPeriodType('quarterly')}
            className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors flex items-center ${
              periodType === 'quarterly'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <CalendarCheck className="h-3.5 w-3.5 mr-1.5" />
            Visão Trimestral
          </button>
        </div>
      </div>

      {rawPeriods.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-150 shadow-sm" id="empty-temporal-panel">
          <SlidersHorizontal className="h-12 w-12 text-slate-300 mb-3 animate-pulse" />
          <h4 className="text-lg font-medium text-slate-700">Dados Temporais Insuficientes</h4>
          <p className="text-slate-400 text-sm mt-1 max-w-sm text-center">
            Notas fiscais sem datas válidas ou fora do padrão operacional. Carregue mais XMLs com datas comerciais ativas para liberar a evolução temporal.
          </p>
        </div>
      ) : (
        <div className="space-y-6" id="temporal-active-view">
          {/* STATS SUMMARY HIGHLIGHT CARDS ROW */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="temporal-highlights-row">
            {/* Best Period Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-teal-50 text-teal-650 rounded-xl shrink-0">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Melhor Período Fiscal</span>
                <span className="font-extrabold text-slate-800 text-sm block mt-0.5">
                  {bestPeriod ? (bestPeriod as TemporalPeriod).label : 'Indefinido'}
                </span>
                <span className="text-xs font-bold text-teal-600 block mt-1">
                  Saldo: {bestPeriod ? formatBRL((bestPeriod as TemporalPeriod).saldo) : '-'}
                </span>
              </div>
            </div>

            {/* Worst Period Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-rose-50 text-rose-650 rounded-xl shrink-0">
                <TrendingDown className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Período de Menor Saldo</span>
                <span className="font-extrabold text-slate-800 text-sm block mt-0.5">
                  {worstPeriod ? (worstPeriod as TemporalPeriod).label : 'Indefinido'}
                </span>
                <span className="text-xs font-bold text-rose-600 block mt-1">
                  Saldo: {worstPeriod ? formatBRL((worstPeriod as TemporalPeriod).saldo) : '-'}
                </span>
              </div>
            </div>

            {/* Trend Direction Card */}
            <div className={`p-5 rounded-2xl border shadow-sm flex items-center gap-4 ${
              trendDirection === 'up' ? 'bg-teal-50/20 border-teal-150' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className={`p-3 rounded-xl shrink-0 ${
                trendDirection === 'up' ? 'bg-teal-100 text-teal-850' : 'bg-slate-200 text-slate-700'
              }`}>
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Direcionamento do Saldo</span>
                <span className="font-extrabold text-slate-800 text-sm block mt-0.5 uppercase">
                  {trendDirection === 'up' ? 'Tendência de Alta' : trendDirection === 'down' ? 'Tendência de Queda' : 'Estável/Neutro'}
                </span>
                <span className="text-xs text-slate-500 block mt-1">
                  Comparação cronológica do período inicial ao final
                </span>
              </div>
            </div>
          </div>

          {/* TWO GRAPHICS ROW (Composed with Credits/Debits/Balance + Cumulative Progressive Area) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="temporal-charts-container">
            {/* 1. Composed Chart */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm min-w-0">
              <div className="mb-4">
                <h4 className="font-bold text-slate-800">Evolução de Créditos e Débitos</h4>
                <p className="text-slate-400 text-xs">Acompanhamento contínuo por período de arrecadação.</p>
              </div>
              <div className="h-[280px] w-full min-w-0">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `R$${v}`} tickLine={false} />
                      <Tooltip formatter={(value) => formatBRL(value as number)} contentStyle={{ borderRadius: '12px' }} />
                      <Legend iconSize={10} wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="Crédito" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Débito" fill="#64748b" radius={[4, 4, 0, 0]} />
                      <Line type="monotone" dataKey="Saldo" stroke="#e11d48" strokeWidth={2} dot={{ r: 4 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full bg-slate-100 animate-pulse rounded-xl" />
                )}
              </div>
            </div>

            {/* 2. Cumulative area chart */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm min-w-0">
              <div className="mb-4">
                <h4 className="font-bold text-slate-800">Tendência Histórica de Saldo Acumulado</h4>
                <p className="text-slate-400 text-xs">Visão cumulativa dos direitos credores apurados.</p>
              </div>
              <div className="h-[280px] w-full min-w-0">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="colorAcumulado" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `R$${v}`} tickLine={false} />
                      <Tooltip formatter={(value) => formatBRL(value as number)} contentStyle={{ borderRadius: '12px' }} />
                      <Area type="monotone" dataKey="Acumulado" stroke="#0d9488" strokeWidth={2} fillOpacity={1} fill="url(#colorAcumulado)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full bg-slate-100 animate-pulse rounded-xl" />
                )}
              </div>
            </div>
          </div>

          {/* TABULAR DISPLAY FOR PERIODS */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm" id="temporal-grid-table">
            <div className="px-6 py-4 border-b border-slate-150 bg-slate-50/30">
              <h4 className="font-bold text-slate-800">Tabela de Lançamentos por Períodos de Competência</h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider border-b border-slate-150">
                    <th className="px-6 py-3">Competência / Período</th>
                    <th className="px-6 py-3 text-right">Faturamento Bruto</th>
                    <th className="px-6 py-3 text-right text-teal-600">Créditos IBS/CBS</th>
                    <th className="px-6 py-3 text-right text-slate-600">Débitos IBS/CBS</th>
                    <th className="px-6 py-3 text-right">Saldo do Período</th>
                    <th className="px-6 py-3 text-right">Efeito Líquido s/ Faturamento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 text-slate-700">
                  {chartData.map((p, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/30 transition-colors">
                      <td className="px-6 py-3 font-bold text-slate-800">{p.name}</td>
                      <td className="px-6 py-3 text-right font-medium text-slate-600">{formatBRL(p.faturamento)}</td>
                      <td className="px-6 py-3 text-right font-bold text-teal-600">{formatBRL(p.Crédito)}</td>
                      <td className="px-6 py-3 text-right font-bold text-slate-700">{formatBRL(p.Débito)}</td>
                      <td className={`px-6 py-3 text-right font-bold ${p.Saldo >= 0 ? 'text-teal-700' : 'text-rose-700'}`}>
                        {formatBRL(p.Saldo)}
                      </td>
                      <td className={`px-6 py-3 text-right font-semibold ${p.efeitoLiquido >= 0 ? 'text-teal-600' : 'text-rose-600'}`}>
                        {formatPercent(p.efeitoLiquido)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
