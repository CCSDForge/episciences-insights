'use client';

import React from 'react';
import { Tooltip, ITooltip } from 'react-tooltip';

export type AppTooltipProps = ITooltip;

/**
 * Theme-adaptive wrapper around react-tooltip using semantic CSS tokens
 * so tooltips remain crisp and accessible in both light and dark modes.
 */
export default function AppTooltip({ style, border, opacity = 1, ...props }: AppTooltipProps) {
  return (
    <Tooltip
      opacity={opacity}
      border={border ?? '1px solid var(--tooltip-border)'}
      style={{
        backgroundColor: 'var(--tooltip-bg)',
        color: 'var(--tooltip-fg)',
        boxShadow: 'var(--tooltip-shadow)',
        borderRadius: '10px',
        padding: '8px 12px',
        fontSize: '12px',
        fontWeight: 600,
        zIndex: 100,
        maxWidth: '320px',
        ...style,
      }}
      {...props}
    />
  );
}
