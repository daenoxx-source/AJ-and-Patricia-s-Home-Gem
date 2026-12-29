
import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { MediaConnection } from 'peerjs';
import {
  Mic,
  MicOff,
  MonitorUp,
  MonitorOff,
  PhoneOff,
  Phone,
  Video,
  VideoOff,
} from 'lucide-react';

/** What each side tells the other about its call */
export interface MediaState {
  joined: boolean;
  screen: boolean;
  cam: boolean;
}

export interface TheaterCallControlsProps {
  myPeerId: string;
  remotePeerIds: string[];
  expanded: boolean;
  partnerMedia: MediaState | null;
  onMedia: (media: MediaState) => void;
  onTheaterStream: (
    stream: MediaStream | null,
    source: 'local' | 'remote'
  ) => void;
  onTalking: (who: string, talking: boolean) => void;
  onCallChange: (inCall: boolean) => void;
  onPanelVisibilityChange?: (visible: boolean) => void;
  onPeerIdUnavailable?: () => void;
}

export const isAndroid =
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export const canShareScreen =
  typeof navigator !== 'undefined' &&
  typeof navigator.mediaDevices?.getDisplayMedia === 'function';

function blankVideo() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  canvas.getContext('2d')?.fillRect(0, 0, 16, 16);
  return canvas.captureStream(1).getVideoTracks()[0];
}

const button =
  'flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs font-mono disabled:opacity-40';

function VideoTile({
  stream,
  label,
  mirror,
}: {
  stream: MediaStream;
  label: string;
  mirror?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    video.srcObject = stream;
    void video.play().catch(() => {});

    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <figure className="relative">
      <video
        ref={ref}
        muted
        autoPlay
        playsInline
        className={`w-full aspect-video object-contain bg-black rounded-lg border border-amber-400/40 ${
          mirror ? '-scale-x-100' : ''
        }`}
      />
      <figcaption className="absolute left-1 bottom-1 px-1 rounded bg-black/60 text-[10px] font-mono text-amber-100">
        {label}
      </figcaption>
    </figure>
  );
}

