import React, { useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
import { auth, db, OperationType, handleFirestoreError } from '../firebase';
import { doc, onSnapshot, updateDoc, deleteDoc, collection, query, where, getDocs, getDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Maximize, Minimize } from 'lucide-react';

interface Props {
  callId: string;
  onEnd: () => void;
}

export default function VideoCall({ callId, onEnd }: Props) {
  const [peer, setPeer] = useState<Peer | null>(null);
  const [myStream, setMyStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callStatus, setCallStatus] = useState<'connecting' | 'ringing' | 'active' | 'ended'>('connecting');
  
  const [error, setError] = useState<string | null>(null);
  
  const myVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerInstance = useRef<Peer | null>(null);
  const currentCall = useRef<any>(null);

  useEffect(() => {
    let stream: MediaStream;

    const initCall = async () => {
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch (mediaErr) {
          setError('Could not access camera or microphone. Please ensure permissions are granted.');
          return;
        }
        setMyStream(stream);
        if (myVideoRef.current) myVideoRef.current.srcObject = stream;

        const newPeer = new Peer();
        peerInstance.current = newPeer;
        setPeer(newPeer);

        newPeer.on('error', (err) => {
          console.error('Peer error:', err);
          setError(`Connection error: ${err.type}`);
        });

        newPeer.on('open', (id) => {
          console.log('My peer ID is: ' + id);
          // Update call document with peer ID
          const updatePeerId = async () => {
            const callRef = doc(db, 'calls', callId);
            const callSnap = await getDoc(callRef);
            if (callSnap.exists()) {
              const data = callSnap.data();
              if (data.callerId === auth.currentUser?.uid) {
                await updateDoc(callRef, { peerId: id });
              } else if (data.receiverId === auth.currentUser?.uid) {
                await updateDoc(callRef, { receiverPeerId: id });
              }
            }
          };
          updatePeerId();
        });

        newPeer.on('call', (incomingCall) => {
          incomingCall.answer(stream);
          incomingCall.on('stream', (remoteStream) => {
            setRemoteStream(remoteStream);
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
            setCallStatus('active');
          });
          currentCall.current = incomingCall;
        });

        // Listen for call status changes in Firestore
        const unsubscribe = onSnapshot(doc(db, 'calls', callId), (snapshot) => {
          if (!snapshot.exists()) {
            handleEndCall();
            return;
          }
          const data = snapshot.data();
          setCallStatus(data.status);

          if (data.status === 'ringing' && data.callerId !== auth.currentUser?.uid) {
            // We are the receiver, we should have received a peerId to call back if needed
            // But PeerJS 'call' event handles the incoming call.
          }

          if (data.status === 'active' && data.callerId === auth.currentUser?.uid && !currentCall.current) {
            // If we are caller and receiver answered, we might need to initiate if not already done
            // Actually PeerJS caller initiates.
          }
          
          if (data.status === 'ended') {
            handleEndCall();
          }
        });

        return unsubscribe;
      } catch (err) {
        console.error('Failed to get local stream', err);
      }
    };

    const unsubscribePromise = initCall();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (peerInstance.current) {
        peerInstance.current.destroy();
      }
      unsubscribePromise.then(unsub => unsub && unsub());
    };
  }, [callId]);

  // Helper to initiate call if we are the caller and have the remote peer ID
  useEffect(() => {
    if (callStatus === 'ringing' && peer && myStream) {
      const unsub = onSnapshot(doc(db, 'calls', callId), (snapshot) => {
        const data = snapshot.data();
        if (data && data.callerId === auth.currentUser?.uid && data.receiverPeerId) {
          const call = peer.call(data.receiverPeerId, myStream);
          call.on('stream', (remoteStream) => {
            setRemoteStream(remoteStream);
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
            updateDoc(doc(db, 'calls', callId), { status: 'active' });
          });
          currentCall.current = call;
        }
      });
      return unsub;
    }
  }, [callStatus, peer, myStream, callId]);

  const handleEndCall = async () => {
    try {
      await updateDoc(doc(db, 'calls', callId), { status: 'ended' });
      setTimeout(async () => {
        await deleteDoc(doc(db, 'calls', callId));
      }, 2000);
    } catch (e) {}
    onEnd();
  };

  const toggleMute = () => {
    if (myStream) {
      myStream.getAudioTracks()[0].enabled = isMuted;
      setIsMuted(!isMuted);
    }
  };

  const toggleVideo = () => {
    if (myStream) {
      myStream.getVideoTracks()[0].enabled = isVideoOff;
      setIsVideoOff(!isVideoOff);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-stone-950 flex flex-col items-center justify-center p-4 md:p-8">
      <div className="relative w-full max-w-6xl aspect-video bg-stone-900 rounded-[3rem] overflow-hidden shadow-2xl border border-white/5">
        {/* Error State */}
        {error && (
          <div className="absolute inset-0 z-50 bg-stone-900 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
              <PhoneOff className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-black text-white mb-4">Call Error</h3>
            <p className="text-stone-400 font-medium max-w-md mb-8">{error}</p>
            <button 
              onClick={handleEndCall}
              className="px-8 py-4 bg-red-600 text-white rounded-2xl font-black hover:bg-red-700 transition-all"
            >
              Close Call
            </button>
          </div>
        )}

        {/* Remote Video (Main) */}
        <video 
          ref={remoteVideoRef} 
          autoPlay 
          playsInline 
          className="w-full h-full object-cover"
        />
        
        {!remoteStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white space-y-4">
            <div className="w-20 h-20 bg-stone-800 rounded-full flex items-center justify-center animate-pulse">
              <Video className="w-10 h-10 text-stone-500" />
            </div>
            <p className="text-xl font-black tracking-tight uppercase opacity-50">
              {callStatus === 'ringing' ? 'Ringing...' : 'Connecting...'}
            </p>
          </div>
        )}

        {/* Local Video (PIP) */}
        <div className="absolute bottom-8 right-8 w-48 md:w-64 aspect-video bg-stone-800 rounded-2xl overflow-hidden border-2 border-white/10 shadow-2xl">
          <video 
            ref={myVideoRef} 
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover"
          />
          {isVideoOff && (
            <div className="absolute inset-0 bg-stone-900 flex items-center justify-center">
              <VideoOff className="w-8 h-8 text-stone-600" />
            </div>
          )}
        </div>

        {/* Controls Overlay */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 px-8 py-4 bg-white/10 backdrop-blur-2xl rounded-3xl border border-white/10">
          <button 
            onClick={toggleMute}
            className={`p-4 rounded-2xl transition-all ${isMuted ? 'bg-red-500 text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {isMuted ? <MicOff /> : <Mic />}
          </button>
          
          <button 
            onClick={toggleVideo}
            className={`p-4 rounded-2xl transition-all ${isVideoOff ? 'bg-red-500 text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {isVideoOff ? <VideoOff /> : <Video />}
          </button>

          <div className="w-px h-8 bg-white/10 mx-2" />

          <button 
            onClick={handleEndCall}
            className="p-4 bg-red-600 text-white rounded-2xl hover:bg-red-700 transition-all shadow-xl shadow-red-900/20"
          >
            <PhoneOff />
          </button>
        </div>

        {/* Status Badge */}
        <div className="absolute top-8 left-8 px-4 py-2 bg-black/40 backdrop-blur-md rounded-full border border-white/10 flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${callStatus === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
          <span className="text-[10px] font-black text-white uppercase tracking-widest">
            {callStatus}
          </span>
        </div>
      </div>
    </div>
  );
}
