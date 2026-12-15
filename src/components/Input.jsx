import React, { forwardRef } from 'react';

// One visual contract for text, money, number, search and date controls.
// Native input semantics, validation and mobile keyboards are preserved.
const Input = forwardRef(function Input(
  { className = '', type = 'text', ...props },
  ref,
) {
  return (
    <input
      {...props}
      ref={ref}
      type={type}
      className={`ui-input ${className}`}
    />
  );
});
export default Input;
