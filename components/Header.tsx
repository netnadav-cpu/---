
import React from 'react';

interface HeaderProps {
  role: 'client' | 'admin';
  toggleAdmin: () => void;
}

const Header: React.FC<HeaderProps> = ({ role, toggleAdmin }) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div 
          className="flex items-center gap-3 cursor-pointer group"
          onDoubleClick={toggleAdmin}
          title="ServiceX Portal"
        >
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl group-active:scale-95 transition-transform">
            S
          </div>
          <div className="flex flex-col">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-800 leading-none">ServiceX</h1>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
              {role === 'admin' ? 'מצב מנהל מערכת' : 'פורטל לקוחות'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           {role === 'admin' && (
             <span className="bg-indigo-100 text-indigo-700 text-[10px] font-black px-2 py-1 rounded uppercase">
               Admin Active
             </span>
           )}
           <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
             <svg className="w-4 h-4 text-slate-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
           </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
