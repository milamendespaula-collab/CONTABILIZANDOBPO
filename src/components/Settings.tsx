/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Sliders, Building, Image as ImageIcon, Sparkles, ShieldCheck, ShieldAlert, Check, Palette } from 'lucide-react';
import { THEME_PRESETS, ThemeConfig } from '../services/utils';
import Logo from './Logo';

interface SettingsProps {
  companyName: string;
  setCompanyName: (name: string) => void;
  companyLogo: string; // base64
  setCompanyLogo: (logo: string) => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  officeName: string;
  setOfficeName: (name: string) => void;
  selectedTheme: 'contabilizando' | 'standard';
  setSelectedTheme: (theme: 'contabilizando' | 'standard') => void;
  theme: ThemeConfig;
}

export default function Settings({
  companyName,
  setCompanyName,
  companyLogo,
  setCompanyLogo,
  selectedModel,
  setSelectedModel,
  officeName,
  setOfficeName,
  selectedTheme,
  setSelectedTheme,
  theme,
}: SettingsProps) {
  const [apiKeyStatus, setApiKeyStatus] = useState<'pending' | 'active' | 'inactive'>('pending');
  const [logoPreview, setLogoPreview] = useState<string>(companyLogo);
  const [saveIndicator, setSaveIndicator] = useState(false);

  // Poll server-side endpoint for Gemini Key health check
  useEffect(() => {
    fetch('/api/ai/status')
      .then(res => res.json())
      .then(data => {
        if (data.configured) {
          setApiKeyStatus('active');
        } else {
          setApiKeyStatus('inactive');
        }
      })
      .catch(err => {
        console.error('Error fetching API key status:', err);
        setApiKeyStatus('inactive');
      });
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 512000) {
        alert('O arquivo excedeu o tamanho máximo de 500KB permitido.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setCompanyLogo(base64);
        setLogoPreview(base64);
        triggerSaveIndicator();
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerSaveIndicator = () => {
    setSaveIndicator(true);
    setTimeout(() => setSaveIndicator(false), 2000);
  };

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedModel(e.target.value);
    triggerSaveIndicator();
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCompanyName(e.target.value);
  };

  const handleOfficeNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setOfficeName(e.target.value);
  };

  const handleThemeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedTheme(e.target.value as 'contabilizando' | 'standard');
    triggerSaveIndicator();
  };

  return (
    <div className="p-6 bg-slate-50 min-h-screen" id="settings-wrapper">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800" id="settings-title">
            Configurações Operacionais
          </h2>
          <p className="text-slate-500 text-sm">
            Configure informações cadastrais da empresa declarada, logotipo institucional e modelo de inteligência artificial.
          </p>
        </div>

        {saveIndicator && (
          <span className={`px-3 py-1.5 ${theme.badgeBg} ${theme.badgeText} font-bold text-xs rounded-xl flex items-center shadow-sm`}>
            <Check className="h-4 w-4 mr-1 shrink-0" />
            Configuração Salva!
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="settings-layout-rows">
        {/* LEFT COLUMN: CUSTOM CONFIGURATION */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* WHITE LABEL & BRANDING */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
            <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-tr ${theme.gradientFrom} ${theme.gradientTo} opacity-5 rounded-full blur-2xl pointer-events-none`}></div>
            <h3 className="font-bold text-slate-800 flex items-center mb-4 text-md">
              <Palette className={`h-5 w-5 mr-2 ${theme.primaryText}`} />
              Branding & Identidade White-Label (BPO Contábil)
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                  Estilo Visual & Preset de Identidade
                </label>
                <select
                  value={selectedTheme}
                  onChange={handleThemeChange}
                  className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-250 rounded-xl text-slate-800 text-sm focus:outline-none focus:ring-1 ${theme.ringFocus} font-medium`}
                >
                  <option value="contabilizando">Contabilizando BPO (Laranja & Azul Escuro - Corporativo)</option>
                  <option value="standard">Simples Apuração (Teal & Indigo - Padrão)</option>
                </select>
                <span className="text-xs text-slate-400 mt-1.5 block">
                  Selecione do que melhor se adapta às cores institucionais do seu escritório.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                  Nome do Escritório Contábil (BPO)
                </label>
                <input
                  type="text"
                  value={officeName}
                  onChange={handleOfficeNameChange}
                  onBlur={triggerSaveIndicator}
                  placeholder="Ex: Contabilizando BPO"
                  className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-250 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-${theme.primaryBg.split('-')[1]}-500`}
                />
                <span className="text-xs text-slate-400 mt-1.5 block">
                  Este nome será exibido na barra lateral e o portal será exibido com essa marca para seus clientes.
                </span>
              </div>
            </div>
          </div>

          {/* Company details card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 flex items-center mb-4 text-md">
              <Building className={`h-5 w-5 mr-2 ${theme.primaryText}`} />
              Empresa Analisada & Organização
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                  Razão Social / Nome de Exibição do Cliente
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={handleNameChange}
                  onBlur={triggerSaveIndicator}
                  placeholder="Ex: Consultoria Contábil Silva Ltda"
                  className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-250 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-${theme.primaryBg.split('-')[1]}-500`}
                />
                <span className="text-xs text-slate-400 mt-1.5 block">
                  Este nome aparecerá no cabeçalho do relatório PDF e na exportação do dossiê do imposto CBS/IBS.
                </span>
              </div>
            </div>
          </div>

          {/* Model selection card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 flex items-center mb-4 text-md">
              <Sparkles className={`h-5 w-5 mr-2 ${theme.primaryText}`} />
              Seletor do Modelo Generativo (IA)
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                Modelo de Linguagem do Gemini
              </label>
              <select
                value={selectedModel}
                onChange={handleModelChange}
                className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-250 rounded-xl text-slate-800 text-sm focus:outline-none focus:ring-1 ${theme.ringFocus} font-medium`}
              >
                <option value="gemini-3.5-flash">Gemini 3.5 Flash (Recomendado - Mais Recente & Rápido)</option>
                <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro Preview (Alta Complexidade & Raciocínio)</option>
                <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Rápido e Conciso)</option>
              </select>
              <span className="text-xs text-slate-400 mt-2.5 block leading-relaxed">
                * Os modelos Pro são recomendados para apurações com grandes volumes de CFOPs ou perfis de faturamento complexos. Nota: o faturamento é processado de forma agregada para garantir privacidade.
              </span>
            </div>
          </div>

          {/* LOGOTYPE UPLOAD CARD */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 flex items-center mb-4 text-md">
              <ImageIcon className={`h-5 w-5 mr-2 ${theme.primaryText}`} />
              Logotipo do Escritório Contábil
            </h3>

            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-28 h-28 border border-slate-200 rounded-2xl bg-white flex items-center justify-center p-2 shrink-0 shadow-sm overflow-hidden">
                {logoPreview ? (
                  <img src={logoPreview} alt="Logo Preview" className="max-w-full max-h-full object-contain rounded-lg" />
                ) : (
                  <Logo theme="light" size="sm" className="max-w-full h-auto" />
                )}
              </div>

              <div className="flex-1 space-y-3">
                <input
                  type="file"
                  id="logo-image-upload"
                  accept="image/png,image/jpeg,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => document.getElementById('logo-image-upload')?.click()}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 border border-slate-300 text-white font-semibold text-xs rounded-xl cursor-pointer transition-colors inline-block"
                >
                  Fazer Upload da Imagem
                </button>
                {logoPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyLogo('');
                      setLogoPreview('');
                      triggerSaveIndicator();
                    }}
                    className="ml-2 px-4 py-2.5 bg-white hover:bg-rose-50 border border-slate-250 hover:border-rose-200 text-slate-650 hover:text-rose-700 font-semibold text-xs rounded-xl cursor-pointer transition-colors inline-block animate-fade-in"
                  >
                    Remover
                  </button>
                )}
                <span className="text-xs text-slate-400 block leading-relaxed">
                  Formatos recomendados: PNG, JPG ou SVG. Limiar de tamanho máximo: 500KB. A imagem é preservada localmente no navegador.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: SECURITY & API HEALTH STATUS */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h4 className="font-bold text-slate-800 mb-4 uppercase text-xs tracking-wider flex items-center">
              <Sliders className={`h-4 w-4 mr-1.5 ${theme.primaryText}`} />
              Status dos Serviços Fiscais
            </h4>

            {apiKeyStatus === 'pending' && (
              <div className="p-4 bg-slate-100 rounded-xl text-xs text-slate-600 animate-pulse">
                Consultando integridade da Chave Gemini...
              </div>
            )}

            {apiKeyStatus === 'active' && (
              <div className={`p-4 ${theme.badgeBg} border ${theme.borderAccent} rounded-xl space-y-2`}>
                <div className={`flex items-center gap-2 ${theme.badgeText} font-bold text-sm`}>
                  <ShieldCheck className={`h-5 w-5 ${theme.primaryText} shrink-0`} />
                  Gemini API Ativa e Pronta
                </div>
                <p className={`text-xs ${theme.textAccentMedium} leading-relaxed`}>
                  A chave de faturamento foi identificada de forma saudável nos segredos da plataforma. O dossiê de inteligência artificial de IBS/CBS está operacional.
                </p>
              </div>
            )}

            {apiKeyStatus === 'inactive' && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2 animate-fade-in">
                <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                  <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0" />
                  Gargalo de Chave IA
                </div>
                <p className="text-xs text-amber-700 leading-relaxed">
                  A variável de ambiente <code className="bg-amber-100 px-1 py-0.5 rounded font-bold font-mono">GEMINI_API_KEY</code> está ausente ou possui marcador default. Acesse os segredos no painel do AI Studio para registrar sua credencial.
                </p>
              </div>
            )}

            <div className="text-xs text-slate-400 mt-4 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-150">
              <b>Proteção de Confiabilidade:</b> Todo o processamento analítico, cálculos CFOP e auditoria de XMLs permanecem e rodam puramente na memória volátil do seu próprio navegador. Apenas estatísticas agregadas e anonimizadas são enviadas para a API corporativa do Gemini.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
