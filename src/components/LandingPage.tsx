import React from 'react';
import { motion } from 'motion/react';
import { 
  Sparkles, 
  Video, 
  ShieldAlert, 
  Users, 
  FileText, 
  ArrowRight,
  Heart,
  Stethoscope,
  Activity
} from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
}

export default function LandingPage({ onGetStarted }: LandingPageProps) {
  const features = [
    {
      title: "AI Symptom Analysis",
      description: "Get instant, AI-powered guidance on your symptoms and immediate first-aid steps.",
      icon: Sparkles,
      color: "bg-indigo-100 text-indigo-600"
    },
    {
      title: "Video Consultations",
      description: "Connect with qualified doctors in real-time from the comfort of your home.",
      icon: Video,
      color: "bg-emerald-100 text-emerald-600"
    },
    {
      title: "Emergency SOS",
      description: "One-tap emergency alerts that notify your family, ASHA workers, and nearby doctors.",
      icon: ShieldAlert,
      color: "bg-red-100 text-red-600"
    },
    {
      title: "ASHA Integration",
      description: "Direct connection with local ASHA workers for community-based healthcare support.",
      icon: Users,
      color: "bg-amber-100 text-amber-600"
    },
    {
      title: "Digital Records",
      description: "Securely store and access your medical history, prescriptions, and lab reports.",
      icon: FileText,
      color: "bg-blue-100 text-blue-600"
    },
    {
      title: "Health Monitoring",
      description: "Track your vitals and receive personalized health insights and reminders.",
      icon: Activity,
      color: "bg-rose-100 text-rose-600"
    }
  ];

  const quotes = [
    {
      text: "The SOS feature is a literal lifesaver. It gives me peace of mind knowing help is just a tap away.",
      author: "Rajesh Kumar",
      role: "Patient"
    },
    {
      text: "This platform empowers us ASHA workers to provide better care to our community with real-time doctor support.",
      author: "Sunita Devi",
      role: "ASHA Worker"
    },
    {
      text: "The AI-driven insights help me prioritize urgent cases and provide more efficient consultations.",
      author: "Dr. Anjali Sharma",
      role: "General Physician"
    }
  ];

  return (
    <div className="min-h-screen bg-stone-50 font-sans selection:bg-indigo-100">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-2 rounded-xl">
                <Heart className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-black tracking-tight text-stone-900 uppercase">RuralHealth AI</span>
            </div>
            <button 
              onClick={onGetStarted}
              className="bg-stone-900 text-white px-6 py-2 rounded-full font-bold hover:bg-stone-800 transition-all active:scale-95"
            >
              Login
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-5xl md:text-7xl font-black text-stone-900 leading-[1.1] tracking-tight mb-8">
              Healthcare for Every <br />
              <span className="text-indigo-600 italic font-serif">Village, Every Heart.</span>
            </h1>
            <p className="text-xl text-stone-600 max-w-2xl mx-auto mb-10 font-medium">
              Bridging the gap between rural communities and quality healthcare through AI-powered diagnostics and real-time connectivity.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button 
                onClick={onGetStarted}
                className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black text-lg hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 flex items-center justify-center gap-2 group"
              >
                Get Started Now
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <button className="bg-white text-stone-900 border-2 border-stone-200 px-8 py-4 rounded-2xl font-black text-lg hover:bg-stone-50 transition-all">
                Watch Demo
              </button>
            </div>
          </motion.div>

          {/* Hero Image / Illustration */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.8 }}
            className="mt-20 relative"
          >
            <div className="absolute inset-0 bg-indigo-200 blur-[120px] opacity-30 rounded-full" />
            <img 
              src="https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&q=80&w=2070" 
              alt="Healthcare professionals" 
              className="relative rounded-[2rem] shadow-2xl border-8 border-white w-full max-w-5xl mx-auto object-cover aspect-[21/9]"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-20">
            <h2 className="text-3xl md:text-5xl font-black text-stone-900 mb-4">Powerful Features</h2>
            <p className="text-stone-600 font-medium">Everything you need for comprehensive rural healthcare.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                whileHover={{ y: -5 }}
                className="p-8 rounded-[2rem] bg-stone-50 border border-stone-100 hover:border-indigo-200 transition-all"
              >
                <div className={`${feature.color} w-14 h-14 rounded-2xl flex items-center justify-center mb-6`}>
                  <feature.icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-black text-stone-900 mb-3">{feature.title}</h3>
                <p className="text-stone-600 leading-relaxed font-medium">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Quotes / Testimonials */}
      <section className="py-24 bg-indigo-600 overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute top-10 left-10 w-64 h-64 border-4 border-white rounded-full" />
          <div className="absolute bottom-10 right-10 w-96 h-96 border-4 border-white rounded-full" />
        </div>
        <div className="max-w-7xl mx-auto px-4 relative">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-black text-white mb-4 italic font-serif">Voices of Impact</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {quotes.map((quote, index) => (
              <div key={index} className="bg-white/10 backdrop-blur-lg p-8 rounded-[2rem] border border-white/20">
                <p className="text-white text-lg font-medium mb-8 leading-relaxed italic">
                  "{quote.text}"
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                    <Users className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-white font-black">{quote.author}</h4>
                    <p className="text-white/60 text-sm font-bold uppercase tracking-wider">{quote.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-stone-50">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="bg-white p-12 md:p-20 rounded-[3rem] shadow-xl border border-stone-200 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-50 rounded-full -mr-20 -mt-20" />
            <h2 className="text-4xl md:text-6xl font-black text-stone-900 mb-8 leading-tight">
              Ready to transform <br />
              <span className="text-indigo-600">rural healthcare?</span>
            </h2>
            <button 
              onClick={onGetStarted}
              className="bg-indigo-600 text-white px-12 py-5 rounded-2xl font-black text-xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 active:scale-95"
            >
              Join RuralHealth AI Today
            </button>
            <p className="mt-8 text-stone-500 font-bold uppercase tracking-widest text-sm">
              Free for patients and ASHA workers
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-stone-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <Heart className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-black tracking-tight text-stone-900 uppercase">RuralHealth AI</span>
          </div>
          <p className="text-stone-500 font-medium">© 2026 RuralHealth AI. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="#" className="text-stone-400 hover:text-indigo-600 transition-colors"><Users className="w-5 h-5" /></a>
            <a href="#" className="text-stone-400 hover:text-indigo-600 transition-colors"><ShieldAlert className="w-5 h-5" /></a>
            <a href="#" className="text-stone-400 hover:text-indigo-600 transition-colors"><Stethoscope className="w-5 h-5" /></a>
          </div>
        </div>
      </footer>
    </div>
  );
}
