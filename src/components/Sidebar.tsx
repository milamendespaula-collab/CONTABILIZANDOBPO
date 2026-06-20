/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Upload, Database, Calculator, ShieldAlert, CalendarClock, Sparkles, Settings, FileSpreadsheet } from 'lucide-react';
import { ThemeConfig } from '../services/utils';
import Logo from './Logo';

export type SidebarTab = 'upload' | 'explorer' | 'apuracao' | 'conformidade' | 'temporal' | 'dossie' | 'settings';

interface SidebarProps {
  activeTab: SidebarTab;
  setActiveTab: (tab: SidebarTab) => void;
  documentCount: number;
  theme: ThemeConfig;
  officeName: string;
}

export default function Sidebar({ activeTab, setActiveTab, documentCount, theme, officeName }: SidebarProps) {
  const menuItems = [
    { id: 'upload', name: 'Carregar XMLs', icon: Upload },
    { id: 'explorer', name: 'Explorador', icon: Database, badge: documentCount > 0 ? documentCount : undefined },
    { id: 'apuracao', name: 'Apuração RTC', icon: Calculator },
    { id: 'conformidade', name: 'Conformidade', icon: ShieldAlert },
    { id: 'temporal', name: 'Análise Temporal', icon: CalendarClock },
    { id: 'dossie', name: 'Dossiê (IA)', icon: Sparkles, highlights: true },
    { id: 'settings', name: 'Configurações', icon: Settings },
  ];

  const isContabilizando = officeName.toLowerCase().includes('contabilizando');

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-screen shrink-0 border-r border-slate-800 no-print" id="sidebar-aside-wrapper">
      {/* BRANDING LOGO */}
      <div className="p-6 border-b border-white/5 flex items-center bg-slate-950 min-h-[73px]">
        {isContabilizando ? (
          <div className="flex items-center justify-center w-full">
            <Logo theme="dark" size="sm" />
          </div>
        ) : (
          <div className="flex items-center space-x-3">
            <div className={`p-2 bg-gradient-to-tr ${theme.gradientFrom} ${theme.gradientTo} rounded-xl text-white shadow-md`}>
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-extrabold text-white leading-none text-sm tracking-tight">{officeName}</h1>
              <span className={`text-[10px] font-bold ${theme.sidebarHighlightText} bg-white/10 px-1.5 py-0.5 rounded uppercase mt-1 inline-block`}>
                Simples Apuração
              </span>
            </div>
          </div>
        )}
      </div>

      {/* NAVIGATION ITEMS */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as SidebarTab)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl font-medium text-sm transition-all duration-150 cursor-pointer ${
                isActive
                  ? `${theme.sidebarAccent} text-white shadow-lg`
                  : 'hover:bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`h-4.5 w-4.5 shrink-0 ${
                  isActive ? 'text-white' : item.highlights ? theme.sidebarHighlightText : 'text-slate-400'
                }`} />
                <span>{item.name}</span>
              </div>

              {item.badge !== undefined && (
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                  isActive ? `bg-white ${theme.sidebarBadgeActiveText}` : 'bg-slate-700 text-slate-300'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* FOOTER METADATA */}
      <div className="p-4 border-t border-white/5 bg-slate-950/50 text-[11px] text-slate-500 block">
        <div>© 2026 {officeName}</div>
        <div className="mt-1 font-mono text-[9px]">LC 214/2025 COMPLIANT</div>
      </div>
    </aside>
  );
}
