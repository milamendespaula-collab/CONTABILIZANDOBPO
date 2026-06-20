/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import JSZip from 'jszip';
import { Upload, FileText, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { parseFiscalDocument } from '../services/xmlParsers';
import { FiscalDocument } from '../types';
import { ThemeConfig } from '../services/utils';

interface UploadZoneProps {
  onDocumentsParsed: (docs: FiscalDocument[]) => void;
  activeCnpj: string;
  theme: ThemeConfig;
}

export default function UploadZone({ onDocumentsParsed, activeCnpj, theme }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errors, setErrors] = useState<string[]>([]);
  const [successCount, setSuccessCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processFiles = async (files: FileList) => {
    setLoading(true);
    setErrors([]);
    setSuccessCount(0);
    const parsedDocs: FiscalDocument[] = [];
    const filesArray = Array.from(files);

    let totalEntries = filesArray.length;
    setProgress({ current: 0, total: totalEntries });

    // Step-by-step parsing
    for (let i = 0; i < filesArray.length; i++) {
      const file = filesArray[i];

      if (file.name.endsWith('.xml')) {
        try {
          const text = await file.text();
          const doc = parseFiscalDocument(text, file.name, activeCnpj);
          parsedDocs.push(doc);
          setSuccessCount(prev => prev + 1);
        } catch (err: any) {
          setErrors(prev => [...prev, `Erro no arquivo "${file.name}": ${err.message || 'Parsing inválido'}`]);
        }
        setProgress(prev => ({ ...prev, current: i + 1 }));
      } else if (file.name.endsWith('.zip')) {
        try {
          const zip = await JSZip.loadAsync(file);
          const xmlEntries: { name: string; zipEntry: JSZip.JSZipObject }[] = [];

          zip.forEach((relativePath, entry) => {
            if (!entry.dir && entry.name.toLowerCase().endsWith('.xml')) {
              xmlEntries.push({ name: entry.name, zipEntry: entry });
            }
          });

          // Update progress bar boundaries dynamically when a zip file is found
          totalEntries = totalEntries - 1 + xmlEntries.length;
          setProgress(prev => ({ ...prev, total: totalEntries }));

          for (let j = 0; j < xmlEntries.length; j++) {
            const entryItem = xmlEntries[j];
            try {
              const xmlContent = await entryItem.zipEntry.async('string');
              const doc = parseFiscalDocument(xmlContent, entryItem.name, activeCnpj);
              parsedDocs.push(doc);
              setSuccessCount(prev => prev + 1);
            } catch (err: any) {
              setErrors(prev => [...prev, `Erro no zip [${entryItem.name}]: ${err.message || 'Falha'}`]);
            }
            setProgress(prev => ({ ...prev, current: prev.current + 1 }));
          }
        } catch (err: any) {
          setErrors(prev => [...prev, `Erro ao carregar o arquivo ZIP "${file.name}": ${err.message}`]);
        }
      } else {
        setErrors(prev => [...prev, `Tipo de arquivo irrelevante ou não suportado: "${file.name}"`]);
        setProgress(prev => ({ ...prev, current: i + 1 }));
      }
    }

    if (parsedDocs.length > 0) {
      onDocumentsParsed(parsedDocs);
    }
    setLoading(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFiles(e.target.files);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4" id="upload-zone-wrapper">
      <div
        id="drag-and-drop-container"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 ${
          isDragging
            ? `border-${theme.primaryBg.split('-')[1]}-500 ${theme.badgeBg}/30 scale-[1.01]`
            : `border-slate-300 hover:border-${theme.primaryBg.split('-')[1]}-500 bg-white hover:shadow-lg`
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          multiple
          accept=".xml,.zip"
          className="hidden"
          id="fiscal-xml-input"
        />

        <div className={`p-4 ${theme.badgeBg} rounded-full ${theme.primaryText} mb-4 transition-transform hover:scale-110`}>
          <Upload className="h-10 w-10" />
        </div>

        <h3 className="text-xl font-semibold text-slate-800 mb-2">
          Arraste e solte seus XMLs ou arquivos .ZIP
        </h3>
        <p className="text-slate-500 max-w-md mb-6 leading-relaxed">
          Arraste os arquivos fiscais comprimidos em ZIP ou notas eletrônicas individuais (.xml) direto do seu computador. Suporta NF-e, NFC-e, CT-e e NFS-e Nacional.
        </p>

        <button
          type="button"
          className={`px-6 py-3 ${theme.primaryBg} ${theme.primaryHoverBg} text-white font-medium rounded-xl shadow-md cursor-pointer transition-all hover:scale-105 active:scale-95`}
        >
          Selecionar Arquivos
        </button>

        <div className="mt-4 text-xs text-slate-400">
          * A apuração e o processamento ocorrem 100% de forma segura e local no seu navegador.
        </div>
      </div>

      {loading && (
        <div className="mt-8 p-6 bg-white rounded-2xl border border-slate-150 shadow-sm" id="upload-progress-panel">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-700 flex items-center">
              <RefreshCw className={`animate-spin mr-2 h-4 w-4 ${theme.primaryText}`} />
              Processando e mapeando arquivos...
            </span>
            <span className={`text-sm font-bold ${theme.primaryText}`}>
              {progress.current} / {progress.total}
            </span>
          </div>

          <div className="w-full bg-slate-100 rounded-full h-2.5">
            <div
              className={`${theme.primaryBg} h-2.5 rounded-full transition-all duration-200`}
              style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      {!loading && successCount > 0 && (
        <div className={`mt-8 p-6 ${theme.badgeBg} border ${theme.borderAccent} rounded-2xl flex items-start`} id="upload-success-panel">
          <CheckCircle2 className={`h-6 w-6 ${theme.primaryText} mr-3 shrink-0 mt-0.5`} />
          <div>
            <h4 className={`font-semibold ${theme.textAccentDark}`}>Processamento Concluído com Sucesso!</h4>
            <p className={`text-sm ${theme.textAccentMedium} mt-1`}>
              Foram importadas <b>{successCount}</b> notas fiscais eletrônicas de forma segura e imediata para a memória de apuração. Acesse as demais abas de navegação para conferir os resultados.
            </p>
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div className="mt-6 p-6 bg-red-50 border border-red-200 rounded-2xl" id="upload-error-panel">
          <div className="flex items-center mb-3">
            <AlertCircle className="h-5 w-5 text-red-600 mr-2 shrink-0" />
            <h4 className="font-semibold text-red-800">Alertas de Processamento ({errors.length})</h4>
          </div>
          <div className="max-h-40 overflow-y-auto pr-2 space-y-1 text-xs text-red-700 font-mono">
            {errors.map((err, idx) => (
              <div key={idx}>- {err}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
