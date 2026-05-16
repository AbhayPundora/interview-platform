import { useState, useEffect, useRef } from "react";
import { StreamChat } from "stream-chat";
import toast from "react-hot-toast";
import { initializeStreamClient, disconnectStreamClient } from "../lib/stream";
import { sessionApi } from "../api/sessions";

function useStreamClient(session, loadingSession, isHost, isParticipant) {
  const [streamClient, setStreamClient] = useState(null);
  const [call, setCall] = useState(null);
  const [chatClient, setChatClient] = useState(null);
  const [channel, setChannel] = useState(null);
  const [isInitializingCall, setIsInitializingCall] = useState(true);

  const hasJoined = useRef(false);
  // ✅ keep latest isParticipant/isHost in a ref so effect never re-runs because of them
  const isParticipantRef = useRef(isParticipant);
  const isHostRef = useRef(isHost);

  // keep refs in sync on every render without triggering effect
  useEffect(() => {
    isParticipantRef.current = isParticipant;
    isHostRef.current = isHost;
  });

  useEffect(() => {
    let videoCall = null;
    let chatClientInstance = null;

    const initCall = async () => {
      if (!session?.callId) return;
      if (session.status === "completed") return;
      if (hasJoined.current) return; // guard against double join
      if (!isHost && !isParticipant) return; // ✅ use actual values not refs here so effect re-runs when they change

      hasJoined.current = true; // set before any await to block concurrent calls

      try {
        const { token, userId, userName, userImage } =
          await sessionApi.getStreamToken();

        const client = await initializeStreamClient(
          { id: userId, name: userName, image: userImage },
          token,
        );
        setStreamClient(client);

        videoCall = client.call("default", session.callId);

        // ✅ wait for any previous call instance to fully release camera/mic
        await new Promise((resolve) => setTimeout(resolve, 500));

        await videoCall.join({ create: true });
        setCall(videoCall);

        const apiKey = import.meta.env.VITE_STREAM_API_KEY;
        chatClientInstance = StreamChat.getInstance(apiKey);
        await chatClientInstance.connectUser(
          { id: userId, name: userName, image: userImage },
          token,
        );
        setChatClient(chatClientInstance);

        const chatChannel = chatClientInstance.channel(
          "messaging",
          session.callId,
        );
        await chatChannel.watch();
        setChannel(chatChannel);
      } catch (error) {
        hasJoined.current = false; // reset on failure so retry is possible
        toast.error("Failed to join video call");
        console.error("Error init call", error);
      } finally {
        setIsInitializingCall(false);
      }
    };

    if (session && !loadingSession) initCall();

    return () => {
      (async () => {
        try {
          if (videoCall) {
            try {
              await videoCall.leave();
            } catch {
              // call was already left, ignore
            }
          }
          if (chatClientInstance) await chatClientInstance.disconnectUser();
          await disconnectStreamClient();
          // ✅ only reset hasJoined if callId is actually changing (not just a re-render)
          // do NOT reset here — let VideoCallUI's handleLeave call leaveSession explicitly
        } catch (error) {
          console.error("Cleanup error:", error);
        }
      })();
    };
  }, [session?.callId, loadingSession, isHost, isParticipant]); // ✅ back in deps so effect re-runs when participant joins

  return { streamClient, call, chatClient, channel, isInitializingCall };
}

export default useStreamClient;
