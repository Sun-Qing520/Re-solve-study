import type { ComponentProps } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border-ink bg-ink text-paper hover:bg-ink/80 active:bg-ink/70',
  secondary: 'border-ink/30 bg-paper text-ink hover:border-ink hover:bg-mist active:bg-mist',
  danger: 'border-signal bg-signal text-ink hover:bg-signal/85 active:bg-signal/75',
};

interface ButtonProps extends ComponentProps<'button'> {
  readonly variant?: ButtonVariant;
}

export function Button({ variant = 'secondary', className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] items-center justify-center border px-4 text-[15px] font-medium leading-6 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/5 disabled:text-ink/35 ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    />
  );
}