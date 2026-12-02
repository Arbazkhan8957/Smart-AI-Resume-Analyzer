import React, { useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function FileDropzone({ label, file, onFileSelect, accept = '.pdf,.docx' }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const { isDark } = useTheme();

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragOver(true);
    } else if (e.type === 'dragleave') {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  return (
    <div className="mb-6">
      {label && (
        <label className={`block text-xs sm:text-sm font-bold mb-2 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
          {label}
        </label>
      )}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`
          group border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer select-none surface-card surface-hover
          ${isDark
            ? isDragOver
              ? 'border-rose-400 bg-rose-950/55 scale-[1.01] shadow-lg shadow-rose-950/60'
              : 'border-rose-900/50 hover:border-rose-500/75 bg-[#170D14] hover:bg-[#21121C]'
            : isDragOver
              ? 'border-[#E11D48] bg-pink-100/60 scale-[1.01] shadow-md shadow-rose-500/15'
              : 'border-pink-300 hover:border-[#E11D48] bg-white hover:bg-pink-50/45'
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleChange}
          className="hidden"
        />
        <div className="flex flex-col items-center">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-3 surface-card transition-transform duration-200 ease-ui-out group-hover:-translate-y-1 group-hover:scale-105 ${
              isDragOver ? '-translate-y-1 scale-105' : ''
            } ${isDark ? 'bg-rose-950/80 text-rose-300 border border-rose-800/50' : 'bg-pink-100 text-[#E11D48]'}`}
          >
            <i className={`fas ${file ? 'fa-file-lines' : 'fa-cloud-arrow-up'}`} />
          </div>
          <p className={`text-base font-bold mb-1 font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
            {file ? file.name : 'Drag and drop your resume here'}
          </p>
          <p className={`text-xs ${isDark ? 'text-rose-200/70' : 'text-[#614A56]'}`}>
            {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB • Click to replace` : 'PDF or DOCX format'}
          </p>
        </div>
      </div>
    </div>
  );
}
