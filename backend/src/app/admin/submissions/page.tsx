"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SubmissionsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/publish");
  }, [router]);
  return (
    <p className="text-sm text-muted-foreground">
      Redirecting to Publish results…
    </p>
  );
}
