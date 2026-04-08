import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, query, onSnapshot, addDoc, 
  serverTimestamp, where, orderBy 
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, Plus, Search, Loader2, 
  Calendar, User, Clipboard, CheckCircle2,
  Clock, Filter, Download, CloudOff, Cloud
} from 'lucide-react';

interface HealthRecord {
  id: string;
  patientName: string;
  diagnosis: string;
  notes: string;
  userId: string;
  timestamp: any;
  syncedAt: any;
}

export default function HealthRecords({ userRole }: { userRole: string }) {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [newRecord, setNewRecord] = useState({
    patientName: '',
    diagnosis: '',
    notes: ''
  });

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const q = query(
      collection(db, 'health_records'),
      where('userId', '==', auth.currentUser?.uid),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as HealthRecord)));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'health_records'));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
    };
  }, []);

  const handleAddRecord = async () => {
    if (!newRecord.patientName || !newRecord.diagnosis) return;

    try {
      await addDoc(collection(db, 'health_records'), {
        ...newRecord,
        userId: auth.currentUser?.uid,
        timestamp: serverTimestamp(),
        syncedAt: serverTimestamp()
      });
      setShowAddModal(false);
      setNewRecord({ patientName: '', diagnosis: '', notes: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'health_records');
    }
  };

  const filteredRecords = records.filter(record => 
    record.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.diagnosis.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-5xl font-black text-stone-900 tracking-tight">Health <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">Records</span></h2>
          <p className="text-stone-500 font-medium mt-2">Securely store and sync patient health data, even in low connectivity areas.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest ${isOffline ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
            {isOffline ? <CloudOff className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
            {isOffline ? 'Offline Mode' : 'Cloud Synced'}
          </div>
          <button 
            onClick={() => setShowAddModal(true)}
            className="bg-stone-900 text-white px-8 py-4 rounded-2xl font-black hover:bg-stone-800 transition-all shadow-xl flex items-center gap-3"
          >
            <Plus className="w-5 h-5" />
            New Record
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-stone-400 w-6 h-6" />
        <input 
          type="text"
          placeholder="Search records by patient or diagnosis..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-16 pr-8 py-6 bg-white border border-stone-100 rounded-[2rem] shadow-sm focus:ring-4 focus:ring-indigo-500/10 outline-none font-bold text-lg"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-12 h-12 animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredRecords.length > 0 ? (
            filteredRecords.map((record) => (
              <motion.div 
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                key={record.id}
                className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all group flex flex-col md:flex-row gap-8 items-start md:items-center"
              >
                <div className="bg-indigo-50 p-6 rounded-[2rem] text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors shrink-0">
                  <FileText className="w-10 h-10" />
                </div>
                
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-black text-stone-900">{record.patientName}</h3>
                    <span className="px-3 py-1 bg-stone-100 text-stone-500 rounded-full text-[10px] font-black uppercase tracking-widest">
                      {record.timestamp?.toDate().toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-indigo-600 font-black text-lg">{record.diagnosis}</p>
                  <p className="text-stone-500 font-medium line-clamp-2">{record.notes}</p>
                </div>

                <div className="flex flex-col items-end gap-3 shrink-0">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-stone-300">
                    <Clock className="w-3 h-3" />
                    Synced: {record.syncedAt?.toDate().toLocaleTimeString()}
                  </div>
                  <button className="text-indigo-600 font-black text-sm hover:underline flex items-center gap-2">
                    <Download className="w-4 h-4" />
                    Export PDF
                  </button>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[3rem] p-20 text-center">
              <Clipboard className="w-16 h-16 text-stone-300 mx-auto mb-6" />
              <h3 className="text-2xl font-black text-stone-900 mb-2">No Records Found</h3>
              <p className="text-stone-500 font-medium">Start by adding a new health record for your patients.</p>
            </div>
          )}
        </div>
      )}

      {/* Add Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-stone-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden"
            >
              <div className="p-10">
                <div className="flex items-center gap-4 mb-8">
                  <div className="bg-indigo-100 p-4 rounded-2xl text-indigo-600">
                    <Plus className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-3xl font-black text-stone-900">New Health Record</h3>
                    <p className="text-stone-500 font-medium">Document patient diagnosis and notes.</p>
                  </div>
                </div>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Patient Name</label>
                    <input 
                      type="text"
                      value={newRecord.patientName}
                      onChange={(e) => setNewRecord({...newRecord, patientName: e.target.value})}
                      placeholder="Enter patient full name"
                      className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Diagnosis</label>
                    <input 
                      type="text"
                      value={newRecord.diagnosis}
                      onChange={(e) => setNewRecord({...newRecord, diagnosis: e.target.value})}
                      placeholder="e.g. Type 2 Diabetes, Hypertension"
                      className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Notes & Observations</label>
                    <textarea 
                      rows={4}
                      value={newRecord.notes}
                      onChange={(e) => setNewRecord({...newRecord, notes: e.target.value})}
                      placeholder="Detailed notes about the patient's condition..."
                      className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>

                  <div className="flex gap-4 pt-6">
                    <button 
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 px-8 py-5 rounded-2xl font-black text-stone-500 hover:bg-stone-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={handleAddRecord}
                      disabled={!newRecord.patientName || !newRecord.diagnosis}
                      className="flex-1 bg-stone-900 text-white px-8 py-5 rounded-2xl font-black hover:bg-stone-800 transition-all shadow-xl disabled:opacity-50"
                    >
                      Save Record
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
