import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { Navigate, useLocation } from "react-router-dom";
import { claimResume, rememberPage } from "../utils/resumeState";
import LoadingScreen from "./LoadingScreen";

function ProtectedRoute({ children }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const { pathname } = useLocation();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      // Must run before the page renders and reads its saved state
      if (data.session) claimResume(data.session.user.id);
      setSession(data.session);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (session) rememberPage(pathname);
  }, [session, pathname]);

  if (loading) {
    return <LoadingScreen label="Loading..." />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;
