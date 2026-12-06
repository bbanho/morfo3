import { ReactNode } from 'react';

interface ParamSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  precision?: number;
  accentColor: string;
  icon?: ReactNode;
  onChange: (val: number) => void;
  isDark: boolean;
}

export function ParamSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  unit = '',
  precision = 2,
  accentColor,
  icon,
  onChange,
  isDark,
}: ParamSliderProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <label
          htmlFor={id}
          className={`flex items-center gap-1.5 font-medium truncate ${
            isDark ? 'text-slate-200' : 'text-stone-800'
          }`}
        >
          {icon ? (
            <span className="shrink-0" style={{ color: accentColor }} aria-hidden="true">
              {icon}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: accentColor }}
            />
          )}
          <span className="truncate">{label}</span>
        </label>
        <span
          className={`font-mono-tabular font-semibold shrink-0 ${
            isDark ? 'text-slate-100' : 'text-stone-950'
          }`}
        >
          {value.toFixed(precision)}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ color: accentColor }}
        className={`precision-slider w-full cursor-pointer ${
          isDark ? 'bg-slate-800' : 'bg-stone-300'
        }`}
      />
    </div>
  );
}
