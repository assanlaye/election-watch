import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Election Watch — System Architecture",
  description: "Academic presentation of the Election Watch system architecture.",
  robots: { index: false, follow: false },
};

export default function PresentationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="presentation-root fixed inset-0 z-[100] overflow-hidden bg-[#f7f5f0]">
      {children}
    </div>
  );
}
