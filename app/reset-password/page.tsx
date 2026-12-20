"use client";

import { Suspense } from "react";
import ResetPasswordForm from "@/components/auth/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#faf9f6] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center font-display text-3xl font-normal text-[#4d0014]">TXMate</div>
        <Suspense fallback={null}>
          <ResetPasswordForm variant="reset" />
        </Suspense>
      </div>
    </main>
  );
}
