"use client";

import { createContext, useContext, type ReactNode } from "react";

/** Decided on the server (lib/admin.server.ts). Only changes what is shown: the play routes and the API check for themselves. */
const AdminAccess = createContext(false);
export const useAdminAccess = () => useContext(AdminAccess);
export const AdminAccessProvider = ({ admin, children }: { admin: boolean; children: ReactNode }) => <AdminAccess value={admin}>{children}</AdminAccess>;
