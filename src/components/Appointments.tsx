import React, { useState, useEffect } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../firebase';
import { collection, onSnapshot, query, where, addDoc, updateDoc, doc, deleteDoc, serverTimestamp, orderBy, getDocs } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar as CalendarIcon, Clock, Check, Plus, Trash2, User, Stethoscope, ChevronRight, ChevronLeft, Loader2, AlertCircle, Video, MessageSquare, CheckCircle2 } from 'lucide-react';
import { format, addDays, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, addHours, startOfDay, isAfter, parseISO } from 'date-fns';
import Chat from './Chat';

interface Slot {
  id: string;
  doctorId: string;
  doctorName: string;
  startTime: any;
  endTime: any;
  status: 'available' | 'booked';
}

interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  slotId: string;
  startTime: any;
  endTime: any;
  status: 'scheduled' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: any;
}

interface Doctor {
  id: string;
  name: string;
  specialization: string;
}

interface Props {
  userRole: string;
}

export default function Appointments({ userRole }: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [newSlotTime, setNewSlotTime] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    // Fetch doctors for patients to choose from
    if (userRole === 'patient') {
      const doctorsQuery = query(collection(db, 'doctors'));
      getDocs(doctorsQuery).then(snapshot => {
        const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Doctor[];
        setDoctors(docs);
      });
    }

    // Real-time slots
    let slotsQuery;
    if (userRole === 'doctor') {
      slotsQuery = query(collection(db, 'slots'), where('doctorId', '==', auth.currentUser.uid));
    } else {
      slotsQuery = query(collection(db, 'slots'), where('status', '==', 'available'));
    }

    const unsubscribeSlots = onSnapshot(slotsQuery, (snapshot) => {
      const slotData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Slot[];
      setSlots(slotData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'slots');
    });

    // Real-time appointments
    let appointmentsQuery;
    if (userRole === 'admin') {
      appointmentsQuery = query(collection(db, 'appointments'), orderBy('startTime', 'asc'));
    } else if (userRole === 'doctor') {
      appointmentsQuery = query(collection(db, 'appointments'), where('doctorId', '==', auth.currentUser.uid), orderBy('startTime', 'asc'));
    } else {
      appointmentsQuery = query(collection(db, 'appointments'), where('patientId', '==', auth.currentUser.uid), orderBy('startTime', 'asc'));
    }

    const unsubscribeAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
      const apptData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Appointment[];
      setAppointments(apptData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'appointments');
      setLoading(false);
    });

    return () => {
      unsubscribeSlots();
      unsubscribeAppointments();
    };
  }, [userRole]);

  const handleAddSlot = async () => {
    if (!auth.currentUser) return;
    try {
      const start = new Date(newSlotTime);
      const end = addHours(start, 1);
      
      await addDoc(collection(db, 'slots'), {
        doctorId: auth.currentUser.uid,
        doctorName: auth.currentUser.displayName || 'Doctor',
        startTime: start,
        endTime: end,
        status: 'available'
      });
      setShowAddSlot(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'slots');
    }
  };

  const handleBookSlot = async (slot: Slot) => {
    if (!auth.currentUser) return;
    try {
      // 1. Create appointment
      await addDoc(collection(db, 'appointments'), {
        patientId: auth.currentUser.uid,
        patientName: auth.currentUser.displayName || 'Patient',
        doctorId: slot.doctorId,
        doctorName: slot.doctorName,
        slotId: slot.id,
        startTime: slot.startTime,
        endTime: slot.endTime,
        status: 'scheduled',
        createdAt: serverTimestamp()
      });

      // 2. Update slot status
      await updateDoc(doc(db, 'slots', slot.id), {
        status: 'booked'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'appointments');
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    try {
      await deleteDoc(doc(db, 'slots', slotId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'slots');
    }
  };

  const handleToggleSlotStatus = async (slot: Slot) => {
    try {
      await updateDoc(doc(db, 'slots', slot.id), {
        status: slot.status === 'available' ? 'booked' : 'available'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'slots');
    }
  };

  const handleQuickAddSlot = async (hour: number) => {
    if (!auth.currentUser) return;
    try {
      const start = startOfDay(selectedDate);
      start.setHours(hour, 0, 0, 0);
      const end = addHours(start, 1);

      // Check if slot already exists
      const existing = slots.find(s => 
        isSameDay(s.startTime.toDate(), selectedDate) && 
        s.startTime.toDate().getHours() === hour
      );

      if (existing) return;

      await addDoc(collection(db, 'slots'), {
        doctorId: auth.currentUser.uid,
        doctorName: auth.currentUser.displayName || 'Doctor',
        startTime: start,
        endTime: end,
        status: 'available'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'slots');
    }
  };

  const handleCancelAppointment = async (appt: Appointment) => {
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: 'cancelled'
      });
      await updateDoc(doc(db, 'slots', appt.slotId), {
        status: 'available'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'appointments');
    }
  };

  const handleCompleteAppointment = async (appt: Appointment) => {
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: 'completed'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'appointments');
    }
  };

  const handleStartCall = async (appt: Appointment) => {
    if (!auth.currentUser) return;
    try {
      const receiverId = userRole === 'doctor' ? appt.patientId : appt.doctorId;
      
      await addDoc(collection(db, 'calls'), {
        callerId: auth.currentUser.uid,
        callerName: auth.currentUser.displayName || 'Doctor',
        receiverId: receiverId,
        peerId: 'waiting', // Will be updated by PeerJS in the VideoCall component
        status: 'ringing',
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'calls');
    }
  };

  const weekDays = eachDayOfInterval({
    start: startOfWeek(selectedDate),
    end: endOfWeek(selectedDate)
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <Loader2 className="w-10 h-10 animate-spin mb-4" />
        <p className="font-bold italic">Loading your schedule...</p>
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-20">
      {/* Header & Calendar Navigation */}
      <div className="bg-white p-8 rounded-[3rem] shadow-xl border border-stone-100 flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <div className="bg-indigo-100 p-4 rounded-3xl text-indigo-600">
            <CalendarIcon className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-stone-900">{format(selectedDate, 'MMMM yyyy')}</h2>
            <p className="text-stone-500 font-bold">Manage your medical appointments</p>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-stone-50 p-2 rounded-2xl border border-stone-100">
          <button 
            onClick={() => setSelectedDate(addDays(selectedDate, -7))}
            className="p-3 hover:bg-white hover:shadow-md rounded-xl transition-all"
          >
            <ChevronLeft className="w-5 h-5 text-stone-600" />
          </button>
          <button 
            onClick={() => setSelectedDate(new Date())}
            className="px-6 py-3 bg-white shadow-sm rounded-xl font-black text-stone-900 text-sm hover:shadow-md transition-all"
          >
            Today
          </button>
          <button 
            onClick={() => setSelectedDate(addDays(selectedDate, 7))}
            className="p-3 hover:bg-white hover:shadow-md rounded-xl transition-all"
          >
            <ChevronRight className="w-5 h-5 text-stone-600" />
          </button>
        </div>
      </div>

      {/* Week View */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
        {weekDays.map((day) => (
          <button
            key={day.toString()}
            onClick={() => setSelectedDate(day)}
            className={`p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-2 ${
              isSameDay(day, selectedDate)
                ? 'bg-stone-900 border-stone-900 text-white shadow-2xl scale-105 z-10'
                : 'bg-white border-stone-100 text-stone-500 hover:border-indigo-500'
            }`}
          >
            <span className="text-[10px] font-black uppercase tracking-widest opacity-60">{format(day, 'EEE')}</span>
            <span className="text-2xl font-black">{format(day, 'd')}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Left Column: Slots Management/Booking */}
        <div className="lg:col-span-2 space-y-8">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-black text-stone-900 flex items-center gap-3">
              <Clock className="w-6 h-6 text-indigo-600" />
              {userRole === 'doctor' ? 'Your Availability' : 'Available Slots'}
            </h3>
            {userRole === 'doctor' && (
              <button 
                onClick={() => setShowAddSlot(true)}
                className="flex items-center gap-2 bg-emerald-500 text-white px-6 py-3 rounded-2xl font-black hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-100"
              >
                <Plus className="w-4 h-4" /> Add Slot
              </button>
            )}
          </div>

          <AnimatePresence>
            {showAddSlot && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-stone-900 p-8 rounded-[2.5rem] text-white space-y-6 overflow-hidden"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xl font-black">Create New Slot</h4>
                  <button onClick={() => setShowAddSlot(false)} className="text-stone-400 hover:text-white"><Plus className="w-6 h-6 rotate-45" /></button>
                </div>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-stone-400">Start Time (1 Hour Duration)</label>
                    <input 
                      type="datetime-local"
                      value={newSlotTime}
                      onChange={(e) => setNewSlotTime(e.target.value)}
                      className="w-full bg-stone-800 border border-stone-700 p-4 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <button 
                    onClick={handleAddSlot}
                    className="w-full bg-emerald-500 py-4 rounded-xl font-black hover:bg-emerald-600 transition-all"
                  >
                    Confirm Availability
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {userRole === 'patient' && (
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
              <button 
                onClick={() => setSelectedDoctorId(null)}
                className={`px-6 py-3 rounded-2xl font-black whitespace-nowrap transition-all ${!selectedDoctorId ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white text-stone-500 border border-stone-100'}`}
              >
                All Doctors
              </button>
              {doctors.map(doc => (
                <button 
                  key={doc.id}
                  onClick={() => setSelectedDoctorId(doc.id)}
                  className={`px-6 py-3 rounded-2xl font-black whitespace-nowrap transition-all ${selectedDoctorId === doc.id ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white text-stone-500 border border-stone-100'}`}
                >
                  Dr. {doc.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {userRole === 'doctor' ? (
              <div className="col-span-full bg-white rounded-[3rem] border border-stone-100 p-8 shadow-xl">
                <div className="grid grid-cols-1 gap-2">
                  {Array.from({ length: 13 }, (_, i) => i + 8).map(hour => {
                    const slot = slots.find(s => 
                      isSameDay(s.startTime.toDate(), selectedDate) && 
                      s.startTime.toDate().getHours() === hour
                    );
                    return (
                      <div key={hour} className="flex items-center gap-4 group">
                        <div className="w-20 text-right text-xs font-black text-stone-400 uppercase tracking-widest">
                          {format(startOfDay(selectedDate).setHours(hour), 'hh:mm a')}
                        </div>
                        <div className="flex-1 h-16 relative">
                          {slot ? (
                            <motion.div
                              layoutId={slot.id}
                              className={`absolute inset-0 rounded-2xl p-4 flex items-center justify-between transition-all cursor-pointer ${
                                slot.status === 'booked' 
                                  ? 'bg-stone-900 text-white' 
                                  : 'bg-emerald-500 text-white shadow-lg shadow-emerald-100'
                              }`}
                              onClick={() => handleToggleSlotStatus(slot)}
                            >
                              <div className="flex items-center gap-3">
                                <Clock className="w-4 h-4 opacity-60" />
                                <span className="font-black text-sm">
                                  {slot.status === 'booked' ? 'Manually Blocked / Booked' : 'Available for Booking'}
                                </span>
                              </div>
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleDeleteSlot(slot.id); }}
                                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </motion.div>
                          ) : (
                            <button
                              onClick={() => handleQuickAddSlot(hour)}
                              className="absolute inset-0 border-2 border-dashed border-stone-100 rounded-2xl hover:border-indigo-500 hover:bg-indigo-50 transition-all flex items-center justify-center gap-2 text-stone-300 hover:text-indigo-600 group"
                            >
                              <Plus className="w-4 h-4 group-hover:scale-125 transition-transform" />
                              <span className="text-xs font-black uppercase tracking-widest">Mark Available</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              slots
                .filter(slot => isSameDay(slot.startTime.toDate(), selectedDate))
                .filter(slot => !selectedDoctorId || slot.doctorId === selectedDoctorId)
                .length === 0 ? (
                  <div className="col-span-full py-20 bg-white rounded-[3rem] border border-stone-100 flex flex-col items-center justify-center text-stone-400">
                    <AlertCircle className="w-12 h-12 mb-4 opacity-20" />
                    <p className="font-bold italic">No slots available for this day.</p>
                  </div>
                ) : (
                  slots
                    .filter(slot => isSameDay(slot.startTime.toDate(), selectedDate))
                    .filter(slot => !selectedDoctorId || slot.doctorId === selectedDoctorId)
                    .sort((a, b) => a.startTime.toDate() - b.startTime.toDate())
                    .map(slot => (
                      <motion.div
                        key={slot.id}
                        layout
                        className={`p-8 rounded-[2.5rem] border transition-all relative overflow-hidden group ${
                          slot.status === 'booked' 
                            ? 'bg-stone-50 border-stone-100 opacity-60' 
                            : 'bg-white border-stone-100 hover:border-indigo-500 shadow-xl'
                        }`}
                      >
                        <div className="relative z-10 flex flex-col h-full">
                          <div className="flex items-center justify-between mb-6">
                            <div className={`p-3 rounded-xl ${slot.status === 'booked' ? 'bg-stone-200 text-stone-500' : 'bg-indigo-100 text-indigo-600'}`}>
                              <Clock className="w-5 h-5" />
                            </div>
                            <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${
                              slot.status === 'booked' ? 'bg-stone-200 text-stone-500' : 'bg-emerald-100 text-emerald-600'
                            }`}>
                              {slot.status}
                            </span>
                          </div>

                          <h4 className="text-xl font-black text-stone-900 mb-2">
                            {format(slot.startTime.toDate(), 'hh:mm a')} - {format(slot.endTime.toDate(), 'hh:mm a')}
                          </h4>
                          <p className="text-stone-500 font-bold flex items-center gap-2 mb-8">
                            <Stethoscope className="w-4 h-4 text-indigo-500" />
                            Dr. {slot.doctorName}
                          </p>

                          <div className="mt-auto pt-6 border-t border-stone-100 flex items-center justify-between">
                            {slot.status === 'available' && (
                              <button 
                                onClick={() => handleBookSlot(slot)}
                                className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
                              >
                                Book Appointment
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))
                )
            )}
          </div>
        </div>

        {/* Right Column: Booked Appointments */}
        <div className="space-y-8">
          <h3 className="text-2xl font-black text-stone-900 flex items-center gap-3">
            <Check className="w-6 h-6 text-emerald-600" />
            Confirmed
          </h3>

          <div className="space-y-6">
            {appointments.length === 0 ? (
              <div className="p-10 bg-white rounded-[2.5rem] border border-stone-100 text-center text-stone-400">
                <p className="font-bold italic">No appointments booked yet.</p>
              </div>
            ) : (
              appointments.map(appt => (
                <motion.div
                  key={appt.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`p-6 rounded-3xl border border-stone-100 shadow-md relative overflow-hidden ${
                    appt.status === 'cancelled' ? 'bg-red-50/50 grayscale' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-stone-100 p-3 rounded-xl">
                        <User className="w-5 h-5 text-stone-600" />
                      </div>
                      <div>
                        <div className="space-y-0.5">
                          <p className="text-sm font-black text-stone-900 flex items-center gap-2">
                            <User className="w-3 h-3 text-stone-400" /> {appt.patientName}
                          </p>
                          <p className="text-xs font-bold text-indigo-600 flex items-center gap-2">
                            <Stethoscope className="w-3 h-3 text-indigo-400" /> Dr. {appt.doctorName}
                          </p>
                        </div>
                        <p className="text-[10px] text-stone-400 font-black uppercase tracking-widest mt-2 flex items-center gap-2">
                          <Clock className="w-3 h-3" /> {format(appt.startTime.toDate(), 'MMM d, hh:mm a')}
                        </p>
                      </div>
                    </div>
                    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${
                      appt.status === 'scheduled' ? 'bg-emerald-100 text-emerald-600' : 
                      appt.status === 'completed' ? 'bg-indigo-100 text-indigo-600' :
                      'bg-red-100 text-red-600'
                    }`}>
                      {appt.status}
                    </span>
                  </div>

                  {appt.status === 'scheduled' && (
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleStartCall(appt)}
                          className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-black text-xs transition-all hover:bg-indigo-700 flex items-center justify-center gap-2"
                        >
                          <Video className="w-3 h-3" /> Start Call
                        </button>
                        <button 
                          onClick={() => setActiveChatId(appt.id)}
                          className="flex-1 py-3 bg-stone-100 text-stone-600 rounded-xl font-black text-xs transition-all hover:bg-stone-200 flex items-center justify-center gap-2"
                        >
                          <MessageSquare className="w-3 h-3" /> Chat
                        </button>
                      </div>
                      {userRole === 'doctor' && (
                        <button 
                          onClick={() => handleCompleteAppointment(appt)}
                          className="w-full py-3 bg-emerald-500 text-white rounded-xl font-black text-xs transition-all hover:bg-emerald-600 flex items-center justify-center gap-2"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Mark Completed
                        </button>
                      )}
                      <button 
                        onClick={() => handleCancelAppointment(appt)}
                        className="w-full py-3 text-red-500 hover:bg-red-50 rounded-xl font-black text-xs transition-all border border-transparent hover:border-red-100"
                      >
                        Cancel Appointment
                      </button>
                    </div>
                  )}
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {activeChatId && (
          <Chat 
            appointment={appointments.find(a => a.id === activeChatId)} 
            userRole={userRole}
            onClose={() => setActiveChatId(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
