import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { lastPage } from "../utils/resumeState";
import LoadingScreen from "./LoadingScreen";

// Sends a reader who is already signed in straight back to the page they left
function GuestRoute({ children }) {
  const [status, setStatus] = useState("checking");

  // Checked once on arrival, so signing in or password recovery on the page is not interrupted
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setStatus(data.session ? "signed-in" : "guest");
    });
  }, []);

  if (status === "checking") {
    return <LoadingScreen label="Loading..." />;
  }

  if (status === "signed-in") {
    return <Navigate to={lastPage()} replace />;
  }

  return children;
}

export default GuestRoute;
