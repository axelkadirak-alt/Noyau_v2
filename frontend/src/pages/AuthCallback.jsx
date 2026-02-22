import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { toast } from "sonner";

export default function AuthCallback() {
  const { handleOAuthCallback } = useAuth();
  const navigate = useNavigate();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processCallback = async () => {
      try {
        // Get session_id from URL fragment
        const hash = window.location.hash;
        const params = new URLSearchParams(hash.substring(1));
        const sessionId = params.get("session_id");

        if (!sessionId) {
          toast.error("Session invalide");
          navigate("/login", { replace: true });
          return;
        }

        // Exchange session_id for session_token
        const user = await handleOAuthCallback(sessionId);
        
        toast.success(`Bienvenue, ${user.name} !`);
        
        // Clear the hash and redirect
        window.history.replaceState(null, "", window.location.pathname);
        navigate("/dashboard", { replace: true, state: { user } });
      } catch (error) {
        console.error("OAuth callback error:", error);
        toast.error("Erreur d'authentification");
        navigate("/login", { replace: true });
      }
    };

    processCallback();
  }, [handleOAuthCallback, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-[#1a4731] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-600 font-medium">Connexion en cours...</p>
      </div>
    </div>
  );
}
