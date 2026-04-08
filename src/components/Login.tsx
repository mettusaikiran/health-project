import React, { useState } from 'react';
import { auth, googleProvider, db, OperationType, handleFirestoreError, signInWithEmailAndPassword, createUserWithEmailAndPassword } from '../firebase';
import { signInWithPopup } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { motion } from 'motion/react';
import { LogIn, UserCircle, Stethoscope, UserPlus, Mail, Lock, ArrowRight, CheckCircle2 } from 'lucide-react';

interface LoginProps {
  onRoleSelected: (role: string) => void;
}

export default function Login({ onRoleSelected }: LoginProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRoleSelection, setShowRoleSelection] = useState(false);
  const [tempUser, setTempUser] = useState<any>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'google' | 'email'>('google');

  React.useEffect(() => {
    const checkExistingUser = async () => {
      if (auth.currentUser) {
        setTempUser(auth.currentUser);
        setShowRoleSelection(true);
        try {
          const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (userDoc.exists()) {
            setPhoneNumber(userDoc.data().phoneNumber || '');
          }
        } catch (err) {
          console.error('Error fetching existing user data:', err);
        }
      }
    };
    checkExistingUser();
  }, []);

  const [registrationSuccess, setRegistrationSuccess] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }
    setLoading(true);
    setError(null);
    setRegistrationSuccess(false);
    try {
      let user;
      if (isSignUp) {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        user = result.user;
        setRegistrationSuccess(true);
      } else {
        const result = await signInWithEmailAndPassword(auth, email, password);
        user = result.user;
      }
      
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      setTempUser(user);
      if (userDoc.exists()) {
        setPhoneNumber(userDoc.data().phoneNumber || '');
      }
      setShowRoleSelection(true);
    } catch (err: any) {
      console.error('Email auth error:', err);
      if (err.code === 'auth/operation-not-allowed') {
        setError('Email login is currently disabled. Please enable "Email/Password" in the Firebase Console (Authentication > Sign-in method).');
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Invalid email or password. Please check your credentials and try again.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please sign in instead.');
        setIsSignUp(false);
      } else if (err.code === 'auth/weak-password') {
        setError('Password is too weak. Please use at least 6 characters.');
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        setError(err.message || 'Authentication failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      setTempUser(user);
      if (userDoc.exists()) {
        setPhoneNumber(userDoc.data().phoneNumber || '');
      }
      setShowRoleSelection(true);
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to sign in with Google');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleSelection = async (role: 'patient' | 'doctor' | 'asha') => {
    if (!tempUser) return;
    if ((role === 'doctor' || role === 'asha') && !phoneNumber) {
      setError('Phone number is required for staff roles to receive emergency alerts');
      return;
    }
    setLoading(true);
    try {
      const userDocRef = doc(db, 'users', tempUser.uid);
      const userDoc = await getDoc(userDocRef);
      
      const userData: any = {
        uid: tempUser.uid,
        email: tempUser.email,
        displayName: tempUser.displayName,
        role: role,
        phoneNumber: phoneNumber || null,
        lastRoleSelectionAt: serverTimestamp()
      };

      if (!userDoc.exists()) {
        userData.createdAt = serverTimestamp();
      }

      await setDoc(userDocRef, userData, { merge: true });
      
      onRoleSelected(role);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, `users/${tempUser.uid}`);
    } finally {
      setLoading(false);
    }
  };

  if (showRoleSelection) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-stone-200"
        >
          <h2 className="text-3xl font-bold text-stone-900 mb-2 text-center">
            {registrationSuccess ? 'Registration Successful!' : 'Select Your Role'}
          </h2>
          <p className="text-stone-500 mb-8 text-center italic font-serif">
            {registrationSuccess 
              ? 'Your account is created. Now, choose how you\'ll use the platform.' 
              : 'Choose how you\'ll use the platform'}
          </p>
          
          {registrationSuccess && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl text-xs flex items-center shadow-sm">
              <CheckCircle2 className="mr-2 w-4 h-4" /> Account registered successfully!
            </div>
          )}
            <div className="space-y-1">
              <label className="text-xs font-black uppercase tracking-widest text-stone-400 ml-1">Phone Number (Staff Only)</label>
              <input
                type="tel"
                placeholder="+1 234 567 890"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full p-4 bg-stone-50 border border-stone-100 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
              />
              <p className="text-[10px] text-stone-400 italic ml-1">Required for Doctors and ASHA workers to receive SMS alerts.</p>
            </div>

          <div className="space-y-4">
            <button
              onClick={() => handleRoleSelection('patient')}
              disabled={loading}
              className="w-full flex items-center p-4 rounded-xl border-2 border-stone-100 hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
            >
              <div className="bg-emerald-100 p-3 rounded-lg group-hover:bg-emerald-200 transition-colors">
                <UserCircle className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="ml-4 text-left">
                <div className="font-bold text-stone-900">Patient</div>
                <div className="text-sm text-stone-500">Register and manage your health records</div>
              </div>
            </button>

            <button
              onClick={() => handleRoleSelection('asha')}
              disabled={loading}
              className="w-full flex items-center p-4 rounded-xl border-2 border-stone-100 hover:border-purple-500 hover:bg-purple-50 transition-all group"
            >
              <div className="bg-purple-100 p-3 rounded-lg group-hover:bg-purple-200 transition-colors">
                <UserPlus className="w-6 h-6 text-purple-600" />
              </div>
              <div className="ml-4 text-left">
                <div className="font-bold text-stone-900">ASHA Worker</div>
                <div className="text-sm text-stone-500">Support patients and manage local health</div>
              </div>
            </button>

            <button
              onClick={() => handleRoleSelection('doctor')}
              disabled={loading}
              className="w-full flex items-center p-4 rounded-xl border-2 border-stone-100 hover:border-indigo-500 hover:bg-indigo-50 transition-all group"
            >
              <div className="bg-indigo-100 p-3 rounded-lg group-hover:bg-indigo-200 transition-colors">
                <Stethoscope className="w-6 h-6 text-indigo-600" />
              </div>
              <div className="ml-4 text-left">
                <div className="font-bold text-stone-900">Doctor</div>
                <div className="text-sm text-stone-500">Access patient records and provide care</div>
              </div>
            </button>
          </div>

          {loading && (
            <div className="mt-6 flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-white/10 rounded-full blur-3xl animate-pulse delay-700" />
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white/95 backdrop-blur-xl p-10 rounded-[2.5rem] shadow-2xl max-w-md w-full border border-white/20 relative overflow-hidden"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-tr from-indigo-600 to-purple-600 text-white rounded-2xl mb-4 shadow-lg transform -rotate-3">
            <LogIn className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-black text-stone-900 tracking-tight mb-1">HealthPortal</h1>
          <p className="text-stone-500 text-sm font-medium">Your Secure Healthcare Gateway</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs flex items-center shadow-sm">
            <span className="mr-2">⚠️</span> {error}
          </div>
        )}

        <div className="flex gap-2 mb-6 p-1 bg-stone-100 rounded-xl">
          <button
            onClick={() => setLoginMethod('google')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${loginMethod === 'google' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
          >
            Google
          </button>
          <button
            onClick={() => setLoginMethod('email')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${loginMethod === 'email' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
          >
            Email
          </button>
        </div>

        {loginMethod === 'google' ? (
          <div className="space-y-4">
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-stone-100 text-stone-900 py-4 px-6 rounded-2xl font-bold hover:bg-stone-50 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 group"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
              {loading ? 'Authenticating...' : 'Continue with Google'}
            </button>
            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-stone-100"></div>
              <span className="flex-shrink mx-4 text-[10px] font-black uppercase tracking-widest text-stone-300">OR</span>
              <div className="flex-grow border-t border-stone-100"></div>
            </div>
            <button
              onClick={() => setLoginMethod('email')}
              className="w-full flex items-center justify-center gap-3 bg-white border-2 border-stone-100 text-stone-900 py-4 px-6 rounded-2xl font-bold hover:bg-stone-50 transition-all shadow-sm active:scale-[0.98] group"
            >
              <Mail className="w-5 h-5 text-stone-400 group-hover:text-indigo-600 transition-colors" />
              Continue with Email
            </button>
          </div>
        ) : (
          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-11 pr-4 py-3.5 bg-stone-50 border border-stone-100 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-stone-400 ml-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3.5 bg-stone-50 border border-stone-100 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-stone-900 text-white py-4 px-6 rounded-2xl font-bold hover:bg-stone-800 transition-all shadow-lg active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'Processing...' : (isSignUp ? 'Register' : 'Sign In')}
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="flex flex-col gap-3 mt-4">
              <p className="text-center text-xs text-stone-500">
                {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-indigo-600 font-bold hover:underline"
                >
                  {isSignUp ? 'Sign In' : 'Sign Up'}
                </button>
              </p>
              <button
                type="button"
                onClick={() => setLoginMethod('google')}
                className="text-xs font-bold text-stone-400 hover:text-stone-600 transition-colors"
              >
                ← Back to Google Login
              </button>
            </div>
          </form>
        )}

        <div className="mt-10 pt-8 border-t border-stone-100 text-center">
          <div className="flex justify-center gap-4 mb-4">
            <div className="w-2 h-2 rounded-full bg-indigo-500" />
            <div className="w-2 h-2 rounded-full bg-purple-500" />
            <div className="w-2 h-2 rounded-full bg-pink-500" />
          </div>
          <p className="text-[10px] text-stone-400 uppercase tracking-[0.2em] font-black">Enterprise Grade Security</p>
        </div>
      </motion.div>
    </div>
  );
}

