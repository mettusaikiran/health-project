import React, { useState, useEffect } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../firebase';
import { 
  collection, query, onSnapshot, where, orderBy, Timestamp 
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, Search, Filter, Calendar, 
  User, Stethoscope, FileText, ChevronRight,
  Clock, ArrowUpRight, CheckCircle2, Activity
} from 'lucide-react';
import { format } from 'date-fns';

interface Visit {
  id: string;
  type: 'appointment' | 'record';
  date: Date;
  patientName: string;
  providerName: string;
  details: string;
  status?: string;
}

export default function VisitHistory({ userRole }: { userRole: string }) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'appointment' | 'record'>('all');

  useEffect(() => {
    if (!auth.currentUser) return;

    // Fetch Appointments
    const apptQuery = userRole === 'patient' 
      ? query(collection(db, 'appointments'), where('patientId', '==', auth.currentUser.uid), where('status', '==', 'completed'))
      : query(collection(db, 'appointments'), where('status', '==', 'completed'));

    const unsubscribeAppts = onSnapshot(apptQuery, (snapshot) => {
      const apptVisits: Visit[] = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          type: 'appointment',
          date: data.startTime.toDate(),
          patientName: data.patientName,
          providerName: data.doctorName,
          details: data.notes || 'Routine checkup and consultation.',
          status: data.status
        };
      });
      updateVisits(apptVisits, 'appointment');
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'appointments'));

    // Fetch Health Records
    const recordQuery = userRole === 'patient'
      ? query(collection(db, 'health_records'), where('userId', '==', auth.currentUser.uid))
      : query(collection(db, 'health_records'), orderBy('timestamp', 'desc'));

    const unsubscribeRecords = onSnapshot(recordQuery, (snapshot) => {
      const recordVisits: Visit[] = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          type: 'record',
          date: data.timestamp?.toDate() || new Date(),
          patientName: data.patientName,
          providerName: 'Medical Staff',
          details: `${data.diagnosis}: ${data.notes}`,
          status: 'documented'
        };
      });
      updateVisits(recordVisits, 'record');
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'health_records'));

    return () => {
      unsubscribeAppts();
      unsubscribeRecords();
    };
  }, [userRole]);

  const updateVisits = (newVisits: Visit[], type: 'appointment' | 'record') => {
    setVisits(prev => {
      const filtered = prev.filter(v => v.type !== type);
      const combined = [...filtered, ...newVisits].sort((a, b) => b.date.getTime() - a.date.getTime());
      return combined;
    });
    setLoading(false);
  };

  const filteredVisits = visits.filter(visit => {
    const matchesSearch = 
      visit.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      visit.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      visit.providerName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = filterType === 'all' || visit.type === filterType;
    
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-10">
      {/* Editorial Header */}
      <div className="relative overflow-hidden bg-stone-900 rounded-[3rem] p-12 text-white shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row items-end justify-between gap-8">
          <div className="max-w-2xl">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 mb-6"
            >
              <div className="bg-indigo-500 p-2 rounded-lg">
                <History className="w-5 h-5" />
              </div>
              <span className="text-xs font-black uppercase tracking-[0.3em] text-indigo-400">Clinical Timeline</span>
            </motion.div>
            <h1 className="text-6xl font-black tracking-tight leading-none mb-6">
              Patient <span className="text-indigo-400 italic font-serif">Visit</span> History
            </h1>
            <p className="text-stone-400 text-lg font-medium max-w-lg">
              A comprehensive chronological record of all medical interactions, appointments, and documented health events.
            </p>
          </div>
          <div className="flex gap-4">
            <div className="bg-white/5 backdrop-blur-md border border-white/10 p-6 rounded-3xl text-center min-w-[140px]">
              <p className="text-3xl font-black mb-1">{visits.length}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-stone-500">Total Visits</p>
            </div>
            <div className="bg-indigo-500 p-6 rounded-3xl text-center min-w-[140px] shadow-xl shadow-indigo-500/20">
              <p className="text-3xl font-black mb-1">{visits.filter(v => v.type === 'appointment').length}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200">Consultations</p>
            </div>
          </div>
        </div>
        <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-indigo-500/10 to-transparent pointer-events-none" />
        <Activity className="absolute bottom-[-10%] right-[-5%] w-64 h-64 text-white/5" />
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-6">
        <div className="flex-1 relative group">
          <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-stone-400 w-6 h-6 group-focus-within:text-indigo-500 transition-colors" />
          <input 
            type="text"
            placeholder="Search by patient, provider, or clinical details..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-16 pr-8 py-6 bg-white border border-stone-100 rounded-[2rem] shadow-sm focus:ring-4 focus:ring-indigo-500/10 outline-none font-bold text-lg"
          />
        </div>
        <div className="flex gap-2 p-2 bg-white border border-stone-100 rounded-[2rem] shadow-sm">
          {(['all', 'appointment', 'record'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-6 py-3 rounded-2xl text-sm font-black uppercase tracking-widest transition-all ${
                filterType === type 
                  ? 'bg-stone-900 text-white shadow-lg' 
                  : 'text-stone-400 hover:text-stone-900 hover:bg-stone-50'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline List */}
      <div className="space-y-6 relative">
        <div className="absolute left-[2.75rem] top-0 bottom-0 w-0.5 bg-stone-200 hidden md:block" />
        
        <AnimatePresence mode="popLayout">
          {filteredVisits.length > 0 ? (
            filteredVisits.map((visit, index) => (
              <motion.div
                key={visit.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="relative flex flex-col md:flex-row gap-8 items-start group"
              >
                {/* Date Marker */}
                <div className="hidden md:flex flex-col items-center shrink-0 w-24 pt-4">
                  <div className="bg-white border-4 border-stone-50 w-12 h-12 rounded-full flex items-center justify-center shadow-lg z-10 group-hover:border-indigo-500 transition-colors">
                    {visit.type === 'appointment' ? (
                      <Stethoscope className="w-5 h-5 text-indigo-600" />
                    ) : (
                      <FileText className="w-5 h-5 text-emerald-600" />
                    )}
                  </div>
                  <div className="mt-4 text-center">
                    <p className="text-xs font-black text-stone-900 uppercase tracking-widest">{format(visit.date, 'MMM')}</p>
                    <p className="text-2xl font-black text-stone-900">{format(visit.date, 'dd')}</p>
                  </div>
                </div>

                {/* Card */}
                <div className="flex-1 bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all relative overflow-hidden">
                  <div className="flex flex-col md:flex-row justify-between gap-6 relative z-10">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                          visit.type === 'appointment' ? 'bg-indigo-100 text-indigo-600' : 'bg-emerald-100 text-emerald-600'
                        }`}>
                          {visit.type}
                        </span>
                        <span className="text-stone-400 text-xs font-bold flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          {format(visit.date, 'hh:mm a')}
                        </span>
                      </div>
                      
                      <div>
                        <h3 className="text-2xl font-black text-stone-900 mb-1">{visit.patientName}</h3>
                        <p className="text-stone-500 font-bold flex items-center gap-2">
                          {visit.type === 'appointment' ? <Stethoscope className="w-4 h-4 text-indigo-400" /> : <User className="w-4 h-4 text-emerald-400" />}
                          {visit.providerName}
                        </p>
                      </div>

                      <p className="text-stone-600 font-medium leading-relaxed bg-stone-50 p-6 rounded-2xl border border-stone-100">
                        {visit.details}
                      </p>
                    </div>

                    <div className="flex flex-col items-end justify-between shrink-0">
                      <div className="flex items-center gap-2 text-emerald-500 font-black text-xs uppercase tracking-widest">
                        <CheckCircle2 className="w-4 h-4" />
                        {visit.status}
                      </div>
                      <button className="flex items-center gap-2 text-stone-400 hover:text-stone-900 font-black text-sm transition-colors group/btn">
                        View Details
                        <ArrowUpRight className="w-4 h-4 group-hover/btn:translate-x-1 group-hover/btn:-translate-y-1 transition-transform" />
                      </button>
                    </div>
                  </div>
                  
                  <div className={`absolute top-0 right-0 w-32 h-32 rounded-full -mr-16 -mt-16 blur-3xl opacity-10 ${
                    visit.type === 'appointment' ? 'bg-indigo-500' : 'bg-emerald-500'
                  }`} />
                </div>
              </motion.div>
            ))
          ) : (
            <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[3rem] p-20 text-center">
              <History className="w-16 h-16 text-stone-300 mx-auto mb-6" />
              <h3 className="text-2xl font-black text-stone-900 mb-2">No History Found</h3>
              <p className="text-stone-500 font-medium">No medical visits or records match your current search criteria.</p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
