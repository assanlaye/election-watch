"use client";

import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Admin notification host — bottom-right stack, pause on hover.
 * Visual chrome lives in AdminToastCard (via adminToast.*).
 */
export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      gap={12}
      visibleToasts={4}
      expand={false}
      closeButton={false}
      richColors={false}
      offset={20}
      mobileOffset={16}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "ew-admin-toast-host",
        },
      }}
      className="toaster group"
      {...props}
    />
  );
}
