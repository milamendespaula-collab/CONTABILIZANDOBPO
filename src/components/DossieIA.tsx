/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Sparkles, Play, RefreshCw, Download, Printer, Check, Clipboard, FileText, AlertCircle } from 'lucide-react';
import { FiscalDocument } from '../types';
import { buildAiContext } from '../services/aiContext';
import Logo from './Logo';

interface DossieIAProps {
  documents: FiscalDocument[];
  companyName: string;
  companyLogo: string;
  selectedModel: string;
}

const STAGES = [
  'Compilando dados agregados da sessão...',
  'Aplicando regras de não-cumulatividade dual da LC 214/2025...',
  'Verificando enquadramentos estratégicos e regimes das notas...',
  'Agrupando faturamentos por perfil de adquirentes (B2B vs B2C)...',
  'Auditando inconformidades comerciais sem IBS/CBS...',
  'Sintetizando tabelas de CFOP e categorias operacionais...',
  'Enviando requisição segura ao modelo Gemini...',
  'Recebendo streaming em tempo real do relatório...',
  'Finalizando o dossiê fiscal...',
];

export default function DossieIA({ documents, companyName, companyLogo, selectedModel }: DossieIAProps) {
  const [loading, setLoading] = useState(false);
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [timer, setTimer] = useState(0);
  const [reportText, setReportText] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Sincroniza o timer e as fases de carregamento
  useEffect(() => {
    let timerInterval: any;
    let stageInterval: any;

    if (loading) {
      setTimer(0);
      setCurrentStageIndex(0);

      timerInterval = setInterval(() => {
        setTimer(prev => prev + 1);
      }, 1000);

      stageInterval = setInterval(() => {
        setCurrentStageIndex(prev => {
          if (prev < STAGES.length - 2) {
            return prev + 1;
          }
          return prev;
        });
      }, 3500);
    } else {
      clearInterval(timerInterval);
      clearInterval(stageInterval);
    }

    return () => {
      clearInterval(timerInterval);
      clearInterval(stageInterval);
    };
  }, [loading]);

  const handleGenerateReport = async () => {
    if (documents.length === 0) return;
    setLoading(true);
    setReportText('');
    setErrorMsg('');

    try {
      // 1. Build context with strict privacy (no CNPJs/keys/names)
      const context = buildAiContext(documents);

      // 2. Fetch from full-stack backend `/api/ai`
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          context,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || 'Falha ao conectar ao servidor de IA.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming de dados indisponível no navegador.');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      // Trocando fase de progresso para a fase de streaming (últimos estágios)
      setCurrentStageIndex(7); // "Recebendo streaming em tempo real..."

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;

        // Process message blocks divided by "\n\n"
        const lines = buffer.split('\n\n');
        // Keep the last partial block in buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.substring(6).trim();
            if (dataStr === '[DONE]') {
              break;
            }
            try {
              const dataObj = JSON.parse(dataStr);
              if (dataObj.error) {
                throw new Error(dataObj.error);
              }
              if (dataObj.text) {
                setReportText(prev => prev + dataObj.text);
              }
            } catch (pErr) {
              // Ignore single block parse failures
            }
          }
        }
      }

      // Finish successfully
      setCurrentStageIndex(8); // "Finalizando..."
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Erro inesperado na chamada ao processador generativo.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    if (!reportText) return;

    const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Dossiê Tributário IBS/CBS - Simples Apuração RTC</title>
  <style>
    body {
      font-family: 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #334155;
      max-width: 800px;
      margin: 40px auto;
      padding: 20px;
      background-color: #f8fafc;
    }
    .container {
      background-color: #ffffff;
      padding: 40px;
      border-radius: 16px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05);
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0d9488;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .logo-container img {
      max-height: 60px;
      object-contain: fit;
    }
    .title-block h1 {
      margin: 0;
      color: #0f172a;
      font-size: 24px;
    }
    .meta {
      font-size: 13px;
      color: #64748b;
      margin-top: 5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
      font-size: 14px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 10px;
      text-align: left;
    }
    th {
      background-color: #f1f5f9;
      color: #0f172a;
      font-weight: bold;
    }
    h1, h2, h3 {
      color: #0f172a;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 8px;
    }
    h2 {
      margin-top: 30px;
      font-size: 20px;
    }
    .footer {
      text-align: center;
      font-size: 11px;
      color: #94a3b8;
      margin-top: 50px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="title-block">
        <h1>Dossiê Tributário IBS/CBS</h1>
        <div class="meta">
          Preparado por: <b>${companyName || 'Simples Apuração RTC'}</b><br>
          Modelo Empregado IA: <b>${selectedModel}</b> | Período: 2026/Reforma
        </div>
      </div>
      ${companyLogo ? `<div class="logo-container"><img src="${companyLogo}" alt="Logo"/></div>` : `
      <div class="logo-container">
        <svg viewBox="0 0 600 120" width="160" height="32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M 65 31 A 24 24 0 1 0 65 61" stroke="#F2B705" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 18 110 L 98 10" stroke="#F2B705" stroke-width="11" stroke-linecap="round"/>
          <circle cx="84" cy="74" r="20" stroke="#F2B705" stroke-width="11"/>
          <text x="115" y="70" fill="#0B1521" font-family="'Helvetica Neue', Arial, sans-serif" font-size="48" font-weight="800" letter-spacing="0.04em">NTABILIZANDO</text>
          <text x="115" y="96" fill="#F2B705" font-family="'Helvetica Neue', Arial, sans-serif" font-size="14.5" font-weight="700" letter-spacing="0.21em">CONTABILIZANDO O SEU SUCESSO</text>
        </svg>
      </div>
      `}
    </div>
    
    <!-- Relatório formatado de Markdown para o HTML autocontido simplificado -->
    <div style="font-family: inherit;">
      ${reportText
        .replace(/### (.*)/g, '<h3>$1</h3>')
        .replace(/## (.*)/g, '<h2>$1</h2>')
        .replace(/# (.*)/g, '<h1>$1</h1>')
        .replace(/\n\n/g, '<p></p>')
        .replace(/\n/g, '<br/>')}
    </div>

    <div class="footer">
      Relatório gerado eletronicamente em 2026 pelo software Simples Apuração RTC.<br/>
      As premissas e cálculos seguem a Lei Complementar 214/2025.
    </div>
  </div>
</body>
</html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Dossie_Tributario_${companyName.replace(/[^a-z0-9]/gi, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 bg-slate-50 min-h-screen" id="dossie-wrapper">
      {/* HEADER SECTION */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800" id="dossie-title">
            Dossiê Tributário (IA)
          </h2>
          <p className="text-slate-500 text-sm">
            Gere uma auditoria estratégica e consultiva em formato de dossiê completo interpretado pelo Gemini.
          </p>
        </div>

        {documents.length > 0 && !loading && (
          <button
            onClick={handleGenerateReport}
            className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-transform hover:scale-103 active:scale-97"
            id="btn-generate-dossie"
          >
            {reportText ? <RefreshCw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {reportText ? 'Re-gerar Dossiê' : 'Gerar Dossiê'}
          </button>
        )}
      </div>

      {documents.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-150 shadow-sm max-w-xl mx-auto text-center" id="empty-dossie-prompt">
          <Sparkles className="h-12 w-12 text-slate-300 mb-3 animate-pulse" />
          <h4 className="text-lg font-medium text-slate-700">Aguardando Notas Fiscais</h4>
          <p className="text-slate-400 text-sm mt-1">
            Por favor, importe seus documentos XML ou ZIP organizados na aba de Upload para liberar o gerador de dossiê com inteligência artificial.
          </p>
        </div>
      ) : (
        <div className="space-y-6" id="dossie-workspace">
          {/* LOADING STATE PROGRESS WRAPPER */}
          {loading && (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-md text-center max-w-2xl mx-auto space-y-6" id="dossie-loader-card">
              <div className="relative mx-auto flex items-center justify-center">
                <div className="w-16 h-16 border-4 border-slate-100 border-t-teal-600 rounded-full animate-spin"></div>
                <Sparkles className="h-6 w-6 text-teal-600 absolute animate-pulse" />
              </div>

              <div>
                <h4 className="text-lg font-bold text-slate-800">Processando Dossiê com IA</h4>
                <p className="text-teal-600 font-medium text-sm mt-1.5 animate-pulse">
                  <b>Fase:</b> {STAGES[currentStageIndex]}
                </p>
              </div>

              <div className="w-full bg-slate-100 rounded-full h-2">
                <div
                  className="bg-teal-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentStageIndex + 1) / STAGES.length) * 100}%` }}
                />
              </div>

              <div className="text-xs text-slate-400 font-semibold font-mono">
                Tempo Decorrido: {timer}s | Estimado: ~20-30s
              </div>
            </div>
          )}

          {/* ERROR ALERT BOX */}
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 p-5 rounded-2xl flex items-start max-w-2xl mx-auto" id="dossie-error-box">
              <AlertCircle className="h-6 w-6 text-red-600 mr-3 shrink-0" />
              <div>
                <h4 className="font-bold text-red-800">Falha na Conexão com Gemini</h4>
                <p className="text-sm text-red-700 mt-1 leading-relaxed">
                  {errorMsg}
                </p>
                <button
                  onClick={handleGenerateReport}
                  className="mt-3 px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Tentar Novamente
                </button>
              </div>
            </div>
          )}

          {/* RELATÓRIO COMPLETADO COM SUCESSO */}
          {reportText && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden flex flex-col" id="active-document-printer font-change">
              {/* Report Header Controls Panel */}
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 no-print" id="report-controls-panel">
                <span className="text-xs font-bold text-slate-500 bg-slate-200/50 px-2.5 py-1 rounded-md uppercase">
                  Auditoria de LC 214/2025 operacional
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopy}
                    className="p-2 bg-white hover:bg-slate-50 border border-slate-250 text-slate-700 text-xs rounded-xl cursor-pointer transition-colors inline-flex items-center gap-1 font-semibold"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-teal-600 animate-scale-up" /> : <Clipboard className="h-3.5 w-3.5" />}
                    {copied ? 'Copiado!' : 'Copiar Texto'}
                  </button>

                  <button
                    onClick={handleDownloadHtml}
                    className="p-2 bg-white hover:bg-slate-50 border border-slate-250 text-slate-700 text-xs rounded-xl cursor-pointer transition-colors inline-flex items-center gap-1 font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar HTML
                  </button>

                  <button
                    onClick={handlePrint}
                    className="p-2.5 bg-slate-900 hover:bg-black text-white text-xs rounded-xl cursor-pointer transition-colors inline-flex items-center gap-1 font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Imprimir / PDF
                  </button>
                </div>
              </div>

              {/* REPORT PRINT AREA */}
              <div className="p-8 md:p-12 print-padding" id="print-area">
                {/* PDF Header Block */}
                <div className="pb-6 border-b-2 border-teal-600 mb-8 flex justify-between items-center flex-wrap gap-4" id="print-pdf-header-block">
                  <div>
                    <h1 className="text-2xl font-extrabold text-slate-900">Dossiê de Apuração IBS/CBS</h1>
                    <div className="text-xs text-slate-500 mt-2 font-mono uppercase space-y-0.5">
                      <div>Preparado por: <b className="text-slate-800">{companyName || 'Silva Consultoria Tributária'}</b></div>
                      <div>Modelo Generativo: <b className="text-slate-800">{selectedModel}</b></div>
                      <div>Vigência Legal: Lei Complementar 214/2025</div>
                    </div>
                  </div>
                  {companyLogo ? (
                    <div className="max-h-16 shrink-0 flex items-center justify-center p-2 border border-slate-150 rounded-xl bg-slate-50">
                      <img src={companyLogo} alt="Logo" className="max-h-12 max-w-[140px] object-contain" />
                    </div>
                  ) : (
                    <div className="max-h-16 shrink-0 flex items-center justify-center p-2 border border-slate-150 rounded-xl bg-white shadow-sm overflow-hidden">
                      <Logo theme="light" size="sm" className="max-w-full h-auto" />
                    </div>
                  )}
                </div>

                {/* Markdown Render Body */}
                <div className="prose max-w-none text-slate-800 text-sm leading-relaxed" id="dossie-markdown-container">
                  <Markdown remarkPlugins={[remarkGfm]}>{reportText}</Markdown>
                </div>

                {/* PDF Footer Block */}
                <div className="mt-12 pt-6 border-t border-slate-200 text-center text-xs text-slate-400 no-print">
                  Este dossiê foi estruturado e gerado com subsídio técnico e matemático por Simples Apuração RTC.
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
