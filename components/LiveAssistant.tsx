
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';

const decode = (base64: string) => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
};

const encode = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
  }
  return buffer;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

const LiveAssistant: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [status, setStatus] = useState('מכובה');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Transcription accumulators
  const currentInputRef = useRef('');
  const currentOutputRef = useRef('');

  useEffect(() => {
    const saved = localStorage.getItem('servicex_voice_history');
    if (saved) setHistory(JSON.parse(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem('servicex_voice_history', JSON.stringify(history));
  }, [history]);

  const startSession = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: 'אתה עוזר וירטואלי לסוכנות שירותי דיגיטל בשם ServiceX. עזור ללקוחות להגדיר את הבקשות שלהם לקידום אתרים, עיצוב או קמפיינים. דבר בעברית רהוטה ומקצועית.',
        },
        callbacks: {
          onopen: () => {
            setStatus('מחובר');
            const source = audioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
              const pcmBlob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
              sessionPromise.then(s => s.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current!.destination);
          },
          onmessage: async (msg) => {
            // Handle Transcriptions
            if (msg.serverContent?.inputTranscription) {
              currentInputRef.current += msg.serverContent.inputTranscription.text;
            }
            if (msg.serverContent?.outputTranscription) {
              currentOutputRef.current += msg.serverContent.outputTranscription.text;
            }

            if (msg.serverContent?.turnComplete) {
              const newUserMsg: ChatMessage = { role: 'user', text: currentInputRef.current, timestamp: Date.now() };
              const newModelMsg: ChatMessage = { role: 'model', text: currentOutputRef.current, timestamp: Date.now() };
              
              setHistory(prev => [...prev, newUserMsg, newModelMsg]);
              currentInputRef.current = '';
              currentOutputRef.current = '';
            }

            // Handle Audio Output
            const audioBase64 = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioBase64 && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const buffer = await decodeAudioData(decode(audioBase64), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }
            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onerror: (e) => console.error(e),
          onclose: () => {
            setIsActive(false);
            setStatus('סגור');
          }
        }
      });

      sessionRef.current = await sessionPromise;
      setIsActive(true);
    } catch (err) {
      console.error(err);
      setStatus('שגיאה בחיבור');
    }
  };

  const stopSession = () => {
    if (sessionRef.current) sessionRef.current.close();
    setIsActive(false);
    setStatus('מכובה');
  };

  return (
    <div className="fixed bottom-6 left-6 z-50 flex flex-col items-start gap-4">
      {showHistory && (
        <div className="bg-white w-80 max-h-96 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 duration-300">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">היסטוריית שיחות קוליות</h4>
            <button onClick={() => setShowHistory(false)} className="text-slate-400 hover:text-slate-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {history.length === 0 ? (
              <p className="text-center text-slate-400 text-xs py-10 italic">אין היסטוריה עדיין</p>
            ) : (
              history.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <span className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                    msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-slate-100 text-slate-700 rounded-tl-none'
                  }`}>
                    {msg.text || (msg.role === 'user' ? '[דיבור משתמש]' : '[תגובה קולית]')}
                  </span>
                  <span className="text-[8px] text-slate-400 mt-1 uppercase">
                    {msg.role === 'user' ? 'אתה' : 'עוזר וירטואלי'} • {new Date(msg.timestamp).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
          <button 
            onClick={() => { setHistory([]); localStorage.removeItem('servicex_voice_history'); }}
            className="p-3 text-[10px] font-bold text-red-500 hover:bg-red-50 transition-colors uppercase tracking-widest text-center border-t border-slate-100"
          >
            נקה היסטוריה
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-xl transition-all ${
            showHistory ? 'bg-indigo-100 text-indigo-600' : 'bg-white text-slate-400 hover:text-indigo-600'
          }`}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </button>

        <div className={`flex items-center gap-3 p-3 rounded-2xl shadow-2xl transition-all duration-300 ${isActive ? 'bg-indigo-600' : 'bg-white border border-slate-100'}`}>
          {isActive && (
            <div className="flex gap-1">
              <span className="w-1 h-4 bg-indigo-200 rounded-full animate-pulse"></span>
              <span className="w-1 h-6 bg-indigo-100 rounded-full animate-pulse delay-75"></span>
              <span className="w-1 h-3 bg-indigo-200 rounded-full animate-pulse delay-150"></span>
            </div>
          )}
          <div className="flex flex-col">
            <span className={`text-[10px] uppercase tracking-wider font-bold ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}>
              Voice UI
            </span>
            <span className={`text-xs font-semibold ${isActive ? 'text-white' : 'text-slate-700'}`}>
              {status}
            </span>
          </div>
          <button
            onClick={isActive ? stopSession : startSession}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              isActive ? 'bg-white text-indigo-600' : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {isActive ? (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" /></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5"><path d="M12 1v11m0 0a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v4a3 3 0 0 0 3 3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4m-4 0h8"/></svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LiveAssistant;
