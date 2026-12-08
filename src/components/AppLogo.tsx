import React from 'react';

/** لوگوی روالید */
export const AppLogo: React.FC<{ className?: string }> = ({ className = 'h-10 w-10 rounded-xl p-1' }) => (
  <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-md ${className}`}>
    <img src={`${import.meta.env.BASE_URL}logo.webp`} alt="روالید" className="h-full w-full object-contain" />
  </span>
);
