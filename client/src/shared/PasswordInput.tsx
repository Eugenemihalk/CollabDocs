import { forwardRef, useState, type ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type'> & {
  visibilityLabel?: string;
};

export const PasswordInput = forwardRef<HTMLInputElement, Props>(
  function PasswordInput({ visibilityLabel = 'пароль', ...props }, ref) {
    const [visible, setVisible] = useState(false);
    const label = `${visible ? 'Скрыть' : 'Показать'} ${visibilityLabel}`;
    return (
      <span className="password-field">
        <input {...props} ref={ref} type={visible ? 'text' : 'password'} />
        <button
          className="password-toggle"
          type="button"
          aria-label={label}
          aria-pressed={visible}
          title={label}
          disabled={props.disabled}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      </span>
    );
  },
);
