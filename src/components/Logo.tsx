/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface LogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'light' | 'dark';
}

export default function Logo({ className = '', iconOnly = false, size = 'md', theme = 'light' }: LogoProps) {
  // Size mapper for dimensions to maintain perfect aspect ratios:
  // iconOnly: 1:1 ratio
  // Normal: 5:1 ratio (600 width x 120 height)
  const dimensions = {
    sm: { width: iconOnly ? 32 : 160, height: 32 },
    md: { width: iconOnly ? 44 : 220, height: 44 },
    lg: { width: iconOnly ? 80 : 400, height: 80 }
  };

  const dim = dimensions[size];

  // Beautiful golden/orange color corresponding to #F2B705 in the original logo
  const goldColor = '#F2B705';
  // Text color based on theme (dark navy for light background, white/slate for dark background)
  const textColor = theme === 'light' ? '#0B1521' : '#FFFFFF';

  return (
    <svg
      viewBox={iconOnly ? "0 0 120 120" : "0 0 600 120"}
      width={dim.width}
      height={dim.height}
      className={`inline-block ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* 
        Stylized "C%" Ligature Icon matching the high-end BPO branding:
        - "C" shaped open loop on the left.
        - Diagonal separator slash representing the percentage bar.
        - Counter loop on the right completing the percentage / success symbol.
      */}
      <g id="logo-icon-pct-c">
        {/* The Left C-Open Loop (upper-left of percent) */}
        <path
          d="M 65 31 A 24 24 0 1 0 65 61"
          stroke={goldColor}
          strokeWidth="11"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        
        {/* The Dialect Diagonal Percent-slash (Forward slash / from bottom-left to top-right) */}
        <path
          d="M 18 110 L 98 10"
          stroke={goldColor}
          strokeWidth="11"
          strokeLinecap="round"
        />

        {/* The Right Completeness Loop (bottom-right of percent) */}
        <circle
          cx="84"
          cy="74"
          r="20"
          stroke={goldColor}
          strokeWidth="11"
        />
      </g>

      {!iconOnly && (
        <g id="logo-text-group" className="animate-fade-in">
          {/* NTABILIZANDO - completed by the "C" loop on the left */}
          <text
            x="115"
            y="70"
            fill={textColor}
            fontFamily="'Inter', system-ui, -apple-system, sans-serif"
            fontSize="48"
            fontWeight="800"
            letterSpacing="0.04em"
          >
            NTABILIZANDO
          </text>
          
          {/* CONTABILIZANDO O SEU SUCESSO - golden slogan */}
          <text
            x="115"
            y="96"
            fill={goldColor}
            fontFamily="'Inter', system-ui, -apple-system, sans-serif"
            fontSize="14.5"
            fontWeight="700"
            letterSpacing="0.21em"
          >
            CONTABILIZANDO O SEU SUCESSO
          </text>
        </g>
      )}
    </svg>
  );
}
