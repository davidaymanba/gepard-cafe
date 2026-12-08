import type { Metadata } from "next";
import { Suspense } from "react";
import { isAdmin } from "@/lib/admin-auth";
import { read } from "@/lib/db";
import { AdminLogin, AdminDashboard } from "@/components/Admin";

export const metadata: Metadata = { title: "لوحة الموظفين | جيبارد", robots: { index: false, follow: false } };

async function Gate() {
  if (!(await isAdmin())) return <AdminLogin />;
  return <AdminDashboard initial={await read()} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-espresso" />}>
      <Gate />
    </Suspense>
  );
}
