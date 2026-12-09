'use client';
// Champ date ou date-heure natif, avec libellé et erreur reliés.
import { cn } from '@/lib/cn';
import { Input } from './input';
import { Label } from './label';

export interface DateFieldProps {
  id: string;
  label: string;
  value: string | null;
  onChange(v: string | null): void;
  kind?: 'date' | 'datetime';
  min?: string;
  max?: string;
  required?: boolean;
  error?: string | null;
  disabled?: boolean;
}

export function DateField({
  id,
  label,
  value,
  onChange,
  kind = 'date',
  min,
  max,
  required = false,
  error = null,
  disabled = false,
}: DateFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </Label>
      <Input
        id={id}
        type={kind === 'datetime' ? 'datetime-local' : 'date'}
        value={value ?? ''}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(error && 'border-red')}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
      />
      {error ? (
        <div id={errorId} role="alert" className="text-xs text-red">
          {error}
        </div>
      ) : null}
    </div>
  );
}
