"use client";

import { useEffect } from "react";
import { syncPlanos } from "@/features/billing/actions/syncAction";

export function SyncPlanosClient() {
  useEffect(() => {
    syncPlanos();
  }, []);

  return null;
}
