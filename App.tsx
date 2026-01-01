
import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import LiveAssistant from './components/LiveAssistant';
import AssetPreview from './components/AssetPreview';
import ConfirmationModal from './components/ConfirmationModal';
import { ServiceType, RequestStatus, ServiceRequest } from './types';
import { analyzeServiceRequest, generateDesignMockup, generateEmailContent } from './services/geminiService';

interface EmailLog {
  id: string;
  to: string;
  subject: string;
  content: string;
  timestamp: number;
}

const App: React.FC = () => {
  const [role, setRole] = useState<'client' | 'admin'>('client');
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [showInbox, setShowInbox] = useState(false);
  
  // Client Form State
  const [clientName, setClientName] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType>(ServiceType.SEO);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal State
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [pendingPriceUpdate, setPendingPriceUpdate] = useState<{id: string, price: number} | null>(null);

  // Toast for new emails
  const [toast, setToast] = useState<string | null>(null);

  // Persistence
  useEffect(() => {
    const savedReqs = localStorage.getItem('servicex_requests');
    if (savedReqs) setRequests(JSON.parse(savedReqs));
    
    const savedEmails = localStorage.getItem('servicex_emails');
    if (savedEmails) setEmails(JSON.parse(savedEmails));
  }, []);

  useEffect(() => {
    localStorage.setItem('servicex_requests', JSON.stringify(requests));
  }, [requests]);

  useEffect(() => {
    localStorage.setItem('servicex_emails', JSON.stringify(emails));
  }, [emails]);

  const toggleAdmin = () => {
    setRole(prev => prev === 'admin' ? 'client' : 'admin');
    setShowInbox(false);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName || !description) return;

    setIsSubmitting(true);
    try {
      const analysis = await analyzeServiceRequest(description, serviceType);
      
      let mockup: string | undefined;
      if (serviceType === ServiceType.Design || serviceType === ServiceType.Campaign) {
        mockup = await generateDesignMockup(description) || undefined;
      }

      const newRequest: ServiceRequest = {
        id: Math.random().toString(36).substr(2, 9),
        clientName,
        type: serviceType,
        description,
        status: RequestStatus.Pending,
        aiSuggestedPrice: analysis?.suggestedPrice,
        aiInsights: analysis?.insights,
        createdAt: Date.now(),
        assets: mockup ? { image: mockup } : undefined
      };

      // Email Simulation
      const clientEmailBody = await generateEmailContent(clientName, serviceType, description, 'client');
      const adminEmailBody = await generateEmailContent(clientName, serviceType, description, 'admin');

      const newEmails: EmailLog[] = [
        {
          id: Math.random().toString(36).substr(2, 5),
          to: clientName,
          subject: `אישור קבלת בקשה: ${serviceType}`,
          content: clientEmailBody,
          timestamp: Date.now()
        },
        {
          id: Math.random().toString(36).substr(2, 5),
          to: 'ServiceX Admin',
          subject: `התראה: בקשה חדשה מ-${clientName}`,
          content: adminEmailBody,
          timestamp: Date.now()
        }
      ];

      setRequests(prev => [newRequest, ...prev]);
      setEmails(prev => [...newEmails, ...prev]);
      setToast('הבקשה נשלחה! נשלח מייל אישור אליך ומייל התראה למנהל.');
      
      setTimeout(() => setToast(null), 5000);

      setClientName('');
      setDescription('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePriceUpdate = (id: string, price: number) => {
    setRequests(prev => prev.map(req => 
      req.id === id ? { ...req, price, status: RequestStatus.Priced } : req
    ));
    setPendingPriceUpdate(null);
  };

  const requestPriceConfirmation = (id: string, price: number) => {
    setPendingPriceUpdate({ id, price });
    setIsConfirmModalOpen(true);
  };

  const handleApprove = (id: string) => {
    setRequests(prev => prev.map(req => 
      req.id === id ? { ...req, status: RequestStatus.Approved } : req
    ));
  };

  const updateAssets = (id: string, newAssets: { image?: string; video?: string }) => {
    setRequests(prev => prev.map(req => 
      req.id === id ? { ...req, assets: { ...req.assets, ...newAssets } } : req
    ));
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header role={role} toggleAdmin={toggleAdmin} />
      
      {toast && (
        <div className="fixed top-20 right-4 z-[110] animate-in slide-in-from-right-10 duration-500">
          <div className="bg-indigo-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4">
            <div className="bg-white/20 p-2 rounded-full">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
            </div>
            <p className="text-sm font-bold">{toast}</p>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Action Panel */}
          <div className="lg:col-span-5">
            {role === 'client' ? (
              <div className="bg-white rounded-2xl shadow-xl p-6 border border-slate-100">
                <h2 className="text-2xl font-black text-slate-800 mb-2">שלום, איך נוכל לעזור?</h2>
                <p className="text-slate-500 text-sm mb-6">מלא את הפרטים ונחזור אליך עם הצעת מחיר מדויקת וקונספט ראשוני.</p>
                
                <form onSubmit={handleSubmitRequest} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-1">שם מלא</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                      placeholder="הכנס שם מלא"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-1">מה השירות המבוקש?</label>
                    <select
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value as ServiceType)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    >
                      {Object.values(ServiceType).map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-1">פרט על הבקשה</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 h-32 focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-sm"
                      placeholder="לדוגמה: אני רוצה לקדם את האתר שלי בגוגל למילים 'עיצוב פנים'..."
                      required
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-200/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        שולח בקשה ומיילים...
                      </>
                    ) : 'שלח בקשה לתמחור'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="bg-indigo-900 rounded-2xl p-8 text-white shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                    </div>
                    <h2 className="text-3xl font-black">ניהול מערכת</h2>
                  </div>
                  <button 
                    onClick={() => setShowInbox(!showInbox)}
                    className={`relative p-3 rounded-xl transition-all ${showInbox ? 'bg-white text-indigo-900' : 'bg-white/10 text-white hover:bg-white/20'}`}
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                    {emails.filter(e => e.to === 'ServiceX Admin').length > 0 && !showInbox && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-indigo-900">
                        {emails.filter(e => e.to === 'ServiceX Admin').length}
                      </span>
                    )}
                  </button>
                </div>
                <p className="text-indigo-100 mb-8 leading-relaxed text-sm">
                  שלום מנהל, השתמש בסימולציית המיילים כדי לראות את ההתראות שנשלחו למערכת.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/10 p-4 rounded-xl border border-white/10">
                    <div className="text-indigo-300 text-[10px] font-black uppercase mb-1">בקשות חדשות</div>
                    <div className="text-3xl font-black">{requests.filter(r => r.status === RequestStatus.Pending).length}</div>
                  </div>
                  <div className="bg-white/10 p-4 rounded-xl border border-white/10">
                    <div className="text-indigo-300 text-[10px] font-black uppercase mb-1">פרויקטים שאושרו</div>
                    <div className="text-3xl font-black">{requests.filter(r => r.status === RequestStatus.Approved).length}</div>
                  </div>
                </div>
                <button 
                  onClick={toggleAdmin}
                  className="mt-8 text-indigo-300 text-xs font-bold underline hover:text-white transition-colors"
                >
                  יציאה ממצב מנהל
                </button>
              </div>
            )}
          </div>

          {/* List Panel */}
          <div className="lg:col-span-7 space-y-6">
            <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
              <span className="w-2 h-8 bg-indigo-600 rounded-full"></span>
              {showInbox ? 'תיבת הודעות מערכת' : (role === 'admin' ? 'כל הבקשות' : 'הבקשות שלי')}
            </h3>

            {showInbox ? (
              <div className="space-y-4">
                {emails.filter(e => role === 'admin' ? e.to === 'ServiceX Admin' : e.to === clientName).length === 0 ? (
                  <p className="text-center text-slate-400 py-20 italic">התיבה ריקה</p>
                ) : (
                  emails.filter(e => role === 'admin' ? e.to === 'ServiceX Admin' : e.to === clientName).map((mail) => (
                    <div key={mail.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                      <div className="flex justify-between items-center mb-4">
                        <span className="text-[10px] font-black bg-indigo-50 text-indigo-600 px-2 py-1 rounded uppercase tracking-wider">אל: {mail.to}</span>
                        <span className="text-[10px] text-slate-400 font-bold">{new Date(mail.timestamp).toLocaleString('he-IL')}</span>
                      </div>
                      <h4 className="font-black text-slate-800 mb-2">{mail.subject}</h4>
                      <div className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap border-t border-slate-50 pt-4">
                        {mail.content}
                      </div>
                    </div>
                  ))
                )}
                <button onClick={() => setShowInbox(false)} className="text-indigo-600 text-sm font-bold flex items-center gap-2">
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/></svg>
                   חזרה לרשימת הבקשות
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {requests.length === 0 ? (
                  <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl h-64 flex flex-col items-center justify-center text-slate-400">
                    <svg className="w-12 h-12 mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                    <p className="text-sm font-bold">אין בקשות כרגע במערכת</p>
                  </div>
                ) : (
                  requests.map((req) => (
                    <div key={req.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-xl hover:scale-[1.01] transition-all duration-300 ease-out">
                      <div className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="bg-indigo-50 text-indigo-600 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border border-indigo-100">
                                {req.type}
                              </span>
                              <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border ${
                                req.status === RequestStatus.Pending ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                req.status === RequestStatus.Approved ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-blue-50 text-blue-600 border-blue-100'
                              }`}>
                                {req.status}
                              </span>
                            </div>
                            <h4 className="text-lg font-black text-slate-800">{role === 'admin' ? req.clientName : 'הבקשה שלי'}</h4>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-slate-400 font-bold">
                              {new Date(req.createdAt).toLocaleDateString('he-IL')}
                            </span>
                          </div>
                        </div>

                        <p className="text-slate-600 text-sm mb-6 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                          {req.description}
                        </p>

                        {/* AI Insights */}
                        {req.aiInsights && (
                          <div className={`p-4 rounded-xl mb-6 border ${role === 'admin' ? 'bg-indigo-50/50 border-indigo-100' : 'bg-slate-50 border-slate-200'}`}>
                            <div className="flex items-center gap-2 mb-2">
                              <div className={`w-2 h-2 rounded-full ${role === 'admin' ? 'bg-indigo-600' : 'bg-slate-400'}`}></div>
                              <h5 className="text-[10px] font-black text-slate-600 uppercase tracking-widest">
                                {role === 'admin' ? 'תובנות מנהל (AI)' : 'הערות מערכת'}
                              </h5>
                            </div>
                            <p className="text-slate-700 text-xs italic leading-relaxed">
                              {req.aiInsights}
                            </p>
                            {role === 'admin' && req.aiSuggestedPrice && (
                              <div className="mt-3 pt-3 border-t border-indigo-100/50 flex items-center justify-between">
                                <span className="text-[10px] font-bold text-indigo-400 uppercase">הערכת מחיר AI:</span>
                                <span className="text-sm font-black text-indigo-700">₪{req.aiSuggestedPrice.toLocaleString()}</span>
                              </div>
                            )}
                          </div>
                        )}

                        <AssetPreview 
                          image={req.assets?.image} 
                          video={req.assets?.video} 
                          description={req.description}
                          onUpdate={(assets) => updateAssets(req.id, assets)}
                        />

                        {/* Action Row */}
                        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-6">
                          {role === 'admin' && req.status === RequestStatus.Pending && (
                            <div className="flex items-center gap-3 w-full">
                              <div className="relative flex-1">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₪</span>
                                <input
                                  id={`price-input-${req.id}`}
                                  type="number"
                                  placeholder="קבע מחיר סופי"
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      const val = Number((e.target as HTMLInputElement).value);
                                      if (val > 0) requestPriceConfirmation(req.id, val);
                                    }
                                  }}
                                />
                              </div>
                              <button
                                onClick={() => {
                                  const input = document.getElementById(`price-input-${req.id}`) as HTMLInputElement;
                                  const val = Number(input.value);
                                  if (val > 0) requestPriceConfirmation(req.id, val);
                                }}
                                className="bg-indigo-600 text-white px-6 py-2 rounded-lg text-xs font-black hover:bg-indigo-700 transition-colors uppercase tracking-wide"
                              >
                                שלח הצעת מחיר
                              </button>
                            </div>
                          )}

                          {role === 'client' && req.status === RequestStatus.Priced && (
                            <div className="flex items-center justify-between w-full bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                              <div className="flex flex-col">
                                <span className="text-[9px] text-indigo-400 font-black uppercase tracking-widest">הצעה מוכנה לאישור</span>
                                <span className="text-2xl font-black text-indigo-800">₪{req.price?.toLocaleString()}</span>
                              </div>
                              <button
                                onClick={() => handleApprove(req.id)}
                                className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-black text-sm hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 hover:scale-105 active:scale-95 uppercase tracking-wide"
                              >
                                אישור ותחילת עבודה
                              </button>
                            </div>
                          )}

                          {req.status === RequestStatus.Approved && (
                            <div className="bg-emerald-50 text-emerald-700 px-4 py-3 rounded-xl w-full flex items-center justify-center gap-2 font-black text-xs uppercase tracking-widest border border-emerald-100">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"/></svg>
                              פרויקט בביצוע
                            </div>
                          )}
                          
                          {req.status === RequestStatus.Pending && role === 'client' && (
                            <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                              הבקשה בבדיקה אצל צוות המומחים...
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <LiveAssistant />
      
      {/* Modals */}
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => {
          setIsConfirmModalOpen(false);
          setPendingPriceUpdate(null);
        }}
        onConfirm={() => {
          if (pendingPriceUpdate) handlePriceUpdate(pendingPriceUpdate.id, pendingPriceUpdate.price);
        }}
        title="אישור הצעת מחיר"
        message={`האם אתה בטוח שברצונך לשלוח הצעת מחיר על סך ₪${pendingPriceUpdate?.price.toLocaleString()}? לאחר השליחה הלקוח יוכל לאשר את תחילת העבודה.`}
        confirmLabel="כן, שלח הצעה"
        cancelLabel="חזור לעריכה"
        variant="indigo"
      />

      <footer className="bg-slate-900 py-12 text-slate-400 mt-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-500 rounded flex items-center justify-center text-white font-bold">S</div>
            <div className="flex flex-col">
              <span className="text-white font-black text-sm uppercase tracking-wide">ServiceX</span>
              <span className="text-[9px] uppercase tracking-widest opacity-50">Digital Management Portal</span>
            </div>
          </div>
          <p className="text-[10px] font-medium opacity-60">© 2024 ServiceX - Powered by Gemini 3 Flash & Veo 3.1</p>
          <div className="flex gap-6 items-center">
            <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="hover:text-white transition-colors text-[10px] font-