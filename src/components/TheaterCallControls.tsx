import React, { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { MediaConnection } from 'peerjs';
import { Mic, MicOff, MonitorUp, MonitorOff, PhoneOff, Phone } from 'lucide-react';

export interface TheaterCallControlsProps {
  myPeerId: string;
  remotePeerIds: string[];
  /** Local or remote screen/cam → painted on the cinema screen */
  onTheaterStream: (stream: MediaStream | null, source: 'local' | 'remote') => void;
  /** someone started or stopped speaking: 'me' or the partner's id */
  onTalking: (who: string, talking: boolean) => void;
  onCallChange: (inCall: boolean) => void;
}

// Phone and tablet browsers can't capture the screen, so they share the camera instead
const canShareScreen =
  typeof navigator.mediaDevices?.getDisplayMedia === 'function' &&
  !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) &&
  !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function TheaterCallControls({
  myPeerId,
  remotePeerIds,
  onTheaterStream,
  onTalking,
  onCallChange,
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
    void mixer.current?.close();
    mixer.current = null;
    setSharing(false);
    onTheaterStream(null, 'local');
  }, [onTheaterStream]);

  const remoteShowing = useRef(false);
  const speaker = useRef<HTMLAudioElement | null>(null);
  const mixer = useRef<AudioContext | null>(null);
  const remoteVoice = useRef<MediaStream | null>(null);
  const receive = (remote: MediaStream) => {
    remoteVoice.current = remote;
    // play partner's voice and shared-tab sound
    speaker.current ??= new Audio();
    speaker.current.srcObject = remote;
    speaker.current.play().catch(() => setStatus('Click the page to hear sound'));
    document.addEventListener('click', () => void speaker.current?.play(), { once: true });
    if (remote.getVideoTracks().length > 0) {
      remoteShowing.current = true;
      onTheaterStream(remote, 'remote');
    } else if (remoteShowing.current) {
      remoteShowing.current = false;
      onTheaterStream(null, 'remote');
    }
  };

  // PeerJS can't add video to a live call, so place a fresh one
  const redial = (stream: MediaStream) => {
    for (const rid of remotePeerIds.filter(Boolean)) {
      callsRef.current.get(rid)?.close();
      const call = peerRef.current?.call(rid, stream);
      if (!call) continue;
      callsRef.current.set(rid, call);
      call.on('stream', receive);
      sharpen(call);
    }
  };

  // ask WebRTC to keep resolution and allow up to 6 Mbps
  const sharpen = (call: MediaConnection) => {
    window.setTimeout(async () => {
      const sender = call.peerConnection?.getSenders().find((x) => x.track?.kind === 'video');
      if (!sender) return;
      const params = sender.getParameters();
      params.degradationPreference = 'maintain-resolution';
      params.encodings?.forEach((e) => (e.maxBitrate = 6_000_000));
      await sender.setParameters(params).catch(() => {});
    }, 2000);
  };

  const hangUp = useCallback(() => {
    callsRef.current.forEach((c) => c.close());
    callsRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    stopScreenShare();
    if (speaker.current) speaker.current.srcObject = null;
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
          localStreamRef.current = await navigator.mediaDevices
            .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
            .catch(() => null); // without a mic you can still listen
        }
        call.answer(localStreamRef.current ?? undefined);
        callsRef.current.set(call.peer, call);
        setInCall(true);
        setStatus('In call');

        call.on('stream', receive);
        call.on('close', () => {
          if (callsRef.current.get(call.peer) === call) callsRef.current.delete(call.peer);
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
        call.on('stream', receive);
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
      const display = canShareScreen
        ? await navigator.mediaDevices.getDisplayMedia({
            video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
            audio: true,
          })
        : await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          });
      screenStreamRef.current = display;
      setSharing(true);
      // Paint local share on cinema immediately
      onTheaterStream(display, 'local');

      display.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopScreenShare();
        if (localStreamRef.current) redial(localStreamRef.current);
      });

      // a mic track is needed so the call can fall back to audio afterwards
      localStreamRef.current ??= await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);

      const mic = localStreamRef.current;
      const outbound = new MediaStream([
        ...display.getVideoTracks(),
      ]);
      // a call carries one audio track, so mix tab sound with the microphone
      if (display.getAudioTracks().length) {
        const ctx = new AudioContext();
        mixer.current = ctx;
        const mix = ctx.createMediaStreamDestination();
        for (const src of [display, mic]) {
          if (src?.getAudioTracks().length) ctx.createMediaStreamSource(src).connect(mix);
        }
        outbound.addTrack(mix.stream.getAudioTracks()[0]);
      } else {
        mic?.getAudioTracks().forEach((t) => outbound.addTrack(t));
      }
      const noTabSound = canShareScreen && !display.getAudioTracks().length;

      redial(outbound);
      setInCall(true);
      setStatus(
        noTabSound
          ? 'No tab sound: reshare with audio on'
          : canShareScreen ? 'Sharing → theater screen' : 'Camera → theater screen'
      );
    } catch (err) {
      console.warn('Share failed', err);
      setStatus(
        canShareScreen ? 'Screen share cancelled or blocked' : 'Allow camera access to share'
      );
    }
  };

  const shareRef = useRef(startScreenShare);
  shareRef.current = startScreenShare;
  useEffect(() => {
    const go = () => canShareScreen && !screenStreamRef.current && void shareRef.current();
    window.addEventListener('theater-share', go);
    return () => window.removeEventListener('theater-share', go);
  }, []);

  // lip-sync: measure how loud each voice is, all inside the browser
  const partnerId = remotePeerIds[0];
  useEffect(() => {
    if (!inCall) return;
    const ctx = new AudioContext();
    void ctx.resume();
    const meters = new Map<string, { stream: MediaStream; analyser: AnalyserNode }>();
    const data = new Uint8Array(256);
    const listen = (who: string, stream: MediaStream | null) => {
      if (!stream?.getAudioTracks().length) return onTalking(who, false);
      let meter = meters.get(who);
      if (meter?.stream !== stream) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        meter = { stream, analyser };
        meters.set(who, meter);
      }
      meter.analyser.getByteTimeDomainData(data);
      const loudness = Math.sqrt(data.reduce((sum, v) => sum + (v - 128) ** 2, 0) / data.length);
      onTalking(who, loudness > 4);
    };
    const timer = window.setInterval(() => {
      listen('me', localStreamRef.current);
      // a shared screen carries movie sound, which shouldn't move the mouth
      const remote = remoteVoice.current;
      if (partnerId) listen(partnerId, remote?.getVideoTracks().length ? null : remote);
    }, 100);
    return () => {
      window.clearInterval(timer);
      void ctx.close();
      onTalking('me', false);
      if (partnerId) onTalking(partnerId, false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCall, partnerId]);

  // the toolbar's Call button works from any room
  const toggleRef = useRef(() => {});
  toggleRef.current = () => (inCall ? hangUp() : void startCall());
  useEffect(() => {
    const toggle = () => toggleRef.current();
    window.addEventListener('cozy-call', toggle);
    return () => window.removeEventListener('cozy-call', toggle);
  }, []);
  useEffect(() => {
    onCallChange(inCall);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCall]);

  // connect voice when the partner arrives after you joined
  const partners = remotePeerIds.join();
  useEffect(() => {
    const mic = localStreamRef.current;
    if (!inCall || !mic || screenStreamRef.current) return;
    if (remotePeerIds.some((r) => r && !callsRef.current.has(r))) redial(mic);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partners, inCall]);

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
            <MonitorUp className="w-3.5 h-3.5" /> {canShareScreen ? 'Share to screen' : 'Share camera'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              stopScreenShare();
              if (localStreamRef.current) redial(localStreamRef.current);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono bg-amber-900 text-amber-100 hover:bg-amber-800"
          >
            <MonitorOff className="w-3.5 h-3.5" /> Stop share
          </button>
        )}
      </div>
      <p className="text-[10px] text-amber-100/60 font-mono leading-snug px-1">
        {canShareScreen ? 'Screen share' : 'Your camera'} appears on the cinema screen in the Theater.
        Your partner sees it when both are in the house.
      </p>
    </div>
  );
}
