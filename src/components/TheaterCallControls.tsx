import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { MediaConnection } from 'peerjs';
import { Mic, MicOff, MonitorUp, MonitorOff, PhoneOff, Phone, Video, VideoOff } from 'lucide-react';

/** what each side tells the other about its call */
export interface MediaState {
  joined: boolean;
  screen: boolean;
  cam: boolean;
}

export interface TheaterCallControlsProps {
  myPeerId: string;
  remotePeerIds: string[];
  /** full panel; otherwise only a small bar during a call */
  expanded: boolean;
  partnerMedia: MediaState | null;
  onMedia: (media: MediaState) => void;
  /** Local or remote screen → painted on the cinema screen */
  onTheaterStream: (stream: MediaStream | null, source: 'local' | 'remote') => void;
  /** someone started or stopped speaking: 'me' or the partner's id */
  onTalking: (who: string, talking: boolean) => void;
  onCallChange: (inCall: boolean) => void;
}

// Phone and tablet browsers can't capture the screen
export const canShareScreen =
  typeof navigator.mediaDevices?.getDisplayMedia === 'function' &&
  !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) &&
  !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** a black video track that holds a place until there is a real one */
function blankVideo() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  canvas.getContext('2d')?.fillRect(0, 0, 16, 16);
  return canvas.captureStream(1).getVideoTracks()[0];
}

const button =
  'flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs font-mono disabled:opacity-40';

function VideoTile({ stream, label, mirror }: { stream: MediaStream; label: string; mirror?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.srcObject = stream;
    void ref.current.play().catch(() => {});
  }, [stream]);
  return (
    <figure className="relative">
      <video
        ref={ref}
        muted
        autoPlay
        playsInline
        className={`w-full aspect-video object-contain bg-black rounded-lg border border-amber-400/40 ${mirror ? '-scale-x-100' : ''}`}
      />
      <figcaption className="absolute left-1 bottom-1 px-1 rounded bg-black/60 text-[10px] font-mono text-amber-100">
        {label}
      </figcaption>
    </figure>
  );
}

/**
 * One connection carries three tracks from the start: voice, screen, camera.
 * Turning things on and off swaps a track, so the call is never redialled.
 */
