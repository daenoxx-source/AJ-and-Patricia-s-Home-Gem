import React, { useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
import { Mic, MicOff, MonitorUp, PhoneCall, PhoneOff } from 'lucide-react';

interface TheaterCallControlsProps {
  myPeerId: string;
  remotePeerIds: string[];
}

export const TheaterCallControls: React.FC<TheaterCallControlsProps> = ({ myPeerId, remotePeerIds }) => {
  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const peer = new Peer(myPeerId || undefined);
    peerRef.current = peer;

    peer.on('call', (call) => {
      if (audioStreamRef.current) {
        call.answer(audioStreamRef.current);
      } else {
        call.answer();
      }
      call.on('stream', (stream) => {
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
          remoteVideoRef.current.play().catch(() => {});
        }
      });
    });

    return () => {
      peer.destroy();
      audioStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [myPeerId]);

  const toggleVoiceCall = async () => {
    if (inCall) {
      audioStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
      setInCall(false);
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    audioStreamRef.current = stream;
    setInCall(true);

    remotePeerIds.forEach((targetId) => {
      const call = peerRef.current?.call(targetId, stream);
      call?.on('stream', (remoteStream) => {
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
          remoteVideoRef.current.play().catch(() => {});
        }
      });
    });
  };

  const toggleMute = () => {
    if (!audioStreamRef.current) return;
    audioStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = muted;
    });
    setMuted(!muted);
  };

  const shareScreen = async () => {
    const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = displayStream;
      localVideoRef.current.play().catch(() => {});
    }
    setSharing(true);

    remotePeerIds.forEach((targetId) => {
      peerRef.current?.call(targetId, displayStream);
    });

    displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
      setSharing(false);
    });
  };

  return (
    <div className="bg-[#161322]/95 border border-purple-400/30 rounded-2xl p-3 space-y-2.5 w-72 shadow-2xl">
      <div className="flex items-center justify-between text-xs font-mono text-purple-200">
        <span>Theater Cinema (PeerJS)</span>
        <span className="text-[10px] text-emerald-300">{sharing ? 'LIVE SHARE' : inCall ? 'VOICE ON' : 'READY'}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <video ref={localVideoRef} muted playsInline className="w-full h-20 bg-black rounded-lg object-cover" />
        <video ref={remoteVideoRef} playsInline className="w-full h-20 bg-black rounded-lg object-cover" />
      </div>
      <div className="flex items-center gap-1.5">
        <button
          onClick={toggleVoiceCall}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-mono ${inCall ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}
        >
          {inCall ? <PhoneOff className="w-3.5 h-3.5" /> : <PhoneCall className="w-3.5 h-3.5" />}
          {inCall ? 'Leave' : 'Call'}
        </button>
        <button
          onClick={toggleMute}
          className="p-1.5 rounded-lg bg-white/10 text-amber-100 hover:bg-white/20"
          title="Mute/Unmute"
        >
          {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          onClick={shareScreen}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-mono"
        >
          <MonitorUp className="w-3.5 h-3.5" /> Share
        </button>
      </div>
    </div>
  );
};
