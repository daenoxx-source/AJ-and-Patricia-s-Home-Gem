import React, { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { MediaConnection } from 'peerjs';
import { Mic, MicOff, MonitorUp, MonitorOff, PhoneOff, Phone } from 'lucide-react';

export interface TheaterCallControlsProps {
  myPeerId: string;
  remotePeerIds: string[];
  /** Local or remote screen/cam → painted on the cinema screen */
  onTheaterStream: (stream: MediaStream | null, source: 'local' | 'remote') => void;
}

export function TheaterCallControls({
  myPeerId,
  remotePeerIds,
  onTheaterStream,
}: TheaterCallControlsProps) {
  const peerRef = useRef<Peer | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const callsRef = useRef<Map<string, MediaConnection>>(new Map());

  const [ready, setReady] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState('Connecting…');

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setSharing(false);
    onTheaterStream(null, 'local');
  }, [onTheaterStream]);

  const hangUp = useCallback(() => {
    callsRef.current.forEach((c) => c.close());
    callsRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    stopScreenShare();
    setInCall(false);
    setStatus('Call ended');
  }, [stopScreenShare]);

  useEffect(() => {
    const peer = new Peer(myPeerId, { debug: 1 });
    peerRef.current = peer;

    peer.on('open', () => {
      setReady(true);
      setStatus('Ready');
    });

    peer.on('error', (err) => {
      console.warn('Peer error', err);
      setStatus(String(err.type || 'Peer error'));
    });

    peer.on('call', async (call) => {
      try {
        if (!localStreamRef.current) {
          localStreamRef.current = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
        }
        call.answer(localStreamRef.current);
        callsRef.current.set(call.peer, call);
        setInCall(true);
        setStatus('In call');

        call.on('stream', (remote) => {
          if (remote.getVideoTracks().length > 0) {
            onTheaterStream(remote, 'remote');
          }
        });
        call.on('close', () => {
          callsRef.current.delete(call.peer);
          if (callsRef.current.size === 0) setInCall(false);
        });
      } catch {
        setStatus('Mic permission denied');
      }
    });

    return () => {
      hangUp();
      peer.destroy();
      peerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myPeerId]);

  const startCall = async () => {
    if (!peerRef.current || !ready) return;
    try {
      if (!localStreamRef.current) {
        localStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
      }
      const targets = remotePeerIds.filter(Boolean);
      if (targets.length === 0) {
        setStatus('Waiting for partner…');
        setInCall(true);
        return;
      }
      for (const rid of targets) {
        if (callsRef.current.has(rid)) continue;
        const call = peerRef.current.call(rid, localStreamRef.current);
        callsRef.current.set(rid, call);
        call.on('stream', (remote) => {
          if (remote.getVideoTracks().length > 0) {
            onTheaterStream(remote, 'remote');
          }
        });
        call.on('close', () => {
          callsRef.current.delete(rid);
          if (callsRef.current.size === 0) setInCall(false);
        });
      }
      setInCall(true);
      setStatus('In call');
    } catch {
      setStatus('Mic permission denied');
    }
  };

  const toggleMute = () => {
    const tracks = localStreamRef.current?.getAudioTracks() ?? [];
    const next = !muted;
    tracks.forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
  };

  const startScreenShare = async () => {
    if (!peerRef.current) return;
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 },
        audio: false,
      });
      screenStreamRef.current = display;
      setSharing(true);
      // Paint local share on cinema immediately
      onTheaterStream(display, 'local');

      display.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopScreenShare();
      });

      const mic = localStreamRef.current;
      const outbound = new MediaStream([
        ...display.getVideoTracks(),
        ...(mic?.getAudioTracks() ?? []),
      ]);

      const targets = remotePeerIds.filter(Boolean);
      for (const rid of targets) {
        const existing = callsRef.current.get(rid);
        if (existing) {
          const pc = (existing as MediaConnection & { peerConnection?: RTCPeerConnection })
            .peerConnection;
          const senders = pc?.getSenders?.() ?? [];
          const videoSender = senders.find((s) => s.track?.kind === 'video');
          const track = display.getVideoTracks()[0];
          if (videoSender && track) {
            await videoSender.replaceTrack(track);
          } else if (track && pc) {
            pc.addTrack(track, outbound);
          }
        } else if (peerRef.current) {
          const call = peerRef.current.call(rid, outbound);
          callsRef.current.set(rid, call);
          call.on('stream', (remote) => {
            if (remote.getVideoTracks().length > 0) {
              onTheaterStream(remote, 'remote');
            }
          });
        }
      }
      setInCall(true);
      setStatus('Sharing → theater screen');
    } catch {
      setStatus('Screen share cancelled');
    }
  };

  return (
    <div className="bg-[#1e1b18]/95 border border-purple-400/40 rounded-2xl p-3 shadow-2xl w-64 space-y-2">
      <div className="text-[11px] font-mono text-purple-200 px-1">
        Theater &amp; Call · {status}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {!inCall ? (
          <button
            type="button"
            onClick={startCall}
            disabled={!ready}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono bg-purple-600 text-white hover:bg-purple-500 disabled:opacity-40"
          >
            <Phone className="w-3.5 h-3.5" /> Join call
          </button>
        ) : (
          <button
            type="button"
            onClick={hangUp}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono bg-rose-700 text-white hover:bg-rose-600"
          >
            <PhoneOff className="w-3.5 h-3.5" /> Hang up
          </button>
        )}
        <button
          type="button"
          onClick={toggleMute}
          disabled={!localStreamRef.current && !inCall}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono text-amber-100 hover:bg-white/10 disabled:opacity-40"
        >
          {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          {muted ? 'Unmute' : 'Mute'}
        </button>
        {!sharing ? (
          <button
            type="button"
            onClick={startScreenShare}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono bg-amber-500 text-[#1e1b18] font-bold hover:bg-amber-400"
          >
            <MonitorUp className="w-3.5 h-3.5" /> Share to screen
          </button>
        ) : (
          <button
            type="button"
            onClick={stopScreenShare}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono bg-amber-900 text-amber-100 hover:bg-amber-800"
          >
            <MonitorOff className="w-3.5 h-3.5" /> Stop share
          </button>
        )}
      </div>
      <p className="text-[10px] text-amber-100/60 font-mono leading-snug px-1">
        Screen share appears on the cinema screen in the Theater. Your partner sees it when both
        are in the call.
      </p>
    </div>
  );
}
