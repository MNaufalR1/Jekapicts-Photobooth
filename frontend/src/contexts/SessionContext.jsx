import React, { createContext, useContext, useState } from "react";

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [captures, setCaptures] = useState([]); // array of dataURLs from camera
  const [template, setTemplate] = useState(null);
  const [event, setEvent] = useState(null);
  const [finalImage, setFinalImage] = useState(null); // dataURL of composed photostrip
  const [lastUpload, setLastUpload] = useState(null); // {id, share_token, ...}
  const [mediaType, setMediaType] = useState("image"); // image | gif
  const [musicOn, setMusicOn] = useState(false);

  const reset = () => {
    setCaptures([]);
    setFinalImage(null);
    setLastUpload(null);
    setMediaType("image");
  };

  return (
    <SessionContext.Provider value={{
      captures, setCaptures,
      template, setTemplate,
      event, setEvent,
      finalImage, setFinalImage,
      lastUpload, setLastUpload,
      mediaType, setMediaType,
      musicOn, setMusicOn,
      reset,
    }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be inside SessionProvider");
  return ctx;
}
