/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ThemeConfig {
  id: 'contabilizando' | 'standard';
  name: string;
  primaryBg: string;
  primaryHoverBg: string;
  primaryText: string;
  primaryTextLight: string;
  badgeBg: string;
  badgeText: string;
  ringFocus: string;
  borderFocus: string;
  borderAccent: string;
  bgAccent: string;
  textAccentDark: string;
  textAccentMedium: string;
  iconAccent: string;
  gradientFrom: string;
  gradientTo: string;
  sidebarAccent: string;
  sidebarHighlightText: string;
  sidebarBadgeActiveText: string;
  pulseColor: string;
  ringFocusBorder: string;
  bulletNumBg: string;
}

export const THEME_PRESETS: Record<'contabilizando' | 'standard', ThemeConfig> = {
  contabilizando: {
    id: 'contabilizando',
    name: 'Contabilizando BPO (Laranja & Azul)',
    primaryBg: 'bg-orange-600',
    primaryHoverBg: 'hover:bg-orange-700',
    primaryText: 'text-orange-600',
    primaryTextLight: 'text-orange-500',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-700',
    ringFocus: 'focus:ring-orange-500',
    borderFocus: 'focus:border-orange-500',
    borderAccent: 'border-orange-200',
    bgAccent: 'bg-orange-50/50',
    textAccentDark: 'text-orange-950',
    textAccentMedium: 'text-orange-750',
    iconAccent: 'text-orange-600',
    gradientFrom: 'from-orange-500',
    gradientTo: 'to-amber-500',
    sidebarAccent: 'bg-orange-600',
    sidebarHighlightText: 'text-orange-400',
    sidebarBadgeActiveText: 'text-orange-700',
    pulseColor: 'text-orange-250',
    ringFocusBorder: 'focus:border-orange-500',
    bulletNumBg: 'bg-orange-100',
  },
  standard: {
    id: 'standard',
    name: 'Simples Apuração (Teal & Indigo)',
    primaryBg: 'bg-teal-605', // standardized
    primaryHoverBg: 'hover:bg-teal-700',
    primaryText: 'text-teal-600',
    primaryTextLight: 'text-teal-500',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-700',
    ringFocus: 'focus:ring-teal-500',
    borderFocus: 'focus:border-teal-500',
    borderAccent: 'border-teal-200',
    bgAccent: 'bg-teal-50/50',
    textAccentDark: 'text-teal-900',
    textAccentMedium: 'text-teal-750',
    iconAccent: 'text-teal-600',
    gradientFrom: 'from-teal-500',
    gradientTo: 'to-indigo-600',
    sidebarAccent: 'bg-teal-600',
    sidebarHighlightText: 'text-teal-400',
    sidebarBadgeActiveText: 'text-teal-700',
    pulseColor: 'text-teal-200',
    ringFocusBorder: 'focus:border-teal-500',
    bulletNumBg: 'bg-slate-100',
  }
};

// Fix the standardized key typo
THEME_PRESETS.standard.primaryBg = 'bg-teal-600';

/**
 * Formats a number to Brazilian currency style: R$ 1.500,00
 */
export function formatBRL(val: number | undefined | null): string {
  const value = val || 0;
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Formats a number to Brazilian percent style: 12,34%
 */
export function formatPercent(val: number | undefined | null): string {
  const value = val || 0;
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + '%';
}

/**
 * Mask CNPJ or CPF safely
 */
export function maskCnpjCpf(val: any): string {
  if (val === undefined || val === null) return 'Não Informado';
  const strVal = String(val);
  const clean = strVal.replace(/\D/g, '');
  if (clean === 'CONSUMIDOR_FINAL' || !clean) return strVal;

  if (clean.length === 11) {
    return clean.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (clean.length === 14) {
    return clean.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return strVal;
}

/**
 * Clean Brazilian CNPJ/CPF to only digits
 */
export function cleanCnpjCpf(val: any): string {
  return String(val || '').replace(/\D/g, '');
}

/**
 * Format date YYYY-MM-DD to Brazilian standard DD/MM/YYYY
 */
export function formatDateBR(dateStr: string | undefined | null): string {
  if (!dateStr) return 'Sem Data';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
