import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, query, onSnapshot, addDoc, updateDoc, 
  doc, serverTimestamp, deleteDoc, where, orderBy 
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, Pill, MapPin, Store, AlertCircle, 
  Plus, Edit2, Trash2, CheckCircle2, Loader2,
  Package, History, Filter, ShoppingBag, Bell,
  CheckCircle, Clock, XCircle
} from 'lucide-react';

interface Medicine {
  id: string;
  name: string;
  description: string;
  category: string;
}

interface PharmacyStock {
  id: string;
  pharmacyName: string;
  medicineId: string;
  medicineName: string;
  stockCount: number;
  location: string;
  lastUpdated: any;
  updatedBy: string;
}

interface MedicineRequest {
  id: string;
  medicineName: string;
  patientId: string;
  patientName: string;
  status: 'pending' | 'fulfilled';
  createdAt: any;
}

export default function MedicineTracker({ userRole }: { userRole: string }) {
  const [activeView, setActiveView] = useState<'stock' | 'requests'>('stock');
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [stocks, setStocks] = useState<PharmacyStock[]>([]);
  const [requests, setRequests] = useState<MedicineRequest[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [newStock, setNewStock] = useState({
    pharmacyName: '',
    stockCount: 0,
    location: ''
  });
  const [requestMedicineName, setRequestMedicineName] = useState('');

  useEffect(() => {
    const qMed = query(collection(db, 'medicines'));
    const unsubscribeMed = onSnapshot(qMed, (snapshot) => {
      const medList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Medicine));
      setMedicines(medList);
      setLoading(false);
      
      if (medList.length === 0 && userRole === 'admin') {
        const initialMeds = [
          { name: 'Paracetamol', category: 'Pain Relief', description: 'Common pain reliever and fever reducer' },
          { name: 'Amoxicillin', category: 'Antibiotic', description: 'Used to treat various bacterial infections' },
          { name: 'Metformin', category: 'Diabetes', description: 'First-line medication for type 2 diabetes' },
          { name: 'Amlodipine', category: 'Blood Pressure', description: 'Used to treat high blood pressure' },
          { name: 'Cetirizine', category: 'Allergy', description: 'Antihistamine for allergy symptoms' }
        ];
        initialMeds.forEach(med => {
          addDoc(collection(db, 'medicines'), { ...med, createdAt: serverTimestamp() });
        });
      }
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'medicines'));

    const qStock = query(collection(db, 'pharmacy_stock'));
    const unsubscribeStock = onSnapshot(qStock, (snapshot) => {
      setStocks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PharmacyStock)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'pharmacy_stock'));

    const qReq = query(collection(db, 'medicine_requests'), orderBy('createdAt', 'desc'));
    const unsubscribeReq = onSnapshot(qReq, (snapshot) => {
      setRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicineRequest)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'medicine_requests'));

    return () => {
      unsubscribeMed();
      unsubscribeStock();
      unsubscribeReq();
    };
  }, []);

  const handleAddStock = async () => {
    if (!selectedMedicine || !newStock.pharmacyName || !newStock.location) return;
    
    try {
      await addDoc(collection(db, 'pharmacy_stock'), {
        pharmacyName: newStock.pharmacyName,
        medicineId: selectedMedicine.id,
        medicineName: selectedMedicine.name,
        stockCount: Number(newStock.stockCount),
        location: newStock.location,
        lastUpdated: serverTimestamp(),
        updatedBy: auth.currentUser?.uid
      });
      setShowAddModal(false);
      setNewStock({ pharmacyName: '', stockCount: 0, location: '' });
      setSelectedMedicine(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'pharmacy_stock');
    }
  };

  const handleRequestMedicine = async () => {
    if (!requestMedicineName) return;
    try {
      await addDoc(collection(db, 'medicine_requests'), {
        medicineName: requestMedicineName,
        patientId: auth.currentUser?.uid,
        patientName: auth.currentUser?.displayName || 'Anonymous Patient',
        status: 'pending',
        createdAt: serverTimestamp()
      });
      setShowRequestModal(false);
      setRequestMedicineName('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'medicine_requests');
    }
  };

  const fulfillRequest = async (id: string) => {
    try {
      await updateDoc(doc(db, 'medicine_requests', id), {
        status: 'fulfilled'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `medicine_requests/${id}`);
    }
  };

  const updateStockCount = async (id: string, newCount: number) => {
    try {
      await updateDoc(doc(db, 'pharmacy_stock', id), {
        stockCount: newCount,
        lastUpdated: serverTimestamp(),
        updatedBy: auth.currentUser?.uid
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `pharmacy_stock/${id}`);
    }
  };

  const filteredStocks = stocks.filter(stock => 
    stock.medicineName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    stock.pharmacyName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-5xl font-black text-stone-900 tracking-tight">Medicine <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-600">Tracker</span></h2>
          <p className="text-stone-500 font-medium mt-2">Real-time availability of essential medicines in local pharmacies.</p>
        </div>
        <div className="flex items-center gap-4">
          {(userRole === 'admin' || userRole === 'asha') && (
            <div className="flex bg-stone-100 p-1.5 rounded-2xl">
              <button 
                onClick={() => setActiveView('stock')}
                className={`px-6 py-3 rounded-xl font-black text-sm transition-all ${activeView === 'stock' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
              >
                Stock
              </button>
              <button 
                onClick={() => setActiveView('requests')}
                className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${activeView === 'requests' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
              >
                Requests
                {requests.filter(r => r.status === 'pending').length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                )}
              </button>
            </div>
          )}
          {(userRole === 'admin' || userRole === 'asha') ? (
            <button 
              onClick={() => setShowAddModal(true)}
              className="bg-stone-900 text-white px-8 py-4 rounded-2xl font-black hover:bg-stone-800 transition-all shadow-xl flex items-center gap-3"
            >
              <Plus className="w-5 h-5" />
              Update Stock
            </button>
          ) : (
            <button 
              onClick={() => setShowRequestModal(true)}
              className="bg-emerald-500 text-white px-8 py-4 rounded-2xl font-black hover:bg-emerald-600 transition-all shadow-xl flex items-center gap-3"
            >
              <ShoppingBag className="w-5 h-5" />
              Request Medicine
            </button>
          )}
        </div>
      </div>

      {activeView === 'stock' ? (
        <>
          <div className="relative">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-stone-400 w-6 h-6" />
            <input 
              type="text"
              placeholder="Search by medicine name or pharmacy..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-16 pr-8 py-6 bg-white border border-stone-100 rounded-[2rem] shadow-sm focus:ring-4 focus:ring-emerald-500/10 outline-none font-bold text-lg"
            />
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-12 h-12 animate-spin text-emerald-500" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredStocks.length > 0 ? (
                filteredStocks.map((stock) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    key={stock.id}
                    className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl transition-all group"
                  >
                    <div className="flex items-start justify-between mb-6">
                      <div className="bg-emerald-50 p-4 rounded-2xl text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                        <Pill className="w-8 h-8" />
                      </div>
                      <div className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        stock.stockCount > 50 ? 'bg-emerald-100 text-emerald-600' : 
                        stock.stockCount > 0 ? 'bg-amber-100 text-amber-600' : 
                        'bg-rose-100 text-rose-600'
                      }`}>
                        {stock.stockCount > 50 ? 'In Stock' : stock.stockCount > 0 ? 'Low Stock' : 'Out of Stock'}
                      </div>
                    </div>

                    <h3 className="text-2xl font-black text-stone-900 mb-2">{stock.medicineName}</h3>
                    
                    <div className="space-y-4 mb-8">
                      <div className="flex items-center gap-3 text-stone-500 font-bold">
                        <Store className="w-4 h-4" />
                        <span>{stock.pharmacyName}</span>
                      </div>
                      <div className="flex items-center gap-3 text-stone-500 font-bold">
                        <MapPin className="w-4 h-4" />
                        <span>{stock.location}</span>
                      </div>
                      <div className="flex items-center gap-3 text-stone-900 font-black text-3xl">
                        <Package className="w-6 h-6 text-emerald-500" />
                        <span>{stock.stockCount}</span>
                        <span className="text-sm font-bold text-stone-400 self-end mb-1 ml-2">Units Available</span>
                      </div>
                    </div>

                    {(userRole === 'admin' || userRole === 'asha') && (
                      <div className="flex gap-2 pt-6 border-t border-stone-50">
                        <button 
                          onClick={() => updateStockCount(stock.id, stock.stockCount + 10)}
                          className="flex-1 bg-stone-50 text-stone-900 py-3 rounded-xl font-black hover:bg-emerald-50 hover:text-emerald-600 transition-all text-sm"
                        >
                          +10 Units
                        </button>
                        <button 
                          onClick={() => updateStockCount(stock.id, Math.max(0, stock.stockCount - 10))}
                          className="flex-1 bg-stone-50 text-stone-900 py-3 rounded-xl font-black hover:bg-rose-50 hover:text-rose-600 transition-all text-sm"
                        >
                          -10 Units
                        </button>
                      </div>
                    )}
                    
                    <div className="mt-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-stone-300">
                      <History className="w-3 h-3" />
                      Last updated: {stock.lastUpdated?.toDate().toLocaleString()}
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="col-span-full bg-stone-50 border-2 border-dashed border-stone-200 rounded-[3rem] p-20 text-center">
                  <Package className="w-16 h-16 text-stone-300 mx-auto mb-6" />
                  <h3 className="text-2xl font-black text-stone-900 mb-2">No Stock Found</h3>
                  <p className="text-stone-500 font-medium">Try searching for a different medicine or pharmacy.</p>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {requests.length > 0 ? (
            requests.map((req) => (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                key={req.id}
                className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm flex items-center justify-between group"
              >
                <div className="flex items-center gap-6">
                  <div className={`p-4 rounded-2xl ${req.status === 'pending' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                    {req.status === 'pending' ? <Clock className="w-8 h-8" /> : <CheckCircle className="w-8 h-8" />}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-stone-900">{req.medicineName}</h3>
                    <div className="flex items-center gap-3 text-stone-500 font-bold text-sm mt-1">
                      <span>Requested by: {req.patientName}</span>
                      <span className="w-1 h-1 rounded-full bg-stone-300" />
                      <span>{req.createdAt?.toDate().toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                
                {req.status === 'pending' && (
                  <button 
                    onClick={() => fulfillRequest(req.id)}
                    className="bg-emerald-500 text-white px-6 py-3 rounded-xl font-black hover:bg-emerald-600 transition-all flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark Fulfilled
                  </button>
                )}
              </motion.div>
            ))
          ) : (
            <div className="bg-stone-50 border-2 border-dashed border-stone-200 rounded-[3rem] p-20 text-center">
              <Bell className="w-16 h-16 text-stone-300 mx-auto mb-6" />
              <h3 className="text-2xl font-black text-stone-900 mb-2">No Requests</h3>
              <p className="text-stone-500 font-medium">Patient medicine requests will appear here.</p>
            </div>
          )}
        </div>
      )}

      {/* Add/Update Stock Modal */}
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
              className="relative bg-white w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden"
            >
              <div className="p-10">
                <h3 className="text-3xl font-black text-stone-900 mb-8">Update Pharmacy Stock</h3>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Select Medicine</label>
                    <select 
                      className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                      onChange={(e) => setSelectedMedicine(medicines.find(m => m.id === e.target.value) || null)}
                    >
                      <option value="">Choose a medicine...</option>
                      {medicines.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.category})</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Pharmacy Name</label>
                      <input 
                        type="text"
                        value={newStock.pharmacyName}
                        onChange={(e) => setNewStock({...newStock, pharmacyName: e.target.value})}
                        placeholder="e.g. City Pharma"
                        className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Initial Stock</label>
                      <input 
                        type="number"
                        value={newStock.stockCount}
                        onChange={(e) => setNewStock({...newStock, stockCount: parseInt(e.target.value)})}
                        className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Location</label>
                    <input 
                      type="text"
                      value={newStock.location}
                      onChange={(e) => setNewStock({...newStock, location: e.target.value})}
                      placeholder="e.g. Main Street, Block B"
                      className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-emerald-500"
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
                      onClick={handleAddStock}
                      disabled={!selectedMedicine || !newStock.pharmacyName || !newStock.location}
                      className="flex-1 bg-stone-900 text-white px-8 py-5 rounded-2xl font-black hover:bg-stone-800 transition-all shadow-xl disabled:opacity-50"
                    >
                      Save Stock
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Request Medicine Modal */}
      <AnimatePresence>
        {showRequestModal && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRequestModal(false)}
              className="absolute inset-0 bg-stone-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden"
            >
              <div className="p-10">
                <div className="flex items-center gap-4 mb-8">
                  <div className="bg-emerald-100 p-4 rounded-2xl text-emerald-600">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-3xl font-black text-stone-900">Request Medicine</h3>
                    <p className="text-stone-500 font-medium">Can't find what you need? Let us know.</p>
                  </div>
                </div>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-stone-400 mb-3">Medicine Name</label>
                    <input 
                      type="text"
                      value={requestMedicineName}
                      onChange={(e) => setRequestMedicineName(e.target.value)}
                      placeholder="Enter the name of the medicine"
                      className="w-full p-5 bg-stone-50 border border-stone-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="flex gap-4 pt-6">
                    <button 
                      onClick={() => setShowRequestModal(false)}
                      className="flex-1 px-8 py-5 rounded-2xl font-black text-stone-500 hover:bg-stone-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={handleRequestMedicine}
                      disabled={!requestMedicineName}
                      className="flex-1 bg-emerald-500 text-white px-8 py-5 rounded-2xl font-black hover:bg-emerald-600 transition-all shadow-xl disabled:opacity-50"
                    >
                      Submit Request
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
