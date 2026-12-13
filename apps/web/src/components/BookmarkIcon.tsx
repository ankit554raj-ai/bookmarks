import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Code,
  Compass,
  Cpu,
  Film,
  Folder,
  Globe,
  Layers,
  Lightbulb,
  Newspaper,
  Palette,
  Shield,
  Wrench,
} from 'lucide-react';

export const CategoryIcon: React.FC<{
  icon: string;
  color?: string;
  className?: string;
}> = ({ icon, color, className = 'w-4 h-4' }) => {
  const style = color ? { color } : undefined;
  switch (icon) {
    case 'code':
      return <Code className={className} style={style} />;
    case 'book-open':
      return <BookOpen className={className} style={style} />;
    case 'briefcase':
      return <Briefcase className={className} style={style} />;
    case 'compass':
      return <Compass className={className} style={style} />;
    case 'cpu':
      return <Cpu className={className} style={style} />;
    case 'film':
      return <Film className={className} style={style} />;
    case 'globe':
      return <Globe className={className} style={style} />;
    case 'layers':
      return <Layers className={className} style={style} />;
    case 'lightbulb':
      return <Lightbulb className={className} style={style} />;
    case 'newspaper':
      return <Newspaper className={className} style={style} />;
    case 'palette':
      return <Palette className={className} style={style} />;
    case 'shield':
      return <Shield className={className} style={style} />;
    case 'wrench':
      return <Wrench className={className} style={style} />;
    case 'folder':
    default:
      return <Folder className={className} style={style} />;
  }
};

export const FaviconImage: React.FC<{
  src?: string;
  title: string;
  size?: 'sm' | 'md';
}> = ({ src, title, size = 'md' }) => {
  const [failed, setFailed] = useState(false);
  const boxClass = size === 'sm' ? 'w-7 h-7 rounded-md' : 'w-9 h-9 rounded-lg';

  if (!src || failed) {
    return (
      <div
        className={`${boxClass} shrink-0 flex items-center justify-center bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400`}
      >
        <Globe className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} shrink-0 flex items-center justify-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden`}
    >
      <img
        src={src}
        alt={`${title} favicon`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={size === 'sm' ? 'w-4 h-4 object-contain' : 'w-5 h-5 object-contain'}
      />
    </div>
  );
};
