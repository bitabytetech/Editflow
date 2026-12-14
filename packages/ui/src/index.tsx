import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#00A0F0]/50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer';
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#F07000] hover:bg-[#ff7f14] text-white shadow-sm shadow-[#F07000]/20',
    secondary: 'bg-[#0B1B3B] hover:bg-[#132A57] text-zinc-100 border border-[#1B376C]',
    ghost: 'bg-transparent hover:bg-[#0B1B3B] text-zinc-300 hover:text-white',
    danger: 'bg-red-600/90 hover:bg-red-500 text-white',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    xs: 'text-xs px-2 py-1',
    sm: 'text-xs px-2.5 py-1.5',
    md: 'text-sm px-3.5 py-2',
    lg: 'text-sm px-5 py-2.5',
  };
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}

export const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}) => {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono text-zinc-200">
          {Number.isInteger(step) ? Math.round(value) : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-[#12264B] rounded-lg appearance-none cursor-pointer accent-[#F07000]"
      />
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'indigo' | 'cyan' | 'orange' | 'emerald' | 'amber' | 'zinc';
}> = ({ children, tone = 'zinc' }) => {
  const tones = {
    indigo: 'bg-[#00A0F0]/15 text-[#38BDF8] border-[#00A0F0]/35',
    cyan: 'bg-[#00A0F0]/15 text-[#38BDF8] border-[#00A0F0]/35',
    orange: 'bg-[#F07000]/15 text-[#FF9333] border-[#F07000]/35',
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    zinc: 'bg-[#0B1B3B] text-zinc-300 border-[#1B376C]',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full border ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

export const PanelHeader: React.FC<{
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}> = ({ title, subtitle, right }) => (
  <div className="flex items-center justify-between px-3 py-2.5 border-b border-[#162B52]">
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
        {title}
      </h3>
      {subtitle && <p className="text-[11px] text-zinc-400">{subtitle}</p>}
    </div>
    {right}
  </div>
);
