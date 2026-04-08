import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type, ThinkingLevel, GenerateContentResponse } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, MessageSquare, Image as ImageIcon, Video, Mic, 
  Send, Search, MapPin, Brain, Loader2, User, Bot, 
  Upload, Play, StopCircle, Volume2, Languages,
  Camera, FileVideo, Wand2, Maximize2, Phone, Video as VideoIcon,
  Stethoscope, UserRound, Clock, Activity, Database, WifiOff, Save, RefreshCw, Trash2, CheckCircle2
} from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, query, getDocs, addDoc, serverTimestamp, 
  where, onSnapshot, doc, getDoc 
} from 'firebase/firestore';

interface Props {
  userRole?: string;
}

interface Doctor {
  id: string;
  name: string;
  specialization: string;
  phone?: string;
  email?: string;
  photoURL?: string;
}

// --- Types ---
interface Message {
  role: 'user' | 'bot';
  text: string;
  grounding?: any[];
  isThinking?: boolean;
}

// --- AI Hub Component ---
export default function AIHub({ userRole }: Props) {
  const [activeLab, setActiveLab] = useState<'chat' | 'imaging' | 'video' | 'voice' | 'telehealth' | 'offline' | 'triage'>('chat');

  const labs = [
    { id: 'chat', label: 'Medical Assistant', icon: MessageSquare, color: 'indigo' },
    { id: 'imaging', label: 'Imaging Lab', icon: ImageIcon, color: 'emerald' },
    { id: 'video', label: 'Video Lab', icon: Video, color: 'purple' },
    { id: 'voice', label: 'Voice Lab', icon: Mic, color: 'pink' },
    { id: 'telehealth', label: 'Video Call', icon: Phone, color: 'blue' },
    { id: 'offline', label: 'Offline Records', icon: Database, color: 'amber' },
    { id: 'triage', label: 'AI Triage', icon: Stethoscope, color: 'rose' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-4">
        {labs.map((lab) => (
          <button
            key={lab.id}
            onClick={() => setActiveLab(lab.id as any)}
            className={`
              flex items-center gap-3 px-6 py-4 rounded-2xl font-black transition-all shadow-lg
              ${activeLab === lab.id 
                ? `bg-stone-900 text-white scale-105` 
                : `bg-white text-stone-500 hover:bg-stone-50`}
            `}
          >
            <lab.icon className={`w-5 h-5 ${activeLab === lab.id ? `text-${lab.color}-400` : ''}`} />
            {lab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[3rem] shadow-2xl border border-stone-100 min-h-[600px] overflow-hidden">
        <AnimatePresence mode="wait">
          {activeLab === 'chat' && <ChatBot key="chat" onSwitchLab={setActiveLab} />}
          {activeLab === 'imaging' && <ImagingLab key="imaging" />}
          {activeLab === 'video' && <VideoLab key="video" onSwitchLab={setActiveLab} />}
          {activeLab === 'voice' && <VoiceLab key="voice" />}
          {activeLab === 'telehealth' && <TelehealthLab key="telehealth" />}
          {activeLab === 'offline' && <OfflineRecordsLab key="offline" />}
          {activeLab === 'triage' && <TriageLab key="triage" />}
        </AnimatePresence>
      </div>
    </div>
  );
}

function TriageLab() {
  const [symptoms, setSymptoms] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleTriage = async () => {
    if (!symptoms.trim() || loading) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: `Perform a preliminary medical triage for these symptoms: "${symptoms}". 
        Return a JSON object with:
        - level: "low" | "medium" | "high"
        - summary: string
        - potential_causes: string[]
        - immediate_actions: string[]
        - urgency: string
        Keep it concise and professional.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              level: { type: Type.STRING },
              summary: { type: Type.STRING },
              potential_causes: { type: Type.ARRAY, items: { type: Type.STRING } },
              immediate_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
              urgency: { type: Type.STRING }
            }
          }
        }
      });
      setResult(JSON.parse(response.text || "{}"));
    } catch (error) {
      console.error("Triage Error:", error);
      alert("Triage failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-10">
      <div className="flex items-center gap-4">
        <div className="bg-rose-500 p-3 rounded-2xl text-white shadow-lg">
          <Stethoscope className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-3xl font-black text-stone-900 tracking-tight">AI Symptom Checker</h3>
          <p className="text-stone-500 font-medium">Lite triage model for preliminary assessment.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-6">
          <div className="bg-stone-50 p-8 rounded-[2.5rem] border border-stone-100 space-y-6">
            <h4 className="text-xl font-black text-stone-900">Describe Symptoms</h4>
            <textarea
              value={symptoms}
              onChange={e => setSymptoms(e.target.value)}
              placeholder="e.g., 'Sharp pain in lower abdomen, nausea, fever for 4 hours'..."
              className="w-full p-6 bg-white border border-stone-200 rounded-2xl font-bold focus:ring-2 focus:ring-rose-500 outline-none h-48"
            />
            <button
              onClick={handleTriage}
              disabled={loading || !symptoms.trim()}
              className="w-full bg-stone-900 text-white py-5 rounded-2xl font-black hover:bg-rose-600 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Activity className="w-6 h-6" />}
              Run Lite Triage
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {result ? (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
              <div className={`p-8 rounded-[2.5rem] border-2 ${
                result.level === 'high' ? 'bg-red-50 border-red-200' : 
                result.level === 'medium' ? 'bg-amber-50 border-amber-200' : 
                'bg-emerald-50 border-emerald-200'
              }`}>
                <div className="flex items-center justify-between mb-6">
                  <span className={`px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest ${
                    result.level === 'high' ? 'bg-red-500 text-white' : 
                    result.level === 'medium' ? 'bg-amber-500 text-white' : 
                    'bg-emerald-500 text-white'
                  }`}>
                    {result.level} Priority
                  </span>
                  <span className="text-stone-400 font-bold text-xs uppercase tracking-widest">Triage Result</span>
                </div>
                
                <h4 className="text-2xl font-black text-stone-900 mb-4">{result.urgency}</h4>
                <p className="text-stone-700 font-medium leading-relaxed mb-8">{result.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h5 className="text-xs font-black uppercase tracking-widest text-stone-400">Potential Concerns</h5>
                    <ul className="space-y-2">
                      {result.potential_causes?.map((cause: string, i: number) => (
                        <li key={i} className="flex items-center gap-2 text-stone-600 font-bold text-sm">
                          <div className="w-1.5 h-1.5 rounded-full bg-stone-300" />
                          {cause}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-3">
                    <h5 className="text-xs font-black uppercase tracking-widest text-stone-400">Immediate Actions</h5>
                    <ul className="space-y-2">
                      {result.immediate_actions?.map((action: string, i: number) => (
                        <li key={i} className="flex items-center gap-2 text-stone-800 font-bold text-sm">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          {action}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="bg-stone-900 text-white p-6 rounded-3xl flex items-center gap-4">
                <div className="bg-white/10 p-3 rounded-xl">
                  <Bot className="w-6 h-6 text-rose-400" />
                </div>
                <p className="text-xs font-medium opacity-80">
                  This is an AI-generated preliminary assessment. Always consult a qualified medical professional for diagnosis.
                </p>
              </div>
            </motion.div>
          ) : (
            <div className="h-full bg-stone-50 border-2 border-dashed border-stone-200 rounded-[2.5rem] flex flex-col items-center justify-center p-20 text-center">
              <Activity className="w-12 h-12 text-stone-300 mb-4" />
              <p className="text-stone-500 font-bold">Enter symptoms to see the triage analysis.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OfflineRecordsLab() {
  const [records, setRecords] = useState<any[]>([]);
  const [newRecord, setNewRecord] = useState({ patientName: '', diagnosis: '', notes: '' });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const handleStatusChange = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleStatusChange);
    window.addEventListener('offline', handleStatusChange);

    const saved = localStorage.getItem('offline_health_records');
    if (saved) setRecords(JSON.parse(saved));

    return () => {
      window.removeEventListener('online', handleStatusChange);
      window.removeEventListener('offline', handleStatusChange);
    };
  }, []);

  const saveLocal = () => {
    if (!newRecord.patientName) return;
    const updated = [...records, { ...newRecord, id: Date.now(), synced: false, timestamp: new Date().toISOString() }];
    setRecords(updated);
    localStorage.setItem('offline_health_records', JSON.stringify(updated));
    setNewRecord({ patientName: '', diagnosis: '', notes: '' });
  };

  const handleSync = async () => {
    if (!isOnline || syncing) return;
    setSyncing(true);
    try {
      const unsynced = records.filter(r => !r.synced);
      for (const record of unsynced) {
        await addDoc(collection(db, 'health_records'), {
          ...record,
          userId: auth.currentUser?.uid,
          syncedAt: serverTimestamp()
        });
        record.synced = true;
      }
      const updated = [...records];
      setRecords(updated);
      localStorage.setItem('offline_health_records', JSON.stringify(updated));
      alert('All records synced successfully!');
    } catch (error) {
      console.error('Sync error:', error);
      alert('Sync failed. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  const deleteRecord = (id: number) => {
    const updated = records.filter(r => r.id !== id);
    setRecords(updated);
    localStorage.setItem('offline_health_records', JSON.stringify(updated));
  };

  return (
    <div className="p-8 space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="bg-amber-500 p-3 rounded-2xl text-white shadow-lg">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-3xl font-black text-stone-900 tracking-tight">Offline Health Records</h3>
            <p className="text-stone-500 font-medium">Store records locally and sync when connected.</p>
          </div>
        </div>
        <div className={`flex items-center gap-3 px-6 py-3 rounded-2xl border font-black ${isOnline ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-rose-50 border-rose-100 text-rose-600'}`}>
          {isOnline ? <RefreshCw className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
          {isOnline ? 'Online - Ready to Sync' : 'Offline Mode Active'}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-stone-50 p-8 rounded-[2.5rem] border border-stone-100 space-y-6">
            <h4 className="text-xl font-black text-stone-900">New Record</h4>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Patient Name"
                value={newRecord.patientName}
                onChange={e => setNewRecord({ ...newRecord, patientName: e.target.value })}
                className="w-full p-4 bg-white border border-stone-200 rounded-xl font-bold focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <input
                type="text"
                placeholder="Diagnosis"
                value={newRecord.diagnosis}
                onChange={e => setNewRecord({ ...newRecord, diagnosis: e.target.value })}
                className="w-full p-4 bg-white border border-stone-200 rounded-xl font-bold focus:ring-2 focus:ring-amber-500 outline-none"
              />
              <textarea
                placeholder="Notes & Observations"
                value={newRecord.notes}
                onChange={e => setNewRecord({ ...newRecord, notes: e.target.value })}
                className="w-full p-4 bg-white border border-stone-200 rounded-xl font-bold focus:ring-2 focus:ring-amber-500 outline-none h-32"
              />
              <button
                onClick={saveLocal}
                className="w-full bg-stone-900 text-white py-4 rounded-xl font-black hover:bg-stone-800 transition-all flex items-center justify-center gap-3"
              >
                <Save className="w-5 h-5" />
                Save Locally
              </button>
            </div>
          </div>

          {isOnline && records.some(r => !r.synced) && (
            <button
              onClick={handleSync}
              disabled={syncing}
              className="w-full bg-emerald-600 text-white py-5 rounded-[2rem] font-black hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-100 flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {syncing ? <Loader2 className="w-6 h-6 animate-spin" /> : <RefreshCw className="w-6 h-6" />}
              Sync {records.filter(r => !r.synced).length} Records to Cloud
            </button>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h4 className="text-xl font-black text-stone-900">Local Records Store</h4>
            <span className="text-xs font-black uppercase tracking-widest text-stone-400">{records.length} Total Records</span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {records.length === 0 ? (
              <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[2.5rem] p-20 text-center">
                <Database className="w-12 h-12 text-stone-300 mx-auto mb-4" />
                <p className="text-stone-500 font-bold">No local records found. Start by adding one!</p>
              </div>
            ) : (
              [...records].reverse().map((record) => (
                <div key={record.id} className="bg-white border border-stone-100 p-6 rounded-3xl shadow-sm hover:shadow-md transition-all flex items-center justify-between group">
                  <div className="flex items-center gap-6">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${record.synced ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                      {record.synced ? <CheckCircle2 className="w-6 h-6" /> : <WifiOff className="w-6 h-6" />}
                    </div>
                    <div>
                      <h5 className="font-black text-stone-900">{record.patientName}</h5>
                      <p className="text-xs font-bold text-stone-500">{record.diagnosis} • {new Date(record.timestamp).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {record.synced ? (
                      <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full">Synced</span>
                    ) : (
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-500 bg-amber-50 px-3 py-1 rounded-full">Pending Sync</span>
                    )}
                    <button 
                      onClick={() => deleteRecord(record.id)}
                      className="p-2 text-stone-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- ChatBot Sub-component ---
const ChatBot: React.FC<{ onSwitchLab: (lab: any) => void }> = ({ onSwitchLab }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [useThinking, setUseThinking] = useState(true);
  const [useSearch, setUseSearch] = useState(true);
  const [useMaps, setUseMaps] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      // Use exact requested models
      let modelName = "gemini-3.1-pro-preview"; // Default for complex tasks
      if (!useThinking) modelName = "gemini-3.1-flash-lite-preview"; // Fast responses
      
      const config: any = {
        systemInstruction: "You are a professional medical assistant. Provide accurate, helpful information.",
        tools: [],
      };

      if (useSearch) config.tools.push({ googleSearch: {} });
      if (useMaps) {
        modelName = "gemini-2.5-flash"; // Maps grounding only in 2.5
        config.tools.push({ googleMaps: {} });
      }
      
      if (useThinking && modelName === "gemini-3.1-pro-preview") {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
      }

      const response = await ai.models.generateContent({
        model: modelName,
        contents: userMsg,
        config
      });

      const botText = response.text || "I'm sorry, I couldn't process that.";
      const grounding = response.candidates?.[0]?.groundingMetadata?.groundingChunks;

      setMessages(prev => [...prev, { 
        role: 'bot', 
        text: botText, 
        grounding,
        isThinking: useThinking 
      }]);
    } catch (error) {
      console.error("Chat Error:", error);
      setMessages(prev => [...prev, { role: 'bot', text: "Error: Failed to connect to medical intelligence." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[600px]">
      <div className="p-6 border-b border-stone-100 bg-stone-50/50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-xl text-white">
            <Brain className="w-5 h-5" />
          </div>
          <span className="font-black text-stone-900">Medical AI Assistant</span>
        </div>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-stone-400 cursor-pointer hover:text-indigo-600 transition-colors">
            <input type="checkbox" checked={useThinking} onChange={e => setUseThinking(e.target.checked)} className="rounded border-stone-300 text-indigo-600" />
            Thinking Mode
          </label>
          <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-stone-400 cursor-pointer hover:text-emerald-600 transition-colors">
            <input type="checkbox" checked={useSearch} onChange={e => setUseSearch(e.target.checked)} className="rounded border-stone-300 text-emerald-600" />
            Search
          </label>
          <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-stone-400 cursor-pointer hover:text-purple-600 transition-colors">
            <input type="checkbox" checked={useMaps} onChange={e => setUseMaps(e.target.checked)} className="rounded border-stone-300 text-purple-600" />
            Maps
          </label>
        </div>
        <button
          onClick={() => onSwitchLab('telehealth')}
          className="bg-blue-50 text-blue-600 px-4 py-2 rounded-xl font-bold hover:bg-blue-100 transition-all flex items-center gap-2 border border-blue-100"
        >
          <Phone className="w-4 h-4" />
          <span className="hidden sm:inline">Call Doctor</span>
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 bg-stone-50/30">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-12">
            <div className="bg-indigo-100 p-6 rounded-full mb-6">
              <Sparkles className="w-12 h-12 text-indigo-600" />
            </div>
            <h3 className="text-2xl font-black text-stone-900 mb-2">How can I help you today?</h3>
            <p className="text-stone-500 max-w-sm">Ask about symptoms, find nearby clinics, or get medical insights powered by advanced AI.</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[80%] flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${msg.role === 'user' ? 'bg-stone-900 text-white' : 'bg-indigo-600 text-white'}`}>
                {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>
              <div className={`p-5 rounded-3xl shadow-sm ${msg.role === 'user' ? 'bg-stone-900 text-white rounded-tr-none' : 'bg-white border border-stone-100 rounded-tl-none'}`}>
                {msg.isThinking && (
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-2">
                    <Brain className="w-3 h-3" /> Deep Thinking Mode
                  </div>
                )}
                <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                {msg.grounding && (
                  <div className="mt-4 pt-4 border-t border-stone-100 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Sources & Locations:</p>
                    <div className="flex flex-wrap gap-2">
                      {msg.grounding.map((chunk: any, idx: number) => (
                        chunk.web && (
                          <a key={idx} href={chunk.web.uri} target="_blank" rel="noopener noreferrer" className="text-xs bg-stone-100 px-3 py-1.5 rounded-lg font-bold text-stone-600 hover:bg-indigo-50 hover:text-indigo-600 transition-colors flex items-center gap-2">
                            <Search className="w-3 h-3" /> {chunk.web.title || 'Source'}
                          </a>
                        )
                      ))}
                      {msg.grounding.map((chunk: any, idx: number) => (
                        chunk.maps && (
                          <a key={idx} href={chunk.maps.uri} target="_blank" rel="noopener noreferrer" className="text-xs bg-emerald-50 px-3 py-1.5 rounded-lg font-bold text-emerald-600 hover:bg-emerald-100 transition-colors flex items-center gap-2">
                            <MapPin className="w-3 h-3" /> {chunk.maps.title || 'Location'}
                          </a>
                        )
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-stone-100 p-5 rounded-3xl rounded-tl-none shadow-sm flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
              <span className="text-stone-400 font-bold italic">Assistant is thinking...</span>
            </div>
          </div>
        )}
      </div>

      <div className="p-6 bg-white border-t border-stone-100">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyPress={e => e.key === 'Enter' && handleSend()}
            placeholder="Ask anything about health, clinics, or symptoms..."
            className="w-full pl-6 pr-16 py-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="absolute right-3 p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:shadow-none"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Imaging Lab Sub-component ---
function ImagingLab() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [selectedSize, setSelectedSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [selectedRatio, setSelectedRatio] = useState('1:1');
  const [analysisResult, setAnalysisResult] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  const ratios = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9", "21:9"];
  const sizes = ["1K", "2K", "4K"];

  const [modelType, setModelType] = useState<'pro' | 'flash'>('pro');
  const [animateImage, setAnimateImage] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    try {
      if (!(await (window as any).aistudio.hasSelectedApiKey())) {
        await (window as any).aistudio.openSelectKey();
      }
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      const model = modelType === 'pro' ? 'gemini-3-pro-image-preview' : 'gemini-3.1-flash-image-preview';
      
      const response = await ai.models.generateContent({
        model: model,
        contents: prompt,
        config: {
          imageConfig: {
            aspectRatio: selectedRatio as any,
            imageSize: selectedSize
          }
        }
      });

      const newImages: string[] = [];
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          newImages.push(`data:image/png;base64,${part.inlineData.data}`);
        }
      }
      setGeneratedImages(prev => [...newImages, ...prev]);
    } catch (error) {
      console.error("Generation Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      setUploadedImage(reader.result as string);
      setLoading(true);
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-pro-preview',
          contents: [
            { text: "Analyze this medical image or document. What do you see? Provide a detailed professional summary." },
            { inlineData: { data: base64, mimeType: file.type } }
          ]
        });
        setAnalysisResult(response.text || "No analysis available.");
      } catch (error) {
        console.error("Analysis Error:", error);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-8 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Generation Section */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-emerald-600 p-2 rounded-xl text-white">
              <Wand2 className="w-5 h-5" />
            </div>
            <h3 className="text-2xl font-black text-stone-900">Medical Visualization</h3>
          </div>
          
          <div className="space-y-4">
            <div className="flex gap-4 mb-4">
              <button onClick={() => setModelType('pro')} className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${modelType === 'pro' ? 'bg-stone-900 text-white shadow-lg' : 'bg-stone-100 text-stone-500'}`}>Nano Banana Pro</button>
              <button onClick={() => setModelType('flash')} className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${modelType === 'flash' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-stone-100 text-stone-500'}`}>Nano Banana 2</button>
            </div>

            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Describe a medical visualization (e.g., 'A detailed 3D render of a human heart showing blood flow')..."
              className="w-full p-6 bg-stone-50 border border-stone-100 rounded-[2rem] font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 h-32"
            />
            
            <div className="flex flex-wrap gap-6">
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Aspect Ratio</p>
                <div className="flex flex-wrap gap-2">
                  {ratios.map(r => (
                    <button key={r} onClick={() => setSelectedRatio(r)} className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${selectedRatio === r ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'}`}>{r}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Resolution</p>
                <div className="flex gap-2">
                  {sizes.map(s => (
                    <button key={s} onClick={() => setSelectedSize(s as any)} className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${selectedSize === s ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'}`}>{s}</button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className="w-full bg-stone-900 text-white py-5 rounded-2xl font-black hover:bg-stone-800 transition-all shadow-xl flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              Generate Visualization
            </button>
          </div>
        </div>

        {/* Analysis Section */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-indigo-600 p-2 rounded-xl text-white">
              <Maximize2 className="w-5 h-5" />
            </div>
            <h3 className="text-2xl font-black text-stone-900">Image Analysis</h3>
          </div>

          <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[2rem] p-8 text-center relative group hover:border-indigo-500 transition-colors">
            <input type="file" accept="image/*" onChange={handleAnalyze} className="absolute inset-0 opacity-0 cursor-pointer" />
            <div className="space-y-4">
              <div className="bg-white w-16 h-16 rounded-2xl shadow-lg flex items-center justify-center mx-auto text-stone-400 group-hover:text-indigo-600 transition-colors">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <p className="font-black text-stone-900">Upload Medical Image</p>
                <p className="text-xs text-stone-500 mt-1">X-rays, MRIs, or medical documents for AI analysis</p>
              </div>
            </div>
          </div>

          {uploadedImage && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <img src={uploadedImage} alt="Uploaded" className="rounded-2xl shadow-lg w-full h-48 object-cover" />
              <div className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100 overflow-y-auto max-h-48">
                <p className="text-xs font-black uppercase tracking-widest text-indigo-400 mb-2">AI Analysis Result</p>
                <p className="text-sm font-medium text-stone-700 leading-relaxed">{analysisResult || "Analyzing..."}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Gallery */}
      {generatedImages.length > 0 && (
        <div className="pt-10 border-t border-stone-100">
          <h4 className="text-xs font-black uppercase tracking-[0.2em] text-stone-400 mb-6">Recent Visualizations</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {generatedImages.map((img, i) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="group relative rounded-2xl overflow-hidden shadow-lg">
                <img src={img} alt="Generated" className="w-full h-48 object-cover group-hover:scale-110 transition-transform duration-500" />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button className="bg-white p-2 rounded-lg text-stone-900 shadow-xl"><Maximize2 className="w-5 h-5" /></button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// --- Video Lab Sub-component ---
function TelehealthLab() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [calling, setCalling] = useState<string | null>(null);

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const q = query(collection(db, 'doctors'));
        const snapshot = await getDocs(q);
        const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Doctor[];
        setDoctors(docs);
      } catch (error) {
        console.error('Error fetching doctors:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, []);

  const handleStartCall = async (doctorId: string) => {
    if (!auth.currentUser) return;
    
    setCalling(doctorId);
    try {
      await addDoc(collection(db, 'calls'), {
        callerId: auth.currentUser.uid,
        callerName: auth.currentUser.displayName || 'Patient',
        receiverId: doctorId,
        status: 'ringing',
        timestamp: serverTimestamp(),
        type: 'video'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'calls');
    } finally {
      setCalling(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black text-stone-900 tracking-tight">Telehealth Video Call</h2>
          <p className="text-stone-500 font-medium">Connect with medical professionals instantly via secure video lab.</p>
        </div>
        <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center">
          <Phone className="w-6 h-6 text-blue-600" />
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-stone-500 font-medium">Finding available doctors...</p>
        </div>
      ) : doctors.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.map((doctor) => (
            <motion.div
              key={doctor.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="flex items-start gap-4 mb-6">
                <div className="w-16 h-16 rounded-2xl bg-stone-100 flex items-center justify-center overflow-hidden border-2 border-white shadow-sm group-hover:scale-105 transition-transform">
                  {doctor.photoURL ? (
                    <img src={doctor.photoURL} alt={doctor.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <UserRound className="w-8 h-8 text-stone-400" />
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-stone-900 text-lg leading-tight mb-1">{doctor.name}</h3>
                  <div className="flex items-center gap-1.5 text-blue-600">
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span className="text-xs font-bold uppercase tracking-wider">{doctor.specialization}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-3 text-stone-500">
                  <div className="w-8 h-8 rounded-lg bg-stone-50 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium">Available Now</span>
                </div>
                <div className="flex items-center gap-3 text-stone-500">
                  <div className="w-8 h-8 rounded-lg bg-stone-50 flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium">High Response Rate</span>
                </div>
              </div>

              <button
                onClick={() => handleStartCall(doctor.id)}
                disabled={calling !== null}
                className="w-full bg-stone-900 text-white py-4 rounded-2xl font-bold hover:bg-blue-600 transition-all flex items-center justify-center gap-2 group/btn disabled:opacity-50"
              >
                {calling === doctor.id ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <VideoIcon className="w-5 h-5 group-hover/btn:scale-110 transition-transform" />
                )}
                {calling === doctor.id ? 'Calling...' : 'Start Video Call'}
              </button>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-3xl p-12 text-center">
          <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
            <UserRound className="w-8 h-8 text-stone-300" />
          </div>
          <h3 className="text-xl font-bold text-stone-900 mb-2">No Doctors Available</h3>
          <p className="text-stone-500 max-w-md mx-auto">There are currently no medical professionals online. Please try again later or schedule an appointment.</p>
        </div>
      )}

      <div className="bg-blue-50 border border-blue-100 rounded-3xl p-8 flex flex-col md:flex-row items-center gap-6">
        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-sm shrink-0">
          <Sparkles className="w-8 h-8 text-blue-600" />
        </div>
        <div className="flex-1 text-center md:text-left">
          <h4 className="text-lg font-bold text-stone-900 mb-1">AI-Enhanced Consultations</h4>
          <p className="text-stone-600 text-sm">Our video lab uses AI to provide real-time transcription, symptom analysis, and medical insights during your call.</p>
        </div>
        <button className="px-6 py-3 bg-white text-blue-600 font-bold rounded-xl border border-blue-200 hover:bg-blue-600 hover:text-white transition-all shadow-sm">
          Learn More
        </button>
      </div>
    </div>
  );
}

const VideoLab: React.FC<{ onSwitchLab: (lab: any) => void }> = ({ onSwitchLab }) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState('');
  const [uploadedVideo, setUploadedVideo] = useState<File | null>(null);

  const handleGenerateVideo = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    try {
      if (!(await (window as any).aistudio.hasSelectedApiKey())) {
        await (window as any).aistudio.openSelectKey();
      }
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        config: {
          numberOfVideos: 1,
          resolution: '1080p',
          aspectRatio: '16:9'
        }
      });

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        const response = await fetch(downloadLink, {
          method: 'GET',
          headers: { 'x-goog-api-key': process.env.API_KEY! },
        });
        const blob = await response.blob();
        setVideoUrl(URL.createObjectURL(blob));
      }
    } catch (error) {
      console.error("Video Generation Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleVideoAnalysis = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedVideo(file);
    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-pro-preview',
          contents: [
            { text: "Analyze this medical video. Describe the key procedures, findings, or information presented." },
            { inlineData: { data: base64, mimeType: file.type } }
          ]
        });
        setAnalysisResult(response.text || "No analysis available.");
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Video Analysis Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnimateImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      if (!(await (window as any).aistudio.hasSelectedApiKey())) {
        await (window as any).aistudio.openSelectKey();
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
        let operation = await ai.models.generateVideos({
          model: 'veo-3.1-fast-generate-preview',
          prompt: prompt || "Animate this medical image",
          image: {
            imageBytes: base64,
            mimeType: file.type,
          },
          config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '16:9'
          }
        });

        while (!operation.done) {
          await new Promise(resolve => setTimeout(resolve, 10000));
          operation = await ai.operations.getVideosOperation({ operation: operation });
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (downloadLink) {
          const response = await fetch(downloadLink, {
            method: 'GET',
            headers: { 'x-goog-api-key': process.env.API_KEY! },
          });
          const blob = await response.blob();
          setVideoUrl(URL.createObjectURL(blob));
        }
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Veo Animation Error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-purple-600 p-2 rounded-xl text-white">
              <FileVideo className="w-5 h-5" />
            </div>
            <h3 className="text-2xl font-black text-stone-900">Medical Animation</h3>
          </div>
          
          <div className="flex gap-4 mb-4">
            <div className="flex-1 bg-stone-50 border-2 border-dashed border-stone-200 rounded-2xl p-4 text-center relative group hover:border-purple-500 transition-colors">
              <input type="file" accept="image/*" onChange={handleAnimateImage} className="absolute inset-0 opacity-0 cursor-pointer" />
              <div className="flex items-center justify-center gap-3">
                <Upload className="w-5 h-5 text-stone-400 group-hover:text-purple-600" />
                <span className="text-xs font-black text-stone-600">Animate Photo (Veo)</span>
              </div>
            </div>
          </div>

          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            placeholder="Describe a medical animation (e.g., 'A microscopic view of white blood cells attacking a virus')..."
            className="w-full p-6 bg-stone-50 border border-stone-100 rounded-[2rem] font-bold focus:outline-none focus:ring-2 focus:ring-purple-500 h-32"
          />

          <button
            onClick={handleGenerateVideo}
            disabled={loading || !prompt.trim()}
            className="w-full bg-stone-900 text-white py-5 rounded-2xl font-black hover:bg-stone-800 transition-all shadow-xl flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Video className="w-5 h-5" />}
            Generate Medical Video
          </button>

          <div className="pt-6 border-t border-stone-100">
            <button
              onClick={() => onSwitchLab('telehealth')}
              className="w-full bg-blue-50 text-blue-600 py-4 rounded-2xl font-bold hover:bg-blue-100 transition-all flex items-center justify-center gap-3 border border-blue-100"
            >
              <Phone className="w-5 h-5" />
              Need a Video Consultation? Call a Doctor
            </button>
          </div>

          {videoUrl && (
            <div className="rounded-[2rem] overflow-hidden shadow-2xl border border-stone-100">
              <video src={videoUrl} controls className="w-full aspect-video bg-black" />
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-pink-600 p-2 rounded-xl text-white">
              <Search className="w-5 h-5" />
            </div>
            <h3 className="text-2xl font-black text-stone-900">Video Understanding</h3>
          </div>

          <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[2rem] p-8 text-center relative group hover:border-pink-500 transition-colors">
            <input type="file" accept="video/*" onChange={handleVideoAnalysis} className="absolute inset-0 opacity-0 cursor-pointer" />
            <div className="space-y-4">
              <div className="bg-white w-16 h-16 rounded-2xl shadow-lg flex items-center justify-center mx-auto text-stone-400 group-hover:text-pink-600 transition-colors">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <p className="font-black text-stone-900">Upload Medical Video</p>
                <p className="text-xs text-stone-500 mt-1">Surgical footage or educational videos for AI analysis</p>
              </div>
            </div>
          </div>

          {analysisResult && (
            <div className="bg-pink-50 p-8 rounded-[2rem] border border-pink-100 shadow-sm">
              <p className="text-xs font-black uppercase tracking-widest text-pink-400 mb-4">AI Video Insights</p>
              <p className="text-stone-700 font-medium leading-relaxed">{analysisResult}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Voice Lab Sub-component ---
function VoiceLab() {
  const [isLive, setIsLive] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [ttsText, setTtsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const startLiveSession = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const session = await ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-12-2025",
        config: {
          systemInstruction: "You are a helpful medical assistant. Speak clearly and professionally.",
          responseModalities: ["audio" as any],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } } }
        },
        callbacks: {
          onopen: () => setIsLive(true),
          onmessage: async (msg) => {
            const base64Audio = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              // Play audio logic here
            }
          },
          onclose: () => setIsLive(false),
          onerror: (err) => console.error("Live Error:", err)
        }
      });
      sessionRef.current = session;
    } catch (error) {
      console.error("Live Session Error:", error);
    }
  };

  const stopLiveSession = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
      setIsLive(false);
    }
  };

  const handleTTS = async () => {
    if (!ttsText.trim() || loading) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Say professionally: ${ttsText}` }] }],
        config: {
          responseModalities: ["audio" as any],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
        }
      });
      const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64) {
        const blob = await (await fetch(`data:audio/mpeg;base64,${base64}`)).blob();
        setAudioUrl(URL.createObjectURL(blob));
      }
    } catch (error) {
      console.error("TTS Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleTranscription = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: [
            { text: "Transcribe this medical audio recording accurately." },
            { inlineData: { data: base64, mimeType: file.type } }
          ]
        });
        setTranscription(response.text || "No transcription available.");
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Transcription Error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Live API Section */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-indigo-600 p-2 rounded-xl text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-2xl font-black text-stone-900">Conversational AI</h3>
          </div>
          
          <div className="bg-stone-900 rounded-[2.5rem] p-10 text-center space-y-8 relative overflow-hidden">
            <div className="relative z-10">
              <div className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center transition-all duration-500 ${isLive ? 'bg-indigo-500 shadow-[0_0_50px_rgba(99,102,241,0.5)] scale-110' : 'bg-stone-800'}`}>
                <Mic className={`w-10 h-10 ${isLive ? 'text-white animate-pulse' : 'text-stone-500'}`} />
              </div>
              <div className="mt-8">
                <h4 className="text-xl font-black text-white mb-2">{isLive ? 'Listening...' : 'Start Conversation'}</h4>
                <p className="text-stone-400 text-sm">Have a real-time voice conversation with our medical AI.</p>
              </div>
              <button
                onClick={isLive ? stopLiveSession : startLiveSession}
                className={`mt-8 px-10 py-4 rounded-2xl font-black transition-all ${isLive ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white text-stone-900 hover:bg-stone-100'}`}
              >
                {isLive ? 'End Session' : 'Connect Now'}
              </button>
            </div>
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 to-transparent opacity-50" />
          </div>
        </div>

        {/* TTS & Transcription */}
        <div className="space-y-10">
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-emerald-600 p-2 rounded-xl text-white">
                <Volume2 className="w-5 h-5" />
              </div>
              <h3 className="text-2xl font-black text-stone-900">Speech Generation</h3>
            </div>
            <div className="flex gap-4">
              <input
                type="text"
                value={ttsText}
                onChange={e => setTtsText(e.target.value)}
                placeholder="Type text to convert to speech..."
                className="flex-1 px-6 py-4 bg-stone-50 border border-stone-100 rounded-2xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                onClick={handleTTS}
                disabled={loading || !ttsText.trim()}
                className="bg-stone-900 text-white px-6 rounded-2xl font-black hover:bg-stone-800 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Speak'}
              </button>
            </div>
            {audioUrl && <audio src={audioUrl} controls className="w-full" />}
          </div>

          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-purple-600 p-2 rounded-xl text-white">
                <Languages className="w-5 h-5" />
              </div>
              <h3 className="text-2xl font-black text-stone-900">Audio Transcription</h3>
            </div>
            <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[2rem] p-8 text-center relative group hover:border-purple-500 transition-colors">
              <input type="file" accept="audio/*" onChange={handleTranscription} className="absolute inset-0 opacity-0 cursor-pointer" />
              <div className="space-y-4">
                <div className="bg-white w-16 h-16 rounded-2xl shadow-lg flex items-center justify-center mx-auto text-stone-400 group-hover:text-purple-600 transition-colors">
                  <Upload className="w-8 h-8" />
                </div>
                <p className="font-black text-stone-900">Upload Medical Recording</p>
              </div>
            </div>
            {transcription && (
              <div className="bg-purple-50 p-6 rounded-2xl border border-purple-100">
                <p className="text-xs font-black uppercase tracking-widest text-purple-400 mb-2">Transcription</p>
                <p className="text-stone-700 font-medium leading-relaxed">{transcription}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
