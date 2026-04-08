import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  UserPlus, Activity, Phone, Heart, AlertCircle, 
  Search, Loader2, User, Stethoscope, Clock, 
  ShieldAlert, CheckCircle2, Bot, Sparkles, Send,
  History, Pill
} from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, query, getDocs, addDoc, serverTimestamp, 
  where, onSnapshot, doc, getDoc 
} from 'firebase/firestore';
import { GoogleGenAI, Type } from "@google/genai";
import PatientRegistration from './PatientRegistration';
import MedicineTracker from './MedicineTracker';
import VisitHistory from './VisitHistory';
import EmergencyAlerts from './EmergencyAlerts';

interface Doctor {
  id: string;
  name: string;
  specialization: string;
  photoURL?: string;
}

export default function ASHAWorker() {
  const [activeTab, setActiveTab] = useState<'register' | 'symptoms' | 'call' | 'firstaid' | 'sos' | 'medicine' | 'records' | 'history'>('register');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [calling, setCalling] = useState<string | null>(null);

  const [sosMessage, setSosMessage] = useState('');

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const q = query(collection(db, 'doctors'));
        const snapshot = await getDocs(q);
        const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Doctor[];
        setDoctors(docs);
      } catch (error) {
        console.error('Error fetching doctors:', error);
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
        callerName: `ASHA: ${auth.currentUser.displayName || 'Worker'}`,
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

  const handleSOS = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      let location = undefined;
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject);
        });
        location = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude
        };
      } catch (e) {
        console.warn('Geolocation failed', e);
      }

      const alertRef = await addDoc(collection(db, 'alerts'), {
        patientId: auth.currentUser.uid,
        patientName: `ASHA: ${auth.currentUser.displayName || 'Worker'}`,
        status: 'pending',
        createdAt: serverTimestamp(),
        location,
        message: sosMessage || 'Emergency SOS triggered by ASHA Worker'
      });

      // Send SMS via backend
      try {
        await fetch('/api/send-sos-sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientName: `ASHA: ${auth.currentUser.displayName || 'Worker'}`,
            message: sosMessage || 'Emergency SOS triggered by ASHA Worker',
            alertId: alertRef.id
          })
        });
      } catch (smsErr) {
        console.error('Failed to send SMS notification', smsErr);
      }

      setSosMessage('');
      alert("Emergency SOS triggered successfully. All responders have been notified.");
      setActiveTab('register'); // Redirect to a safe tab after SOS
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'alerts');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-5xl font-black text-stone-900 tracking-tight">
            ASHA <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-600 to-orange-600">Worker Support</span>
          </h1>
          <p className="text-stone-500 font-medium mt-3 text-lg">Empowering community health workers to serve the underserved.</p>
        </div>
        <div className="bg-rose-50 px-6 py-3 rounded-2xl border border-rose-100 shadow-sm flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-rose-500 animate-pulse" />
          <span className="font-bold text-rose-600">Village Support Active</span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
        {[
          { id: 'register', label: 'Register', icon: UserPlus, color: 'rose' },
          { id: 'records', label: 'Patients', icon: User, color: 'indigo' },
          { id: 'history', label: 'Visit History', icon: History, color: 'blue' },
          { id: 'symptoms', label: 'Symptoms', icon: Activity, color: 'orange' },
          { id: 'call', label: 'Call Doctor', icon: Phone, color: 'blue' },
          { id: 'medicine', label: 'Medicines', icon: Pill, color: 'purple' },
          { id: 'firstaid', label: 'First Aid', icon: Heart, color: 'emerald' },
          { id: 'sos', label: 'SOS', icon: AlertCircle, color: 'red' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`
              flex flex-col items-center gap-3 p-4 rounded-[2rem] transition-all border-2
              ${activeTab === tab.id 
                ? `bg-white border-${tab.color}-500 shadow-xl shadow-${tab.color}-100 scale-105` 
                : tab.id === 'sos'
                  ? 'bg-red-50 border-red-100 hover:bg-red-100 hover:border-red-200 animate-pulse'
                  : 'bg-stone-50 border-transparent hover:bg-white hover:border-stone-200'}
            `}
          >
            <div className={`p-3 rounded-2xl ${
              activeTab === tab.id 
                ? `bg-${tab.color}-500 text-white` 
                : tab.id === 'sos'
                  ? 'bg-red-500 text-white'
                  : `bg-stone-200 text-stone-500`
            }`}>
              <tab.icon className="w-5 h-5" />
            </div>
            <span className={`text-[10px] font-black uppercase tracking-widest ${
              activeTab === tab.id 
                ? 'text-stone-900' 
                : tab.id === 'sos'
                  ? 'text-red-600'
                  : 'text-stone-400'
            }`}>
              {tab.label}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[3rem] shadow-2xl border border-stone-100 min-h-[500px] overflow-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'register' && (
            <motion.div key="register" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <div className="max-w-2xl mx-auto">
                <div className="text-center mb-10">
                  <h2 className="text-3xl font-black text-stone-900 mb-2">Patient Registration</h2>
                  <p className="text-stone-500">Register villagers who don't have access to smartphones.</p>
                </div>
                <PatientRegistration />
              </div>
            </motion.div>
          )}

          {activeTab === 'records' && (
            <motion.div key="records" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <PatientRecords />
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div key="history" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <VisitHistory userRole="asha" />
            </motion.div>
          )}

          {activeTab === 'symptoms' && (
            <motion.div key="symptoms" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <SymptomEntry />
            </motion.div>
          )}

          {activeTab === 'call' && (
            <motion.div key="call" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {doctors.map((doctor) => (
                  <div key={doctor.id} className="bg-stone-50 border border-stone-200 rounded-3xl p-6 hover:shadow-lg transition-all group">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center overflow-hidden border border-stone-100">
                        {doctor.photoURL ? (
                          <img src={doctor.photoURL} alt={doctor.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <Stethoscope className="w-8 h-8 text-stone-300" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-stone-900">{doctor.name}</h3>
                        <p className="text-xs text-blue-600 font-black uppercase tracking-widest">{doctor.specialization}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleStartCall(doctor.id)}
                      disabled={calling !== null}
                      className="w-full bg-stone-900 text-white py-4 rounded-2xl font-bold hover:bg-blue-600 transition-all flex items-center justify-center gap-2"
                    >
                      {calling === doctor.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
                      {calling === doctor.id ? 'Connecting...' : 'Call Doctor'}
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'medicine' && (
            <motion.div key="medicine" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <MedicineTracker userRole="asha" />
            </motion.div>
          )}

          {activeTab === 'firstaid' && (
            <motion.div key="firstaid" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10">
              <FirstAidGuide />
            </motion.div>
          )}

          {activeTab === 'sos' && (
            <motion.div key="sos" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-10 flex flex-col items-center justify-center text-center">
              <div className="w-32 h-32 bg-red-100 rounded-full flex items-center justify-center mb-8 animate-pulse">
                <ShieldAlert className="w-16 h-16 text-red-600" />
              </div>
              <h2 className="text-4xl font-black text-stone-900 mb-4">Emergency SOS Trigger</h2>
              <p className="text-stone-500 max-w-md mb-10">This will immediately notify all nearby medical responders and emergency services with your current location.</p>
              
              <div className="w-full max-w-md space-y-6">
                <textarea
                  value={sosMessage}
                  onChange={(e) => setSosMessage(e.target.value)}
                  placeholder="Optional: Briefly describe the emergency..."
                  className="w-full p-6 bg-stone-50 border border-stone-100 rounded-2xl font-bold focus:outline-none focus:ring-2 focus:ring-red-500 h-24"
                />
                <button
                  onClick={handleSOS}
                  disabled={loading}
                  className="w-full bg-red-600 text-white py-8 rounded-[2rem] text-3xl font-black hover:bg-red-700 hover:scale-105 transition-all shadow-2xl shadow-red-200 active:scale-95 flex items-center justify-center gap-4"
                >
                  {loading ? <Loader2 className="animate-spin w-8 h-8" /> : <ShieldAlert className="w-8 h-8" />}
                  TRIGGER SOS NOW
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PatientRecords() {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, 'patients'),
      where('registeredBy', '==', auth.currentUser.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'patients'));
    return () => unsubscribe();
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-12 h-12 animate-spin text-indigo-500" /></div>;

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-black text-stone-900 mb-2">Registered Patients</h2>
        <p className="text-stone-500">List of villagers you have registered in the system.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {patients.length > 0 ? (
          patients.map((patient) => (
            <div key={patient.id} className="bg-stone-50 p-6 rounded-3xl border border-stone-200 flex items-center gap-6">
              <div className="bg-white p-4 rounded-2xl text-indigo-600 shadow-sm">
                <User className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-black text-stone-900">{patient.name}</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-500 font-bold mt-1">
                  <span>Age: {patient.age}</span>
                  <span>Village: {patient.village}</span>
                  <span>Phone: {patient.phoneNumber}</span>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-20 text-center bg-stone-50 rounded-[2rem] border-2 border-dashed border-stone-200">
            <User className="w-12 h-12 text-stone-300 mx-auto mb-4" />
            <p className="text-stone-500 font-bold">No patients registered yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}


function SymptomEntry() {
  const [symptoms, setSymptoms] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async () => {
    if (!symptoms.trim() || loading) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `As a medical assistant for an ASHA worker, analyze these symptoms: "${symptoms}". Provide a brief summary, potential concerns, and immediate next steps. Keep it simple and actionable.`,
      });
      setAnalysis(response.text || "Analysis failed.");
    } catch (error) {
      console.error("Analysis Error:", error);
      setAnalysis("Error: Could not analyze symptoms.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-black text-stone-900 mb-2">Symptom Analysis</h2>
        <p className="text-stone-500">Enter symptoms reported by the villager for AI-powered initial assessment.</p>
      </div>
      
      <div className="space-y-4">
        <textarea
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          placeholder="Describe symptoms here... (e.g., 'High fever for 2 days, persistent cough, fatigue')"
          className="w-full p-6 bg-stone-50 border border-stone-100 rounded-[2rem] font-bold focus:outline-none focus:ring-2 focus:ring-orange-500 h-40"
        />
        <button
          onClick={handleAnalyze}
          disabled={loading || !symptoms.trim()}
          className="w-full bg-stone-900 text-white py-5 rounded-2xl font-black hover:bg-orange-600 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
          Analyze Symptoms
        </button>
      </div>

      {analysis && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-orange-50 p-8 rounded-[2.5rem] border border-orange-100">
          <div className="flex items-center gap-3 mb-4">
            <Bot className="w-6 h-6 text-orange-600" />
            <span className="font-black text-orange-900 uppercase tracking-widest text-xs">AI Assessment</span>
          </div>
          <div className="prose prose-stone max-w-none">
            <p className="text-stone-700 font-medium leading-relaxed whitespace-pre-wrap">{analysis}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function FirstAidGuide() {
  const [query, setQuery] = useState('');
  const [guide, setGuide] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (searchQuery?: string) => {
    const finalQuery = searchQuery || query;
    if (!finalQuery.trim() || loading) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Provide step-by-step first aid instructions for: "${finalQuery}". Use simple language suitable for a community health worker. Include what NOT to do.`,
      });
      setGuide(response.text || "No instructions found.");
    } catch (error) {
      console.error("First Aid Error:", error);
      setGuide("Error: Could not fetch first aid guide.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-black text-stone-900 mb-2">First Aid Guide</h2>
        <p className="text-stone-500">Get immediate, step-by-step instructions for medical emergencies.</p>
      </div>

      <div className="relative flex items-center">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
          placeholder="Search for first aid (e.g., 'Snake bite', 'Burn', 'Choking')..."
          className="w-full pl-6 pr-16 py-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
        />
        <button
          onClick={() => handleSearch()}
          className="absolute right-3 p-3 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 transition-all"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
        </button>
      </div>

      {guide && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-emerald-50 p-8 rounded-[2.5rem] border border-emerald-100">
          <div className="flex items-center gap-3 mb-4">
            <Heart className="w-6 h-6 text-emerald-600" />
            <span className="font-black text-emerald-900 uppercase tracking-widest text-xs">First Aid Instructions</span>
          </div>
          <div className="prose prose-stone max-w-none">
            <p className="text-stone-700 font-medium leading-relaxed whitespace-pre-wrap">{guide}</p>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {['Snake Bite', 'Heat Stroke', 'Deep Cut', 'Fracture', 'Fainting', 'Burn'].map((item) => (
          <button
            key={item}
            onClick={() => { setQuery(item); handleSearch(item); }}
            className="p-4 bg-white border border-stone-100 rounded-2xl text-stone-600 font-bold hover:border-emerald-500 hover:text-emerald-600 transition-all text-sm"
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}
