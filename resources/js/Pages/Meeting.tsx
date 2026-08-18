import { Head, router } from "@inertiajs/react";
import PrimaryButton from "@/Components/PrimaryButton";
import { AiOutlineAudio, AiOutlineAudioMuted, AiOutlineClose, AiOutlineCopy } from "react-icons/ai";
import { BsCameraVideo, BsCameraVideoOff } from "react-icons/bs";
import { LuScreenShare, LuScreenShareOff } from "react-icons/lu";
import { HiPhoneMissedCall } from "react-icons/hi";
import { useWebRTC, WebRTCState } from "@/hooks/useWebRTC";
import { PageProps, User } from "@/types";
import { useEffect, useRef, useState } from "react";
import Moment from "react-moment";
import axios from "axios";
import { Avatar, useToast } from '@chakra-ui/react'
import SoundWaveCanvas from "@/Components/SoundWaveCanvas";
import RemoteStreamDisplay from "@/Components/RemoteStreamDisplay";

interface ChatMessage {
    id: string;
    senderId: number;
    senderName: string;
    message: string;
    self: boolean;
}

interface MeetingProps extends PageProps {
    id: string;
}

export default function Meeting({ auth, id }: MeetingProps) {
    const {
        isAudioMuted,
        isVideoOff,
        isScreenSharing,
        setIsScreenSharing,
        createOffer,
        createPeer,
        removePeer,
        createMyVideoStream,
        destroyConnection,
        localStream,
        remoteStreams,
        isToggling,
        toggleMic,
        toggleVideo
    }: WebRTCState = useWebRTC({ meetingCode: id, userId: auth.user.id });
    const toast = useToast()

    const [showInviteModal, setshowInviteModal] = useState(false);
    const [meetingUsers, setMeetingUsers] = useState<User[]>([]);
    const [showChat, setShowChat] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const sendMessage = () => {
        const text = chatInput.trim();
        if (!text) return;

        axios.post(`/meeting/${id}/message`, { message: text })
            .catch(() => {
                toast({
                    title: 'Failed to send message.',
                    status: "error",
                    position: "top-right",
                    variant: 'left-accent',
                    duration: 2000,
                    isClosable: true,
                });
            });

        setChatInput('');
    };


    const endCall = () => {
        destroyConnection();
        toast({
            title: 'Call End.',
            status: "success",
            position: "top-right",
            variant: 'left-accent',
            duration: 2000,
            isClosable: true,
        })
        router.visit(`/dashboard`);
    }

    const handleCopy = () => {
        navigator.clipboard.writeText(window.location.href);
        toast({
            title: 'Copied.',
            status: "success",
            position: "top-right",
            variant: 'left-accent',
            duration: 2000,
            isClosable: true,
        })
    }

    useEffect(() => {
        const initializeVideoStream = async () => {
            const stream = await createMyVideoStream(false, false);
            toast({
                title: 'Call Started.',
                status: "success",
                position: "top-right",
                variant: 'left-accent',
                duration: 2000,
                isClosable: true,
            })
            if (id) {
                (window as any).Echo.join(`meeting.${id}`)
                    .here(async (users: User[]) => {
                        setMeetingUsers(users);
                        users.map(async (user) => {
                            if (user.id !== auth.user.id) {
                                await createPeer(user.id, stream);
                            }
                        });
                    })
                    .joining(async (user: User) => {
                        setMeetingUsers(prev => [...prev, user]);
                        createOffer(user.id, stream);
                    })
                    .leaving((user: User) => {
                        setMeetingUsers(prev => prev.filter(u => u.id != user.id));
                        removePeer(user.id);
                    })
                    .listen('SendMessage', (e: ChatMessage) => {
                        setMessages(prev => [...prev, {
                            id: `${e.senderId}-${Date.now()}`,
                            senderId: e.senderId,
                            senderName: e.senderName,
                            message: e.message,
                            self: e.senderId === auth.user.id,
                        }]);
                    })
                    .error((error: any) => {
                        console.error({ error });
                    });
            }
        };

        initializeVideoStream();

        return () => {
            (window as any).Echo.leave(`meeting.${id}`);
        };
    }, [id]);

    // useEffect(() => {
    //     const handleBeforeUnload = (e: BeforeUnloadEvent) => {
    //         e.preventDefault();
    //         e.returnValue = 'Please end the call ';
    //     };

    //     window.addEventListener('beforeunload', handleBeforeUnload);

    //     return () => {
    //         window.removeEventListener('beforeunload', handleBeforeUnload);
    //     };
    // }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    return (
        <div className="relative w-screen h-screen bg-black opacity-90">
            <Head title="Meeting" />

            <div className="absolute text-sm font-bold text-white bottom-20 left-10">
                {auth?.user.name || ""}
            </div>

            <div
                className="grid h-full grid-cols-1 gap-2 px-10 pt-10 pb-32 sm:grid-cols-2 md:grid-cols-3">

                <div>
                    <div className={`flex items-center justify-center bg-gray-400 ${isVideoOff && !isScreenSharing ? '' : 'hidden'}`} style={{ width: "30rem", height: "18rem" }}>
                        <Avatar className="z-10" name={auth.user.name} size='2xl' />
                        {!isAudioMuted && <SoundWaveCanvas mediaStream={localStream} />}
                    </div>
                    {!isVideoOff && (
                        <video
                            autoPlay
                            id={auth.user.id.toString()}
                            muted
                            className="w-full h-full rounded"
                            ref={(videoRef) => {
                                if (videoRef && localStream) {
                                    (videoRef as HTMLVideoElement).srcObject = localStream;
                                }
                            }}
                        >
                        </video>
                    )}
                </div>


                {meetingUsers.filter(x => x.id != auth.user.id).map((user) => (
                    <RemoteStreamDisplay
                        key={user.id}
                        remoteStream={remoteStreams[user.id]}
                        name={meetingUsers.find(u => u.id == user.id)?.name || 'N/A'}
                    />
                ))}

            </div>
            {/* Video grid container */}

            {/*footer*/}
            <div className="absolute grid w-screen grid-cols-3 px-10 text-white bottom-5">
                <div className="flex">
                    <div className="mr-1 cursor-not-allowed">
                        <Moment className="mr-1" format="h:mm A" />

                        |
                    </div>
                    <div>{id}</div>
                </div>

                <div className="space-x-2 text-center">
                    <PrimaryButton onClick={toggleMic} disabled={isToggling == 'audio'}>
                        {isAudioMuted ? (
                            <AiOutlineAudioMuted className="w-5 h-5" />
                        ) : (
                            <AiOutlineAudio className="w-5 h-5" />
                        )}
                    </PrimaryButton>

                    <PrimaryButton onClick={toggleVideo} disabled={isToggling == 'video'}>
                        {isVideoOff ? (
                            <BsCameraVideoOff className="w-5 h-5" />
                        ) : (
                            <BsCameraVideo className="w-5 h-5" />
                        )}
                    </PrimaryButton>

                    <PrimaryButton
                        disabled={isScreenSharing}
                        onClick={() => { setIsScreenSharing(true) }}
                    >
                        {isScreenSharing ? (
                            <LuScreenShareOff className="w-5 h-5" />
                        ) : (
                            <LuScreenShare className="w-5 h-5" />
                        )}
                    </PrimaryButton>

                    <PrimaryButton onClick={endCall}>
                        <HiPhoneMissedCall className="w-5 h-5" />
                    </PrimaryButton>
                </div>

                <div className="text-right">
                    <PrimaryButton onClick={() => setShowChat(prev => !prev)}>
                        Chat
                    </PrimaryButton>
                </div>
            </div>
            {/*footer*/}


            {/*pop new meeting*/}
            <div className={`absolute p-5 bg-white rounded-lg w-80 bottom-20 left-10 ${showInviteModal ? '' : 'hidden'}`}>
                <div className="flex justify-between mb-5">
                    <h1 className="text-lg font-bold text">Your meeting's ready</h1>
                    <button onClick={() => { setshowInviteModal(false) }}><AiOutlineClose /></button>
                </div>

                <p className="mb-5 text-sm">Share this meeting link with others you want in the meeting</p>

                <div className="flex justify-between p-3 mb-5 bg-gray-200 rounded">
                    <div className="text-lg text">{window.location.pathname.substring(1)}</div>
                    <button onClick={handleCopy} >
                        <AiOutlineCopy className="cursor-pointer w-7 h-7" />
                    </button>

                </div>

            </div>
            {/*pop new meeting*/}

            {/*chat panel*/}
            <div className={`absolute top-0 right-0 z-20 flex flex-col w-80 h-full bg-gray-900 text-white ${showChat ? '' : 'hidden'}`}>
                <div className="flex items-center justify-between p-3 border-b border-gray-700">
                    <h2 className="font-bold">In-call messages</h2>
                    <button onClick={() => setShowChat(false)} aria-label="Close chat">
                        <AiOutlineClose className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 p-3 space-y-2 overflow-y-auto">
                    {messages.length === 0 && (
                        <p className="text-sm text-gray-400">No messages yet. Say hello!</p>
                    )}
                    {messages.map((m) => (
                        <div key={m.id} className={m.self ? 'text-right' : 'text-left'}>
                            <div className="text-xs text-gray-400">{m.senderName}</div>
                            <div className={`inline-block px-2 py-1 mt-1 rounded break-words max-w-full ${m.self ? 'bg-blue-600' : 'bg-gray-700'}`}>
                                {m.message}
                            </div>
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                <form
                    className="flex gap-2 p-3 border-t border-gray-700"
                    onSubmit={(e) => {
                        e.preventDefault();
                        sendMessage();
                    }}
                >
                    <input
                        className="flex-1 px-2 py-1 text-black rounded"
                        placeholder="Type a message…"
                        value={chatInput}
                        maxLength={1000}
                        onChange={(e) => setChatInput(e.target.value)}
                    />
                    <PrimaryButton type="submit">Send</PrimaryButton>
                </form>
            </div>
            {/*chat panel*/}

        </div>
    );
}
