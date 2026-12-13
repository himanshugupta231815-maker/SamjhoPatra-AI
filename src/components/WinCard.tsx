import type { ReactNode } from 'react';
import type { BarTone } from '../data/hackathonData';

interface WinCardProps {
  barLabel: string;
  barTone?: BarTone;
  active?: boolean;
  hoverLift?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
  id?: string;
}

export function WinCard({
  barLabel,
  barTone = 'mist',
  active = false,
  hoverLift = true,
  className = '',
  bodyClassName = 'p-6',
  children,
  id,
}: WinCardProps) {
  return (
    <div
      id={id}
      className={`win ${hoverLift ? 'win-hover' : ''} ${active ? 'win-active' : ''} ${className}`}
    >
      <div className={`bar bar-${barTone}`}>
        <div className="bar-dots" aria-hidden="true">
          <span className="bar-dot" />
          <span className="bar-dot" />
          <span className="bar-dot" />
        </div>
        <span className="bar-label">{barLabel}</span>
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}