export function TheaterCallControls(props: TheaterCallControlsProps) {
  const { myPeerId, expanded, partnerMedia, onTalking } = props;
  const partnerId = props.remotePeerIds[0] ?? '';
  // handlers below live as long as the connection, so they read the latest props from here
  const latest = useRef(props);
  latest.current = props;

  const peerRef = useRef<Peer | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const callMeta = useRef({ outgoing: false, at: 0, retries: 0 });
  const pendingRef = useRef<MediaConnection | null>(null);
  const joinedRef = useRef(false);
  const readyRef = useRef(false);
  const wantJoin = useRef(false);

  const micRef = useRef<MediaStream | null>(null);
  const camRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);
  const mixRef = useRef<{ ctx: AudioContext; track: MediaStreamTrack } | null>(null);
  const spare = useRef<{ ctx: AudioContext; audio: MediaStreamTrack; screen: MediaStreamTrack; cam: MediaStreamTrack } | null>(null);
  const speaker = useRef<HTMLAudioElement | null>(null);
  const remoteVoice = useRef<MediaStream | null>(null);
  const remoteShowing = useRef(false);
  const partnerWasIn = useRef(false);

  const [inCall, setInCall] = useState(false);
  const [incoming, setIncoming] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<{ screen: MediaStream; cam: MediaStream } | null>(null);
  const [status, setStatus] = useState('Not in a call');
  const [notice, setNotice] = useState('');
  const [smallVideo, setSmallVideo] = useState(false);

  const announce = () =>
    latest.current.onMedia({ joined: joinedRef.current, screen: !!screenRef.current, cam: !!camRef.current });

  const spares = () => {
    if (!spare.current) {
      const ctx = new AudioContext();
      spare.current = {
        ctx,
        audio: ctx.createMediaStreamDestination().stream.getAudioTracks()[0],
        screen: blankVideo(),
        cam: blankVideo(),
      };
    }
    return spare.current;
  };

  const tracks = () => [
    mixRef.current?.track ?? micRef.current?.getAudioTracks()[0] ?? spares().audio,
    screenRef.current?.getVideoTracks()[0] ?? spares().screen,
    camRef.current?.getVideoTracks()[0] ?? spares().cam,
  ];

  const applyTracks = () => {
    const pc = callRef.current?.peerConnection;
    if (!pc) return;
    const next = tracks();
    pc.getTransceivers().forEach((t, i) => {
      if (next[i] && t.sender.track !== next[i]) void t.sender.replaceTrack(next[i]).catch(() => {});
    });
    // keep a shared screen sharp
    const sender = pc.getTransceivers()[1]?.sender;
    if (sender && screenRef.current) {
      const params = sender.getParameters();
      params.degradationPreference = 'maintain-resolution';
      params.encodings?.forEach((e) => (e.maxBitrate = 4_000_000));
      void sender.setParameters(params).catch(() => {});
    }
  };

  const clearRemote = () => {
    if (speaker.current) speaker.current.srcObject = null;
    remoteVoice.current = null;
    setRemote(null);
  };

  const dropCall = () => {
    const call = callRef.current;
    callRef.current = null;
    call?.close();
    clearRemote();
  };

  const hear = () => void speaker.current?.play().catch(() => setNotice('Tap anywhere to hear sound'));

  /** follow the connection and say what is really happening */
  const watch = (call: MediaConnection) => {
    const pc = call.peerConnection;
    if (!pc) return void window.setTimeout(() => callRef.current === call && watch(call), 200);
    const update = () => {
      if (callRef.current !== call) return;
      const state = pc.connectionState;
      if (state === 'connected') {
        callMeta.current.retries = 0;
        setStatus('Connected');
        const [voice, screen, cam] = pc.getTransceivers().map((t) => t.receiver.track);
        speaker.current ??= new Audio();
        remoteVoice.current = new MediaStream([voice]);
        speaker.current.srcObject = remoteVoice.current;
        hear();
        setRemote({ screen: new MediaStream([screen]), cam: new MediaStream([cam]) });
        applyTracks();
      } else if (state === 'disconnected') setStatus('Reconnecting…');
      else if (state === 'failed') {
        const retries = callMeta.current.retries;
        dropCall();
        if (retries >= 3) return setStatus('Could not connect. Hang up and try again');
        callMeta.current.retries = retries + 1;
        setStatus('Reconnecting…');
        // only one side redials
        if (myPeerId < call.peer) window.setTimeout(() => joinedRef.current && !callRef.current && dial(), 2000);
      } else if (state === 'connecting' || state === 'new') setStatus('Connecting…');
    };
    pc.addEventListener('connectionstatechange', update);
    update();
  };

  const adopt = (call: MediaConnection, outgoing: boolean) => {
    const old = callRef.current;
    callRef.current = call;
    callMeta.current = { outgoing, at: Date.now(), retries: callMeta.current.retries };
    old?.close();
    call.on('close', () => {
      if (callRef.current !== call) return;
      callRef.current = null;
      clearRemote();
      if (joinedRef.current) setStatus('Participant disconnected');
    });
    call.on('stream', () => {});
    watch(call);
  };

  function dial() {
    const rid = latest.current.remotePeerIds[0];
    if (!peerRef.current || !rid || !joinedRef.current) return setStatus('Waiting for your partner…');
    const call = peerRef.current.call(rid, new MediaStream(tracks()));
    if (!call) return setStatus('Could not connect');
    setStatus('Connecting…');
    adopt(call, true);
  }

  const answer = (call: MediaConnection) => {
    pendingRef.current = null;
    setIncoming(false);
    call.answer(new MediaStream(tracks()));
    setStatus('Connecting…');
    adopt(call, false);
  };

  const getMic = async () => {
    try {
      micRef.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      setNotice('');
      setMuted(false);
    } catch {
      setNotice('Microphone unavailable. You can still listen');
      setMuted(true);
    }
    // hung up while the browser was still asking
    if (!joinedRef.current) {
      micRef.current?.getTracks().forEach((t) => t.stop());
      micRef.current = null;
    }
  };

  const join = async () => {
    if (joinedRef.current) return;
    if (!readyRef.current) {
      wantJoin.current = true;
      setStatus('Connecting…');
      return;
    }
    joinedRef.current = true;
    setInCall(true);
    setStatus('Connecting…');
    void spares().ctx.resume();
    await getMic();
    if (!joinedRef.current) return;
    announce();
    if (pendingRef.current) answer(pendingRef.current);
    else if (!callRef.current) dial();
  };

  const stopShare = useCallback(() => {
    if (!screenRef.current) return;
    screenRef.current.getTracks().forEach((t) => t.stop());
    screenRef.current = null;
    void mixRef.current?.ctx.close();
    mixRef.current = null;
    applyTracks();
    setSharing(false);
    announce();
    latest.current.onTheaterStream(null, 'local');
  }, []);

  const stopCam = () => {
    camRef.current?.getTracks().forEach((t) => t.stop());
    camRef.current = null;
    setCamStream(null);
    applyTracks();
    announce();
  };

  const hangUp = () => {
    joinedRef.current = false;
    wantJoin.current = false;
    stopShare();
    stopCam();
    dropCall();
    pendingRef.current?.close();
    pendingRef.current = null;
    micRef.current?.getTracks().forEach((t) => t.stop());
    micRef.current = null;
    remoteShowing.current = false;
    latest.current.onTheaterStream(null, 'remote');
    setIncoming(false);
    setInCall(false);
    setMuted(false);
    setNotice('');
    setStatus('Not in a call');
    announce();
  };

  const toggleMute = async () => {
    if (!micRef.current) {
      await getMic();
      applyTracks();
      return;
    }
    const next = !muted;
    micRef.current.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  };

  const toggleCam = async () => {
    if (camRef.current) return stopCam();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { max: 24 }, facingMode: 'user' },
      });
      if (!joinedRef.current) return stream.getTracks().forEach((t) => t.stop());
      camRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener('ended', stopCam);
      setCamStream(stream);
      setNotice('');
      applyTracks();
      announce();
    } catch {
      setNotice('Camera unavailable');
    }
  };

  const startShare = async () => {
    if (screenRef.current) return;
    if (!canShareScreen) return setNotice("This phone or tablet browser can't share its screen. Share from a computer");
    if (latest.current.partnerMedia?.screen) return setNotice('Your partner is sharing now');
    let display: MediaStream;
    try {
      // must be asked for straight from the tap, before anything else
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
        audio: true,
      });
    } catch {
      return setNotice('Screen share cancelled or blocked');
    }
    await join();
    if (!joinedRef.current) return display.getTracks().forEach((t) => t.stop());
    screenRef.current = display;
    display.getVideoTracks()[0]?.addEventListener('ended', stopShare);
    // one audio track per call, so mix the tab's sound with the microphone
    if (display.getAudioTracks().length) {
      const ctx = new AudioContext();
      const mix = ctx.createMediaStreamDestination();
      for (const source of [display, micRef.current])
        if (source?.getAudioTracks().length) ctx.createMediaStreamSource(source).connect(mix);
      mixRef.current = { ctx, track: mix.stream.getAudioTracks()[0] };
    }
    applyTracks();
    setSharing(true);
    setNotice(display.getAudioTracks().length ? '' : 'No tab sound. Share again with audio on if you need it');
    announce();
    latest.current.onTheaterStream(display, 'local');
  };

  useEffect(() => {
    const peer = new Peer(myPeerId, { debug: 1 });
    peerRef.current = peer;
    peer.on('open', () => {
      readyRef.current = true;
      if (wantJoin.current) {
        wantJoin.current = false;
        void join();
      }
    });
    peer.on('disconnected', () => !peer.destroyed && peer.reconnect());
    peer.on('error', (err) => {
      console.warn('Peer error', err);
      if (joinedRef.current && !callRef.current?.peerConnection) setStatus('Waiting for your partner…');
    });
    peer.on('call', (call) => {
      if (!joinedRef.current) {
        // never turn the microphone on without being asked
        pendingRef.current = call;
        setIncoming(true);
        return;
      }
      // both dialled at once: the lower id's call wins
      const mine = callMeta.current;
      const racing =
        callRef.current && mine.outgoing && Date.now() - mine.at < 8000 &&
        callRef.current.peerConnection?.connectionState !== 'connected';
      if (racing && myPeerId < call.peer) return;
      answer(call);
    });
    return () => {
      hangUp();
      readyRef.current = false;
      peer.destroy();
      peerRef.current = null;
      void spare.current?.ctx.close();
      spare.current?.screen.stop();
      spare.current?.cam.stop();
      spare.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myPeerId]);

  // the partner arrived, left, or joined or left the call
  const partnerIn = !!partnerMedia?.joined;
  useEffect(() => {
    if (!partnerId) {
      dropCall();
      pendingRef.current = null;
      setIncoming(false);
      if (partnerWasIn.current && joinedRef.current) setStatus('Participant disconnected');
      partnerWasIn.current = false;
      return;
    }
    if (partnerIn) {
      partnerWasIn.current = true;
      // give their call a moment to arrive before placing our own
      const timer = window.setTimeout(() => joinedRef.current && !callRef.current && dial(), 1500);
      return () => window.clearTimeout(timer);
    }
    if (partnerWasIn.current) {
      partnerWasIn.current = false;
      dropCall();
      pendingRef.current = null;
      setIncoming(false);
      if (joinedRef.current) setStatus('Participant left the call');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId, partnerIn]);

  // the partner's screen goes on the cinema screen
  const theirScreen = !!partnerMedia?.screen;
  useEffect(() => {
    // both started at once: the lower id keeps sharing
    if (theirScreen && screenRef.current) {
      if (myPeerId > partnerId) stopShare();
      else return;
    }
    if (theirScreen && remote) {
      remoteShowing.current = true;
      latest.current.onTheaterStream(remote.screen, 'remote');
    } else if (remoteShowing.current) {
      remoteShowing.current = false;
      latest.current.onTheaterStream(null, 'remote');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theirScreen, remote]);

  // lip-sync: measure how loud each voice is, all inside the browser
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
      listen('me', micRef.current?.getAudioTracks()[0]?.enabled ? micRef.current : null);
      // a shared screen carries movie sound, which shouldn't move the mouth
      if (partnerId) listen(partnerId, latest.current.partnerMedia?.screen ? null : remoteVoice.current);
    }, 100);
    return () => {
      window.clearInterval(timer);
      void ctx.close();
      onTalking('me', false);
      if (partnerId) onTalking(partnerId, false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCall, partnerId]);

  // buttons elsewhere in the game
  const actions = useRef({ join, hangUp, startShare, stopShare });
  actions.current = { join, hangUp, startShare, stopShare };
  useEffect(() => {
    const on: [string, () => void][] = [
      ['cozy-join', () => void actions.current.join()],
      ['cozy-call', () => (joinedRef.current ? actions.current.hangUp() : void actions.current.join())],
      ['theater-share', () => void actions.current.startShare()],
      ['cozy-stop-share', () => actions.current.stopShare()],
      // browsers may hold sound back until the next tap
      ['pointerdown', () => void speaker.current?.play().then(() => setNotice((n) => (n.startsWith('Tap') ? '' : n)), () => {})],
    ];
    on.forEach(([name, fn]) => window.addEventListener(name, fn));
    return () => on.forEach(([name, fn]) => window.removeEventListener(name, fn));
  }, []);

  useEffect(() => {
    latest.current.onCallChange(inCall);
  }, [inCall]);

  const videos = [
    remote && partnerMedia?.cam ? { key: 'them', stream: remote.cam, label: 'Partner', mirror: false } : null,
    camStream ? { key: 'me', stream: camStream, label: 'You', mirror: true } : null,
  ].filter((v) => !!v);

  return (
    <>
      {videos.length > 0 && (
        <div className="call-videos fixed left-3 top-28 z-30 w-32 sm:w-52 space-y-1">
          <button
            type="button"
            onClick={() => setSmallVideo((v) => !v)}
            className="px-2 py-1 rounded-lg text-[10px] font-mono bg-[#1e1b18]/90 text-amber-100 border border-amber-400/30"
          >
            {smallVideo ? 'Show video' : 'Hide video'}
          </button>
          {!smallVideo && videos.map((v) => <VideoTile key={v.key} stream={v.stream} label={v.label} mirror={v.mirror} />)}
        </div>
      )}

      {incoming && (
        <div className="flex items-center gap-2 bg-[#1e1b18]/95 border border-emerald-400/60 rounded-2xl px-3 py-2">
          <span className="text-xs font-mono text-amber-100">Your partner is calling</span>
          <button type="button" onClick={() => void join()} className={`${button} bg-emerald-700 text-white`}>
            <Phone className="w-3.5 h-3.5" /> Join
          </button>
        </div>
      )}

      {(inCall || expanded) && (
        <div className={`bg-[#1e1b18]/95 border border-purple-400/40 rounded-2xl p-2 shadow-2xl space-y-1.5 ${expanded ? 'w-52 sm:w-64' : 'w-fit'}`}>
          <div className="text-[11px] font-mono text-purple-200 px-1" role="status">
            Call · {status}
          </div>
          {notice && <div className="text-[10px] font-mono text-amber-300 px-1 max-w-[240px]">{notice}</div>}
          <div className="flex flex-wrap gap-1.5">
            {!inCall ? (
              <button type="button" onClick={() => void join()} className={`${button} bg-purple-600 text-white`}>
                <Phone className="w-3.5 h-3.5" /> Join call
              </button>
            ) : (
              <>
                <button type="button" onClick={() => void toggleMute()} aria-label={muted ? 'Unmute' : 'Mute'} className={`${button} ${muted ? 'bg-rose-900' : 'bg-white/10'} text-amber-100`}>
                  {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {expanded && (muted ? 'Unmute' : 'Mute')}
                </button>
                <button type="button" onClick={() => void toggleCam()} aria-label="Camera" className={`${button} ${camStream ? 'bg-emerald-800' : 'bg-white/10'} text-amber-100`}>
                  {camStream ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                  {expanded && (camStream ? 'Camera off' : 'Camera on')}
                </button>
                <button type="button" onClick={() => (sharing ? stopShare() : void startShare())} aria-label="Share screen" className={`${button} ${sharing ? 'bg-amber-900 text-amber-100' : 'bg-amber-500 text-[#1e1b18] font-bold'}`}>
                  {sharing ? <MonitorOff className="w-3.5 h-3.5" /> : <MonitorUp className="w-3.5 h-3.5" />}
                  {expanded && (sharing ? 'Stop sharing' : 'Share screen')}
                </button>
                <button type="button" onClick={hangUp} aria-label="End call" className={`${button} bg-rose-700 text-white`}>
                  <PhoneOff className="w-3.5 h-3.5" />
                  {expanded && 'End call'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
