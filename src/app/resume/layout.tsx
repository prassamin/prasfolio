import React from "react";

export default function ResumeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="resume-shell min-h-screen w-full bg-white text-black"
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
    >
      <style>{`
        @media print {
          @page {
            margin: 12mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .resume-shell {
            min-height: auto !important;
            padding: 0 !important;
          }
        }
      `}</style>
      {children}
    </div>
  );
}
