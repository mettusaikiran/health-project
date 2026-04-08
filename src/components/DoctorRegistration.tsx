import React, { useState } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Stethoscope, User, GraduationCap, Phone, CheckCircle2 } from 'lucide-react';

export default function DoctorRegistration() {
  const [formData, setFormData] = useState({
    name: '',
    specialization: '',
    contactInfo: ''
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    
    setLoading(true);
    setError(null);
    try {
      const doctorData = {
        name: formData.name,
        specialization: formData.specialization,
        contactInfo: formData.contactInfo,
        registeredBy: auth.currentUser.uid,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'doctors'), doctorData);
      setSuccess(true);
      setFormData({ name: '', specialization: '', contactInfo: '' });
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.CREATE, 'doctors');
      setError(err.message || 'Failed to register doctor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-10 rounded-[3rem] shadow-2xl border border-stone-100 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full -mr-32 -mt-32 blur-3xl" />
        
        <div className="relative z-10 flex items-center gap-6 mb-12">
          <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 p-5 rounded-[2rem] shadow-xl shadow-indigo-200">
            <Stethoscope className="w-10 h-10 text-white" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-stone-900 tracking-tight">Doctor Registration</h2>
            <p className="text-indigo-600 font-bold text-sm uppercase tracking-widest mt-1">Medical Professional</p>
          </div>
        </div>

        {success && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-10 p-6 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-3xl flex items-center gap-4 shadow-sm"
          >
            <div className="bg-indigo-600 text-white p-1 rounded-full">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <span className="font-bold text-lg">Doctor registered successfully!</span>
          </motion.div>
        )}

        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-stone-700 flex items-center gap-2">
              <User className="w-4 h-4" /> Full Name
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full p-4 rounded-xl border border-stone-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none"
              placeholder="Dr. Jane Smith"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-stone-700 flex items-center gap-2">
              <GraduationCap className="w-4 h-4" /> Specialization
            </label>
            <input
              type="text"
              required
              value={formData.specialization}
              onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
              className="w-full p-4 rounded-xl border border-stone-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none"
              placeholder="Cardiology"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-stone-700 flex items-center gap-2">
              <Phone className="w-4 h-4" /> Contact Information
            </label>
            <input
              type="text"
              required
              value={formData.contactInfo}
              onChange={(e) => setFormData({ ...formData, contactInfo: e.target.value })}
              className="w-full p-4 rounded-xl border border-stone-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none"
              placeholder="+1 234 567 890 or jane.smith@example.com"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-stone-900 text-white py-4 rounded-2xl font-bold hover:bg-stone-800 transition-all shadow-lg active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? 'Registering...' : 'Register Doctor'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