export function TheaterCallControls(props: TheaterCallControlsProps) {
  const { myPeerId, expanded, partnerMedia, onTalking } = props;

  const partnerId =
    (partnerMedia && 'peerId' in partnerMedia && typeof partnerMedia.peerId === 'string' && partnerMedia.peerId) ||
    props.remotePeerIds[0] ||
    '';

  const latest = useRef(props);
  latest.current = props;

  const peerRef = useRef<Peer | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const pendingRef = useRef<MediaConnection | null>(null);

  const joinedRef = useRef(false);
  const readyRef = useRef(false);
  const wantJoin = useRef(false);
  const idRetryRef = useRef(0);

  const callMeta = useRef({
    outgoing: false,
    at: 0,
    retries: 0,
  });

  const micRef = useRef<MediaStream | null>(null);
  const camRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);

  const mixRef = useRef<{
    ctx: AudioContext;
    track: MediaStreamTrack;
  } | null>(null);

  const spare = useRef<{
    ctx: AudioContext;
    audio: MediaStreamTrack;
    screen: MediaStreamTrack;
    cam: MediaStreamTrack;
  } | null>(null);

  const speaker = useRef<HTMLAudioElement | null>(null);
  const remoteVoice = useRef<MediaStream | null>(null);
  const remoteShowing = useRef(false);
  const partnerWasIn = useRef(false);

  const retryTimer = useRef<number | null>(null);
  const connectionTimer = useRef<number | null>(null);

  const [inCall, setInCall] = useState(false);
  const [incoming, setIncoming] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);

  const [remote, setRemote] = useState<{
    screen: MediaStream;
    cam: MediaStream;
  } | null>(null);

  const [status, setStatus] = useState('Not in a call');
  const [notice, setNotice] = useState('');
  const [smallVideo, setSmallVideo] = useState(false);

  const announce = () => {
    latest.current.onMedia({
      joined: joinedRef.current,
      screen: !!screenRef.current,
      cam: !!camRef.current,
    });
  };

  const spares = () => {
    if (!spare.current) {
      const ctx = new AudioContext();
      const destination = ctx.createMediaStreamDestination();

      spare.current = {
        ctx,
        audio: destination.stream.getAudioTracks()[0],
        screen: blankVideo(),
        cam: blankVideo(),
      };
    }

    return spare.current;
  };

  /**
   * Keep the sender track order consistent:
   * 0 = audio
   * 1 = screen
   * 2 = camera
   */
  const tracks = () => [
    mixRef.current?.track ??
      micRef.current?.getAudioTracks()[0] ??
      spares().audio,

    screenRef.current?.getVideoTracks()[0] ??
      spares().screen,

    camRef.current?.getVideoTracks()[0] ??
      spares().cam,
  ];

  const clearTimers = () => {
    if (retryTimer.current !== null) {
      window.clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }

    if (connectionTimer.current !== null) {
      window.clearTimeout(connectionTimer.current);
      connectionTimer.current = null;
    }
  };

  const clearRemote = () => {
    if (speaker.current) {
      speaker.current.pause();
      speaker.current.srcObject = null;
    }

    remoteVoice.current = null;
    setRemote(null);
  };

  const applyTracks = () => {
    const pc = callRef.current?.peerConnection;

    if (!pc) return;

    const next = tracks();
    const transceivers = pc.getTransceivers();

    transceivers.forEach((transceiver, index) => {
      const track = next[index];

      if (!track || transceiver.sender.track === track) return;

      void transceiver.sender.replaceTrack(track).catch((error) => {
        console.warn('[CALL] Track replacement failed:', error);
      });
    });

    const screenSender = transceivers[1]?.sender;

    if (screenSender && screenRef.current) {
      try {
        const params = screenSender.getParameters();

        params.degradationPreference = 'maintain-resolution';

        params.encodings?.forEach((encoding) => {
          encoding.maxBitrate = 4_000_000;
        });

        void screenSender.setParameters(params).catch(() => {});
      } catch (error) {
        console.warn('[CALL] Screen quality setting failed:', error);
      }
    }
  };

  const hear = () => {
    if (!speaker.current) {
      speaker.current = new Audio();
      speaker.current.autoplay = true;
      speaker.current.volume = 1;
    }

    void speaker.current.play().then(
      () => {
        setNotice((current) =>
          current.startsWith('Tap') ? '' : current
        );
      },
      () => {
        setNotice('Tap anywhere to enable call audio');
      }
    );
  };

  const dropCall = () => {
    clearTimers();

    const call = callRef.current;
    callRef.current = null;

    clearRemote();

    if (call) {
      call.close();
    }
  };

  /**
   * Attach the actual remote stream received from PeerJS.
   * Do not assume that receiver tracks are immediately available.
   */
  const receiveStream = (
    call: MediaConnection,
    stream: MediaStream
  ) => {
    if (callRef.current !== call) return;

    const audioTracks = stream.getAudioTracks();

    if (audioTracks.length) {
      remoteVoice.current = new MediaStream(audioTracks);

      if (!speaker.current) {
        speaker.current = new Audio();
      }

      speaker.current.srcObject = remoteVoice.current;
      speaker.current.volume = 1;

      hear();
    }

    /**
     * Identify screen vs camera by transceiver position (mid order:
     * 0 = audio, 1 = screen, 2 = camera -- the fixed sender order
     * used by `tracks()`/`applyTracks()`), instead of the arrival
     * order of `stream.getVideoTracks()`.
     *
     * `'stream'` fires once per track as it arrives, and ICE/DTLS can
     * finish per-track in any order, so the aggregated stream could
     * list the camera track before the screen track. That race could
     * permanently swap the screen and camera feeds for the whole call,
     * which is why a partner's camera sometimes never showed up.
     */
    const transceivers = call.peerConnection?.getTransceivers() ?? [];
    const screenTrack = transceivers[1]?.receiver.track;
    const camTrack = transceivers[2]?.receiver.track;

    if (screenTrack || camTrack) {
      setRemote({
        screen: screenTrack ? new MediaStream([screenTrack]) : new MediaStream(),
        cam: camTrack ? new MediaStream([camTrack]) : new MediaStream(),
      });
    }

    stream.getTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (callRef.current !== call) return;

        if (track.kind === 'audio') {
          remoteVoice.current = null;
          if (speaker.current) speaker.current.srcObject = null;
        }

        if (track.kind === 'video') {
          setRemote(null);
        }
      });
    });
  };

  const handleConnectionFailure = (call: MediaConnection) => {
    if (callRef.current !== call) return;

    console.warn('[CALL] Connection failed:', call.peer);

    const retries = callMeta.current.retries;

    dropCall();

    if (!joinedRef.current) return;

    if (retries >= 3) {
      setStatus('Connection failed. Please hang up and try again.');
      return;
    }

    callMeta.current.retries = retries + 1;
    setStatus('Reconnecting…');

    // Only the lower peer ID initiates a retry.
    if (myPeerId < call.peer) {
      retryTimer.current = window.setTimeout(() => {
        if (
          joinedRef.current &&
          !callRef.current &&
          latest.current.remotePeerIds.includes(call.peer)
        ) {
          dial();
        }
      }, 2500);
    }
  };

  const watch = (call: MediaConnection) => {
    const pc = call.peerConnection;

    if (!pc) {
      window.setTimeout(() => {
        if (callRef.current === call) watch(call);
      }, 200);

      return;
    }

    const update = () => {
      if (callRef.current !== call) return;

      const conn = pc.connectionState;
      const ice = pc.iceConnectionState;

      if (conn === 'connected' || ice === 'connected' || ice === 'completed') {
        clearTimers();
        callMeta.current.retries = 0;
        setStatus('Connected');
        applyTracks();
        return;
      }

      if (conn === 'failed' || ice === 'failed') {
        handleConnectionFailure(call);
        return;
      }

      if (conn === 'disconnected' || ice === 'disconnected') {
        setStatus('Reconnecting…');
        try {
          pc.restartIce?.();
        } catch (err) {
          console.warn('[CALL] ICE restart unavailable:', err);
        }
        return;
      }

      if (conn === 'closed' || ice === 'closed') {
        if (callRef.current === call) {
          setStatus('Call disconnected');
        }
        return;
      }

      setStatus('Connecting…');
    };

    pc.addEventListener('connectionstatechange', update);
    pc.addEventListener('iceconnectionstatechange', update);

    update();

    // Avoid leaving the UI stuck indefinitely on connecting.
    connectionTimer.current = window.setTimeout(() => {
      if (
        callRef.current === call &&
        pc.connectionState !== 'connected' &&
        pc.iceConnectionState !== 'connected' &&
        pc.iceConnectionState !== 'completed'
      ) {
        console.warn('[CALL] Connection timed out:', {
          connection: pc.connectionState,
          ice: pc.iceConnectionState,
        });

        try {
          pc.restartIce?.();
        } catch (err) {
          console.warn('[CALL] ICE restart retry failed:', err);
        }

        setStatus('Retrying via relay…');
        window.setTimeout(() => {
          if (
            callRef.current === call &&
            pc.connectionState !== 'connected' &&
            pc.iceConnectionState !== 'connected' &&
            pc.iceConnectionState !== 'completed'
          ) {
            handleConnectionFailure(call);
          }
        }, 6000);
      }
    }, 15000);
  };

  const adopt = (call: MediaConnection, outgoing: boolean) => {
    const old = callRef.current;

    if (old === call) return;

    callRef.current = call;

    callMeta.current = {
      outgoing,
      at: Date.now(),
      retries: callMeta.current.retries,
    };

    if (old) {
      old.close();
    }

    call.on('stream', (stream) => {
      receiveStream(call, stream);
    });

    call.on('close', () => {
      if (callRef.current !== call) return;

      console.warn('[CALL] Call closed:', call.peer);

      clearTimers();
      callRef.current = null;
      clearRemote();

      if (joinedRef.current) {
        setStatus('Participant disconnected');
      }
    });

    call.on('error', (error) => {
      console.error('[CALL] Media connection error:', error);

      if (callRef.current === call) {
        setStatus('Call connection error');
      }
    });

    watch(call);
  };

  function dial() {
    const rid = latest.current.remotePeerIds[0];

    if (!peerRef.current || !readyRef.current) {
      setStatus('Connecting to call server…');
      return;
    }

    if (!rid || !joinedRef.current) {
      setStatus('Waiting for your partner…');
      return;
    }

    if (callRef.current) return;

    try {
      const outgoingStream = new MediaStream(tracks());

      const call = peerRef.current.call(rid, outgoingStream);

      if (!call) {
        setStatus('Could not start call');
        return;
      }

      setStatus('Connecting…');
      adopt(call, true);
    } catch (error) {
      console.error('[CALL] Dial error:', error);
      setStatus('Could not start call');
    }
  }

  const answer = (call: MediaConnection) => {
    if (!joinedRef.current) {
      pendingRef.current = call;
      setIncoming(true);
      return;
    }

    if (callRef.current === call) return;

    pendingRef.current = null;
    setIncoming(false);

    try {
      call.answer(new MediaStream(tracks()));
      setStatus('Connecting…');
      adopt(call, false);
    } catch (error) {
      console.error('[CALL] Answer error:', error);
      setStatus('Could not answer call');
      call.close();
    }
  };

  const getMic = async () => {
    try {
      micRef.current = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      setNotice('');
      setMuted(false);
    } catch (error) {
      console.warn('[CALL] Microphone unavailable:', error);
      setNotice('Microphone unavailable. You can still listen.');
      setMuted(true);
    }

    if (!joinedRef.current) {
      micRef.current?.getTracks().forEach((track) => track.stop());
      micRef.current = null;
    }
  };

  const join = async () => {
    if (joinedRef.current) return;

    if (!readyRef.current) {
      wantJoin.current = true;
      setStatus('Connecting to call server…');
      return;
    }

    joinedRef.current = true;
    setInCall(true);
    setStatus('Waiting for your partner…');

    try {
      await spares().ctx.resume();
    } catch (err) {
      console.warn('[CALL] Audio context resume deferred:', err);
    }

    await getMic();

    if (!joinedRef.current) return;

    announce();

    if (pendingRef.current) {
      answer(pendingRef.current);
    } else {
      dial();
    }
  };

  const stopShare = useCallback(() => {
    if (!screenRef.current) return;

    screenRef.current.getTracks().forEach((track) => track.stop());
    screenRef.current = null;

    if (mixRef.current) {
      void mixRef.current.ctx.close();
      mixRef.current = null;
    }

    applyTracks();
    setSharing(false);
    announce();

    latest.current.onTheaterStream(null, 'local');
  }, []);

  const stopCam = () => {
    camRef.current?.getTracks().forEach((track) => track.stop());
    camRef.current = null;

    setCamStream(null);

    applyTracks();
    announce();
  };

  const hangUp = () => {
    joinedRef.current = false;
    wantJoin.current = false;

    clearTimers();

    stopShare();
    stopCam();

    dropCall();

    pendingRef.current?.close();
    pendingRef.current = null;

    micRef.current?.getTracks().forEach((track) => track.stop());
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
      announce();
      return;
    }

    const next = !muted;

    micRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });

    setMuted(next);
  };

  const toggleCam = async () => {
    if (camRef.current) {
      stopCam();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { max: 24 },
          facingMode: 'user',
        },
      });

      if (!joinedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      camRef.current = stream;

      stream.getVideoTracks()[0]?.addEventListener('ended', stopCam);

      setCamStream(stream);
      setNotice('');

      applyTracks();
      announce();
    } catch (error) {
      console.warn('[CALL] Camera unavailable:', error);
      setNotice('Camera unavailable');
    }
  };

  const startShare = async () => {
    if (screenRef.current) return;

    if (!canShareScreen) {
      // No Android browser (Chrome, Firefox, Samsung Internet) implements
      // getDisplayMedia, so screen capture is a platform gap, not something
      // a page reload or different Android browser can unlock.
      setNotice(
        isAndroid
          ? "Android browsers can't share a screen yet. Turn on your camera instead, or share from a desktop or laptop browser."
          : "This browser can't share its screen. Try Chrome or Edge."
      );
      return;
    }

    if (latest.current.partnerMedia?.screen) {
      setNotice('Someone else is sharing right now');
      return;
    }

    let display: MediaStream;

    try {
      // Request the full chooser (single app / window / entire screen / tab)
      try {
        display = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 },
          },
          audio: true,
        });
      } catch (firstErr) {
        // Retry without audio constraint if the browser rejects audio capture
        if ((firstErr as DOMException)?.name === 'NotAllowedError') throw firstErr;
        display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      }
    } catch (error) {
      console.warn('[CALL] Screen sharing cancelled:', error);
      setNotice('Screen share cancelled or blocked');
      return;
    }

    await join();

    if (!joinedRef.current) {
      display.getTracks().forEach((track) => track.stop());
      return;
    }

    screenRef.current = display;

    display.getVideoTracks()[0]?.addEventListener('ended', stopShare);

    if (display.getAudioTracks().length) {
      try {
        const ctx = new AudioContext();
        const destination = ctx.createMediaStreamDestination();

        for (const source of [display, micRef.current]) {
          if (source?.getAudioTracks().length) {
            ctx.createMediaStreamSource(source).connect(destination);
          }
        }

        mixRef.current = {
          ctx,
          track: destination.stream.getAudioTracks()[0],
        };
      } catch (error) {
        console.warn('[CALL] Audio mixing failed:', error);
      }
    }

    applyTracks();

    setSharing(true);

    setNotice(
      display.getAudioTracks().length
        ? ''
        : 'No tab sound. Share again with audio enabled if needed.'
    );

    announce();

    latest.current.onTheaterStream(display, 'local');
  };

  // PeerJS initialization
  useEffect(() => {
    const envTurnUrl = import.meta.env.VITE_TURN_URL as string | undefined;
    const envTurnUser = import.meta.env.VITE_TURN_USERNAME as string | undefined;
    const envTurnCred = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;

    const iceServers: RTCIceServer[] = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      // Public TURN relays so international calls (e.g. Dumaguete <-> Sydney) traverse strict NAT/CGNAT
      {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turns:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
    ];

    if (envTurnUrl && envTurnUser && envTurnCred) {
      iceServers.push({
        urls: envTurnUrl,
        username: envTurnUser,
        credential: envTurnCred,
      });
    }

    let disposed = false;
    const initTimer = window.setTimeout(() => {
      if (disposed) return;

      const peer = new Peer(myPeerId, {
        debug: 2,
        config: {
          iceServers,
          iceCandidatePoolSize: 10,
        },
      });

      peerRef.current = peer;

      peer.on('open', () => {
        if (disposed || peer !== peerRef.current) return;
        idRetryRef.current = 0;
        readyRef.current = true;
        setStatus('Ready');

        if (wantJoin.current) {
          wantJoin.current = false;
          void join();
        }
      });

      peer.on('disconnected', () => {
        if (disposed || peer !== peerRef.current) return;
        console.warn('[CALL] PeerJS server disconnected');

        readyRef.current = false;

        if (!peer.destroyed) {
          peer.reconnect();
        }
      });

      peer.on('close', () => {
        if (peer !== peerRef.current) return;
        console.warn('[CALL] PeerJS connection closed');
        readyRef.current = false;
      });

      peer.on('error', (error) => {
        if (disposed || peer !== peerRef.current) return;

        if (error.type === 'unavailable-id') {
          if (idRetryRef.current < 3 && latest.current.onPeerIdUnavailable) {
            idRetryRef.current += 1;
            console.warn('[CALL] Peer ID taken, regenerating…');
            setStatus('Refreshing call ID…');
            readyRef.current = false;
            peerRef.current = null;
            peer.destroy();
            latest.current.onPeerIdUnavailable();
            return;
          }
          console.error('[CALL] PeerJS error:', error.type, error);
          setStatus('Peer ID unavailable. Please refresh.');
        } else {
          console.error('[CALL] PeerJS error:', error.type, error);
          if (error.type === 'peer-unavailable') {
            setStatus('Partner is not reachable. Retrying…');
          } else if (error.type === 'network' || error.type === 'socket-error') {
            setStatus('Call server connection problem');
          } else {
            setStatus('Call connection error');
          }
        }
      });

      peer.on('call', (call) => {
        if (disposed || peer !== peerRef.current) {
          call.close();
          return;
        }
        if (!joinedRef.current) {
          if (pendingRef.current && pendingRef.current !== call) {
            call.close();
            return;
          }

          pendingRef.current = call;
          setIncoming(true);
          setStatus('Your partner is calling');

          return;
        }

        const current = callRef.current;
        const mine = callMeta.current;

        const racing =
          !!current &&
          mine.outgoing &&
          Date.now() - mine.at < 10000 &&
          current.peerConnection?.connectionState !== 'connected';

        // When both players dial simultaneously, the lower ID keeps its call.
        if (racing && myPeerId < call.peer) {
          call.close();
          return;
        }

        answer(call);
      });
    }, 40);

    return () => {
      disposed = true;
      window.clearTimeout(initTimer);
      hangUp();

      readyRef.current = false;

      const peer = peerRef.current;
      peerRef.current = null;
      peer?.destroy();

      void spare.current?.ctx.close();

      spare.current?.screen.stop();
      spare.current?.cam.stop();
      spare.current?.audio.stop();

      spare.current = null;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myPeerId]);

  // Partner presence and call status
  const partnerIn = !!partnerMedia?.joined;

  useEffect(() => {
    if (!partnerId) {
      dropCall();

      pendingRef.current?.close();
      pendingRef.current = null;

      setIncoming(false);

      if (partnerWasIn.current && joinedRef.current) {
        setStatus('Participant disconnected');
      }

      partnerWasIn.current = false;
      return;
    }

    if (partnerIn) {
      partnerWasIn.current = true;

      const timer = window.setTimeout(() => {
        if (joinedRef.current && !callRef.current && !pendingRef.current) {
          dial();
        }
      }, 1500);

      return () => window.clearTimeout(timer);
    }

    if (partnerWasIn.current) {
      partnerWasIn.current = false;

      dropCall();

      pendingRef.current?.close();
      pendingRef.current = null;

      setIncoming(false);

      if (joinedRef.current) {
        setStatus('Participant left the call');
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId, partnerIn]);

  // Remote screen sharing
  const theirScreen = !!partnerMedia?.screen;

  useEffect(() => {
    if (theirScreen && screenRef.current) {
      if (myPeerId > partnerId) {
        stopShare();
      } else {
        return;
      }
    }

    if (theirScreen && remote?.screen) {
      remoteShowing.current = true;
      latest.current.onTheaterStream(remote.screen, 'remote');
    } else if (remoteShowing.current) {
      remoteShowing.current = false;
      latest.current.onTheaterStream(null, 'remote');
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theirScreen, remote]);

  // Lip-sync voice activity
  useEffect(() => {
    if (!inCall) return;

    const ctx = new AudioContext();
    void ctx.resume();

    const meters = new Map<
      string,
      { stream: MediaStream; analyser: AnalyserNode }
    >();

    const data = new Uint8Array(256);

    const listen = (who: string, stream: MediaStream | null) => {
      if (!stream?.getAudioTracks().length) {
        onTalking(who, false);
        return;
      }

      let meter = meters.get(who);

      if (meter?.stream !== stream) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;

        ctx.createMediaStreamSource(stream).connect(analyser);

        meter = { stream, analyser };
        meters.set(who, meter);
      }

      meter.analyser.getByteTimeDomainData(data);

      const loudness = Math.sqrt(
        data.reduce(
          (sum, value) => sum + (value - 128) ** 2,
          0
        ) / data.length
      );

      onTalking(who, loudness > 4);
    };

    const timer = window.setInterval(() => {
      listen(
        'me',
        micRef.current?.getAudioTracks()[0]?.enabled
          ? micRef.current
          : null
      );

      listen(
        partnerId,
        latest.current.partnerMedia?.screen
          ? null
          : remoteVoice.current
      );
    }, 100);

    return () => {
      window.clearInterval(timer);
      void ctx.close();

      onTalking('me', false);

      if (partnerId) {
        onTalking(partnerId, false);
      }
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCall, partnerId]);

  // External game buttons
  const actions = useRef({
    join,
    hangUp,
    startShare,
    stopShare,
  });

  actions.current = {
    join,
    hangUp,
    startShare,
    stopShare,
  };

  useEffect(() => {
    const on: [string, () => void][] = [
      ['cozy-join', () => void actions.current.join()],
      [
        'cozy-call',
        () =>
          joinedRef.current
            ? actions.current.hangUp()
            : void actions.current.join(),
      ],
      ['theater-share', () => void actions.current.startShare()],
      ['cozy-stop-share', () => actions.current.stopShare()],
      [
        'pointerdown',
        () => {
          if (speaker.current) {
            void speaker.current.play().then(
              () =>
                setNotice((current) =>
                  current.startsWith('Tap') ? '' : current
                ),
              () => {}
            );
          }
        },
      ],
    ];

    on.forEach(([name, handler]) => {
      window.addEventListener(name, handler);
    });

    return () => {
      on.forEach(([name, handler]) => {
        window.removeEventListener(name, handler);
      });
    };
  }, []);

  useEffect(() => {
    latest.current.onCallChange(inCall);
  }, [inCall]);

  const videos = [
    remote && partnerMedia?.cam
      ? {
          key: 'them',
          stream: remote.cam,
          label: 'Partner',
          mirror: false,
        }
      : null,

    camStream
      ? {
          key: 'me',
          stream: camStream,
          label: 'You',
          mirror: true,
        }
      : null,
  ].filter((video) => !!video);

  useEffect(() => {
    props.onPanelVisibilityChange?.(Boolean(incoming || inCall || expanded || videos.length));
    return () => props.onPanelVisibilityChange?.(false);
  }, [incoming, inCall, expanded, videos.length, props.onPanelVisibilityChange]);

  return (
    <>
      {videos.length > 0 && (
        <div className="call-videos fixed left-3 top-28 z-30 w-32 sm:w-52 space-y-1">
          <button
            type="button"
            onClick={() => setSmallVideo((value) => !value)}
            className="px-2 py-1 rounded-lg text-[10px] font-mono bg-[#1e1b18]/90 text-amber-100 border border-amber-400/30"
          >
            {smallVideo ? 'Show video' : 'Hide video'}
          </button>

          {!smallVideo &&
            videos.map((video) => (
              <VideoTile
                key={video.key}
                stream={video.stream}
                label={video.label}
                mirror={video.mirror}
              />
            ))}
        </div>
      )}

      {incoming && (
        <div className="flex items-center gap-2 bg-[#1e1b18]/95 border border-emerald-400/60 rounded-2xl px-3 py-2">
          <span className="text-xs font-mono text-amber-100">
            Your partner is calling
          </span>

          <button
            type="button"
            onClick={() => void join()}
            className={`${button} bg-emerald-700 text-white`}
          >
            <Phone className="w-3.5 h-3.5" />
            Join
          </button>
        </div>
      )}

      {(inCall || expanded) && (
        <div
          className={`bg-[#1e1b18]/95 border border-purple-400/40 rounded-2xl p-2 shadow-2xl space-y-1.5 ${
            expanded ? 'w-52 sm:w-64' : 'w-fit'
          }`}
        >
          <div
            className="text-[11px] font-mono text-purple-200 px-1"
            role="status"
          >
            Call · {status}
          </div>

          {notice && (
            <div className="text-[10px] font-mono text-amber-300 px-1 max-w-[240px]">
              {notice}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {!inCall ? (
              <button
                type="button"
                onClick={() => void join()}
                className={`${button} bg-purple-600 text-white`}
              >
                <Phone className="w-3.5 h-3.5" />
                Join call
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void toggleMute()}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className={`${button} ${
                    muted ? 'bg-rose-900' : 'bg-white/10'
                  } text-amber-100`}
                >
                  {muted ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}

                  {expanded && (muted ? 'Unmute' : 'Mute')}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleCam()}
                  aria-label="Camera"
                  className={`${button} ${
                    camStream ? 'bg-emerald-800' : 'bg-white/10'
                  } text-amber-100`}
                >
                  {camStream ? (
                    <Video className="w-3.5 h-3.5" />
                  ) : (
                    <VideoOff className="w-3.5 h-3.5" />
                  )}

                  {expanded && (camStream ? 'Camera off' : 'Camera on')}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    sharing ? stopShare() : void startShare()
                  }
                  aria-label="Share screen"
                  className={`${button} ${
                    sharing
                      ? 'bg-amber-900 text-amber-100'
                      : 'bg-amber-500 text-[#1e1b18] font-bold'
                  }`}
                >
                  {sharing ? (
                    <MonitorOff className="w-3.5 h-3.5" />
                  ) : (
                    <MonitorUp className="w-3.5 h-3.5" />
                  )}

                  {expanded &&
                    (sharing ? 'Stop sharing' : 'Share screen')}
                </button>

                <button
                  type="button"
                  onClick={hangUp}
                  aria-label="End call"
                  className={`${button} bg-rose-700 text-white`}
                >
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
