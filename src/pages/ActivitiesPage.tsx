// src/pages/ActivitiesPage.tsx - Deprecated & Redirected
import { useEffect } from "react";
import { useNavigate } from "react-router";

export default function ActivitiesPage() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/", { replace: true });
  }, [navigate]);

  return null;
}
