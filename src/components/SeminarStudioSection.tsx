import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Copy,
  Download,
  Hand,
  Link as LinkIcon,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Plus,
  Presentation,
  Send,
  Users,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { PROFILE, UNAM_BRAND } from '../data/portfolio';

interface SeminarSlide {
  id: string;
  title: string;
  subtitle: string;
  bullets: string[];
  codeSnippet?: string;
}

interface SeminarParticipant {
  clientId: string;
  name: string;
  role: 'presenter' | 'audience';
  handRaised: boolean;
  joinedAt: string;
}

interface SeminarChatMessage {
  id: string;
  clientId: string;
  senderName: string;
  senderRole: 'presenter' | 'audience';
  text: string;
  isQuestion: boolean;
  timestamp: string;
}

interface SeminarPoll {
  id: string;
  question: string;
  options: Array<{ id: string; label: string; votes: number }>;
  isOpen: boolean;
}

interface PresenterMediaState {
  cameraOn: boolean;
  micOn: boolean;
  screenOn: boolean;
}

interface RoomState {
  roomId: string;
  title: string;
  topic: string;
  presenterName: string;
  presenterClientId: string | null;
  activeSlideIndex: number;
  slides: SeminarSlide[];
  media: PresenterMediaState;
  participants: SeminarParticipant[];
  messages: SeminarChatMessage[];
  activePoll: SeminarPoll | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function generateRoomCode(): string {
  return `UNAM-2027-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function getSeminarWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/seminar`;
}

export function SeminarStudioSection() {
  // Detect ?seminar=ROOM_CODE invite link on arrival
  const initialInviteCode = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('seminar')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  }, []);

  // Lobby Configuration State
  const [lobbyRole, setLobbyRole] = useState<'presenter' | 'audience'>(
    initialInviteCode ? 'audience' : 'presenter'
  );
  const [roomCodeInput, setRoomCodeInput] = useState(initialInviteCode || generateRoomCode());
  const [displayName, setDisplayName] = useState(initialInviteCode ? '' : PROFILE.name);
  const [seminarTitleInput, setSeminarTitleInput] = useState(
    'UNAM 2027 — Browser-Native Compilers & Engineering Computing'
  );
  const [seminarTopicInput, setSeminarTopicInput] = useState(
    'School of Engineering & the Built Environment · Live Lecture'
  );
  const [lobbyNotice, setLobbyNotice] = useState<string | null>(null);

  // Active Live Seminar Room State
  const [isInRoom, setIsInRoom] = useState(false);
  const [myRole, setMyRole] = useState<'presenter' | 'audience'>('presenter');
  const [myClientId, setMyClientId] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<'disconnected' | 'connecting' | 'connected'>(
    'disconnected'
  );
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [stageMode, setStageMode] = useState<'media' | 'slides'>('slides');
  const [sidebarTab, setSidebarTab] = useState<'chat' | 'participants' | 'poll'>('chat');

  // Local Media & Recording State (Presenter)
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);

  // Audience Remote Media State
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [remoteMuted, setRemoteMuted] = useState(false);

  // Chat, Slide Builder & Poll Builder State
  const [chatDraft, setChatDraft] = useState('');
  const [markAsQuestion, setMarkAsQuestion] = useState(false);
  const [showAddSlide, setShowAddSlide] = useState(false);
  const [newSlideTitle, setNewSlideTitle] = useState('');
  const [newSlideBullets, setNewSlideBullets] = useState('');
  const [pollQuestionDraft, setPollQuestionDraft] = useState('');
  const [pollOptionsDraft, setPollOptionsDraft] = useState('Clear and ready\nNeed another example\nLet us walk through code live');
  const [myPollVote, setMyPollVote] = useState<string | null>(null);

  // Mutable refs for WebSocket, WebRTC peers, and MediaStreams
  const wsRef = useRef<WebSocket | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const myRoleRef = useRef<'presenter' | 'audience'>('presenter');
  const myClientIdRef = useRef<string | null>(null);
  const roomStateRef = useRef<RoomState | null>(null);

  useEffect(() => {
    myRoleRef.current = myRole;
  }, [myRole]);

  useEffect(() => {
    myClientIdRef.current = myClientId;
  }, [myClientId]);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  // Auto-scroll to Seminar Studio when opened via ?seminar= invite link
  useEffect(() => {
    if (!initialInviteCode) return;
    const el = document.getElementById('seminars');
    if (el) {
      setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    }
    fetch(`/api/seminars/${encodeURIComponent(initialInviteCode)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.exists) {
          setLobbyNotice(
            `Invited to "${data.title}" hosted by ${data.presenterName} (${data.participantCount} currently connected). Enter your name below to join.`
          );
        } else {
          setLobbyNotice(
            `Room ${initialInviteCode} is ready. Enter your name to join and wait for the presenter.`
          );
        }
      })
      .catch(() => {
        setLobbyNotice(`Invited to seminar room ${initialInviteCode}. Enter your name to join.`);
      });
  }, [initialInviteCode]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const getActiveBroadcastTracks = useCallback((): MediaStreamTrack[] => {
    const tracks: MediaStreamTrack[] = [];
    const screenVideo = screenStreamRef.current?.getVideoTracks()[0];
    const camVideo = cameraStreamRef.current?.getVideoTracks()[0];
    const activeVideo = screenVideo && screenVideo.readyState === 'live' ? screenVideo : camVideo;
    if (activeVideo && activeVideo.readyState === 'live') {
      tracks.push(activeVideo);
    }
    const micAudio = cameraStreamRef.current?.getAudioTracks()[0];
    if (micAudio && micAudio.readyState === 'live') {
      tracks.push(micAudio);
    }
    return tracks;
  }, []);

  const syncLocalPreviewElement = useCallback(() => {
    const el = localVideoRef.current;
    if (!el) return;
    const tracks = getActiveBroadcastTracks();
    if (tracks.length > 0) {
      el.srcObject = new MediaStream(tracks);
    } else {
      el.srcObject = null;
    }
  }, [getActiveBroadcastTracks]);

  const broadcastMediaFlags = useCallback(
    (nextCam: boolean, nextMic: boolean, nextScreen: boolean) => {
      sendWs({
        type: 'media:status',
        cameraOn: nextCam,
        micOn: nextMic,
        screenOn: nextScreen,
      });
    },
    [sendWs]
  );

  const createOfferForAudiencePeer = useCallback(
    async (audienceClientId: string) => {
      if (myRoleRef.current !== 'presenter') return;

      const existing = peersRef.current.get(audienceClientId);
      if (existing) {
        existing.close();
        peersRef.current.delete(audienceClientId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(audienceClientId, pc);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'rtc:ice-candidate',
            targetId: audienceClientId,
            payload: event.candidate,
          });
        }
      };

      const tracks = getActiveBroadcastTracks();
      if (tracks.length > 0) {
        const outgoingStream = new MediaStream(tracks);
        tracks.forEach((track) => pc.addTrack(track, outgoingStream));
      } else {
        // Still negotiate a sendonly transceiver so renegotiation is seamless once media turns on
        pc.addTransceiver('video', { direction: 'sendonly' });
        pc.addTransceiver('audio', { direction: 'sendonly' });
      }

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendWs({
        type: 'rtc:offer',
        targetId: audienceClientId,
        payload: offer,
      });
    },
    [getActiveBroadcastTracks, sendWs]
  );

  const renegotiateAllAudiencePeers = useCallback(async () => {
    if (myRoleRef.current !== 'presenter') return;
    const participants = roomStateRef.current?.participants ?? [];
    const audiencePeers = participants.filter((p) => p.role === 'audience');
    for (const peer of audiencePeers) {
      try {
        await createOfferForAudiencePeer(peer.clientId);
      } catch (err) {
        console.error('Failed to renegotiate peer:', err);
      }
    }
  }, [createOfferForAudiencePeer]);

  const handleIncomingOfferAsAudience = useCallback(
    async (fromPresenterId: string, offer: RTCSessionDescriptionInit) => {
      const existing = peersRef.current.get(fromPresenterId);
      if (existing) {
        existing.close();
        peersRef.current.delete(fromPresenterId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(fromPresenterId, pc);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'rtc:ice-candidate',
            targetId: fromPresenterId,
            payload: event.candidate,
          });
        }
      };

      const inboundStream = new MediaStream();
      pc.ontrack = (event) => {
        inboundStream.addTrack(event.track);
        setHasRemoteStream(true);
        setStageMode('media');
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = inboundStream;
          remoteVideoRef.current.play().catch(() => {
            setRemoteMuted(true);
            if (remoteVideoRef.current) {
              remoteVideoRef.current.muted = true;
              remoteVideoRef.current.play().catch(() => {});
            }
          });
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendWs({
        type: 'rtc:answer',
        targetId: fromPresenterId,
        payload: answer,
      });
    },
    [sendWs]
  );

  const stopAllMediaAndPeers = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    setIsRecording(false);

    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;

    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    setCameraOn(false);
    setMicOn(false);
    setScreenOn(false);
    setHasRemoteStream(false);
  }, []);

  const handleLeaveRoom = useCallback(() => {
    stopAllMediaAndPeers();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsInRoom(false);
    setConnectionState('disconnected');
    setRoomState(null);
    setMyClientId(null);
  }, [stopAllMediaAndPeers]);

  useEffect(() => {
    return () => {
      stopAllMediaAndPeers();
      wsRef.current?.close();
    };
  }, [stopAllMediaAndPeers]);

  // Sync local video element when stageMode switches to media
  useEffect(() => {
    if (myRole === 'presenter' && isInRoom) {
      syncLocalPreviewElement();
    }
  }, [stageMode, myRole, isInRoom, cameraOn, screenOn, syncLocalPreviewElement]);

  const handleEnterRoom = (e: FormEvent) => {
    e.preventDefault();
    setMediaError(null);
    const cleanedRoom = roomCodeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const cleanedName = displayName.trim();
    if (!cleanedRoom) {
      setLobbyNotice('Please enter a seminar room code.');
      return;
    }
    if (!cleanedName) {
      setLobbyNotice('Please enter your name before joining the seminar.');
      return;
    }

    const generatedClientId = `peer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setMyRole(lobbyRole);
    myRoleRef.current = lobbyRole;
    setMyClientId(generatedClientId);
    myClientIdRef.current = generatedClientId;
    setIsInRoom(true);
    setConnectionState('connecting');
    setLobbyNotice(null);

    // Update browser URL cleanly with ?seminar=ROOM_CODE so link sharing works immediately
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('seminar', cleanedRoom);
      window.history.replaceState({}, '', nextUrl.toString());
    } catch {
      // Ignore history errors in restricted frames
    }

    const ws = new WebSocket(getSeminarWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      setConnectionState('connected');
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomId: cleanedRoom,
          clientId: generatedClientId,
          name: cleanedName,
          role: lobbyRole,
          title: seminarTitleInput,
          topic: seminarTopicInput,
        })
      );
    };

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data as string) as Record<string, unknown>;
        const type = String(msg.type || '');

        if (type === 'room:state' && msg.room) {
          const synced = msg.room as RoomState;
          setRoomState(synced);
          roomStateRef.current = synced;
          if (synced.media.cameraOn || synced.media.screenOn) {
            setStageMode('media');
          }
          // If audience joins while presenter is already live, request a fresh WebRTC offer
          if (myRoleRef.current === 'audience' && synced.presenterClientId) {
            ws.send(
              JSON.stringify({
                type: 'rtc:request-offer',
                targetId: synced.presenterClientId,
              })
            );
          }
          return;
        }

        if (type === 'participant:joined' && msg.participant) {
          const joined = msg.participant as SeminarParticipant;
          setRoomState((prev) => {
            if (!prev) return prev;
            const exists = prev.participants.some((p) => p.clientId === joined.clientId);
            const nextParticipants = exists
              ? prev.participants.map((p) => (p.clientId === joined.clientId ? joined : p))
              : [...prev.participants, joined];
            return {
              ...prev,
              presenterClientId:
                typeof msg.presenterClientId === 'string'
                  ? msg.presenterClientId
                  : prev.presenterClientId,
              participants: nextParticipants,
            };
          });

          if (myRoleRef.current === 'presenter' && joined.role === 'audience') {
            await createOfferForAudiencePeer(joined.clientId);
          }
          return;
        }

        if (type === 'participant:left') {
          const departedId = String(msg.clientId || '');
          const pc = peersRef.current.get(departedId);
          if (pc) {
            pc.close();
            peersRef.current.delete(departedId);
          }
          if (msg.wasPresenter) {
            setHasRemoteStream(false);
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
          }
          setRoomState((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              presenterClientId:
                typeof msg.presenterClientId === 'string' ? msg.presenterClientId : null,
              media: (msg.media as PresenterMediaState) ?? prev.media,
              participants: prev.participants.filter((p) => p.clientId !== departedId),
            };
          });
          return;
        }

        if (type === 'participant:updated' && msg.participant) {
          const updated = msg.participant as SeminarParticipant;
          setRoomState((prev) =>
            prev
              ? {
                  ...prev,
                  participants: prev.participants.map((p) =>
                    p.clientId === updated.clientId ? updated : p
                  ),
                }
              : prev
          );
          return;
        }

        if (type === 'rtc:request-offer' && myRoleRef.current === 'presenter') {
          const fromId = String(msg.fromId || '');
          if (fromId) await createOfferForAudiencePeer(fromId);
          return;
        }

        if (type === 'rtc:offer' && myRoleRef.current === 'audience') {
          const fromId = String(msg.fromId || '');
          if (fromId && msg.payload) {
            await handleIncomingOfferAsAudience(fromId, msg.payload as RTCSessionDescriptionInit);
          }
          return;
        }

        if (type === 'rtc:answer' && myRoleRef.current === 'presenter') {
          const fromId = String(msg.fromId || '');
          const pc = peersRef.current.get(fromId);
          if (pc && msg.payload) {
            await pc.setRemoteDescription(
              new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit)
            );
          }
          return;
        }

        if (type === 'rtc:ice-candidate') {
          const fromId = String(msg.fromId || '');
          const pc = peersRef.current.get(fromId);
          if (pc && msg.payload) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.payload as RTCIceCandidateInit));
          }
          return;
        }

        if (type === 'media:status' && msg.media) {
          const media = msg.media as PresenterMediaState;
          setRoomState((prev) => (prev ? { ...prev, media } : prev));
          if (media.screenOn || media.cameraOn) {
            setStageMode('media');
          }
          return;
        }

        if (type === 'chat:message' && msg.message) {
          const incoming = msg.message as SeminarChatMessage;
          setRoomState((prev) => {
            if (!prev) return prev;
            if (prev.messages.some((m) => m.id === incoming.id)) return prev;
            return { ...prev, messages: [...prev.messages, incoming] };
          });
          return;
        }

        if (type === 'slide:changed') {
          const idx = Number(msg.activeSlideIndex);
          setRoomState((prev) => (prev ? { ...prev, activeSlideIndex: idx } : prev));
          return;
        }

        if (type === 'slides:synced') {
          setRoomState((prev) =>
            prev
              ? {
                  ...prev,
                  slides: Array.isArray(msg.slides) ? (msg.slides as SeminarSlide[]) : prev.slides,
                  activeSlideIndex: Number(msg.activeSlideIndex ?? prev.activeSlideIndex),
                }
              : prev
          );
          return;
        }

        if (type === 'poll:updated') {
          setRoomState((prev) =>
            prev ? { ...prev, activePoll: (msg.activePoll as SeminarPoll | null) ?? null } : prev
          );
        }
      } catch (err) {
        console.error('Seminar WS handler error:', err);
      }
    };

    ws.onclose = () => {
      setConnectionState('disconnected');
    };
  };

  // Presenter Media Controls (Real Camera, Microphone, Screen Sharing & Recording)
  const handleToggleCamera = async () => {
    setMediaError(null);
    if (cameraOn) {
      cameraStreamRef.current?.getVideoTracks().forEach((t) => {
        t.stop();
        cameraStreamRef.current?.removeTrack(t);
      });
      setCameraOn(false);
      syncLocalPreviewElement();
      broadcastMediaFlags(false, micOn, screenOn);
      await renegotiateAllAudiencePeers();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: !micOn ? false : undefined,
      });
      const videoTrack = stream.getVideoTracks()[0];
      if (!cameraStreamRef.current) {
        cameraStreamRef.current = new MediaStream();
      }
      cameraStreamRef.current.getVideoTracks().forEach((t) => {
        t.stop();
        cameraStreamRef.current?.removeTrack(t);
      });
      if (videoTrack) cameraStreamRef.current.addTrack(videoTrack);

      setCameraOn(true);
      setStageMode('media');
      syncLocalPreviewElement();
      broadcastMediaFlags(true, micOn, screenOn);
      await renegotiateAllAudiencePeers();
    } catch {
      setMediaError('Camera access was denied or no camera device was detected.');
    }
  };

  const handleToggleMic = async () => {
    setMediaError(null);
    if (micOn) {
      cameraStreamRef.current?.getAudioTracks().forEach((t) => {
        t.stop();
        cameraStreamRef.current?.removeTrack(t);
      });
      setMicOn(false);
      broadcastMediaFlags(cameraOn, false, screenOn);
      await renegotiateAllAudiencePeers();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioTrack = stream.getAudioTracks()[0];
      if (!cameraStreamRef.current) {
        cameraStreamRef.current = new MediaStream();
      }
      cameraStreamRef.current.getAudioTracks().forEach((t) => {
        t.stop();
        cameraStreamRef.current?.removeTrack(t);
      });
      if (audioTrack) cameraStreamRef.current.addTrack(audioTrack);

      setMicOn(true);
      broadcastMediaFlags(cameraOn, true, screenOn);
      await renegotiateAllAudiencePeers();
    } catch {
      setMediaError('Microphone access was denied or no microphone device was detected.');
    }
  };

  const handleToggleScreenShare = async () => {
    setMediaError(null);
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenOn(false);
      syncLocalPreviewElement();
      broadcastMediaFlags(cameraOn, micOn, false);
      await renegotiateAllAudiencePeers();
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      screenStreamRef.current = displayStream;
      const track = displayStream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          screenStreamRef.current = null;
          setScreenOn(false);
          syncLocalPreviewElement();
          broadcastMediaFlags(cameraOn, micOn, false);
          void renegotiateAllAudiencePeers();
        };
      }
      setScreenOn(true);
      setStageMode('media');
      syncLocalPreviewElement();
      broadcastMediaFlags(cameraOn, micOn, true);
      await renegotiateAllAudiencePeers();
    } catch {
      setMediaError('Screen sharing was cancelled or is blocked by your browser permissions.');
    }
  };

  const handleToggleRecording = () => {
    setMediaError(null);
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    const tracks = getActiveBroadcastTracks();
    if (tracks.length === 0) {
      setMediaError('Turn on your camera, microphone, or screen share first to record the seminar.');
      return;
    }

    try {
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(null);
      }
      recordedChunksRef.current = [];
      const stream = new MediaStream(tracks);
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setMediaError('Recording is not supported in this browser for the active media tracks.');
    }
  };

  const inviteLink = useMemo(() => {
    const code = roomState?.roomId || roomCodeInput;
    if (typeof window === 'undefined') return '';
    const u = new URL(window.location.href);
    u.searchParams.set('seminar', code);
    u.hash = 'seminars';
    return u.toString();
  }, [roomState?.roomId, roomCodeInput]);

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2400);
    } catch {
      setCopiedInvite(false);
    }
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    sendWs({
      type: 'chat:send',
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: chatDraft.trim(),
      isQuestion: markAsQuestion,
    });
    setChatDraft('');
    setMarkAsQuestion(false);
  };

  const handleAddCustomSlide = (e: FormEvent) => {
    e.preventDefault();
    if (!newSlideTitle.trim()) return;
    const bullets = newSlideBullets
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    sendWs({
      type: 'slide:add',
      title: newSlideTitle.trim(),
      subtitle: roomState?.topic || UNAM_BRAND.school,
      bullets,
    });
    setNewSlideTitle('');
    setNewSlideBullets('');
    setShowAddSlide(false);
    setStageMode('slides');
  };

  const handleCreatePoll = (e: FormEvent) => {
    e.preventDefault();
    const options = pollOptionsDraft
      .split('\n')
      .map((o) => o.trim())
      .filter(Boolean);
    if (!pollQuestionDraft.trim() || options.length < 2) return;
    setMyPollVote(null);
    sendWs({
      type: 'poll:create',
      question: pollQuestionDraft.trim(),
      options,
    });
    setPollQuestionDraft('');
  };

  const currentSlide =
    roomState && roomState.slides[roomState.activeSlideIndex]
      ? roomState.slides[roomState.activeSlideIndex]
      : null;

  const myParticipant = roomState?.participants.find((p) => p.clientId === myClientId) ?? null;

  return (
    <section
      id="seminars"
      className="scroll-mt-20 border-b border-[#E2E2E5] bg-[#F6F6F7]/65 py-16 md:py-24 dark:border-[#27272A] dark:bg-[#131316]"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
              Online Seminar Studio · {UNAM_BRAND.academicYear} · Live In-Browser Broadcast
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
              Host &amp; Join Live UNAM Seminars Directly Here
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
              Deliver interactive academic seminars with live camera video, microphone audio, screen
              sharing, synchronized lecture slides, live Q&amp;A, polls, and local session
              recording—just share your direct audience invite link.
            </p>
          </div>
          <p className="font-mono text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
            WebRTC Video &amp; Audio · Screen Share · Synced Slides
          </p>
        </div>

        {/* Lobby Setup (Before Entering Room) */}
        {!isInRoom ? (
          <div className="mt-10 rounded-lg border border-[#E2E2E5] bg-white p-6 sm:p-8 dark:border-[#27272A] dark:bg-[#161619]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E2E5] pb-5 dark:border-[#27272A]">
              <div
                role="tablist"
                aria-label="Seminar role"
                className="flex items-center gap-1 rounded-md bg-[#F6F6F7] p-1 dark:bg-[#0D0D0F]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={lobbyRole === 'presenter'}
                  onClick={() => {
                    setLobbyRole('presenter');
                    if (!displayName) setDisplayName(PROFILE.name);
                  }}
                  className={`min-h-[36px] rounded px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    lobbyRole === 'presenter'
                      ? 'bg-[#E11B22] text-white'
                      : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  Host as Presenter
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lobbyRole === 'audience'}
                  onClick={() => setLobbyRole('audience')}
                  className={`min-h-[36px] rounded px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    lobbyRole === 'audience'
                      ? 'bg-[#E11B22] text-white'
                      : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  Join as Audience
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                <span>Direct Invite URL:</span>
                <code className="font-mono text-[#1D1D1F] dark:text-[#FEC017]">
                  ?seminar={roomCodeInput}
                </code>
              </div>
            </div>

            {lobbyNotice && (
              <div className="mt-5 rounded-md border border-[#FEC017] bg-[#FEC017]/15 px-4 py-3 text-xs font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                {lobbyNotice}
              </div>
            )}

            <form onSubmit={handleEnterRoom} className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="seminar-name"
                      className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                    >
                      {lobbyRole === 'presenter' ? 'Presenter Name' : 'Your Name'}
                    </label>
                    <input
                      id="seminar-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={lobbyRole === 'presenter' ? 'Mathew Abisai' : 'Student or guest name'}
                      className="mt-1.5 h-11 w-full rounded-md border border-[#E2E2E5] bg-white px-3.5 text-sm text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5] dark:focus:border-[#FEC017]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="seminar-room"
                      className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                    >
                      Seminar Room Code
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        id="seminar-room"
                        type="text"
                        required
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        className="h-11 flex-1 rounded-md border border-[#E2E2E5] bg-white px-3 font-mono text-xs text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                      />
                      {lobbyRole === 'presenter' && (
                        <button
                          type="button"
                          onClick={() => setRoomCodeInput(generateRoomCode())}
                          className="h-11 rounded-md border border-[#E2E2E5] px-3 text-xs font-medium text-[#6D6F71] hover:border-[#1D1D1F] hover:text-[#1D1D1F] whitespace-nowrap dark:border-[#27272A] dark:text-[#A1A1AA]"
                        >
                          New Code
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {lobbyRole === 'presenter' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="seminar-title"
                        className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                      >
                        Presentation Title
                      </label>
                      <input
                        id="seminar-title"
                        type="text"
                        value={seminarTitleInput}
                        onChange={(e) => setSeminarTitleInput(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-md border border-[#E2E2E5] bg-white px-3.5 text-sm text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="seminar-topic"
                        className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E4E4E7]"
                      >
                        Module / Series Subtitle
                      </label>
                      <input
                        id="seminar-topic"
                        type="text"
                        value={seminarTopicInput}
                        onChange={(e) => setSeminarTopicInput(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-md border border-[#E2E2E5] bg-white px-3.5 text-sm text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E11B22] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#B8141A] whitespace-nowrap"
                  >
                    <Presentation className="h-4 w-4" />
                    {lobbyRole === 'presenter' ? 'Launch Live Seminar Room' : 'Join Live Seminar'}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="inline-flex h-11 items-center gap-2 rounded-md border border-[#E2E2E5] bg-white px-4 text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] whitespace-nowrap dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                  >
                    {copiedInvite ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Invite Link Copied
                      </>
                    ) : (
                      <>
                        <LinkIcon className="h-3.5 w-3.5" />
                        Copy Audience Invite Link
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-md border border-[#E2E2E5] bg-[#F6F6F7] p-5 lg:col-span-5 dark:border-[#27272A] dark:bg-[#0D0D0F]">
                <div>
                  <p className="font-mono text-xs font-medium text-[#B8141A] dark:text-[#FEC017]">
                    Included Studio Capabilities
                  </p>
                  <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#6D6F71] dark:text-[#A1A1AA]">
                    <li className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#E11B22]" />
                      <span>
                        <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">
                          Live Video, Audio &amp; Screen Share:
                        </strong>{' '}
                        Stream your webcam, microphone, or code editor directly to joined attendees
                        via WebRTC.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#E11B22]" />
                      <span>
                        <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">
                          Synced UNAM Slide Deck:
                        </strong>{' '}
                        Advance or add slides on the fly while every attendee stays synced in real
                        time.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#E11B22]" />
                      <span>
                        <strong className="text-[#1D1D1F] dark:text-[#F4F4F5]">
                          Live Q&amp;A, Hand Raising, Polls &amp; Recording:
                        </strong>{' '}
                        Engage students live and download a local WebM lecture recording when done.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </form>
          </div>
        ) : (
          /* LIVE SEMINAR STUDIO INTERFACE */
          <div className="mt-8 overflow-hidden rounded-lg border border-[#E2E2E5] bg-white dark:border-[#27272A] dark:bg-[#161619]">
            {/* Top Room & Invite Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E2E5] bg-[#1D1D1F] px-5 py-3.5 text-white dark:border-[#27272A]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-white/70">
                  <span className="font-mono font-semibold text-[#FEC017]">
                    {roomState?.roomId || roomCodeInput}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {connectionState === 'connected' ? 'Live Connected' : 'Connecting...'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {roomState?.participants.length ?? 1} in room
                  </span>
                </div>
                <h3 className="mt-0.5 truncate font-display text-base font-semibold">
                  {roomState?.title || seminarTitleInput}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FEC017] px-3.5 text-xs font-semibold text-[#1D1D1F] hover:brightness-95 whitespace-nowrap"
                >
                  {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedInvite ? 'Invite Copied' : 'Copy Audience Link'}
                </button>
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#E11B22] px-3.5 text-xs font-semibold text-white hover:bg-[#B8141A] whitespace-nowrap"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  Leave
                </button>
              </div>
            </div>

            <div className="grid lg:grid-cols-12">
              {/* Main Presentation & Broadcast Stage (8 cols) */}
              <div className="flex flex-col border-b border-[#E2E2E5] lg:col-span-8 lg:border-b-0 lg:border-r dark:border-[#27272A]">
                {/* Stage Switcher Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E2E5] bg-[#F6F6F7] px-5 py-2.5 dark:border-[#27272A] dark:bg-[#0D0D0F]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setStageMode('slides')}
                      className={`h-8 rounded px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        stageMode === 'slides'
                          ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#27272A] dark:text-[#F4F4F5]'
                          : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA]'
                      }`}
                    >
                      Synced Slide Deck
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageMode('media')}
                      className={`h-8 rounded px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        stageMode === 'media'
                          ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#27272A] dark:text-[#F4F4F5]'
                          : 'text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA]'
                      }`}
                    >
                      Live Video / Screen Share
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                    <span>
                      Host:{' '}
                      <strong className="font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                        {roomState?.presenterName || PROFILE.name}
                      </strong>
                    </span>
                    {roomState?.media.screenOn && (
                      <span className="font-mono font-medium text-[#B8141A] dark:text-[#FEC017]">
                        · Screen Live
                      </span>
                    )}
                  </div>
                </div>

                {/* Stage Viewport */}
                <div className="relative min-h-[380px] flex-1 bg-[#0D0D0F]">
                  {/* Keep video elements mounted so streams never drop when toggling views */}
                  <div
                    className={`${
                      stageMode === 'media' ? 'flex' : 'hidden'
                    } h-full min-h-[380px] w-full flex-col items-center justify-center bg-[#0D0D0F] p-4`}
                  >
                    {myRole === 'presenter' ? (
                      <>
                        <video
                          ref={localVideoRef}
                          autoPlay
                          muted
                          playsInline
                          className={`max-h-[420px] w-full rounded object-contain ${
                            cameraOn || screenOn ? 'block' : 'hidden'
                          }`}
                        />
                        {!cameraOn && !screenOn && (
                          <div className="max-w-md text-center text-white/80">
                            <Video className="mx-auto h-8 w-8 text-[#FEC017]" />
                            <p className="mt-3 font-display text-base font-semibold text-white">
                              Camera &amp; Screen Share Standby
                            </p>
                            <p className="mt-1.5 text-xs leading-relaxed text-white/70">
                              Use the controls below to enable your camera, microphone, or share
                              your screen with connected attendees.
                            </p>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <video
                          ref={remoteVideoRef}
                          autoPlay
                          playsInline
                          className={`max-h-[420px] w-full rounded object-contain ${
                            hasRemoteStream ? 'block' : 'hidden'
                          }`}
                        />
                        {hasRemoteStream && remoteMuted && (
                          <button
                            type="button"
                            onClick={() => {
                              if (remoteVideoRef.current) {
                                remoteVideoRef.current.muted = false;
                                void remoteVideoRef.current.play();
                              }
                              setRemoteMuted(false);
                            }}
                            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FEC017] px-3.5 text-xs font-semibold text-[#1D1D1F]"
                          >
                            <Volume2 className="h-4 w-4" />
                            Unmute Presenter Audio
                          </button>
                        )}
                        {!hasRemoteStream && (
                          <div className="max-w-md text-center text-white/80">
                            <Presentation className="mx-auto h-8 w-8 text-[#FEC017]" />
                            <p className="mt-3 font-display text-base font-semibold text-white">
                              Waiting for Presenter Video or Screen Share
                            </p>
                            <p className="mt-1.5 text-xs leading-relaxed text-white/70">
                              You are connected to the seminar. Switch to &quot;Synced Slide
                              Deck&quot; to view the lecture slides, or wait for the presenter to
                              enable video/screen sharing.
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* UNAM Academic Press Synced Slide Deck View */}
                  {stageMode === 'slides' && currentSlide && (
                    <div className="flex h-full min-h-[380px] flex-col justify-between bg-white p-8 sm:p-10 dark:bg-[#121215]">
                      <div>
                        <div className="flex items-center justify-between border-b-2 border-[#FEC017] pb-4">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={UNAM_BRAND.symbol}
                              alt=""
                              aria-hidden="true"
                              className="h-7 w-auto"
                            />
                            <span className="font-mono text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                              {UNAM_BRAND.university} · {UNAM_BRAND.academicYear}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-medium tabular-nums text-[#B8141A] dark:text-[#FEC017]">
                            Slide {(roomState?.activeSlideIndex ?? 0) + 1} /{' '}
                            {roomState?.slides.length ?? 1}
                          </span>
                        </div>

                        <h4 className="mt-6 font-display text-2xl font-bold tracking-tight text-[#1D1D1F] sm:text-3xl dark:text-[#F4F4F5]">
                          {currentSlide.title}
                        </h4>
                        <p className="mt-2 text-sm font-medium text-[#B8141A] dark:text-[#FEC017]">
                          {currentSlide.subtitle}
                        </p>

                        <ul className="mt-6 space-y-3 text-sm leading-relaxed text-[#1D1D1F] dark:text-[#E4E4E7]">
                          {currentSlide.bullets.map((b, idx) => (
                            <li key={idx} className="flex items-start gap-3">
                              <span
                                aria-hidden="true"
                                className="mt-2 h-1.5 w-1.5 shrink-0 bg-[#E11B22] dark:bg-[#FEC017]"
                              />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>

                        {currentSlide.codeSnippet && (
                          <pre className="mt-6 overflow-x-auto rounded-md border border-[#E2E2E5] bg-[#F6F6F7] p-4 font-mono text-xs leading-relaxed text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#E4E4E7]">
                            <code>{currentSlide.codeSnippet}</code>
                          </pre>
                        )}
                      </div>

                      {myRole === 'presenter' && roomState && (
                        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E2E5] pt-4 dark:border-[#27272A]">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={roomState.activeSlideIndex <= 0}
                              onClick={() =>
                                sendWs({
                                  type: 'slide:change',
                                  index: roomState.activeSlideIndex - 1,
                                })
                              }
                              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E2E2E5] px-3 text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] disabled:opacity-40 dark:border-[#27272A] dark:text-[#F4F4F5]"
                            >
                              <ChevronLeft className="h-4 w-4" />
                              Previous
                            </button>
                            <button
                              type="button"
                              disabled={roomState.activeSlideIndex >= roomState.slides.length - 1}
                              onClick={() =>
                                sendWs({
                                  type: 'slide:change',
                                  index: roomState.activeSlideIndex + 1,
                                })
                              }
                              className="inline-flex h-9 items-center gap-1 rounded-md bg-[#1D1D1F] px-3 text-xs font-medium text-white hover:bg-[#E11B22] disabled:opacity-40 dark:bg-[#27272A]"
                            >
                              Next
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setShowAddSlide((prev) => !prev)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E2E2E5] px-3 text-xs font-medium text-[#1D1D1F] hover:border-[#E11B22] dark:border-[#27272A] dark:text-[#F4F4F5]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Slide
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Inline Slide Composer (Presenter Only) */}
                {showAddSlide && myRole === 'presenter' && (
                  <form
                    onSubmit={handleAddCustomSlide}
                    className="space-y-3 border-t border-[#E2E2E5] bg-[#F6F6F7] p-5 dark:border-[#27272A] dark:bg-[#0D0D0F]"
                  >
                    <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                      Add Live Slide to Presentation Deck
                    </p>
                    <input
                      type="text"
                      required
                      value={newSlideTitle}
                      onChange={(e) => setNewSlideTitle(e.target.value)}
                      placeholder="Slide heading..."
                      className="h-9 w-full rounded-md border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]"
                    />
                    <textarea
                      rows={3}
                      value={newSlideBullets}
                      onChange={(e) => setNewSlideBullets(e.target.value)}
                      placeholder="Bullet points (one per line)..."
                      className="w-full rounded-md border border-[#E2E2E5] bg-white p-3 text-xs text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddSlide(false)}
                        className="h-8 rounded border border-[#E2E2E5] px-3 text-xs text-[#6D6F71]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="h-8 rounded bg-[#E11B22] px-3.5 text-xs font-medium text-white"
                      >
                        Publish Slide Live
                      </button>
                    </div>
                  </form>
                )}

                {/* Media Control Dock */}
                <div className="border-t border-[#E2E2E5] bg-[#F6F6F7] px-5 py-3.5 dark:border-[#27272A] dark:bg-[#0D0D0F]">
                  {mediaError && (
                    <p role="alert" className="mb-3 text-xs font-medium text-[#B8141A] dark:text-[#FCA5A5]">
                      {mediaError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {myRole === 'presenter' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleToggleCamera}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            cameraOn
                              ? 'bg-[#E11B22] text-white'
                              : 'border border-[#E2E2E5] bg-white text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]'
                          }`}
                        >
                          {cameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                          {cameraOn ? 'Camera On' : 'Start Camera'}
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleMic}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            micOn
                              ? 'bg-[#E11B22] text-white'
                              : 'border border-[#E2E2E5] bg-white text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]'
                          }`}
                        >
                          {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                          {micOn ? 'Mic Live' : 'Unmute Mic'}
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleScreenShare}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            screenOn
                              ? 'bg-[#FEC017] text-[#1D1D1F]'
                              : 'border border-[#E2E2E5] bg-white text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]'
                          }`}
                        >
                          <MonitorUp className="h-4 w-4" />
                          {screenOn ? 'Stop Sharing' : 'Share Screen'}
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleRecording}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isRecording
                              ? 'border-[#E11B22] bg-[#E11B22]/10 text-[#B8141A] dark:text-[#FCA5A5]'
                              : 'border-[#E2E2E5] bg-white text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]'
                          }`}
                        >
                          <CircleDot className="h-4 w-4" />
                          {isRecording ? 'Stop Recording' : 'Record'}
                        </button>

                        {recordedUrl && (
                          <a
                            href={recordedUrl}
                            download={`${roomState?.roomId || 'unam-seminar'}.webm`}
                            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1D1D1F] px-3.5 text-xs font-medium text-white hover:bg-[#E11B22] whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download Recording
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'hand:toggle' })}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            myParticipant?.handRaised
                              ? 'bg-[#FEC017] text-[#1D1D1F]'
                              : 'border border-[#E2E2E5] bg-white text-[#1D1D1F] hover:border-[#1D1D1F] dark:border-[#27272A] dark:bg-[#161619] dark:text-[#F4F4F5]'
                          }`}
                        >
                          <Hand className="h-4 w-4" />
                          {myParticipant?.handRaised ? 'Lower Hand' : 'Raise Hand'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Interactive Sidebar: Q&A Chat, Live Participants, Polls (4 cols) */}
              <div className="flex h-[540px] flex-col lg:col-span-4">
                <div className="grid grid-cols-3 border-b border-[#E2E2E5] bg-[#F6F6F7] text-xs font-medium dark:border-[#27272A] dark:bg-[#0D0D0F]">
                  <button
                    type="button"
                    onClick={() => setSidebarTab('chat')}
                    className={`flex h-11 items-center justify-center gap-1.5 border-b-2 transition-colors ${
                      sidebarTab === 'chat'
                        ? 'border-[#E11B22] text-[#1D1D1F] dark:border-[#FEC017] dark:text-[#F4F4F5]'
                        : 'border-transparent text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Q&amp;A ({roomState?.messages.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarTab('participants')}
                    className={`flex h-11 items-center justify-center gap-1.5 border-b-2 transition-colors ${
                      sidebarTab === 'participants'
                        ? 'border-[#E11B22] text-[#1D1D1F] dark:border-[#FEC017] dark:text-[#F4F4F5]'
                        : 'border-transparent text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    People ({roomState?.participants.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarTab('poll')}
                    className={`flex h-11 items-center justify-center gap-1.5 border-b-2 transition-colors ${
                      sidebarTab === 'poll'
                        ? 'border-[#E11B22] text-[#1D1D1F] dark:border-[#FEC017] dark:text-[#F4F4F5]'
                        : 'border-transparent text-[#6D6F71] hover:text-[#1D1D1F] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    Poll
                  </button>
                </div>

                {/* Tab 1: Live Q&A Chat */}
                {sidebarTab === 'chat' && (
                  <>
                    <div className="flex-1 space-y-3 overflow-y-auto p-4">
                      {!roomState || roomState.messages.length === 0 ? (
                        <p className="py-10 text-center text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                          Live seminar Q&amp;A is open. Share a question or note with the room.
                        </p>
                      ) : (
                        roomState.messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`rounded-md border p-3 text-xs ${
                              msg.isQuestion
                                ? 'border-[#FEC017] bg-[#FEC017]/10 dark:bg-[#FEC017]/10'
                                : 'border-[#E2E2E5] bg-[#F6F6F7]/70 dark:border-[#27272A] dark:bg-[#0D0D0F]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6D6F71] dark:text-[#A1A1AA]">
                              <span className="font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                                {msg.senderName}
                                {msg.senderRole === 'presenter' ? ' · Presenter' : ''}
                                {msg.isQuestion ? ' · Question' : ''}
                              </span>
                              <span className="font-mono tabular-nums">
                                {new Date(msg.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="mt-1.5 leading-relaxed text-[#1D1D1F] dark:text-[#E4E4E7]">
                              {msg.text}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={handleSendChat}
                      className="space-y-2 border-t border-[#E2E2E5] p-3.5 dark:border-[#27272A]"
                    >
                      <label className="flex items-center gap-2 text-[11px] text-[#6D6F71] dark:text-[#A1A1AA]">
                        <input
                          type="checkbox"
                          checked={markAsQuestion}
                          onChange={(e) => setMarkAsQuestion(e.target.checked)}
                          className="accent-[#E11B22]"
                        />
                        Highlight as audience question
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          placeholder="Type a message or question..."
                          className="h-9 flex-1 rounded-md border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] focus:border-[#E11B22] focus:outline-none dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                        />
                        <button
                          type="submit"
                          aria-label="Send message"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-[#E11B22] text-white hover:bg-[#B8141A]"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </form>
                  </>
                )}

                {/* Tab 2: Live Participants */}
                {sidebarTab === 'participants' && (
                  <div className="flex-1 divide-y divide-[#E2E2E5] overflow-y-auto p-4 dark:divide-[#27272A]">
                    {(roomState?.participants ?? []).map((p) => (
                      <div key={p.clientId} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <p className="font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                            {p.name}
                            {p.clientId === myClientId ? ' (You)' : ''}
                          </p>
                          <p className="text-[11px] text-[#6D6F71] dark:text-[#A1A1AA]">
                            {p.role === 'presenter' ? 'Presenter' : 'Audience'}
                          </p>
                        </div>
                        {p.handRaised && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#B8141A] dark:text-[#FEC017]">
                            <Hand className="h-3.5 w-3.5" />
                            Raised
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Tab 3: Real-Time Audience Poll */}
                {sidebarTab === 'poll' && (
                  <div className="flex-1 space-y-5 overflow-y-auto p-4">
                    {roomState?.activePoll ? (
                      <div className="space-y-3 rounded-md border border-[#E2E2E5] p-4 dark:border-[#27272A]">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                            {roomState.activePoll.question}
                          </h4>
                          <span className="font-mono text-[11px] text-[#6D6F71] shrink-0">
                            {roomState.activePoll.isOpen ? 'Open' : 'Closed'}
                          </span>
                        </div>
                        {(() => {
                          const totalVotes = roomState.activePoll.options.reduce(
                            (sum, o) => sum + o.votes,
                            0
                          );
                          return (
                            <div className="space-y-2">
                              {roomState.activePoll.options.map((opt) => {
                                const pct =
                                  totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                                const voted = myPollVote === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={!roomState.activePoll?.isOpen}
                                    onClick={() => {
                                      setMyPollVote(opt.id);
                                      sendWs({ type: 'poll:vote', optionId: opt.id });
                                    }}
                                    className={`w-full rounded-md border p-2.5 text-left text-xs transition-colors ${
                                      voted
                                        ? 'border-[#E11B22] bg-[#E11B22]/5 dark:border-[#FEC017]'
                                        : 'border-[#E2E2E5] hover:border-[#6D6F71] dark:border-[#27272A]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-medium text-[#1D1D1F] dark:text-[#F4F4F5]">
                                        {opt.label}
                                      </span>
                                      <span className="font-mono tabular-nums text-[#6D6F71] dark:text-[#A1A1AA]">
                                        {opt.votes} ({pct}%)
                                      </span>
                                    </div>
                                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E9E9EB] dark:bg-[#27272A]">
                                      <div
                                        className="h-full bg-[#E11B22] transition-all dark:bg-[#FEC017]"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </button>
                                );
                              })}
                              <p className="font-mono text-[11px] tabular-nums text-[#6D6F71] dark:text-[#A1A1AA]">
                                {totalVotes} total {totalVotes === 1 ? 'response' : 'responses'}
                              </p>
                            </div>
                          );
                        })()}

                        {myRole === 'presenter' && roomState.activePoll.isOpen && (
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'poll:close' })}
                            className="h-8 rounded border border-[#E2E2E5] px-3 text-xs font-medium text-[#6D6F71] hover:text-[#1D1D1F] dark:border-[#27272A]"
                          >
                            Close Poll
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#6D6F71] dark:text-[#A1A1AA]">
                        No live poll is active yet.
                      </p>
                    )}

                    {myRole === 'presenter' && (
                      <form
                        onSubmit={handleCreatePoll}
                        className="space-y-3 border-t border-[#E2E2E5] pt-4 dark:border-[#27272A]"
                      >
                        <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F4F4F5]">
                          Launch a Live Audience Poll
                        </p>
                        <input
                          type="text"
                          required
                          value={pollQuestionDraft}
                          onChange={(e) => setPollQuestionDraft(e.target.value)}
                          placeholder="e.g. How comfortable are you with C pointers?"
                          className="h-9 w-full rounded-md border border-[#E2E2E5] bg-white px-3 text-xs text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                        />
                        <textarea
                          rows={3}
                          value={pollOptionsDraft}
                          onChange={(e) => setPollOptionsDraft(e.target.value)}
                          placeholder="Options (one per line, up to 4)..."
                          className="w-full rounded-md border border-[#E2E2E5] bg-white p-2.5 text-xs text-[#1D1D1F] dark:border-[#27272A] dark:bg-[#0D0D0F] dark:text-[#F4F4F5]"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center rounded-md bg-[#E11B22] px-4 text-xs font-semibold text-white hover:bg-[#B8141A]"
                        >
                          Start Poll Live
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
