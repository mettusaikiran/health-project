import React, { useState, useEffect } from 'react';
import { db, auth, OperationType, handleFirestoreError } from '../firebase';
import { 
  collection, addDoc, onSnapshot, query, orderBy, 
  updateDoc, doc, serverTimestamp, Timestamp 
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, CheckCircle2, Clock, MapPin, 
  User, Phone, MessageSquare, Bell, ShieldAlert,
  Navigation, Video, Loader2
} from 'lucide-react';

interface Alert {
  id: string;
  patientId: string;
  patientName: string;
  status: 'pending' | 'acknowledged' | 'resolved';
  createdAt: Timestamp;
  location?: { latitude: number; longitude: number };
  message?: string;
  acknowledgedBy?: string;
  acknowledgedByName?: string;
  acknowledgedAt?: Timestamp;
}

interface Props {
  userRole: string;
}

export default function EmergencyAlerts({ userRole }: Props) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(false);
  const [sosMessage, setSosMessage] = useState('');

  const [calling, setCalling] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'alerts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newAlerts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Alert[];
      setAlerts(newAlerts);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'alerts');
    });

    return () => unsubscribe();
  }, []);

  const triggerSOS = async () => {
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
        patientName: userRole === 'asha' 
          ? `ASHA: ${auth.currentUser.displayName || 'Worker'}`
          : (auth.currentUser.displayName || 'Anonymous Patient'),
        status: 'pending',
        createdAt: serverTimestamp(),
        location,
        message: sosMessage || `Emergency SOS triggered by ${userRole}`
      });

      // Send SMS via backend
      try {
        await fetch('/api/send-sos-sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientName: userRole === 'asha' 
              ? `ASHA: ${auth.currentUser.displayName || 'Worker'}`
              : (auth.currentUser.displayName || 'Anonymous Patient'),
            message: sosMessage || `Emergency SOS triggered by ${userRole}`,
            alertId: alertRef.id
          })
        });
      } catch (smsErr) {
        console.error('Failed to send SMS notification', smsErr);
      }

      setSosMessage('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'alerts');
    } finally {
      setLoading(false);
    }
  };

  const updateAlertStatus = async (alertId: string, status: 'acknowledged' | 'resolved') => {
    try {
      const alertRef = doc(db, 'alerts', alertId);
      const updateData: any = { status };
      if (status === 'acknowledged') {
        updateData.acknowledgedBy = auth.currentUser?.uid;
        updateData.acknowledgedByName = auth.currentUser?.displayName || 'Staff Member';
        updateData.acknowledgedAt = serverTimestamp();
      }
      await updateDoc(alertRef, updateData);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `alerts/${alertId}`);
    }
  };

  const handleStartCall = async (alert: Alert) => {
    if (!auth.currentUser) return;
    setCalling(alert.id);
    try {
      await addDoc(collection(db, 'calls'), {
        callerId: auth.currentUser.uid,
        callerName: auth.currentUser.displayName || 'Doctor',
        receiverId: alert.patientId,
        peerId: 'waiting',
        status: 'ringing',
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'calls');
    } finally {
      setCalling(null);
    }
  };

  const canTriggerSOS = userRole === 'patient' || userRole === 'asha';
  const isResponder = userRole === 'doctor' || userRole === 'asha' || userRole === 'admin';

  return (
    <div className="space-y-10">
      {canTriggerSOS && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-10 rounded-[3rem] shadow-2xl border border-red-100 relative overflow-hidden text-center"
        >
          <div className="absolute top-0 left-0 w-full h-2 bg-red-500" />
          <div className="relative z-10">
            <div className="inline-flex items-center justify-center w-24 h-24 bg-red-100 text-red-600 rounded-full mb-8 animate-pulse">
              <ShieldAlert className="w-12 h-12" />
            </div>
            <h2 className="text-4xl font-black text-stone-900 mb-4 tracking-tight">Emergency SOS</h2>
            <p className="text-stone-500 font-medium mb-10 max-w-md mx-auto">
              Press the button below to immediately notify all ASHA workers and doctors in your area.
            </p>

            <div className="max-w-md mx-auto space-y-6">
              <textarea
                value={sosMessage}
                onChange={(e) => setSosMessage(e.target.value)}
                placeholder="Optional: Briefly describe the emergency..."
                className="w-full p-6 bg-stone-50 border border-stone-100 rounded-2xl font-bold focus:outline-none focus:ring-2 focus:ring-red-500 h-24"
              />
              <button
                onClick={triggerSOS}
                disabled={loading}
                className="w-full bg-red-600 text-white py-8 rounded-[2rem] text-3xl font-black hover:bg-red-700 transition-all shadow-2xl shadow-red-200 active:scale-95 flex items-center justify-center gap-4"
              >
                {loading ? <Clock className="animate-spin w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
                TRIGGER SOS
              </button>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-96 h-96 bg-red-50 rounded-full -mr-48 -mt-48 blur-3xl opacity-50" />
        </motion.div>
      )}

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-black text-stone-900 flex items-center gap-3">
            <Bell className="w-6 h-6 text-red-500" />
            Active Alerts
          </h3>
          <div className="bg-white px-4 py-2 rounded-xl border border-stone-200 text-xs font-black uppercase tracking-widest text-stone-400">
            {alerts.length} Total
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <AnimatePresence mode="popLayout">
            {alerts.length === 0 ? (
              <div className="bg-white p-12 rounded-[2rem] border border-stone-100 text-center">
                <p className="text-stone-400 font-bold italic">No active emergency alerts at this time.</p>
              </div>
            ) : (
              alerts.map((alert) => (
                <motion.div
                  key={alert.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={`
                    bg-white p-8 rounded-[2.5rem] border-2 shadow-xl relative overflow-hidden
                    ${alert.status === 'pending' ? 'border-red-500 shadow-red-100' : 
                      alert.status === 'acknowledged' ? 'border-amber-500 shadow-amber-100' : 
                      'border-emerald-500 shadow-emerald-100'}
                  `}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                    <div className="flex items-start gap-6">
                      <div className={`
                        p-4 rounded-2xl shrink-0
                        ${alert.status === 'pending' ? 'bg-red-100 text-red-600' : 
                          alert.status === 'acknowledged' ? 'bg-amber-100 text-amber-600' : 
                          'bg-emerald-100 text-emerald-600'}
                      `}>
                        <User className="w-8 h-8" />
                      </div>
                      <div>
                        <h4 className="text-2xl font-black text-stone-900">{alert.patientName}</h4>
                        <div className="flex flex-wrap gap-4 mt-2">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-stone-500">
                            <Clock className="w-4 h-4" />
                            {alert.createdAt?.toDate().toLocaleString()}
                          </span>
                          {alert.location && (
                            <a 
                              href={`https://www.google.com/maps?q=${alert.location.latitude},${alert.location.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
                            >
                              <Navigation className="w-4 h-4" />
                              View Location
                            </a>
                          )}
                        </div>
                        <p className="mt-4 text-stone-700 font-medium bg-stone-50 p-4 rounded-xl border border-stone-100">
                          "{alert.message}"
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 min-w-[200px]">
                      <div className={`
                        px-4 py-2 rounded-xl text-center text-xs font-black uppercase tracking-widest
                        ${alert.status === 'pending' ? 'bg-red-600 text-white' : 
                          alert.status === 'acknowledged' ? 'bg-amber-500 text-white' : 
                          'bg-emerald-500 text-white'}
                      `}>
                        {alert.status}
                      </div>

                      {isResponder && (
                        <button
                          onClick={() => handleStartCall(alert)}
                          disabled={calling === alert.id}
                          className="w-full bg-indigo-600 text-white py-4 rounded-xl font-black hover:bg-indigo-700 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          {calling === alert.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                          Video Call
                        </button>
                      )}

                      {isResponder && alert.status === 'pending' && (
                        <button
                          onClick={() => updateAlertStatus(alert.id, 'acknowledged')}
                          className="w-full bg-stone-900 text-white py-4 rounded-xl font-black hover:bg-stone-800 transition-all shadow-lg"
                        >
                          Acknowledge
                        </button>
                      )}

                      {isResponder && alert.status === 'acknowledged' && (
                        <button
                          onClick={() => updateAlertStatus(alert.id, 'resolved')}
                          className="w-full bg-emerald-500 text-white py-4 rounded-xl font-black hover:bg-emerald-600 transition-all shadow-lg"
                        >
                          Mark Resolved
                        </button>
                      )}

                      {alert.acknowledgedByName && (
                        <div className="text-[10px] font-black text-stone-400 uppercase tracking-widest text-center mt-2">
                          Handled by {alert.acknowledgedByName}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className={`
                    absolute top-0 right-0 w-64 h-64 rounded-full -mr-32 -mt-32 blur-3xl opacity-20
                    ${alert.status === 'pending' ? 'bg-red-500' : 
                      alert.status === 'acknowledged' ? 'bg-amber-500' : 
                      'bg-emerald-500'}
                  `} />
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
