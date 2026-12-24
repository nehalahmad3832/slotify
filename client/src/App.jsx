
import { useEffect, useState } from "react";
import axios from "axios";

function App() {
  const [message, setMessage] = useState("Connecting...");

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await axios.get("/api/health");
        setMessage(response.data.message);
      } catch (error) {
        setMessage("Backend connection failed!");
        console.error(error);
      }
    };

    checkBackend();
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center text-white">
      <h1 className="text-4xl font-bold text-pink-400">
        Welcome to Slotify
      </h1>

      <p className="mt-4 text-lg text-green-400">
        {message}
      </p>
    </div>
  );
}

export default App;
