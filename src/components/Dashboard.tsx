import React, { useState, useEffect } from 'react';
import { auth, signOut } from '../firebase';
import PatientRegistration from './PatientRegistration';
import PatientList from './PatientList';
import DoctorRegistration from './DoctorRegistration';
import AIHub from './AIHub';
import EmergencyAlerts from './EmergencyAlerts';
import Appointments from './Appointments';
import VideoCall from './VideoCall';
import ASHAWorker from './ASHAWorker';
import MedicineTracker from './MedicineTracker';
import HealthRecords from './HealthRecords';
import VisitHistory from './VisitHistory';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { Phone } from 'lucide-react';
import { LogOut, User, LayoutDashboard, UserPlus, Stethoscope, Menu, X, CheckCircle2, LogIn, Sparkles, ShieldAlert, Users, Calendar as CalendarIcon, Pill, FileText, History, Languages } from 'lucide-react';

interface Props {
  userRole: string;
}

export default function Dashboard({ userRole }: Props) {
  const [activeTab, setActiveTab] = useState('overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<any>(null);
  const [selectedLanguage, setSelectedLanguage] = useState('english');

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'calls'),
      where('receiverId', '==', auth.currentUser.uid),
      where('status', '==', 'ringing')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setIncomingCall({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
      } else {
        setIncomingCall(null);
      }
    });

    // Also listen for calls we initiated
    const qCaller = query(
      collection(db, 'calls'),
      where('callerId', '==', auth.currentUser.uid),
      where('status', 'in', ['ringing', 'active'])
    );

    const unsubscribeCaller = onSnapshot(qCaller, (snapshot) => {
      if (!snapshot.empty) {
        setActiveCallId(snapshot.docs[0].id);
      } else {
        setActiveCallId(null);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeCaller();
    };
  }, []);

  const handleLogout = () => signOut(auth);

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['patient', 'doctor', 'asha', 'admin'] },
    { id: 'emergency', label: 'Emergency', icon: ShieldAlert, roles: ['patient', 'doctor', 'asha', 'admin'] },
    { id: 'appointments', label: 'Appointments', icon: CalendarIcon, roles: ['patient', 'doctor', 'asha', 'admin'] },
    { id: 'ai-hub', label: 'AI Hub', icon: Sparkles, roles: ['patient', 'doctor', 'asha', 'admin'] },
    { id: 'visit-history', label: 'Visit History', icon: History, roles: ['patient', 'doctor', 'asha', 'admin'] },
    { id: 'medicine', label: 'Medicines', icon: Pill, roles: ['patient', 'asha', 'admin'] },
    { id: 'health-records', label: 'Health Records', icon: FileText, roles: ['patient', 'doctor', 'asha', 'admin'] },
    { id: 'asha', label: 'ASHA Worker', icon: Users, roles: ['asha', 'admin'] },
    { id: 'patients', label: 'Patients', icon: UserPlus, roles: ['doctor', 'asha', 'admin'] },
    { id: 'doctors', label: 'Doctors', icon: Stethoscope, roles: ['admin'] },
  ];

  const filteredMenuItems = menuItems.filter(item => item.roles.includes(userRole));

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col md:flex-row">
      {/* Incoming Call Modal */}
      <AnimatePresence>
        {incomingCall && !activeCallId && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[110] bg-stone-900 text-white p-8 rounded-[2.5rem] shadow-2xl border border-white/10 flex flex-col items-center gap-6 min-w-[320px]"
          >
            <div className="w-20 h-20 bg-indigo-500 rounded-full flex items-center justify-center animate-bounce">
              <Phone className="w-10 h-10" />
            </div>
            <div className="text-center">
              <p className="text-xs font-black uppercase tracking-widest text-indigo-400 mb-1">Incoming Video Call</p>
              <h3 className="text-2xl font-black">{incomingCall.callerName}</h3>
            </div>
            <div className="flex gap-4 w-full">
              <button 
                onClick={() => setActiveCallId(incomingCall.id)}
                className="flex-1 bg-emerald-500 py-4 rounded-2xl font-black hover:bg-emerald-600 transition-all"
              >
                Accept
              </button>
              <button 
                onClick={() => setIncomingCall(null)}
                className="flex-1 bg-red-500 py-4 rounded-2xl font-black hover:bg-red-600 transition-all"
              >
                Decline
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Video Call */}
      {activeCallId && (
        <VideoCall callId={activeCallId} onEnd={() => setActiveCallId(null)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-stone-900 text-white transform transition-transform duration-300 ease-in-out
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-8 flex flex-col h-full">
          <div className="flex items-center gap-4 mb-12">
            <div className="bg-gradient-to-tr from-indigo-500 to-purple-500 p-2.5 rounded-2xl shadow-lg shadow-indigo-500/20">
              <Stethoscope className="w-7 h-7 text-white" />
            </div>
            <span className="text-2xl font-black tracking-tight">HealthPortal</span>
          </div>

          <nav className="flex-1 space-y-3 overflow-y-auto pr-2 custom-scrollbar">
            {filteredMenuItems.map((item, index) => (
              <motion.button
                key={item.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ x: 5 }}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`
                  w-full flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all group
                  ${activeTab === item.id 
                    ? 'bg-white text-stone-900 shadow-xl shadow-black/20 scale-[1.02]' 
                    : 'text-stone-400 hover:bg-white/5 hover:text-white'}
                `}
              >
                <item.icon className={`w-5 h-5 ${activeTab === item.id ? 'text-indigo-600' : 'text-stone-500 group-hover:text-stone-300'}`} />
                {item.label}
              </motion.button>
            ))}
          </nav>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mt-auto pt-8 border-t border-white/10"
          >
            <div className="flex items-center gap-4 mb-8 px-2">
              <div className="bg-gradient-to-br from-stone-700 to-stone-800 p-3 rounded-2xl border border-white/5">
                <User className="w-6 h-6 text-stone-300" />
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-black truncate">{auth.currentUser?.displayName}</p>
                <p className="text-[10px] text-indigo-400 uppercase tracking-widest font-black">{userRole}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-4 px-5 py-4 text-red-400 font-bold hover:bg-red-500/10 rounded-2xl transition-all"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </motion.div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-72 min-h-screen">
        {/* Header */}
        <header className="bg-white border-b border-stone-200 p-5 flex items-center justify-between md:hidden">
          <div className="flex items-center gap-3">
            <div className="bg-stone-900 text-white p-2 rounded-xl">
              <Stethoscope className="w-5 h-5" />
            </div>
            <span className="font-black text-lg">HealthPortal</span>
          </div>
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-stone-600 bg-stone-100 rounded-xl"
          >
            {isMobileMenuOpen ? <X /> : <Menu />}
          </button>
        </header>

        <div className="p-6 md:p-12 max-w-7xl mx-auto">
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-10"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                  <div>
                    <h1 className="text-5xl font-black text-stone-900 tracking-tight">
                      Hello, <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">{auth.currentUser?.displayName || 'User'}</span>
                    </h1>
                    <p className="text-stone-500 font-medium mt-3 text-lg">Welcome back to your healthcare control center.</p>
                  </div>
                  <div className="flex flex-col md:flex-row md:items-center gap-4">
                    <div className="bg-white px-4 py-2 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-2">
                      <Languages className="w-4 h-4 text-stone-400" />
                      <select 
                        value={selectedLanguage}
                        onChange={(e) => setSelectedLanguage(e.target.value)}
                        className="bg-transparent border-none focus:ring-0 text-sm font-bold text-stone-600 cursor-pointer outline-none"
                      >
                        <option value="english">English</option>
                        <option value="telugu">Telugu</option>
                        <option value="hindi">Hindi</option>
                        <option value="punjabi">Punjabi</option>
                      </select>
                    </div>
                    <div className="bg-white px-6 py-3 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="font-bold text-stone-600">System Live</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 p-8 rounded-[2.5rem] text-white shadow-2xl shadow-indigo-200 relative overflow-hidden group">
                    <div className="relative z-10">
                      <p className="text-indigo-200 text-xs font-black uppercase tracking-[0.2em] mb-4">Current Role</p>
                      <p className="text-3xl font-black capitalize">{userRole}</p>
                    </div>
                    <User className="absolute bottom-[-20%] right-[-10%] w-40 h-40 text-white/10 group-hover:scale-110 transition-transform duration-500" />
                  </div>

                  <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 p-8 rounded-[2.5rem] text-white shadow-2xl shadow-emerald-200 relative overflow-hidden group">
                    <div className="relative z-10">
                      <p className="text-emerald-100 text-xs font-black uppercase tracking-[0.2em] mb-4">Account Status</p>
                      <p className="text-3xl font-black">Verified</p>
                    </div>
                    <CheckCircle2 className="absolute bottom-[-20%] right-[-10%] w-40 h-40 text-white/10 group-hover:scale-110 transition-transform duration-500" />
                  </div>

                  <div className="bg-gradient-to-br from-purple-600 to-purple-700 p-8 rounded-[2.5rem] text-white shadow-2xl shadow-purple-200 relative overflow-hidden group">
                    <div className="relative z-10">
                      <p className="text-purple-100 text-xs font-black uppercase tracking-[0.2em] mb-4">Security</p>
                      <p className="text-3xl font-black">Encrypted</p>
                    </div>
                    <LogIn className="absolute bottom-[-20%] right-[-10%] w-40 h-40 text-white/10 group-hover:scale-110 transition-transform duration-500" />
                  </div>
                </div>

                <div className="bg-white p-10 rounded-[3rem] shadow-xl border border-stone-100 relative overflow-hidden">
                  <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="max-w-md">
                      <h2 className="text-3xl font-black text-stone-900 mb-4">Ready to manage?</h2>
                      <p className="text-stone-500 font-medium">Quickly access patient registration or add new medical professionals to the portal.</p>
                    </div>
                    <div className="flex flex-wrap gap-4 w-full md:w-auto">
                      {(userRole === 'patient' || userRole === 'asha') && (
                        <button 
                          onClick={() => setActiveTab('emergency')}
                          className="flex-1 md:flex-none bg-red-600 text-white px-8 py-5 rounded-2xl font-black hover:bg-red-700 transition-all shadow-lg shadow-red-200 active:scale-95 flex items-center justify-center gap-2"
                        >
                          <ShieldAlert className="w-5 h-5" />
                          Trigger SOS
                        </button>
                      )}
                      
                      {userRole !== 'patient' && (
                        <button 
                          onClick={() => setActiveTab('patients')}
                          className="flex-1 md:flex-none bg-emerald-500 text-white px-8 py-5 rounded-2xl font-black hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-200 active:scale-95"
                        >
                          Add Patient
                        </button>
                      )}

                      {userRole === 'admin' && (
                        <button 
                          onClick={() => setActiveTab('doctors')}
                          className="flex-1 md:flex-none bg-indigo-600 text-white px-8 py-5 rounded-2xl font-black hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-95"
                        >
                          Add Doctor
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50 rounded-full -mr-48 -mt-48 blur-3xl opacity-50" />
                </div>
              </motion.div>
            )}

            {activeTab === 'emergency' && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between mb-10">
                  <div>
                    <h2 className="text-5xl font-black text-stone-900 tracking-tight">Emergency Alerts</h2>
                    <p className="text-stone-500 font-medium italic font-serif mt-2">Real-time SOS monitoring and response</p>
                  </div>
                </div>
                <EmergencyAlerts userRole={userRole} />
              </motion.div>
            )}

            {activeTab === 'ai-hub' && (
              <motion.div
                key="ai-hub"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <div className="mb-10">
                  <h1 className="text-5xl font-black text-stone-900 tracking-tight">AI Medical <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">Intelligence Hub</span></h1>
                  <p className="text-stone-500 font-medium mt-3 text-lg">Advanced diagnostic tools, visualization, and conversational AI at your fingertips.</p>
                </div>
                <AIHub userRole={userRole} />
              </motion.div>
            )}

            {activeTab === 'medicine' && (
              <motion.div
                key="medicine"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <MedicineTracker userRole={userRole} />
              </motion.div>
            )}

            {activeTab === 'visit-history' && (
              <motion.div
                key="visit-history"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <VisitHistory userRole={userRole} />
              </motion.div>
            )}

            {activeTab === 'health-records' && (
              <motion.div
                key="health-records"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <HealthRecords userRole={userRole} />
              </motion.div>
            )}

            {activeTab === 'patients' && (
              <motion.div
                key="patients"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                  <div>
                    <h1 className="text-5xl font-black text-stone-900 tracking-tight">Patient <span className="text-emerald-600">Management</span></h1>
                    <p className="text-stone-500 font-medium mt-3 text-lg italic font-serif">Register new patients and manage existing health records.</p>
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="flex gap-4 p-2 bg-stone-100 rounded-3xl w-fit">
                    <button 
                      onClick={() => setActiveTab('patients')} // This is a bit redundant but keeps the UI consistent
                      className={`px-8 py-4 rounded-2xl font-black transition-all ${activeTab === 'patients' ? 'bg-white text-stone-900 shadow-xl' : 'text-stone-500 hover:text-stone-900'}`}
                    >
                      All Patients
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-12">
                    <div className="xl:col-span-1">
                      <PatientRegistration />
                    </div>
                    <div className="xl:col-span-2">
                      <PatientList />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'doctors' && (
              <motion.div
                key="doctors"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <DoctorRegistration />
              </motion.div>
            )}

            {activeTab === 'appointments' && (
              <motion.div
                key="appointments"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <div className="mb-10">
                  <h1 className="text-5xl font-black text-stone-900 tracking-tight">Appointment <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">Scheduler</span></h1>
                  <p className="text-stone-500 font-medium mt-3 text-lg">Book and manage your medical consultations in real-time.</p>
                </div>
                <Appointments userRole={userRole} />
              </motion.div>
            )}

            {activeTab === 'asha' && (
              <motion.div
                key="asha"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <ASHAWorker />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
