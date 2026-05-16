import {
  CallControls,
  CallingState,
  SpeakerLayout,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import { Loader2Icon, MessageSquareIcon, UsersIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Channel,
  Chat,
  MessageInput,
  MessageList,
  Thread,
  Window,
} from "stream-chat-react";

import "@stream-io/video-react-sdk/dist/css/styles.css";
import "stream-chat-react/dist/css/v2/index.css";
import toast from "react-hot-toast";

function VideoCallUI({ chatClient, channel, onLeaveSession, isHost }) {
  const navigate = useNavigate();
  const { useCallCallingState, useParticipantCount } = useCallStateHooks();
  const callingState = useCallCallingState();
  const participantCount = useParticipantCount();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [callEnded, setCallEnded] = useState(false); // ✅ track if call ended

  useEffect(() => {
    console.log("callingState changed:", callingState);

    if (
      callingState === CallingState.LEFT ||
      callingState === CallingState.ENDED
    ) {
      if (!isHost) {
        setCallEnded(true); // ✅ unmounts chat immediately, prevents crash
        toast("Session has ended by the host", { icon: "ℹ️" });
        setTimeout(() => navigate("/dashboard"), 3000);
      }
    }
  }, [callingState, isHost, navigate]);

  const handleLeave = async () => {
    if (!isHost) {
      await onLeaveSession();
    }
    navigate("/dashboard");
  };

  if (callingState === CallingState.JOINING) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <Loader2Icon className="w-12 h-12 mx-auto animate-spin text-primary mb-4" />
          <p className="text-lg">Joining call...</p>
        </div>
      </div>
    );
  }

  // ✅ show a clean ending screen instead of crashing
  if (callEnded) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <Loader2Icon className="w-12 h-12 mx-auto animate-spin text-primary mb-4" />
          <p className="text-lg font-semibold">Session ended by host</p>
          <p className="text-sm opacity-60 mt-1">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex gap-3 str-video overflow-hidden">
      {/* LEFT: video area */}
      <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-hidden">
        {/* top bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 bg-base-100 px-4 py-2 rounded-lg shadow">
          <div className="flex items-center gap-2">
            <UsersIcon className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">
              {participantCount}{" "}
              {participantCount === 1 ? "participant" : "participants"}
            </span>
          </div>
          {chatClient && channel && (
            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`btn btn-sm gap-2 ${isChatOpen ? "btn-primary" : "btn-ghost"}`}
            >
              <MessageSquareIcon className="size-4" />
              Chat
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 bg-base-300 rounded-lg overflow-hidden">
          <SpeakerLayout />
        </div>

        {/* call controls */}
        <div className="shrink-0 bg-base-100 py-2 px-4 rounded-lg shadow flex justify-center">
          <CallControls onLeave={handleLeave} />
        </div>
      </div>

      {/* ✅ only render chat if call hasn't ended */}
      {chatClient && channel && !callEnded && (
        <div
          className={`shrink-0 flex flex-col rounded-lg shadow bg-[#272a30] transition-all duration-300 ease-in-out overflow-hidden ${
            isChatOpen
              ? "w-72 opacity-100"
              : "w-0 opacity-0 pointer-events-none"
          }`}
          style={{ height: "100%" }}
        >
          {/* header */}
          <div className="shrink-0 bg-[#1c1e22] px-4 py-3 border-b border-[#3a3d44] flex items-center justify-between">
            <h3 className="font-semibold text-white text-sm">Session Chat</h3>
            <button
              onClick={() => setIsChatOpen(false)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <XIcon className="size-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden stream-chat-dark">
            <Chat client={chatClient} theme="str-chat__theme-dark">
              <Channel channel={channel}>
                <Window>
                  <MessageList />
                  <MessageInput focus />
                </Window>
                <Thread />
              </Channel>
            </Chat>
          </div>
        </div>
      )}
    </div>
  );
}

export default VideoCallUI;
