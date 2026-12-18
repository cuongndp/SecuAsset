export const inputClassName = (hasError = false) =>
  `w-full px-3 py-2 text-sm bg-white border rounded-[3px] outline-none transition-colors ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
      : 'border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
  }`;
