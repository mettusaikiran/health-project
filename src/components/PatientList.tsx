import React, { useState, useEffect } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../firebase';
import { collection, onSnapshot, query, orderBy, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Search, User, MapPin, Phone, Calendar, Filter, ArrowUpDown, Loader2, X, Video } from 'lucide-react';

interface Patient {
  id: string;
  name: string;
  age: number;
  village: string;
  phoneNumber: string;
  contactNumber?: string;
  createdAt: any;
}

export default function PatientList() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterVillage, setFilterVillage] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'age' | 'createdAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  const [calling, setCalling] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'patients'), orderBy(sortBy, sortOrder));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const patientData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Patient[];
      setPatients(patientData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'patients');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [sortBy, sortOrder]);

  const filteredPatients = patients.filter(patient => {
    const matchesSearch = patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         patient.phoneNumber.includes(searchTerm);
    const matchesVillage = filterVillage === '' || patient.village.toLowerCase() === filterVillage.toLowerCase();
    return matchesSearch && matchesVillage;
  });

  const handleStartCall = async (patient: Patient) => {
    if (!auth.currentUser) return;
    setCalling(true);
    try {
      // Find user with this phone number
      const userQuery = query(collection(db, 'users'), where('phoneNumber', '==', patient.phoneNumber));
      const userSnap = await getDocs(userQuery);
      
      if (userSnap.empty) {
        alert('This patient has not registered an account yet and cannot be called.');
        setCalling(false);
        return;
      }

      const patientUser = userSnap.docs[0].data();
      
      await addDoc(collection(db, 'calls'), {
        callerId: auth.currentUser.uid,
        callerName: auth.currentUser.displayName || 'Doctor',
        receiverId: patientUser.uid,
        peerId: 'waiting',
        status: 'ringing',
        createdAt: serverTimestamp()
      });
      setSelectedPatient(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'calls');
    } finally {
      setCalling(false);
    }
  };

  const villages = Array.from(new Set(patients.map(p => p.village)));

  const toggleSort = (field: 'name' | 'age' | 'createdAt') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  return (
    <div className="space-y-8">
      {/* Controls */}
      <div className="bg-white p-6 rounded-[2rem] shadow-xl border border-stone-100 flex flex-col md:flex-row gap-6 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by name or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-6 py-4 bg-stone-50 border border-stone-100 rounded-2xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
          />
        </div>

        <div className="flex gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-48">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4" />
            <select
              value={filterVillage}
              onChange={(e) => setFilterVillage(e.target.value)}
              className="w-full pl-10 pr-4 py-4 bg-stone-50 border border-stone-100 rounded-2xl font-bold appearance-none focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-sm"
            >
              <option value="">All Villages</option>
              {villages.map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => toggleSort('name')}
            className={`px-4 py-4 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all ${sortBy === 'name' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'}`}
          >
            <ArrowUpDown className="w-4 h-4" /> Name
          </button>

          <button
            onClick={() => toggleSort('age')}
            className={`px-4 py-4 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all ${sortBy === 'age' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'}`}
          >
            <ArrowUpDown className="w-4 h-4" /> Age
          </button>

          <button
            onClick={() => toggleSort('createdAt')}
            className={`px-4 py-4 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all ${sortBy === 'createdAt' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'}`}
          >
            <Calendar className="w-4 h-4" /> Date
          </button>
        </div>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {loading ? (
            <div className="col-span-full flex flex-col items-center justify-center py-20 text-stone-400">
              <Loader2 className="w-10 h-10 animate-spin mb-4" />
              <p className="font-bold italic">Loading patient records...</p>
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="col-span-full bg-white p-20 rounded-[3rem] border border-stone-100 text-center">
              <div className="bg-stone-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                <User className="w-10 h-10 text-stone-300" />
              </div>
              <h3 className="text-2xl font-black text-stone-900 mb-2">No Patients Found</h3>
              <p className="text-stone-500 font-medium">Try adjusting your search or filters.</p>
            </div>
          ) : (
            filteredPatients.map((patient) => (
              <motion.div
                key={patient.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={() => setSelectedPatient(patient)}
                className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-stone-100 hover:border-emerald-500 transition-all group relative overflow-hidden cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full -mr-16 -mt-16 group-hover:bg-emerald-100 transition-colors" />
                
                <div className="relative z-10">
                  <div className="flex items-start justify-between mb-6">
                    <div className="bg-emerald-100 p-4 rounded-2xl text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                      <User className="w-6 h-6" />
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Age</p>
                      <p className="text-xl font-black text-stone-900">{patient.age} Yrs</p>
                    </div>
                  </div>

                  <h4 className="text-2xl font-black text-stone-900 mb-6 truncate">{patient.name}</h4>

                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-stone-500 font-bold">
                      <MapPin className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm">{patient.village}</span>
                    </div>
                    <div className="flex items-center gap-3 text-stone-500 font-bold">
                      <Phone className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm">{patient.phoneNumber}</span>
                    </div>
                    {patient.contactNumber && (
                      <div className="flex items-center gap-3 text-stone-500 font-bold">
                        <Phone className="w-4 h-4 text-indigo-500" />
                        <span className="text-sm">{patient.contactNumber}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-3 text-stone-500 font-bold">
                      <Calendar className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm">Registered: {patient.createdAt?.toDate().toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Patient Detail Modal */}
      <AnimatePresence>
        {selectedPatient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[3rem] shadow-2xl overflow-hidden relative"
            >
              <button 
                onClick={() => setSelectedPatient(null)}
                className="absolute top-6 right-6 p-2 bg-stone-100 hover:bg-stone-200 rounded-full transition-colors z-20"
              >
                <X className="w-6 h-6 text-stone-500" />
              </button>

              <div className="h-32 bg-emerald-600 relative">
                <div className="absolute -bottom-12 left-8 bg-white p-4 rounded-3xl shadow-xl border-4 border-white">
                  <User className="w-12 h-12 text-emerald-600" />
                </div>
              </div>

              <div className="pt-16 p-8 space-y-8">
                <div>
                  <h3 className="text-3xl font-black text-stone-900">{selectedPatient.name}</h3>
                  <p className="text-stone-500 font-bold">Patient ID: {selectedPatient.id.slice(0, 8).toUpperCase()}</p>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Age</p>
                    <p className="text-xl font-black text-stone-900">{selectedPatient.age} Years</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Village</p>
                    <p className="text-xl font-black text-stone-900">{selectedPatient.village}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100 flex items-center gap-4">
                    <div className="bg-emerald-100 p-3 rounded-xl text-emerald-600">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Primary Phone</p>
                      <p className="font-bold text-stone-900">{selectedPatient.phoneNumber}</p>
                    </div>
                  </div>

                  {selectedPatient.contactNumber && (
                    <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100 flex items-center gap-4">
                      <div className="bg-indigo-100 p-3 rounded-xl text-indigo-600">
                        <Phone className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Secondary Contact</p>
                        <p className="font-bold text-stone-900">{selectedPatient.contactNumber}</p>
                      </div>
                    </div>
                  )}

                  <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100 flex items-center gap-4">
                    <div className="bg-amber-100 p-3 rounded-xl text-amber-600">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Registration Date</p>
                      <p className="font-bold text-stone-900">{selectedPatient.createdAt?.toDate().toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <button
                    onClick={() => handleStartCall(selectedPatient)}
                    disabled={calling}
                    className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-100 disabled:opacity-50"
                  >
                    {calling ? <Loader2 className="w-5 h-5 animate-spin" /> : <Video className="w-5 h-5" />}
                    Start Video Call
                  </button>
                  
                  <button
                    onClick={() => setSelectedPatient(null)}
                    className="w-full py-4 bg-stone-100 text-stone-600 rounded-2xl font-black hover:bg-stone-200 transition-all"
                  >
                    Close Details
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
